import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { conferirAssinatura } from "../_shared/promo-tarefas/assinatura.ts";
import { type Dependencias, pedirFoto } from "./fotoDaCotacao.ts";

const FOTO = "https://gifts.exemplo.co/storage/v1/object/sign/x.jpg?token=t";
type Chamada = { url: string; init: RequestInit };

function deps(troca: Partial<Dependencias> = {}, resposta: () => Response = () => Response.json({ url: FOTO }), chamadas: Chamada[] = []): Dependencias {
  return {
    lerPedido: () => Promise.resolve({ gifts_item_id: "I1", revisao: 2, foto_ref: "orc/1.jpg" }),
    colaborador: () => Promise.resolve("C9"),
    destino: () => Promise.resolve({ url: "https://gifts.exemplo.co/functions/v1/eventos-inbox", segredo: "senha-de-teste" }),
    buscar: ((url: URL, init: RequestInit) => {
      chamadas.push({ url: String(url), init });
      return Promise.resolve(resposta());
    }) as unknown as typeof fetch,
    ...troca,
  };
}

Deno.test("cotacao-foto: pede ao Gifts com assinatura e devolve o endereco", async () => {
  const chamadas: Chamada[] = [];
  assertEquals(await pedirFoto("p1", deps({}, undefined, chamadas)), { status: 200, corpo: { url: FOTO } });
  assertEquals(chamadas[0].url, "https://gifts.exemplo.co/functions/v1/cotacao-foto");
  const corpo = String(chamadas[0].init.body);
  assertEquals(JSON.parse(corpo), { gifts_item_id: "I1", revisao: 2, foto_ref: "orc/1.jpg", dp_colaborador_id: "C9" });
  const cabecalhos = new Headers(chamadas[0].init.headers);
  const conferida = await conferirAssinatura({
    segredos: ["senha-de-teste"],
    assinatura: cabecalhos.get("x-webhook-signature"),
    timestamp: cabecalhos.get("x-timestamp"),
    corpo,
  });
  assertEquals(conferida, { ok: true });
});

Deno.test("cotacao-foto: sem permissao, sem foto, sem ligacao ou desligada nao chama o Gifts", async () => {
  const casos: [Partial<Dependencias>, number][] = [
    [{ lerPedido: () => Promise.resolve(null) }, 404],
    [{ lerPedido: () => Promise.resolve({ gifts_item_id: "I1", revisao: 1, foto_ref: null }) }, 404],
    [{ colaborador: () => Promise.resolve(null) }, 403],
    [{ destino: () => Promise.resolve(null) }, 503],
    [{ destino: () => Promise.resolve({ url: "https://gifts.exemplo.co/functions/v1/eventos-inbox", segredo: null }) }, 503],
  ];
  for (const [troca, status] of casos) {
    const chamadas: Chamada[] = [];
    assertEquals((await pedirFoto("p1", deps(troca, undefined, chamadas))).status, status);
    assertEquals(chamadas.length, 0);
  }
});

Deno.test("cotacao-foto: so um endereco https do proprio Gifts chega a tela", async () => {
  for (const url of ["https://outro.exemplo.co/x.jpg", "http://gifts.exemplo.co/x.jpg", "javascript:alert(1)", "x", 7]) {
    assertEquals((await pedirFoto("p1", deps({}, () => Response.json({ url })))).status, 502);
  }
  assertEquals((await pedirFoto("p1", deps({}, () => new Response("nao", { status: 404 })))).status, 404);
  assertEquals((await pedirFoto("p1", deps({}, () => new Response("nao", { status: 401 })))).status, 502);
  assertEquals((await pedirFoto("p1", deps({ buscar: () => Promise.reject(new Error("fora do ar")) }))).status, 502);
});
