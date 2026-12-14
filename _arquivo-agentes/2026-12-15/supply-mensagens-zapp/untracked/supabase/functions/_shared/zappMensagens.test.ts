import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  avisarColaboradorPeloZapp,
  configuracaoZapp,
  corpoDoEnvio,
  enviarPeloZapp,
  enviarParaGrupo,
  prioridadesZapp,
  telefoneEntregavel,
} from "./zappMensagens.ts";

const ENV_OK = {
  ZAPP_MENSAGENS_URL: "https://zapp.example/functions/v1/external-send-message",
  ZAPP_MENSAGENS_SECRET: "segredo-com-16-caracteres",
};
const lerEnvDe = (env: Record<string, string>) => (nome: string) => env[nome];

Deno.test("telefoneEntregavel: aceita E.164 e recusa o que nao e numero", () => {
  assertEquals(telefoneEntregavel("+55 11 99999-0000"), "5511999990000");
  assertEquals(telefoneEntregavel("nao-e-telefone"), null);
  assertEquals(telefoneEntregavel("11999990000"), null);
  assertEquals(telefoneEntregavel(null), null);
});

Deno.test("configuracaoZapp: sem https ou com segredo curto o canal esta desligado", () => {
  assertEquals(configuracaoZapp(lerEnvDe({})), null);
  assertEquals(configuracaoZapp(lerEnvDe({ ...ENV_OK, ZAPP_MENSAGENS_URL: "http://zapp" })), null);
  assertEquals(configuracaoZapp(lerEnvDe({ ...ENV_OK, ZAPP_MENSAGENS_SECRET: "curto" })), null);
  assertEquals(configuracaoZapp(lerEnvDe(ENV_OK))?.segredo, ENV_OK.ZAPP_MENSAGENS_SECRET);
});

Deno.test("corpoDoEnvio: pessoa usa recipients, grupo usa group_keys", () => {
  const pessoa = corpoDoEnvio({ telefone: "5511999990000" }, "oi", "req-1");
  assertEquals(pessoa.audience, "collaborator");
  assertEquals(pessoa.project, "promo_supply");
  assertEquals(pessoa.action, "send");
  assertEquals(pessoa.recipients, [{ phone: "5511999990000" }]);
  assertEquals(pessoa.group_keys, undefined);

  const grupo = corpoDoEnvio({ grupoKey: "gerencia" }, "oi", "req-2");
  assertEquals(grupo.audience, "group");
  assertEquals(grupo.group_keys, ["gerencia"]);
  assertEquals(grupo.recipients, undefined);
});

Deno.test("enviarPeloZapp: sem configuracao devolve aguardar, nunca chama a rede", async () => {
  let chamou = false;
  const resultado = await enviarPeloZapp({ telefone: "5511999990000" }, "oi", {
    lerEnv: lerEnvDe({}),
    fetcher: () => {
      chamou = true;
      return Promise.resolve(new Response("{}"));
    },
  });
  assertEquals(resultado, { ok: false, aguardando: "canal_zapp_nao_configurado" });
  assertEquals(chamou, false);
});

Deno.test("enviarPeloZapp: envia segredo no header e le delivered", async () => {
  let visto: { url: string; init?: RequestInit } = { url: "" };
  const resultado = await enviarPeloZapp({ telefone: "5511999990000" }, "teste", {
    lerEnv: lerEnvDe(ENV_OK),
    requestId: "req-3",
    fetcher: (url, init) => {
      visto = { url, init };
      return Promise.resolve(new Response(JSON.stringify({ delivered: 1 })));
    },
  });
  assertEquals(resultado, { ok: true, entregues: 1, duplicado: false });
  assertEquals(visto.url, ENV_OK.ZAPP_MENSAGENS_URL);
  const headers = visto.init?.headers as Record<string, string>;
  assertEquals(headers["x-cron-secret"], ENV_OK.ZAPP_MENSAGENS_SECRET);
  assertEquals(JSON.parse(String(visto.init?.body)).request_id, "req-3");
});

