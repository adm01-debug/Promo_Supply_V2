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
import { recordCronHeartbeat } from '../_shared/cronHealth.ts';

/**
 * Nome do batimento em `public.cron_heartbeats`: o jobname do pg_cron
 * (job 174 `eventos-despachante-1min`), que e como `cron_watchdog()` cruza o
 * batimento com o run (`j.jobname = h.job_name OR j.command ILIKE ...`).
 *
 * Para um job de 1 minuto a trava anti-corrida de 30 min do vigia desliga o
 * ramo de atraso; o que este batimento passa a dar e o ramo de ERRO: resposta
 * nao-2xx do despachante vira alerta HIGH em vez de sumir no `net._http_response`.
 */
const JOB_CRON = 'eventos-despachante-1min';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

// O cron do banco manda o `edge_invoke_service_key` do Vault, cujo valor nao
// aparece na env desta funcao. A RPC confere o token apenas contra
// `promo_eventos_cron` do Vault, em tempo de execucao e em tempo constante.
const conferirNoBanco = async (token: string): Promise<boolean> => {
  const { data, error } = await supabase.rpc('eventos_despachante_autorizado', { p_token: token });
  if (error) throw new Error(error.message);
  return data === true;
};

const portao = criarPortaoDoDespachante({
  segredoDoCron: Deno.env.get('PROMO_EVENTOS_CRON_SECRET'),
  conferirNoBanco,
});

// Segredo do destino: env var da edge ou, se o projeto nao puder gravar env,
// o Vault com o nome lower(segredo_env) (`eventos_segredo_destino`). Sem o
// ramo do Vault a funcao do kit ficava inalcancavel e o destino morria em
// `sem_segredo` sem ninguem ver — a fila voltava para pendente para sempre.
const segredoDe = async (nome: string): Promise<string | undefined> => {
  if (!nome.startsWith('PROMO_EVENTOS_')) return undefined;
  const daEnv = Deno.env.get(nome);
  if (daEnv) return daEnv;
  const { data, error } = await supabase.rpc('eventos_segredo_destino', { p_nome: nome });
  if (error) return undefined;
  return typeof data === 'string' && data.length > 0 ? data : undefined;
};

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
  // A conferencia no banco sempre existe nesta funcao; sem ela e sem segredo na
  // env nao haveria como provar quem chamou.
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
  const resposta = await despachar(autorizada);
  // `resposta.ok` nao consome o corpo: o Response segue intacto para o cron.
  await recordCronHeartbeat(
    supabase,
    JOB_CRON,
    resposta.ok ? undefined : `despacho respondeu HTTP ${resposta.status}`,
  );
  return resposta;
});