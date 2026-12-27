import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { entregar } from "./entrega.ts";
import type { OsPayload } from "./mapping.ts";

const PEDIDO = "5b0f3a52-8c1e-4a57-9d55-2f4f0b7c9a10";
const ITEM = "e21a7c34-0000-4000-8000-000000000077";
const TENANT = "11111111-1111-4111-8111-111111111111";
const CHAMPIONS: OsPayload = {
  source: "promo_champions", os_id: ITEM, os_number: "PED-1", produto: "Caneca", quantidade: 10,
  champions_pedido_id: PEDIDO, champions_item_id: ITEM,
};

<<<<<<< HEAD
/** Banco falso que lembra a solicitacao, as tarefas por evento e a lista de erros, como o real. */
function banco(falhasDoMotor: number) {
  const estado = { solicitacoes: 0, chamadasAoMotor: 0, eventos: new Set<string>(), errosAbertos: [] as string[] };
  const linha = { id: "sol-1", numero: "SOL-1" };
  const ok = { data: null, error: null };
=======
/** Banco falso que lembra a solicitacao gravada e as tarefas por evento, como o real. */
function banco(falhasDoMotor: number) {
  const estado = { solicitacoes: 0, chamadasAoMotor: 0, eventos: new Set<string>() };
  const linha = { id: "sol-1", numero: "SOL-1" };
>>>>>>> origin/main
  const cliente = {
    rpc: (_fn: string, args: Record<string, unknown>) => {
      estado.chamadasAoMotor += 1;
      if (estado.chamadasAoMotor <= falhasDoMotor) return Promise.resolve({ data: { erro: "motor fora" }, error: null });
      const repetido = estado.eventos.has(String(args.p_evento_id));
      estado.eventos.add(String(args.p_evento_id));
      return Promise.resolve({ data: { repetido, criadas: repetido ? [] : ["t1"] }, error: null });
    },
<<<<<<< HEAD
    from: (tabela: string) => ({
=======
    from: () => ({
>>>>>>> origin/main
      insert: () => ({
        select: () => ({
          single: () => {
            if (estado.solicitacoes > 0) return Promise.resolve({ data: null, error: { code: "23505", message: "external_ref" } });
            estado.solicitacoes += 1;
            return Promise.resolve({ data: linha, error: null });
          },
        }),
      }),
      select: () => ({
<<<<<<< HEAD
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: tabela === "solicitacoes" && estado.solicitacoes > 0 ? linha : null, error: null }),
        }),
      }),
      upsert: (row: Record<string, unknown>) => {
        if (tabela === "evento_inbox_erros") estado.errosAbertos.push(String(row.erro));
        return Promise.resolve(ok);
      },
      update: () => {
        const fim = Object.assign(Promise.resolve(ok), {
          eq: () => fim,
          is: () => {
            if (tabela === "evento_inbox_erros") estado.errosAbertos = [];
            return fim;
          },
        });
        return fim;
      },
=======
        eq: () => ({ maybeSingle: () => Promise.resolve({ data: estado.solicitacoes > 0 ? linha : null, error: null }) }),
      }),
>>>>>>> origin/main
    }),
  };
  return { cliente: cliente as unknown as SupabaseClient, estado };
}
const enviar = (b: ReturnType<typeof banco>, payload = CHAMPIONS) =>
  entregar(b.cliente, payload, TENANT, { id: null, nome: null }, "receive-os-sync:chave-1");

Deno.test("tarefa que falha derruba a entrega, e o reenvio cria a tarefa sem duplicar a solicitacao", async () => {
  const b = banco(1);
  await assertRejects(() => enviar(b), Error, "motor fora");
<<<<<<< HEAD
  assertEquals(b.estado.errosAbertos, ["motor fora"]);
  assertEquals(await enviar(b), { id: "sol-1", numero: "SOL-1", tarefa: "criada" });
  assertEquals(await enviar(b), { id: "sol-1", numero: "SOL-1", tarefa: "ja_existia" });
  assertEquals([b.estado.solicitacoes, b.estado.eventos.size], [1, 1]);
  assertEquals(b.estado.errosAbertos, []);
=======
  assertEquals(await enviar(b), { id: "sol-1", numero: "SOL-1", tarefa: "criada" });
  assertEquals(await enviar(b), { id: "sol-1", numero: "SOL-1", tarefa: "ja_existia" });
  assertEquals([b.estado.solicitacoes, b.estado.eventos.size], [1, 1]);
>>>>>>> origin/main
});

Deno.test("sem fabricado para comprar: a solicitacao entra e o motor nem e chamado", async () => {
  const b = banco(0);
  const r = await enviar(b, { source: "promo_design", os_id: PEDIDO, os_number: "OS-1", produto: "Caneca", quantidade: 1, execucao: "interna" });
  assertEquals([r.tarefa, b.estado.chamadasAoMotor, b.estado.solicitacoes], ["sem_fabricado", 0, 1]);
});

Deno.test("so guarda a resposta de reenvio depois da entrega inteira", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(fonte.indexOf("await entregar(") > 0 && fonte.indexOf("await entregar(") < fonte.indexOf("await recordIdempotentResponse("), true);
  assertEquals(fonte.split("recordIdempotentResponse(").length - 1, 1);
});
