// Edge `eventos-despachante` (RB-004): entrega a outbox do kit promo-tarefas aos
// destinos ativos de `evento_destinos`, assinada com HMAC.
//
// Causa: as migrations do Supply publicavam em `integration_outbox` porque nao
// havia quem chamasse `eventos_reservar_lote` — a outbox do kit existia e ficava
// vazia para sempre (comentario da 20261213180000). Esta edge e o despachante que
// faltava: mesma fila, mesmo formato de envelope, entrega assinada pelo kit.
//
// Quem chama: o cron `eventos-despachante-1min` (migration 20261215120000) via
// `net.http_post` com `x-cron-secret` lido de `vault.decrypted_secrets`
// (`promo_eventos_cron`) na hora da execucao; qualquer cron que use
// `public._invoke_edge_function` manda `Authorization: Bearer
// <edge_invoke_service_key do Vault>` e e' aceito pela conferencia no banco.
// Deploy com `verify_jwt = false` (supabase/config.toml): a autenticacao e o
// portao abaixo, nao o gateway — igual ao `eventos-inbox` deste projeto.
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

// O cron do banco manda o `edge_invoke_service_key` do Vault, cujo valor nao
// aparece na env desta funcao (pode ser anon key ou chave rotacionada). A RPC
// compara o token com os segredos do Vault em tempo de execucao, sem repetir o
// valor em variavel de ambiente.
const conferirNoBanco = async (token: string): Promise<boolean> => {
  const { data, error } = await supabase.rpc('eventos_despachante_autorizado', { p_token: token });
  if (error) throw new Error(error.message);
  return data === true;
};

const portao = criarPortaoDoDespachante({
  segredoDoCron: Deno.env.get('PROMO_EVENTOS_CRON_SECRET'),
  chaveDeServico: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  conferirNoBanco,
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
  const autorizada = await portao.autorizar(req);
  if (!autorizada) {
    return new Response(JSON.stringify({ erro: 'nao_autorizado' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return await despachar(autorizada);
});