Deno.test("enviarPeloZapp: http de erro e texto grande viram falha silenciosa", async () => {
  const erroHttp = await enviarPeloZapp({ telefone: "5511999990000" }, "oi", {
    lerEnv: lerEnvDe(ENV_OK),
    fetcher: () => Promise.resolve(new Response("nope", { status: 502 })),
  });
  assertEquals(erroHttp, { ok: false, motivo: "zapp_http_502" });

  const textoGrande = await enviarPeloZapp({ telefone: "5511999990000" }, "x".repeat(4097), {
    lerEnv: lerEnvDe(ENV_OK),
    fetcher: () => {
      throw new Error("nao deveria chamar");
    },
  });
  assertEquals(textoGrande, { ok: false, motivo: "texto_invalido" });
});

Deno.test("enviarPeloZapp: duplicate sem delivered ainda conta como nao reenviado", async () => {
  const resultado = await enviarPeloZapp({ telefone: "5511999990000" }, "oi", {
    lerEnv: lerEnvDe(ENV_OK),
    fetcher: () => Promise.resolve(new Response(JSON.stringify({ duplicate: 1 }))),
  });
  assertEquals(resultado, { ok: true, entregues: 0, duplicado: true });
});

Deno.test("enviarParaGrupo: sem ZAPP_GRUPO_<PROPOSITO> fica aguardando", async () => {
  const semChave = await enviarParaGrupo("GERENCIA", "oi", { lerEnv: lerEnvDe(ENV_OK) });
  assertEquals(semChave, { ok: false, aguardando: "grupo_nao_configurado:GERENCIA" });

  const comChave = await enviarParaGrupo("GERENCIA", "oi", {
    lerEnv: lerEnvDe({ ...ENV_OK, ZAPP_GRUPO_GERENCIA: "chave-gerencia" }),
    fetcher: () => Promise.resolve(new Response(JSON.stringify({ delivered: 3 }))),
  });
  assertEquals(comChave, { ok: true, entregues: 3, duplicado: false });
});

Deno.test("prioridadesZapp: padrao e critical/urgent, ajustavel por env", () => {
  assertEquals([...prioridadesZapp(lerEnvDe({}))].sort(), ["critical", "urgent"]);
  assertEquals(
    [...prioridadesZapp(lerEnvDe({ ZAPP_MENSAGENS_PRIORIDADES: "High, critical" }))].sort(),
    ["critical", "high"],
  );
});

Deno.test("avisarColaboradorPeloZapp: prioridade baixa e colaborador sem telefone nao enviam", async () => {
  let chamou = false;
  const fetcher = () => {
    chamou = true;
    return Promise.resolve(new Response(JSON.stringify({ delivered: 1 })));
  };
  // deno-lint-ignore no-explicit-any
  const supabaseFake = (phone: string | null): any => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: { phone, full_name: "Ana" } }),
        }),
      }),
    }),
  });

  const baixa = await avisarColaboradorPeloZapp(
    supabaseFake("5511999990000"),
    { user_id: "u1", type: "info", title: "t", message: "m", priority: "low" },
    { lerEnv: lerEnvDe(ENV_OK), fetcher },
  );
  assertEquals(baixa, { ok: false, motivo: "prioridade_fora_do_canal" });

  const semTelefone = await avisarColaboradorPeloZapp(
    supabaseFake(null),
    { user_id: "u1", type: "escalation", title: "t", message: "m", priority: "critical" },
    { lerEnv: lerEnvDe(ENV_OK), fetcher },
  );
  assertEquals(semTelefone, { ok: false, motivo: "colaborador_sem_telefone" });
  assertEquals(chamou, false);
});

Deno.test("avisarColaboradorPeloZapp: escalonamento critico chega no WhatsApp do colaborador", async () => {
  const enviados: Array<Record<string, unknown>> = [];
  // deno-lint-ignore no-explicit-any
  const supabaseFake: any = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: { phone: "+55 11 99999-0000", full_name: "Ana" } }),
        }),
      }),
    }),
  };
  const resultado = await avisarColaboradorPeloZapp(
    supabaseFake,
    { user_id: "u1", type: "escalation", title: "Solicitacao parada", message: "3 dias", priority: "critical" },
    {
      lerEnv: lerEnvDe(ENV_OK),
      fetcher: (_url, init) => {
        enviados.push(JSON.parse(String(init.body)));
        return Promise.resolve(new Response(JSON.stringify({ delivered: 1 })));
      },
    },
  );
  assertEquals(resultado, { ok: true, entregues: 1, duplicado: false });
  assertEquals(enviados[0].recipients, [{ phone: "5511999990000" }]);
  assertEquals(String(enviados[0].text).includes("Solicitacao parada"), true);
});