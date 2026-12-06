import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { resolverDestino } from "./destino.ts";

const env = (valores: Record<string, string>) => (nome: string) => valores[nome];

Deno.test("URL comum passa direto", () => {
  assertEquals(resolverDestino("https://exemplo.test/x", env({})), { url: "https://exemplo.test/x" });
});

Deno.test("env: com secret configurado vira a URL do secret", () => {
  assertEquals(
    resolverDestino("env:FINANCE_INBOX_URL", env({ FINANCE_INBOX_URL: " https://finance.test/inbox " })),
    { url: "https://finance.test/inbox" },
  );
});

Deno.test("env: sem secret fica aguardando, sem virar URL", () => {
  assertEquals(
    resolverDestino("env:FINANCE_INBOX_URL", env({})),
    { aguardar: "destino_nao_configurado:FINANCE_INBOX_URL" },
  );
});

Deno.test("env: so le secret *_URL; chave de servico nunca e lida", () => {
  let lidas = 0;
  const r = resolverDestino("env:SUPABASE_SERVICE_ROLE_KEY", (n) => { lidas++; return n; });
  assertEquals(r, { aguardar: "destino_invalido:SUPABASE_SERVICE_ROLE_KEY" });
  assertEquals(lidas, 0);
});

Deno.test("env: com valor que nao e https fica aguardando e nao expoe o valor", () => {
  const r = resolverDestino("env:SUPABASE_DB_URL", env({ SUPABASE_DB_URL: "postgresql://segredo@host/db" }));
  assertEquals(r, { aguardar: "destino_sem_https:SUPABASE_DB_URL" });
});
