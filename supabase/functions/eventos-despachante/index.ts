// Edge `eventos-despachante` (RB-004): entrega a outbox do kit promo-tarefas aos
// destinos ativos de `evento_destinos`, assinada com HMAC.
//
// Causa: as migrations do Supply publicavam em `integration_outbox` porque nao
// havia quem chamasse `eventos_reservar_lote` — a outbox do kit existia e ficava
// vazia para sempre (comentario da 20261213180000). Esta edge e o despachante que
// faltava: mesma fila, mesmo formato de envelope, entrega assinada pelo kit.
//
// Quem chama: o cron `eventos-despachante-1min` via `public._invoke_edge_function`
// (`Authorization: Bearer <edge_invoke_service_key do Vault>`); um cron externo
// pode usar `x-cron-secret` = `PROMO_EVENTOS_CRON_SECRET`. Deploy com
// `verify_jwt = false` (supabase/config.toml): a autenticacao e o portao abaixo,
// nao o gateway — igual ao `eventos-inbox` deste projeto.
//
// Segredos de destino: so variaveis com o prefixo do kit sao lidas
// (`evento_destinos.segredo_env` ja e travado nesse formato pelo banco).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { criarFilaSupabase, criarHandlerDespachante } from '../_shared/promo-tarefas/eventos.ts';
import { criarPortaoDoDespachante } from './autorizacao.ts';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

const portao = criarPortaoDoDespachante({
  segredoDoCron: Deno.env.get('PROMO_EVENTOS_CRON_SECRET'),
  chaveDeServico: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
});

const segredoDe = (nome: string) =>
  nome.startsWith('PROMO_EVENTOS_') ? Deno.env.get(nome) : undefined;

const despachar = portao
  ? criarHandlerDespachante({
    segredoCron: portao.segredoCron,
    fila: criarFilaSupabase(supabase),
    segredoDe,
  })
  : null;

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ erro: 'metodo_nao_permitido' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  // Sem `edge_invoke_service_key` no Vault nem `PROMO_EVENTOS_CRON_SECRET` nao ha
  // como provar quem chamou: recusar e' a unica resposta segura.
  if (!portao || !despachar) {
    return new Response(JSON.stringify({ erro: 'sem_segredo_do_cron' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const autorizada = portao.autorizar(req);
  if (!autorizada) {
    return new Response(JSON.stringify({ erro: 'nao_autorizado' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return await despachar(autorizada);
});