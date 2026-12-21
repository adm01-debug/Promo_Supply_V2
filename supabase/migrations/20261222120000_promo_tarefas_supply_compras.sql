-- E076 -- Promo Supply V2 adota o promo-tarefas (quadro Compras) e o kit de eventos
-- =============================================================================
-- RB-025 (adotar o promo-tarefas no Supply, quadro Compras) + RB-078 (regras R-16,
-- R-17 e R-22) + R-02 (comprovante ao fornecedor). Anexo TAREFAS-KANBAN-CALENDARIO.md
-- secao 3 (regras 2, 16, 17 e 22).
--
-- Por que (negocio): Compras e o setor que mais passa bastao por WhatsApp. Com o
-- quadro Compras, cotar e comprar, liberar o fabricado, enviar comprovante e
-- comunicar ocorrencia ao fornecedor passam a ter dono, prazo em horas uteis e
-- fechamento por evento. E o Supply era o unico sistema da jornada que nao
-- publicava nada: sem ele a Logistica nao sabe que a coleta foi liberada nem que
-- a compra saiu. O prazo para reclamar com fornecedor/gravadora vencia em silencio
-- e a Promo pagava a conta.
--
-- Regras do arquivo (regra 8 do Fluxo Git: DDL em producao -- PR aberta + dono):
--   * Reaplicavel: todo `create` e `if not exists`/`or replace`, todo `alter`
--     confere antes, os seeds usam `where not exists`. Rodar duas vezes nao
--     duplica quadro, coluna, regra, destino nem job.
--   * Nada aqui derruba o que ja existe: o kit de eventos v0.11.0 de producao e
--     atualizado in-place (mesmas tabelas, funcoes novas e a versao de 6
--     argumentos de eventos_publicar), e a integration_outbox legada do Estoki
--     continua exatamente como esta.
--   * O kit de eventos vai EMBUTIDO (nao usa pg_read_file: o agente do banco nao
--     le disco do servidor). O texto e a copia fiel de
--     supabase/promo-tarefas/promo_eventos_modelo.sql (promo-tarefas 0.19.28).
--   * Termina com um bloco DO que prova que os objetos existem; se algum faltar a
--     migration aborta em vez de deixar o motor meio instalado.
--
-- Desvios do texto do plano, todos com motivo (ver corpo da PR):
--   (a) o plano manda "eventos_destino_salvar + eventos_destino_ativar": essas
--       funcoes nao existem no kit; o cadastro de destino e INSERT/UPDATE em
--       evento_destinos, que e o que o kit entrega.
--   (b) a coluna de chave na outbox e `chave_unica` (nao `chave_negocio`).
--   (c) o status de tarefa cancelada e 'cancelled' (o check de tarefas nao aceita
--       'cancelada'). Vale para o aceite (h), que escreve 'cancelada'.
--   (d) nao existe tabela de gravadora no Supply: gravadora e fornecedor com
--       tipo='local' no mesmo cadastro, e e dai que o prazo sai.
--   (e) o destino Supply->Design NAO e cadastrado: o Promo Design V2 nao tem
--       edge de inbox de eventos nem o segredo PROMO_EVENTOS_DESIGN no Supply.
--       Publicar para um destino que nao existe seria evento morto. A regra
--       R-17 (os.fechada) fica armada e pronta para quando o Design publicar.
--   (f) `acesso_usuario.time_id` nao existe hoje: a tabela e copia do
--       promo-acessos (dono unico) e esta vazia em producao. Esta migration cria
--       a coluna e o de-para `tarefa_times_dp('compras' -> 'compras')`, mas o RLS
--       do kit continua lendo `acesso_usuario.departamento_id`
--       (tarefas_pode_ver_quadro, tarefas_pode): o quadro Compras so aparece
--       para quem tem departamento_id = 'compras'. Enquanto o DP nao popular
--       acesso_usuario, o quadro fica visivel so por service_role.
--       A tabela `comprovantes_enviados` citada em rascunho NAO existe em
--       producao nem em nenhum sistema do ecossistema: quem guarda o envio do
--       comprovante e `comprovantes_fornecedor` (envio_status, enviado_em,
--       enviado_por, envio_canal), que e a tabela da R-02.
--   (g) `regras_tarefa.prazo_dias_uteis` (dias uteis ate o fim do expediente)
--       nasce para a R-17 ("mesmo dia util"): `tarefas.prazo` e timestamptz e o
--       motor so calcula prazo por SLA em horas uteis. O gatilho
--       `supply_tarefa_prazo_dias_uteis` (BEFORE INSERT em tarefas) preenche o
--       prazo quando a regra tem prazo_dias_uteis e o INSERT nao trouxe prazo.
--       A R-22 continua com SLA de 4 h uteis; a varredura encolhe o prazo para
--       a data-limite da reclamacao quando ele passa dela.
--   (h) `pagamento.estornado` NAO existe no kit de eventos (nao ha contrato nem
--       produtor): o aceite (h) da E076 (cancelar a tarefa do comprovante no
--       estorno) nao pode ser implementado sem inventar contrato. Fica registrado
--       como bloqueio do plano; a R-02 fecha a tarefa por evento de conclusao
--       quando o envio do comprovante for confirmado (secao 7).
--   (i) R-22 (comunicar a OCF) dispara quando `situacao_prazo` e 'no_prazo' OU
--       quando nao ha prazo cadastrado (vazio): a comunicacao e obrigatoria e
--       so deixa de gerar tarefa quando o prazo de reclamar ja venceu
--       (situacao_prazo='prazo_vencido'), que e o aceite (g).
--   (j) `pedido.criado` e `os.fechada` nao tem produtor no Supply: vem do
--       Champions e do Design pelo encanamento de eventos. As regras R-16 e R-17
--       ficam armadas; o evento precisa ser publicado pelos donos.
--   (k) `compra.emitida` continua saindo pela integration_outbox legada (Estoki)
--       e agora TAMBEM sai pelo barramento (eventos_publicar, chave 'compra:{oc}').
--       Dupla entrega e segura: o receptor do Estoki
--       (lote_previsto_de_compra_emitida) usa advisory lock por OC e
--       ON CONFLICT DO NOTHING.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Pre-requisitos do dono: o modelo de tarefas e o kit de eventos ja aplicados
-- -----------------------------------------------------------------------------
do $do$
begin
  if to_regclass('public.tarefas') is null or to_regclass('public.regras_tarefa') is null then
    raise exception 'ERRO modelo_de_tarefas_ausente: aplique 20261221100000_promo_tarefas_modelo.sql antes.'
      using errcode = 'P0001';
  end if;
  if to_regprocedure('public.tarefas_processar_evento(uuid,text,text,jsonb)') is null then
    raise exception 'ERRO tarefas_processar_evento_ausente: o modelo de tarefas nao esta completo.'
      using errcode = 'P0001';
  end if;
  if to_regclass('public.outbox') is null or to_regclass('public.evento_destinos') is null then
    raise exception 'ERRO kit_de_eventos_ausente: aplique 20261211160000_promo_eventos.sql antes.'
      using errcode = 'P0001';
  end if;
  if to_regclass('public.acesso_usuario') is null then
    raise exception 'ERRO acesso_usuario_ausente: aplique a copia de sql/promo_acessos_modelo.sql antes (E072/E074).'
      using errcode = 'P0001';
  end if;
  if to_regprocedure('public.tarefas_prazo_horas_uteis(timestamptz,numeric)') is null
     or to_regprocedure('public.tarefas_somar_dias_uteis(date,integer,date[])') is null then
    raise exception 'ERRO motor_de_calendario_ausente: o calendario de horas uteis do modelo nao esta instalado.'
      using errcode = 'P0001';
  end if;
  if to_regclass('public.pedido_ocorrencias') is null or to_regclass('public.fornecedores') is null
     or to_regclass('public.pedidos') is null then
    raise exception 'ERRO tabelas_do_supply_ausentes: pedidos/fornecedores/pedido_ocorrencias nao encontrados.'
      using errcode = 'P0001';
  end if;
end
$do$;

-- -----------------------------------------------------------------------------
-- 1. Kit de eventos do dono (promo-tarefas 0.19.28), copiado integralmente
-- -----------------------------------------------------------------------------
-- O kit e o mesmo arquivo que o Finance e o DP ja aplicaram: uma copia so evita
-- que cada sistema invente o seu. O que muda em relacao ao v0.11.0 desta base:
--   * evento_publicacao_falha ganha versao/dados/ids/republicado_em (E016): a
--     tentativa guardava so tipo e chave, e o fato ia embora;
--   * eventos_publicar de 6 argumentos (versao); a de 5 sai antes, senao toda
--     chamada de 5 argumentos fica ambigua;
--   * eventos_republicar_sem_destino, eventos_cron_valido, eventos_segredo_destino.
-- Quem publica (publicar_compra_emitida abaixo) passa a usar a janela de versao.

-- =============================================================================
-- promo-tarefas — kit de EVENTOS, migration-MODELO (RB-004 · Parte 7 §3)
--
-- Fila de saída (outbox) + entrega assinada por destino + caixa de entrada (inbox),
-- a partir do que já funciona: Champions `webhook_outbox` (claim com SKIP LOCKED,
-- backoff exponencial, dead após N tentativas), Supply `process-outbox` (lease para
-- execução sobreposta do cron) e Design `dequeue_integration_events` (fila por destino).
--
-- Legado ensina (N1 resumo item 2): 21 chamadas Bitrix → n8n sem credencial e os
-- webhooks de pagamento do n8n sem senha. Aqui TODA entrega sai assinada (HMAC) e
-- todo recebedor recusa evento sem assinatura válida.
--
-- Cada sistema copia este arquivo para `supabase/migrations/<versão>_promo_eventos.sql`
-- na PR de adoção. Não é aplicado daqui: este repositório não tem banco.
--
-- Envelope único (o que vai no corpo do POST):
--   { "evento_id": uuid, "tipo": "pagamento.solicitado", "versao": 1,
--     "origem": "supply", "ocorrido_em": iso,
--     "ids": { "supply_pedido_compra_id": "...", "champions_pedido_id": "..." },  -- Parte 2.5
--     "dados": { ... } }
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Destinos (quem assina quais tipos). O SEGREDO nunca fica no banco: só o
--    NOME da variável de ambiente da edge que guarda o segredo daquele destino.
-- -----------------------------------------------------------------------------
create table if not exists public.evento_destinos (
  nome          text primary key,                     -- ex.: 'finance.tarefas'
  url           text not null check (url ~ '^https?://'),
  tipos         text[] not null default '{}',         -- tipos assinados; '*' = todos
  -- só variáveis com o prefixo do kit (a edge recusa ler qualquer outra)
  segredo_env   text not null check (segredo_env ~ '^PROMO_EVENTOS_[A-Z0-9_]+$'),
  -- NOME da chave dentro daquele segredo. O segredo pode guardar várias
  -- ({"ativa":"...","proxima":"..."}): o destino confere com todas e o
  -- despachante assina com esta. Rotação = trocar o nome aqui, sem apagão.
  nome_chave    text not null default 'ativa' check (nome_chave ~ '^[a-z][a-z0-9_]*$'),
  ativo         boolean not null default true,
  max_tentativas int not null default 7 check (max_tentativas between 1 and 20),
  criado_em     timestamptz not null default now()
);
-- Reaplicação em banco que já tinha a tabela (o create acima não mexe nela).
alter table public.evento_destinos add column if not exists nome_chave text not null default 'ativa';
-- E016: 7 tentativas (1, 2, 4, 8, 16, 32 min) e a 7a falha mata a entrega. Linha
-- que ja existe mantem o valor dela: so o padrao de destino novo muda.
alter table public.evento_destinos alter column max_tentativas set default 7;

-- -----------------------------------------------------------------------------
-- 2. Outbox: o evento nasce na MESMA transação do fato (um INSERT, barato).
-- -----------------------------------------------------------------------------
create table if not exists public.outbox (
  evento_id    uuid primary key default gen_random_uuid(),
  tipo         text not null check (tipo ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  versao       int not null default 1,
  origem       text not null,
  ocorrido_em  timestamptz not null default now(),
  ids          jsonb not null default '{}'::jsonb check (jsonb_typeof(ids) = 'object'),
  dados        jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object'),
  -- Idempotência na ORIGEM (E015): a chave de NEGÓCIO do fato, OBRIGATÓRIA. O mesmo
  -- fato publicado 2× (gatilho que roda de novo, botão clicado 2×) vira um evento
  -- só; ciclo, remessa e tentativa de pagamento sempre geram chave NOVA, senão a
  -- idempotência apaga fato novo (arte reprovada que volta, pedido em 3 remessas,
  -- pagamento estornado e refeito). Formatos por tipo: campo `chave_negocio` de
  -- contratos/registro.json e edge/_shared/promo-tarefas/chaveNegocio.ts
  --   venda:{id} | os:{id}:v{ciclo} | pedido:{id}:remessa:{remessa_id}
  --   compra:{oc}:parcela:{k}:pagamento:{pagamento_id}
  chave_unica  text not null
);
create index if not exists outbox_tipo_idx on public.outbox (tipo, ocorrido_em);
-- Única por TIPO, não global: dois tipos podem usar a mesma chave sem se atropelar
-- (e 'venda:4471' do Champions não colide com 'venda:4471' de outro domínio).
-- Reaplicação em banco que já tinha a tabela com o unique global:
alter table public.outbox drop constraint if exists outbox_chave_unica_key;
create unique index if not exists outbox_tipo_chave_idx
  on public.outbox (tipo, chave_unica) where chave_unica is not null;
-- `set not null` só onde não há linha antiga sem chave: assim a reaplicação não
-- quebra num banco com histórico (lá a chave segue opcional até o backfill).
do $$ begin
  if not exists (select 1 from public.outbox where chave_unica is null) then
    alter table public.outbox alter column chave_unica set not null;
  end if;
end $$;

-- Uma linha por (evento, destino): um destino fora do ar não segura os outros.
create table if not exists public.outbox_entregas (
  evento_id            uuid not null references public.outbox(evento_id),
  destino              text not null references public.evento_destinos(nome),
  -- 'pendente' nunca saiu | 'enviando' reservada | 'erro' falhou e espera a vez
  -- | 'entregue' | 'morto' acabaram as tentativas (fila morta, so sai por RPC)
  status               text not null default 'pendente'
                       check (status in ('pendente', 'enviando', 'erro', 'entregue', 'morto')),
  tentativas           int not null default 0,
  proxima_tentativa_em timestamptz not null default now(),
  reservado_em         timestamptz,
  ultimo_erro          text,
  entregue_em          timestamptz,
  primary key (evento_id, destino)
);
-- Reaplicação: a trava de status antiga não conhecia 'erro'.
do $$ begin
  if exists (select 1 from pg_constraint
              where conrelid = 'public.outbox_entregas'::regclass
                and conname = 'outbox_entregas_status_check'
                and pg_get_constraintdef(oid) not like '%''erro''%') then
    alter table public.outbox_entregas drop constraint outbox_entregas_status_check;
    alter table public.outbox_entregas add constraint outbox_entregas_status_check
      check (status in ('pendente', 'enviando', 'erro', 'entregue', 'morto'));
  end if;
end $$;
-- O índice da vez passa a cobrir 'erro' (o `if not exists` não corrige o antigo).
drop index if exists public.outbox_entregas_vez_idx;
create index if not exists outbox_entregas_vez_idx on public.outbox_entregas (proxima_tentativa_em)
  where status in ('pendente', 'enviando', 'erro');
-- A chave primária começa por evento_id; destino precisa do próprio índice (0.19.14).
create index if not exists outbox_entregas_destino_idx on public.outbox_entregas (destino);

-- -----------------------------------------------------------------------------
-- 3. Inbox genérica do recebedor (o inbox de tarefas tem a sua: tarefa_inbox).
--    Cada sistema liga o que fazer com cada tipo por gatilho nesta tabela.
-- -----------------------------------------------------------------------------
create table if not exists public.evento_inbox (
  evento_id    uuid primary key,                      -- trava contra duplicata
  tipo         text not null,
  origem       text,
  ocorrido_em  timestamptz,
  ids          jsonb not null default '{}'::jsonb,
  dados        jsonb not null default '{}'::jsonb,
  recebido_em  timestamptz not null default now(),
  processado_em timestamptz
);
create index if not exists evento_inbox_tipo_idx on public.evento_inbox (tipo, recebido_em);

-- -----------------------------------------------------------------------------
-- 3.1 Publicação que não virou entrega (E016). Publicar um tipo que NENHUM
--     destino ativo assina era indistinguível de sucesso: 1 linha na outbox, 0
--     entregas, erro nenhum, e o evento ficava lá para sempre. Agora a tentativa
--     fica registrada aqui e a view evento_fila_saude a mostra.
-- -----------------------------------------------------------------------------
create table if not exists public.evento_publicacao_falha (
  id             bigserial primary key,
  evento_id      uuid,                                -- null: nem chegou à outbox
  tipo           text not null,
  chave_negocio  text,
  origem         text,
  motivo         text not null,                       -- 'sem_destino'
  criado_em      timestamptz not null default now()
);
create index if not exists evento_publicacao_falha_vez_idx
  on public.evento_publicacao_falha (criado_em desc);
-- 0.19.1: a tentativa guardava só tipo e chave; o FATO (dados e ids) ia embora, e
-- quem publicou antes de o destino existir não tinha como reenviar. Agora o
-- conteúdo fica junto e eventos_republicar_sem_destino() o devolve para a fila
-- quando o destino passa a existir. Linhas anteriores a esta versão ficam com
-- `dados` nulo: continuam contadas, mas não há o que republicar.
alter table public.evento_publicacao_falha
  add column if not exists versao         int,
  add column if not exists dados          jsonb,
  add column if not exists ids            jsonb,
  add column if not exists republicado_em timestamptz;
create index if not exists evento_publicacao_falha_aberta_idx
  on public.evento_publicacao_falha (tipo, id) where republicado_em is null;

-- -----------------------------------------------------------------------------
-- 4. Funções
-- -----------------------------------------------------------------------------
-- Publicar: chamada pelos gatilhos/funções do sistema de origem. Devolve o
-- evento_id (o existente, se a chave_unica já foi publicada).
--
-- p_versao (0.15.0): versao do CONTRATO do evento (contratos/registro.json), que
-- vai em outbox.versao e no envelope. Padrao 1, entao quem ja chama com 5
-- argumentos (posicionais ou nomeados) segue igual. A assinatura antiga de 5
-- argumentos sai antes do create: com as duas no banco, toda chamada de 5
-- argumentos ficaria ambigua. Reaplicavel: na 2a vez o drop nao acha nada.
drop function if exists public.eventos_publicar(text, text, jsonb, jsonb, text);
create or replace function public.eventos_publicar(
  p_tipo text,
  p_origem text,
  p_dados jsonb default '{}'::jsonb,
  p_ids jsonb default '{}'::jsonb,
  p_chave_unica text default null,
  p_versao int default 1
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_chave text := nullif(btrim(coalesce(p_chave_unica, '')), '');
begin
  -- Sem chave de negócio não há idempotência: publicar assim é o caminho do
  -- pagamento em dobro. Recusar é mais barato que descobrir depois.
  if v_chave is null then
    raise exception 'chave_negocio_obrigatoria: %', p_tipo using errcode = '22023';
  end if;
  if p_versao is null or p_versao < 1 then
    raise exception 'versao_invalida: % v%', p_tipo, p_versao using errcode = '22023';
  end if;

  -- Sem destino ativo que assine o tipo não há o que entregar: registrar a
  -- tentativa e sair SEM gravar na outbox (era aqui que o evento se perdia em
  -- silêncio). Devolve null; o motivo fica em evento_publicacao_falha e aparece
  -- na coluna `sem_destino` de evento_fila_saude.
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo, versao, dados, ids)
    values (p_tipo, v_chave, p_origem, 'sem_destino', p_versao,
            coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb));
    raise warning 'sem_destino_ativo: %', p_tipo;
    return null;
  end if;

  insert into public.outbox (tipo, versao, origem, dados, ids, chave_unica)
  values (p_tipo, p_versao, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave)
  on conflict (tipo, chave_unica) where chave_unica is not null do nothing
  returning evento_id into v_id;

  if v_id is null then
    select o.evento_id into v_id from public.outbox o
      where o.tipo = p_tipo and o.chave_unica = v_chave;
    return v_id;                                       -- já publicado: nada novo a entregar
  end if;

  insert into public.outbox_entregas (evento_id, destino)
  select v_id, d.nome
    from public.evento_destinos d
   where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos));
  return v_id;
end;
$$;
revoke all on function public.eventos_publicar(text, text, jsonb, jsonb, text, int) from public, anon, authenticated;
grant execute on function public.eventos_publicar(text, text, jsonb, jsonb, text, int) to service_role;

-- Reservar um lote para o despachante. SKIP LOCKED: dois despachantes ao mesmo
-- tempo nunca pegam a mesma entrega; reserva parada há 5 min (despachante caiu)
-- volta para a fila.
create or replace function public.eventos_reservar_lote(p_limite int default 25)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  with vez as (
    select e.evento_id, e.destino
      from public.outbox_entregas e
      join public.evento_destinos d on d.nome = e.destino and d.ativo
     where (e.status in ('pendente', 'erro') and e.proxima_tentativa_em <= now())
        or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')
     order by e.proxima_tentativa_em
     limit greatest(coalesce(p_limite, 25), 1)
       for update of e skip locked
  ), reservadas as (
    update public.outbox_entregas e
       set status = 'enviando', tentativas = e.tentativas + 1, reservado_em = now()
      from vez
     where e.evento_id = vez.evento_id and e.destino = vez.destino
    returning e.evento_id, e.destino, e.tentativas
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'evento_id', r.evento_id,
           'destino', r.destino,
           'tentativas', r.tentativas,
           'url', d.url,
           'segredo_env', d.segredo_env,
           'nome_chave', d.nome_chave,
           'envelope', jsonb_build_object(
             'evento_id', o.evento_id, 'tipo', o.tipo, 'versao', o.versao, 'origem', o.origem,
             'ocorrido_em', o.ocorrido_em, 'ids', o.ids, 'dados', o.dados)
         ) order by o.ocorrido_em), '[]'::jsonb)
    into v
    from reservadas r
    join public.outbox o on o.evento_id = r.evento_id
    join public.evento_destinos d on d.nome = r.destino;
  return v;
end;
$$;
revoke all on function public.eventos_reservar_lote(int) from public, anon, authenticated;
grant execute on function public.eventos_reservar_lote(int) to service_role;

-- Desfecho de uma entrega: 'entregue'; 'erro' com espera crescente de 1, 2, 4, 8,
-- 16 e 32 min (teto 32); ou 'morto' quando acabam as tentativas do destino (7 por
-- padrão, ou seja a 7ª falha mata). Linha morta só volta por eventos_reenfileirar.
-- `p_erro` guarda o corpo da resposta do destino, truncado: sem ele o motivo da
-- fila parada ficava só no log da edge, que ninguém lê.
create or replace function public.eventos_finalizar(
  p_evento_id uuid,
  p_destino text,
  p_ok boolean,
  p_erro text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  update public.outbox_entregas e
     set status = case when p_ok then 'entregue'
                       when e.tentativas >= d.max_tentativas then 'morto'
                       else 'erro' end,
         entregue_em = case when p_ok then now() else e.entregue_em end,
         ultimo_erro = case when p_ok then null else left(coalesce(p_erro, 'desconhecido'), 1000) end,
         proxima_tentativa_em = case when p_ok or e.tentativas >= d.max_tentativas then e.proxima_tentativa_em
                                     else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,
         reservado_em = null
    from public.evento_destinos d
   where d.nome = e.destino and e.evento_id = p_evento_id and e.destino = p_destino
     and e.status = 'enviando'                         -- só quem reservou finaliza
  returning e.status into v_status;
  return v_status;                                     -- null = não estava reservada
end;
$$;
revoke all on function public.eventos_finalizar(uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function public.eventos_finalizar(uuid, text, boolean, text) to service_role;

-- Receber (edge `eventos-inbox`, depois de conferir a assinatura): true = novo,
-- false = repetido (responde 200 e não faz nada).
create or replace function public.eventos_receber(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_ocorrido_em timestamptz,
  p_ids jsonb,
  p_dados jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  values (p_evento_id, p_tipo, p_origem, p_ocorrido_em, coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb))
  on conflict (evento_id) do nothing;
  return found;
end;
$$;
revoke all on function public.eventos_receber(uuid, text, text, timestamptz, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.eventos_receber(uuid, text, text, timestamptz, jsonb, jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- 4.1 Caminho de volta (E016). Fila morta sem caminho de volta é dado perdido:
--     estes três RPCs são o que o operador chama, sem UPDATE à mão em produção.
-- -----------------------------------------------------------------------------
-- Linha morta (ou com erro) volta para a fila com as tentativas zeradas. Sem
-- p_destino, vale para todos os destinos daquele evento. Devolve quantas voltaram.
create or replace function public.eventos_reenfileirar(
  p_evento_id uuid,
  p_destino text default null
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  update public.outbox_entregas e
     set status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = null
   where e.evento_id = p_evento_id
     and (p_destino is null or e.destino = p_destino)
     and e.status in ('erro', 'morto');
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.eventos_reenfileirar(uuid, text) from public, anon, authenticated;
grant execute on function public.eventos_reenfileirar(uuid, text) to service_role;

-- Evento já recebido volta a ser processado pelo gatilho da inbox (correção de
-- regra, bug no processador). Não re-recebe nada: só limpa o processado_em.
create or replace function public.eventos_reprocessar_entrada(p_evento_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.evento_inbox i set processado_em = null
   where i.evento_id = p_evento_id and i.processado_em is not null;
  return found;
end;
$$;
revoke all on function public.eventos_reprocessar_entrada(uuid) from public, anon, authenticated;
grant execute on function public.eventos_reprocessar_entrada(uuid) to service_role;

-- Banco do destino restaurado de um dump perde o que já havia recebido, e para a
-- origem aquelas entregas estão 'entregue': nada reenvia. Este RPC devolve para a
-- fila as entregas de uma JANELA de tempo. O destino não duplica nada: a inbox de
-- lá deduplica por evento_id. Passo escrito em infra/bancos.md.
create or replace function public.eventos_reenviar_janela(
  p_destino text,
  p_de timestamptz,
  p_ate timestamptz
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  if p_destino is null or p_de is null or p_ate is null or p_de > p_ate then
    raise exception 'janela_invalida' using errcode = '22023';
  end if;
  update public.outbox_entregas e
     set status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = null,
         entregue_em = null,
         ultimo_erro = 'reenvio_janela'
   where e.destino = p_destino
     and e.status = 'entregue'
     and e.entregue_em >= p_de and e.entregue_em <= p_ate;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.eventos_reenviar_janela(text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.eventos_reenviar_janela(text, timestamptz, timestamptz) to service_role;

-- Publicação que ficou sem destino (seção 3.1) volta para a fila quando o destino
-- passa a existir: sistema novo entrando, destino reativado, tipo acrescentado à
-- assinatura. Republica pelo mesmo eventos_publicar, então a chave de negócio
-- continua valendo: a mesma tentativa registrada duas vezes vira UM evento. Só
-- pega o que já tem destino ativo; o resto fica esperando. Devolve quantos
-- registros foram resolvidos. p_tipo nulo = todos os tipos.
create or replace function public.eventos_republicar_sem_destino(
  p_tipo text default null,
  p_limite int default 500
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_id uuid;
  v_n int := 0;
begin
  if p_limite is null or p_limite < 1 then
    raise exception 'limite_invalido' using errcode = '22023';
  end if;
  for r in
    select f.id, f.tipo, f.origem, f.dados, f.ids, f.chave_negocio, f.versao
      from public.evento_publicacao_falha f
     where f.motivo = 'sem_destino'
       and f.republicado_em is null
       and f.dados is not null
       and (p_tipo is null or f.tipo = p_tipo)
       and exists (select 1 from public.evento_destinos d
                    where d.ativo and (f.tipo = any (d.tipos) or '*' = any (d.tipos)))
     order by f.id
     limit p_limite
       for update of f skip locked
  loop
    v_id := public.eventos_publicar(r.tipo, r.origem, r.dados, r.ids, r.chave_negocio, coalesce(r.versao, 1));
    if v_id is not null then
      update public.evento_publicacao_falha
         set republicado_em = now(), evento_id = v_id
       where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.eventos_republicar_sem_destino(text, int) from public, anon, authenticated;
grant execute on function public.eventos_republicar_sem_destino(text, int) to service_role;

-- -----------------------------------------------------------------------------
-- 4.1b Segredo do cron do despachante conferido no Vault. O job do pg_cron manda
--      o valor de `promo_eventos_cron_secret` em `x-cron-secret`; a edge pergunta
--      aqui se vale. O segredo fica num lugar só (sem cópia em env var da edge
--      para sair de sincronia) e o valor nunca sai do banco: só o booleano.
--      Sem o Vault (ou sem o segredo), devolve false — a edge cai na env var.
-- -----------------------------------------------------------------------------
create or replace function public.eventos_cron_valido(p_token text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_token is null or length(p_token) < 32 or to_regclass('vault.decrypted_secrets') is null then
    return false;
  end if;
  return exists (
    select 1 from vault.decrypted_secrets s
     where s.name = 'promo_eventos_cron_secret' and s.decrypted_secret = p_token
  );
end;
$$;
revoke all on function public.eventos_cron_valido(text) from public, anon, authenticated;
grant execute on function public.eventos_cron_valido(text) to service_role;

-- -----------------------------------------------------------------------------
-- 4.1c Segredo de destino lido do Vault. Para o projeto que não consegue gravar
--      env var na edge: o segredo do destino fica no Vault com o nome
--      lower(segredo_env) (ex.: PROMO_EVENTOS_HMAC_CHAMPIONS ->
--      promo_eventos_hmac_champions). Só devolve segredo de um nome que algum
--      destino de fato usa, e só para service_role (a própria edge).
-- -----------------------------------------------------------------------------
create or replace function public.eventos_segredo_destino(p_nome text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  if p_nome is null or p_nome !~ '^PROMO_EVENTOS_[A-Z0-9_]+$'
     or to_regclass('vault.decrypted_secrets') is null
     or not exists (select 1 from public.evento_destinos d where d.segredo_env = p_nome) then
    return null;
  end if;
  select s.decrypted_secret into v
    from vault.decrypted_secrets s
   where s.name = lower(p_nome)
   limit 1;
  return v;
end;
$$;
revoke all on function public.eventos_segredo_destino(text) from public, anon, authenticated;
grant execute on function public.eventos_segredo_destino(text) to service_role;

-- -----------------------------------------------------------------------------
-- 4.2 Saúde da fila (E016): uma linha por destino. `sem_destino` é o total de
--     publicações que não tinham destino ativo e ainda não foram republicadas
--     (eventos_republicar_sem_destino) — essas não têm destino por
--     definição, então o número repete em todas as linhas de propósito.
--     `idade_minutos` é a idade da mensagem mais velha ainda por entregar.
-- -----------------------------------------------------------------------------
create or replace view public.evento_fila_saude as
select d.nome                                                           as destino,
       d.ativo,
       count(*) filter (where e.status = 'pendente')                    as pendentes,
       count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro,
       count(*) filter (where e.status = 'morto')                       as mortos,
       (select count(*) from public.evento_publicacao_falha f where f.motivo = 'sem_destino' and f.republicado_em is null) as sem_destino,
       coalesce(round(extract(epoch from (now() - min(o.ocorrido_em)
         filter (where e.status in ('pendente', 'erro', 'enviando')))) / 60.0, 2), 0) as idade_minutos
  from public.evento_destinos d
  left join public.outbox_entregas e on e.destino = d.nome
  left join public.outbox o on o.evento_id = e.evento_id
 group by d.nome, d.ativo;
revoke all on public.evento_fila_saude from public, anon, authenticated;
grant select on public.evento_fila_saude to service_role;

-- -----------------------------------------------------------------------------
-- 5. GRANT + RLS + policy: só service_role (edges e gatilhos). O app não lê nem
--    escreve a fila; painel de saúde da fila, se vier, entra com o promo-acessos.
-- -----------------------------------------------------------------------------
alter table public.evento_destinos enable row level security;
alter table public.outbox          enable row level security;
alter table public.outbox_entregas enable row level security;
alter table public.evento_inbox    enable row level security;
alter table public.evento_publicacao_falha enable row level security;
revoke all on public.evento_destinos, public.outbox, public.outbox_entregas, public.evento_inbox,
  public.evento_publicacao_falha from anon, authenticated;
revoke all on sequence public.evento_publicacao_falha_id_seq from anon, authenticated;
grant all on public.evento_destinos, public.outbox, public.outbox_entregas, public.evento_inbox,
  public.evento_publicacao_falha to service_role;
grant usage on sequence public.evento_publicacao_falha_id_seq to service_role;
-- Sem policy para anon/authenticated = nenhuma linha (deny por padrão); service_role ignora RLS.


-- -----------------------------------------------------------------------------
-- 2. acesso_usuario ganha time_id; o DP de Compras aponta para o time Compras
-- -----------------------------------------------------------------------------
alter table public.acesso_usuario add column if not exists time_id text;
comment on column public.acesso_usuario.time_id is
  'Time do colaborador no promo-acessos (dono unico da tabela). Copia local para o de-para tarefa_times_dp; o RLS do promo-tarefas continua lendo departamento_id.';
create index if not exists acesso_usuario_time_id_idx on public.acesso_usuario (time_id) where time_id is not null;

insert into public.tarefa_times_dp (dp_departamento, time_id)
values ('compras', 'compras')
on conflict (dp_departamento) do update set time_id = excluded.time_id;

-- -----------------------------------------------------------------------------
-- 3. Prazo para reclamar com fornecedor/gravadora (LTP e SPOT)
-- -----------------------------------------------------------------------------
-- Negocio (E076): LTP = 30 dias CORRIDOS contados da retirada; SPOT = 7 dias
-- UTEIS contados do recebimento. Sem o prazo, a reclamacao vence em silencio e a
-- Promo paga a conta. Gravadora e fornecedor com tipo='local' (desvio d).
alter table public.fornecedores add column if not exists prazo_reclamacao_dias integer;
alter table public.fornecedores add column if not exists marco_inicial text;
alter table public.fornecedores add column if not exists prazo_em_dias_uteis boolean;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'fornecedores_prazo_reclamacao_dias_check') then
    alter table public.fornecedores
      add constraint fornecedores_prazo_reclamacao_dias_check
      check (prazo_reclamacao_dias is null or prazo_reclamacao_dias >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fornecedores_marco_inicial_check') then
    alter table public.fornecedores
      add constraint fornecedores_marco_inicial_check
      check (marco_inicial is null or marco_inicial in ('retirada', 'entrega', 'nf'));
  end if;
end
$do$;

comment on column public.fornecedores.prazo_reclamacao_dias is
  'Dias para reclamar de ocorrencia de fornecimento. LTP: 30; SPOT: 7. Nulo = prazo nao cadastrado (R-22 ainda comunica a OCF).';
comment on column public.fornecedores.marco_inicial is
  'Fato que inicia a contagem: retirada, entrega ou nf.';
comment on column public.fornecedores.prazo_em_dias_uteis is
  'true = conta em dias uteis (SPOT: 7 uteis do recebimento); false/null = dias corridos (LTP: 30 da retirada).';

-- data_limite e situacao_prazo do prazo de reclamacao de um fornecedor.
-- Sem cadastro de prazo devolve zero linhas (data_limite nula). A conta em dias
-- uteis usa o calendario puro do kit (sem espelho de feriados, como no aceite g).
create or replace function public.prazo_reclamacao(
  p_fornecedor_id uuid,
  p_data_marco date,
  p_data_ocorrencia date
)
returns table (data_limite date, situacao_prazo text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_dias   integer;
  v_uteis  boolean;
  v_limite date;
  v_situacao text;
begin
  if p_fornecedor_id is null or p_data_marco is null then
    return;
  end if;
  select f.prazo_reclamacao_dias, coalesce(f.prazo_em_dias_uteis, false)
    into v_dias, v_uteis
    from public.fornecedores f
   where f.id = p_fornecedor_id;
  if v_dias is null then
    return;
  end if;
  if v_uteis then
    v_limite := public.tarefas_somar_dias_uteis(p_data_marco, v_dias, null::date[]);
  else
    v_limite := p_data_marco + v_dias;
  end if;
  if p_data_ocorrencia is not null then
    v_situacao := case when p_data_ocorrencia <= v_limite then 'no_prazo' else 'prazo_vencido' end;
  end if;
  return query select v_limite, v_situacao;
end;
$$;
revoke all on function public.prazo_reclamacao(uuid,date,date) from public, anon;
grant execute on function public.prazo_reclamacao(uuid,date,date) to authenticated, service_role;
comment on function public.prazo_reclamacao(uuid,date,date) is
  'Prazo para reclamar: data_limite e situacao_prazo (no_prazo | prazo_vencido). Zero linhas quando o fornecedor nao tem prazo cadastrado.';


-- -----------------------------------------------------------------------------
-- 4. pedido_ocorrencias ganha o prazo de reclamacao e o responsavel pelo custo
-- -----------------------------------------------------------------------------
alter table public.pedido_ocorrencias add column if not exists situacao_prazo text;
alter table public.pedido_ocorrencias add column if not exists data_limite_reclamacao date;
alter table public.pedido_ocorrencias add column if not exists responsavel_custo text;

do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedido_ocorrencias_situacao_prazo_check') then
    alter table public.pedido_ocorrencias
      add constraint pedido_ocorrencias_situacao_prazo_check
      check (situacao_prazo is null or situacao_prazo in ('no_prazo', 'prazo_vencido'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pedido_ocorrencias_responsavel_custo_check') then
    alter table public.pedido_ocorrencias
      add constraint pedido_ocorrencias_responsavel_custo_check
      check (responsavel_custo is null or responsavel_custo in ('promo', 'fornecedor', 'transportadora', 'cliente'));
  end if;
end
$do$;

comment on column public.pedido_ocorrencias.situacao_prazo is
  'no_prazo = a ocorrencia foi aberta dentro do prazo de reclamar do fornecedor; prazo_vencido = depois da data-limite (R-22 nao gera tarefa).';
comment on column public.pedido_ocorrencias.data_limite_reclamacao is
  'Ultimo dia para reclamar com o fornecedor (prazo_reclamacao: LTP 30 corridos da retirada; SPOT 7 uteis do recebimento).';
comment on column public.pedido_ocorrencias.responsavel_custo is
  'Quem paga a ocorrencia quando houver acordo: promo, fornecedor, transportadora ou cliente. Nulo = ainda em discussao.';

-- -----------------------------------------------------------------------------
-- 5. A ponte: evento recebido -> motor de tarefas do dono (promo-tarefas)
-- -----------------------------------------------------------------------------
-- Toda tarefa do Supply nasce por aqui. O motor (tarefas_processar_evento) e do
-- dono e nao se altera; esta ponte apenas traduz o payload do evento para os
-- campos que as regras de Compras usam:
--   * colunas uuid (ref_id, pedido_id, item_id, os_id, compra_id) so passam se
--     forem uuid de verdade -- o motor faz cast direto e um texto qualquer
--     derrubaria o INSERT;
--   * oc (numero da OC), fornecedor, comprador (colaborador via acesso_usuario)
--     e item em texto legivel para os titulos;
--   * situacao_prazo/data_limite_reclamacao da ocorrencia (R-22);
--   * ref_tipo/ref_id para a tarefa abrir a ocorrencia certa.
create or replace function public.supply_processar_evento_tarefas(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_dados jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_dados jsonb := coalesce(p_dados, '{}'::jsonb);
  v_cols jsonb := '{}'::jsonb;
  v_chave text;
  v_valor text;
  v_pedido_id uuid;
  v_ped record;
  v_ped_achado boolean := false;
  v_comprador uuid;
  v_ocorrencia_rec record;
  v_ocorrencia uuid;
  v_item jsonb;
  v_item_texto text;
  v_oc text;
begin
  if p_evento_id is null or nullif(btrim(coalesce(p_tipo, '')), '') is null then
    return jsonb_build_object('erro', 'evento_sem_identidade');
  end if;

  -- 1. Colunas uuid da tarefa: so passa o que e uuid de verdade.
  foreach v_chave in array array['ref_id', 'pedido_id', 'item_id', 'os_id', 'compra_id'] loop
    v_valor := lower(btrim(coalesce(v_dados ->> v_chave, '')));
    if v_valor ~ c_uuid then
      v_cols := v_cols || jsonb_build_object(v_chave, v_valor);
    end if;
    v_dados := v_dados - v_chave;
  end loop;
  v_dados := v_dados || v_cols;

  -- 2. Pedido/OC: numero legivel (oc), fornecedor e comprador da OC.
  v_oc := nullif(btrim(coalesce(v_dados ->> 'supply_pedido_compra_id', '')), '');
  if v_oc is null then
    v_oc := coalesce(nullif(btrim(coalesce(v_dados ->> 'compra_id', '')), ''),
                     nullif(btrim(coalesce(v_dados ->> 'pedido_id', '')), ''));
  end if;
  if coalesce(v_oc, '') ~ c_uuid then
    v_pedido_id := lower(v_oc)::uuid;
    select p.id, p.numero, p.fornecedor_id, p.comprador_id, f.razao_social, f.tipo
      into v_ped
      from public.pedidos p
      left join public.fornecedores f on f.id = p.fornecedor_id
     where p.id = v_pedido_id;
    v_ped_achado := found;
    if v_ped_achado then
      v_dados := v_dados || jsonb_build_object('pedido_id', v_ped.id, 'compra_id', v_ped.id);
      if nullif(btrim(coalesce(v_dados ->> 'oc', '')), '') is null then
        v_dados := v_dados || jsonb_build_object('oc', coalesce(nullif(btrim(v_ped.numero), ''), v_ped.id::text));
      end if;
      if v_ped.fornecedor_id is not null then
        v_dados := v_dados || jsonb_strip_nulls(jsonb_build_object(
          'fornecedor_id', v_ped.fornecedor_id,
          'fornecedor_nome', v_ped.razao_social,
          'fornecedor_tipo', v_ped.tipo));
      end if;
      -- Comprador da OC: pedidos.comprador_id e auth.users; o responsavel da
      -- tarefa e colaborador (acesso_usuario.auth_user_id -> colaborador_id).
      if nullif(btrim(coalesce(v_dados ->> 'comprador_colaborador_id', '')), '') is null
         and v_ped.comprador_id is not null then
        select a.colaborador_id into v_comprador
          from public.acesso_usuario a
         where a.auth_user_id = v_ped.comprador_id and a.ativo
         limit 1;
        if v_comprador is not null then
          v_dados := v_dados || jsonb_build_object('comprador_colaborador_id', v_comprador);
        end if;
      end if;
    end if;
  end if;

  -- 3. Ocorrencia: ref_id e a linha de pedido_ocorrencias (uuid); a situacao do
  -- prazo vem da propria tabela quando o chamador nao mandou.
  v_ocorrencia := null;
  v_valor := lower(btrim(coalesce(v_dados ->> 'ocorrencia_ref_id', '')));
  if coalesce(v_valor, '') ~ c_uuid then
    v_ocorrencia := v_valor::uuid;
  end if;
  if v_ocorrencia is null and nullif(btrim(coalesce(v_dados ->> 'ocorrencia_id', '')), '') is not null then
    select o.id into v_ocorrencia
      from public.pedido_ocorrencias o
     where o.origem = coalesce(p_origem, o.origem)
       and o.ocorrencia_id = v_dados ->> 'ocorrencia_id'
       and (not v_ped_achado or o.pedido_id = v_ped.id)
     order by o.aberta_em desc
     limit 1;
  end if;
  if v_ocorrencia is not null then
    select o.id, o.ocorrencia_id, o.pedido_id, o.situacao_prazo, o.data_limite_reclamacao
      into v_ocorrencia_rec
      from public.pedido_ocorrencias o
     where o.id = v_ocorrencia;
    if found then
      v_dados := v_dados || jsonb_strip_nulls(jsonb_build_object(
        'ocorrencia_ref_id', v_ocorrencia_rec.id,
        'ocorrencia_id', coalesce(nullif(btrim(coalesce(v_dados ->> 'ocorrencia_id', '')), ''), v_ocorrencia_rec.ocorrencia_id),
        'situacao_prazo', coalesce(nullif(btrim(coalesce(v_dados ->> 'situacao_prazo', '')), ''), v_ocorrencia_rec.situacao_prazo),
        'data_limite_reclamacao', coalesce(nullif(btrim(coalesce(v_dados ->> 'data_limite_reclamacao', '')), ''), v_ocorrencia_rec.data_limite_reclamacao::text)));
      v_dados := v_dados || jsonb_build_object('ref_tipo', 'ocorrencia', 'ref_id', v_ocorrencia_rec.id);
      if v_ocorrencia_rec.pedido_id is not null and not (v_dados ? 'pedido_id') then
        v_dados := v_dados || jsonb_build_object('pedido_id', v_ocorrencia_rec.pedido_id, 'compra_id', v_ocorrencia_rec.pedido_id);
      end if;
    end if;
  end if;

  -- 4. Pagamento: ref do pagamento e o pagamento_id (uuid do Supply).
  if p_tipo = 'pagamento.efetuado' then
    v_valor := lower(btrim(coalesce(v_dados ->> 'pagamento_id', v_dados ->> 'supply_pagamento_id', '')));
    if coalesce(v_valor, '') ~ c_uuid then
      v_dados := v_dados || jsonb_build_object('pagamento_id', v_valor, 'ref_tipo', 'pagamento', 'ref_id', v_valor);
    end if;
    -- parcela vira texto para o titulo/descricao e a chave de negocio.
    if nullif(btrim(coalesce(v_dados ->> 'parcela', '')), '') is not null then
      v_dados := v_dados || jsonb_build_object('parcela', btrim(v_dados ->> 'parcela'));
    end if;
  end if;

  -- 5. Item em texto legivel para o titulo da R-16 (o titulo e "Cotar e comprar
  -- {item} ..."; o evento pedido.criado traz dados.item como objeto).
  v_item := v_dados -> 'item';
  if jsonb_typeof(v_item) = 'object' then
    v_item_texto := nullif(btrim(concat_ws(' ',
      coalesce(nullif(btrim(v_item ->> 'descricao'), ''), nullif(btrim(v_item ->> 'nome'), ''),
               nullif(btrim(v_item ->> 'sku'), ''), nullif(btrim(v_item ->> 'gifts_produto_id'), '')),
      case when nullif(btrim(coalesce(v_item ->> 'quantidade', '')), '') is not null
           then '(' || (v_item ->> 'quantidade') || ' un)' end
    )), '');
    if v_item_texto is null then
      v_item_texto := coalesce(nullif(btrim(v_dados ->> 'champions_item_id'), ''), 'item');
    end if;
    v_dados := jsonb_set(v_dados, '{item}', to_jsonb(v_item_texto), true);
  end if;

  -- 6. O.S. fabricada (R-17): o titulo pede o numero da O.S.; o evento traz
  -- design_os_id.
  if p_tipo = 'os.fechada' and nullif(btrim(coalesce(v_dados ->> 'os', '')), '') is null then
    v_valor := coalesce(nullif(btrim(v_dados ->> 'design_os_id'), ''),
                        nullif(btrim(v_dados ->> 'pedido_numero'), ''));
    if coalesce(v_valor, '') <> '' then
      v_dados := v_dados || jsonb_build_object('os', v_valor);
    end if;
  end if;

  -- 7. OCF (R-22): numero que aparece no titulo. O contrato ocorrencia.aberta
  -- traz dados.ocorrencia_id; a chave de negocio e por ocorrencia.
  if p_tipo = 'ocorrencia.aberta' and nullif(btrim(coalesce(v_dados ->> 'ocf', '')), '') is null then
    v_valor := coalesce(nullif(btrim(v_dados ->> 'ocorrencia_id'), ''), v_dados ->> 'ocorrencia_ref_id');
    if coalesce(v_valor, '') <> '' then
      v_dados := v_dados || jsonb_build_object('ocf', v_valor);
    end if;
  end if;

  -- 8. Motor do dono. Erro aqui vira aviso: o evento original ja foi gravado e o
  -- processamento dele nao pode ser desfeito pela tarefa.
  begin
    return coalesce(public.tarefas_processar_evento(p_evento_id, p_tipo, p_origem, v_dados), '{}'::jsonb);
  exception when others then
    raise warning 'promo-tarefas: % % nao gerou tarefa: %', p_tipo, p_evento_id, sqlerrm;
    return jsonb_build_object('erro', sqlerrm);
  end;
end;
$$;
revoke all on function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) to service_role;
comment on function public.supply_processar_evento_tarefas(uuid, text, text, jsonb) is
  'Ponte Supply -> promo-tarefas: traduz o payload do evento recebido para o motor do dono. So service_role.';

-- -----------------------------------------------------------------------------
-- 6. pagamento.efetuado passa a abrir a tarefa do comprovante (R-02)
-- -----------------------------------------------------------------------------
-- Funcao real do Supply com um unico acrescimo: no caminho novo (repetido=false)
-- chama a ponte. O restante do corpo e a copia do que roda em producao.

-- -----------------------------------------------------------------------------

-- 6 (corpo). registrar_pagamento_efetuado com a chamada da ponte (R-02)

-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.registrar_pagamento_efetuado(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  c_prefixo constant text := 'pagamento.efetuado:';
  v_ped record;
  v_pag record;
  v_comp record;
  v_id uuid;
  v_chave text := p_dados ->> 'idempotency_key';
  v_parcela_chave text;
BEGIN
  -- 1a trava: o mesmo evento_id nunca e processado 2x.
  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (p_evento_id, 'pagamento.efetuado', p_origem, p_ocorrido_em,
          COALESCE(p_ids, '{}'::jsonb), COALESCE(p_dados, '{}'::jsonb))
  ON CONFLICT (evento_id) DO NOTHING;
  IF NOT FOUND THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.evento_id = p_evento_id;
    RETURN jsonb_build_object(
      'repetido', true,
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.id IS NOT NULL AND v_comp.arquivo_caminho IS NULL
    );
  END IF;

  SELECT p.id, p.tenant_id, p.fornecedor_id, p.status INTO v_ped
    FROM public.pedidos p WHERE p.id = (p_ids ->> 'supply_pedido_compra_id')::uuid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: OC % nao existe no Supply.', p_ids ->> 'supply_pedido_compra_id'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_chave IS NULL OR left(v_chave, length(c_prefixo)) <> c_prefixo THEN
    RAISE EXCEPTION 'parcela_desconhecida: idempotency_key fora do padrao pagamento.efetuado:<parcela>.'
      USING ERRCODE = 'P0002';
  END IF;
  v_parcela_chave := substr(v_chave, length(c_prefixo) + 1);

  SELECT g.id, g.parcela, g.gatilho, g.status INTO v_pag
    FROM public.pagamentos g
   WHERE g.pedido_id = v_ped.id AND g.idempotency_key = v_parcela_chave;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'parcela_desconhecida: a OC % nao tem a parcela %.', v_ped.id, v_parcela_chave
      USING ERRCODE = 'P0002';
  END IF;
  IF (p_ids ->> 'supply_pagamento_id') IS NOT NULL AND (p_ids ->> 'supply_pagamento_id')::uuid <> v_pag.id THEN
    RAISE EXCEPTION 'pagamento_divergente: supply_pagamento_id nao e o da parcela %.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;
  IF (p_dados ->> 'parcela')::int <> v_pag.parcela THEN
    RAISE EXCEPTION 'pagamento_divergente: parcela do evento difere da parcela % da OC.', v_parcela_chave
      USING ERRCODE = '22023';
  END IF;

  -- 2a trava: um comprovante por parcela, mesmo que cheguem 2 eventos diferentes.
  INSERT INTO public.comprovantes_fornecedor (
    tenant_id, pedido_id, pagamento_id, fornecedor_id, evento_id, chave_idempotencia,
    parcela, total_parcelas, valor, valor_solicitado, data_pagamento, meio, pago_em,
    finance_conta_pagar_id, finance_transferencia_id
  ) VALUES (
    v_ped.tenant_id, v_ped.id, v_pag.id, v_ped.fornecedor_id, p_evento_id, v_chave,
    (p_dados ->> 'parcela')::smallint, (p_dados ->> 'total_parcelas')::smallint,
    (p_dados ->> 'valor')::numeric, (p_dados ->> 'valor_solicitado')::numeric,
    (p_dados ->> 'data_pagamento')::date, p_dados ->> 'meio', p_ocorrido_em,
    (p_ids ->> 'finance_conta_pagar_id')::uuid, (p_ids ->> 'finance_transferencia_id')::uuid
  )
  ON CONFLICT (chave_idempotencia) DO NOTHING
  RETURNING id INTO v_id;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  IF v_id IS NULL THEN
    SELECT c.* INTO v_comp FROM public.comprovantes_fornecedor c WHERE c.chave_idempotencia = v_chave;
    RETURN jsonb_build_object(
      'repetido', true, 'motivo', 'mesma_parcela',
      'comprovante_id', v_comp.id, 'pedido_id', v_comp.pedido_id, 'tenant_id', v_comp.tenant_id,
      'envio_status', v_comp.envio_status, 'arquivo_pendente', v_comp.arquivo_caminho IS NULL
    );
  END IF;

  -- A parcela vira paga com o que o Finance efetivamente transferiu.
  -- A matriz de transicoes (`validate_pagamento_status_transition`) nao aceita pendente -> pago,
  -- e a parcela de entrada nasce `pendente` e ninguem a aprova no Supply antes de o Financeiro
  -- pagar. Sem este passo o UPDATE abaixo levantava "Transicao de status invalida", o
  -- comprovante era recusado e o evento morria na fila. O Financeiro ja pagou: a parcela passa
  -- por `aprovado` na mesma transacao.
  UPDATE public.pagamentos SET status = 'aprovado' WHERE id = v_pag.id AND status = 'pendente';

  UPDATE public.pagamentos
     SET status = 'pago',
         valor_pago = (p_dados ->> 'valor')::numeric,
         data_pagamento = (p_dados ->> 'data_pagamento')::date
   WHERE id = v_pag.id AND status IN ('pendente', 'aprovado', 'agendado', 'atrasado', 'parcial');

  -- B5: pago antes (entrada confirmada com a OC ainda nao despachada) -> o prazo de
  -- producao conta da confirmacao do pagamento. O primeiro marco vale.
  IF v_pag.gatilho = 'entrada' AND v_ped.status IN ('pendente', 'aprovado') THEN
    UPDATE public.pedidos
       SET producao_inicio_em = p_ocorrido_em, producao_inicio_origem = 'pagamento_confirmado'
     WHERE id = v_ped.id AND producao_inicio_em IS NULL;
  END IF;

  -- E076 (R-02): o pagamento confirmado abre a tarefa "Enviar comprovante ao
  -- fornecedor pelo Zapp (uma vez)" no quadro Compras. Best-effort: o pagamento
  -- ja foi gravado; falha na ponte vira aviso e nao desfaz o comprovante.
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'pagamento.efetuado', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'pagamento_id', v_pag.id, 'parcela', v_pag.parcela,
        'oc', nullif(btrim(coalesce(p_dados ->> 'oc', '')), '')
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: pagamento.efetuado % nao gerou tarefa: %', p_evento_id, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false, 'comprovante_id', v_id, 'pedido_id', v_ped.id, 'tenant_id', v_ped.tenant_id,
    'envio_status', 'aguardando_arquivo', 'arquivo_pendente', true
  );
END;
$function$;



-- -----------------------------------------------------------------------------

-- 6b. registrar_ocorrencia_aberta grava o prazo de reclamacao e abre a R-22

-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.registrar_ocorrencia_aberta(p_evento_id uuid, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_uuid text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_pedido_id uuid;
  v_pedido_id_text text;
  v_ped record;
  v_ocorrencia_id text;
  v_motivo text;
  v_quantidade numeric;
  v_ocorrencia_id_supply uuid;
  v_abertas integer := 0;
  v_parcela_liberada boolean := false;
  v_data_ocorrencia date;
  v_data_marco date;
  v_data_limite date;
  v_situacao_prazo text;
BEGIN
  IF p_origem IS DISTINCT FROM 'estoki' THEN
    RAISE EXCEPTION 'origem_invalida: ocorrencia.aberta so e aceito do Estoki (veio %).', p_origem
      USING ERRCODE = '22023';
  END IF;

  v_pedido_id_text := nullif(btrim(coalesce(p_ids ->> 'supply_pedido_compra_id', '')), '');
  IF v_pedido_id_text ~* v_uuid THEN
    v_pedido_id := lower(v_pedido_id_text)::uuid;
  END IF;
  IF v_pedido_id IS NULL THEN
    RAISE EXCEPTION 'pedido_desconhecido: o evento nao trouxe supply_pedido_compra_id em formato uuid.'
      USING ERRCODE = 'P0002';
  END IF;

  v_ocorrencia_id := nullif(btrim(coalesce(p_dados ->> 'ocorrencia_id', '')), '');
  IF v_ocorrencia_id IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_id: o evento nao trouxe dados.ocorrencia_id.'
      USING ERRCODE = '22023';
  END IF;

  v_motivo := nullif(btrim(coalesce(p_dados ->> 'motivo', '')), '');
  IF v_motivo IS NULL THEN
    RAISE EXCEPTION 'ocorrencia_sem_motivo: o evento nao trouxe o motivo da ocorrencia.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados)
  VALUES (
    p_evento_id, 'ocorrencia.aberta', p_origem, p_ocorrido_em,
    coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb)
  )
  ON CONFLICT (evento_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.pedido_id = v_pedido_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = coalesce(v_ocorrencia_id, p_dados ->> 'ocorrencia_id');
    RETURN jsonb_build_object(
      'repetido', true,
      'pedido_id', v_pedido_id,
      'ocorrencia_id', v_ocorrencia_id_supply,
      'aberta', false
    );
  END IF;

  SELECT p.id, p.tenant_id, p.status, p.fornecedor_id INTO v_ped
    FROM public.pedidos p
   WHERE p.id = v_pedido_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pedido_desconhecido: a OC % nao existe no Supply.', v_pedido_id
      USING ERRCODE = 'P0002';
  END IF;

  v_quantidade := nullif(btrim(coalesce(p_dados ->> 'quantidade_divergente', '')), '')::numeric;

  -- E076: prazo para reclamar (LTP 30 corridos da retirada; SPOT 7 uteis do
  -- recebimento). O marco vem em dados.data_marco quando o Estoki informar; sem
  -- ele, conta da propria data da ocorrencia. Sem prazo cadastrado no fornecedor,
  -- as duas colunas ficam nulas (R-22 ainda comunica a OCF).
  v_data_ocorrencia := (coalesce(p_ocorrido_em, now()) at time zone 'America/Sao_Paulo')::date;
  v_data_marco := case
                    when btrim(coalesce(p_dados ->> 'data_marco', '')) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
                      then substr(btrim(p_dados ->> 'data_marco'), 1, 10)::date
                    else v_data_ocorrencia
                  end;
  SELECT pr.data_limite, pr.situacao_prazo INTO v_data_limite, v_situacao_prazo
    FROM public.prazo_reclamacao(v_ped.fornecedor_id, v_data_marco, v_data_ocorrencia) pr;

  INSERT INTO public.pedido_ocorrencias (
    tenant_id, pedido_id, origem, ocorrencia_id, motivo, quantidade_divergente,
    champions_item_id, singu_fornecedor_id, champions_pedido_id, detalhes,
    aberta_em, evento_id, situacao_prazo, data_limite_reclamacao
  )
  VALUES (
    v_ped.tenant_id, v_ped.id, p_origem, v_ocorrencia_id, v_motivo, v_quantidade,
    nullif(btrim(coalesce(p_ids ->> 'champions_item_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'singu_fornecedor_id', '')), ''),
    nullif(btrim(coalesce(p_ids ->> 'champions_pedido_id', '')), ''),
    coalesce(p_dados, '{}'::jsonb),
    coalesce(p_ocorrido_em, now()), p_evento_id, v_situacao_prazo, v_data_limite
  )
  ON CONFLICT ON CONSTRAINT pedido_ocorrencias_idempotente DO NOTHING
  RETURNING id INTO v_ocorrencia_id_supply;

  IF v_ocorrencia_id_supply IS NULL THEN
    SELECT o.id INTO v_ocorrencia_id_supply
      FROM public.pedido_ocorrencias o
     WHERE o.tenant_id = v_ped.tenant_id
       AND o.origem = p_origem
       AND o.ocorrencia_id = v_ocorrencia_id;
  END IF;

  SELECT count(*) INTO v_abertas
    FROM public.pedido_ocorrencias o
   WHERE o.pedido_id = v_ped.id
     AND o.resolvida_em IS NULL;

  SELECT EXISTS (
    SELECT 1 FROM public.pagamentos pg
     WHERE pg.pedido_id = v_ped.id
       AND pg.gatilho = 'triagem_aprovada'
       AND pg.status NOT IN ('pendente', 'atrasado', 'cancelado')
  ) INTO v_parcela_liberada;

  UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = p_evento_id;

  -- E076 (R-22): comunicar a OCF ao fornecedor. A ponte so cria a tarefa quando
  -- a situacao_prazo nao e 'prazo_vencido' (ver regra na secao 7).
  BEGIN
    PERFORM public.supply_processar_evento_tarefas(
      p_evento_id, 'ocorrencia.aberta', p_origem,
      coalesce(p_dados, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'pedido_id', v_ped.id, 'compra_id', v_ped.id,
        'ocorrencia_ref_id', v_ocorrencia_id_supply,
        'ocorrencia_id', v_ocorrencia_id,
        'situacao_prazo', v_situacao_prazo,
        'data_limite_reclamacao', v_data_limite,
        'ocorrido_em', coalesce(p_ocorrido_em, now())
      ))
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'promo-tarefas: ocorrencia.aberta % nao gerou tarefa: %', v_ocorrencia_id_supply, SQLERRM;
  END;

  RETURN jsonb_build_object(
    'repetido', false,
    'pedido_id', v_ped.id,
    'ocorrencia_id', v_ocorrencia_id_supply,
    'aberta', true,
    'ocorrencias_abertas', v_abertas,
    'parcela_ja_liberada', v_parcela_liberada
  );
END;
$function$;


-- -----------------------------------------------------------------------------
-- 7. Quadro Compras, colunas, prazo em dias uteis e as 4 regras do Supply
-- -----------------------------------------------------------------------------
alter table public.regras_tarefa add column if not exists prazo_dias_uteis integer;
do $do$
begin
  if not exists (select 1 from pg_constraint where conname = 'regras_tarefa_prazo_dias_uteis_check') then
    alter table public.regras_tarefa
      add constraint regras_tarefa_prazo_dias_uteis_check
      check (prazo_dias_uteis is null or prazo_dias_uteis >= 0);
  end if;
end
$do$;
comment on column public.regras_tarefa.prazo_dias_uteis is
  'Prazo em dias uteis ate o fim do expediente (18:00 America/Sao_Paulo). Preenchido pelo gatilho supply_tarefa_prazo_dias_uteis quando a regra nao tem sla_horas_uteis. R-17 usa 0 (mesmo dia util).';

-- O motor so sabe prazo por SLA em horas uteis. A R-17 ("mesmo dia util") e um
-- prazo em dias; este gatilho, so nas tarefas do Supply, converte prazo_dias_uteis
-- em tarefas.prazo (fim do expediente de Sao Paulo).
create or replace function public.supply_tarefa_prazo_dias_uteis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_dias integer;
  v_agora timestamp;
  v_dia date;
  v_limite date;
begin
  if new.prazo is not null or new.regra_id is null then
    return new;
  end if;
  select r.prazo_dias_uteis into v_dias
    from public.regras_tarefa r
   where r.id = new.regra_id;
  if v_dias is null then
    return new;
  end if;
  v_agora := now() at time zone c_fuso;
  v_dia := v_agora::date;
  -- Depois das 18:00 o expediente ja acabou: o relogio comeca no proximo dia util.
  if v_agora::time > time '18:00' then
    v_dia := v_dia + 1;
  end if;
  v_limite := public.tarefas_somar_dias_uteis(public.tarefas_proximo_dia_util(v_dia, null), v_dias, null::date[]);
  new.prazo := (v_limite + time '18:00') at time zone c_fuso;
  return new;
end;
$$;
revoke all on function public.supply_tarefa_prazo_dias_uteis() from public, anon, authenticated;

drop trigger if exists supply_tarefa_prazo_dias_uteis on public.tarefas;
create trigger supply_tarefa_prazo_dias_uteis
  before insert on public.tarefas
  for each row execute function public.supply_tarefa_prazo_dias_uteis();

do $do$
declare
  c_quadro constant text := 'Compras';
  v_quadro uuid;
  v_todo uuid;
  v_regra text;
  v_achada uuid;
begin
  select q.id into v_quadro
    from public.tarefa_quadros q
   where q.sistema = 'supply' and q.slug = 'compras';
  if v_quadro is null then
    insert into public.tarefa_quadros (sistema, time_id, nome, tipo, slug, posicao, distribuicao, exigir_resultado, ativo)
    values ('supply', 'compras', c_quadro, 'time', 'compras', 0, 'fila', 'regra', true)
    returning id into v_quadro;
  end if;

  insert into public.tarefa_colunas (quadro_id, nome, status, posicao, ativo)
  select v_quadro, c.nome, c.status, c.pos, true
    from (values
      ('Backlog', 'backlog', 0),
      ('A fazer', 'todo', 1),
      ('Em andamento', 'doing', 2),
      ('Aguardando', 'waiting', 3),
      ('Concluído', 'done', 4),
      ('Cancelado', 'cancelled', 5)
    ) as c(nome, status, pos)
   where not exists (select 1 from public.tarefa_colunas x where x.quadro_id = v_quadro and x.nome = c.nome);

  select x.id into v_todo
    from public.tarefa_colunas x
   where x.quadro_id = v_quadro and x.status = 'todo' and x.ativo
   order by x.posicao, x.id
   limit 1;
  if v_todo is null then
    raise exception 'ERRO coluna_todo_ausente: o quadro Compras nao tem coluna A fazer ativa.';
  end if;

  -- R-02: pagamento confirmado -> enviar comprovante ao fornecedor pelo Zapp.
  -- Responsavel: comprador da OC. Prazo: 4 horas uteis. Chave por OC+parcela+
  -- pagamento: reenvio do mesmo evento nao duplica, e um novo pagamento numa
  -- parcela nova abre tarefa nova.
  v_regra := 'R-02 Enviar comprovante ao fornecedor pelo Zapp';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'pagamento.efetuado', '[]'::jsonb, 'enviar_comprovante',
       'Enviar comprovante ao fornecedor pelo Zapp (uma vez)',
       'Comprovante da parcela {parcela} da OC {oc}, pagamento {pagamento_id}: enviar ao fornecedor {fornecedor_nome} pelo Zapp uma unica vez.',
       'compras', v_quadro, v_todo,
       '{"tipo":"campo","campo":"comprador_colaborador_id"}'::jsonb, 4,
       'compra:{oc}:parcela:{parcela}:pagamento:{pagamento_id}', 'manual', null, 'medium', true);
  end if;

  -- R-16: pedido do Champions com item liberado -> cotar e comprar o item.
  -- Prazo: 8 horas uteis. O "item liberado" chega como dados.item (objeto) no
  -- pedido.criado; a ponte ja o transforma em texto legivel.
  v_regra := 'R-16 Cotar e comprar item do pedido';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'pedido.criado', '[{"campo":"item","op":"existe"}]'::jsonb, 'cotar_comprar',
       'Cotar e comprar {item} (+2%, +3% em vidro e porcelana)',
       'Pedido {numero} do Champions: cotar e comprar o item {item} com a margem promocional (+2%; +3% em vidro e porcelana).',
       'compras', v_quadro, v_todo, '{"tipo":"fila"}'::jsonb, 8,
       'pedido:{champions_pedido_id}:item:{champions_item_id}', 'manual', null, 'medium', true);
  end if;

  -- R-17: O.S. fabricada fechada -> liberar a compra do fabricado. Prazo: mesmo
  -- dia util (prazo_dias_uteis = 0, preenchido pelo gatilho acima).
  v_regra := 'R-17 Liberar compra do fabricado';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, prazo_dias_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'os.fechada', '[]'::jsonb, 'liberar_compra_fabricado',
       'Liberar compra do fabricado - O.S. {os}',
       'A arte da O.S. {os} foi aprovada e fechada: liberar a compra do fabricado.',
       'compras', v_quadro, v_todo, '{"tipo":"fila"}'::jsonb, null, 0,
       'os:{design_os_id}', 'manual', null, 'medium', true);
  end if;

  -- R-22: ocorrencia aberta -> comunicar a OCF ao fornecedor. Prazo: 4 horas uteis
  -- (a varredura tarefas_varrer_prazos encolhe para a data-limite de reclamacao
  -- quando ela e anterior). Responsavel: comprador da OC. Dispara quando a
  -- ocorrencia esta no prazo OU sem prazo cadastrado; prazo vencido nao gera
  -- tarefa (aceite g). Chave por ocorrencia: mesma OCF nao duplica.
  v_regra := 'R-22 Comunicar OCF ao fornecedor';
  select r.id into v_achada from public.regras_tarefa r where r.sistema = 'supply' and r.nome = v_regra;
  if v_achada is null then
    insert into public.regras_tarefa
      (sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
       responsavel, sla_horas_uteis, chave_negocio, conclusao, evento_conclusao, prioridade, ativa)
    values
      ('supply', v_regra, 'ocorrencia.aberta',
       '{"algum":[{"campo":"situacao_prazo","op":"eq","valor":"no_prazo"},{"campo":"situacao_prazo","op":"vazio"}]}'::jsonb,
       'reclamar_fornecedor',
       'Comunicar OCF {ocf} ao fornecedor',
       'Ocorrencia {ocf} na OC {oc}: comunicar o fornecedor {fornecedor_nome} antes do fim do prazo de reclamacao ({data_limite_reclamacao}).',
       'compras', v_quadro, v_todo,
       '{"tipo":"campo","campo":"comprador_colaborador_id"}'::jsonb, 4,
       'ocorrencia:{ocorrencia_id}', 'manual', null, 'medium', true);
  end if;
end
$do$;


-- -----------------------------------------------------------------------------
-- 8. Varredura diaria de prazos + cron + saude da agenda
-- -----------------------------------------------------------------------------
-- Negocio: a tarefa de reclamar com o fornecedor (R-22) nasce com SLA de 4 h
-- uteis, mas o direito de reclamar termina na data-limite (LTP 30 dias da
-- retirada; SPOT 7 dias uteis do recebimento). Se a data-limite cair antes do
-- SLA, a tarefa vence depois do direito acabar. Esta varredura diaria, em dia
-- util, encolhe o prazo para a data-limite (meio-dia de Sao Paulo) e avisa por
-- WARNING. Idempotente: so mexe em tarefa cujo prazo ja passou da data-limite.
create or replace function public.tarefas_varrer_prazos(p_agora timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_fuso constant text := 'America/Sao_Paulo';
  v_hoje date;
  v_limite date;
  v_novo timestamptz;
  v_qtd integer := 0;
  t record;
begin
  if p_agora is null then
    raise exception 'varrer_prazos_sem_data' using errcode = '22023';
  end if;
  v_hoje := (p_agora at time zone c_fuso)::date;
  if not public.tarefas_eh_dia_util(v_hoje) then
    return 0;
  end if;

  for t in
    select x.id, x.prazo, x.ref_id
      from public.tarefas x
     where x.sistema = 'supply'
       and x.tipo = 'reclamar_fornecedor'
       and x.status not in ('done', 'cancelled')
       and x.ref_tipo = 'ocorrencia'
       and x.ref_id is not null
       and x.prazo is not null
       and isfinite(x.prazo)
     order by x.prazo, x.id
  loop
    select o.data_limite_reclamacao into v_limite
      from public.pedido_ocorrencias o
     where o.id = t.ref_id;
    continue when v_limite is null;
    continue when (t.prazo at time zone c_fuso)::date <= v_limite;
    v_novo := (v_limite + time '12:00') at time zone c_fuso;
    begin
      update public.tarefas set prazo = v_novo where id = t.id;
      raise warning 'promo-tarefas: prazo da tarefa % (reclamar fornecedor) ajustado para a data-limite de reclamacao %', t.id, v_limite;
      v_qtd := v_qtd + 1;
    exception when others then
      raise warning 'promo-tarefas: prazo da tarefa % nao ajustado: %', t.id, sqlerrm;
    end;
  end loop;
  return v_qtd;
end;
$$;
revoke all on function public.tarefas_varrer_prazos(timestamptz) from public, anon, authenticated;
grant execute on function public.tarefas_varrer_prazos(timestamptz) to service_role;
comment on function public.tarefas_varrer_prazos(timestamptz) is
  'Varredura diaria (dias uteis) das tarefas reclamar_fornecedor: encolhe o prazo para a data-limite de reclamacao da ocorrencia. So service_role.';

do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tarefas-varrer-prazos', '35 11 * * 1-5', 'select public.tarefas_varrer_prazos()');
  end if;
end
$do$;

-- A saude da agenda passa a cobrar o job novo: se ele sumir do cron, a funcao
-- devolve agendado=false e o alerta aparece.
create or replace function public.promo_tarefas_agenda_saude()
returns table (nome text, agendado boolean, ativo boolean, ultima_execucao timestamptz, ultimo_status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_jobs constant text[] := array['promo-tarefas-varrer-atrasos', 'promo-tarefas-robos', 'tarefas-varrer-prazos'];
  v_historico text := 'null::timestamptz, null::text';
  v_juncao text := '';
begin
  if not exists (select 1 from pg_catalog.pg_extension e where e.extname = 'pg_cron')
     or pg_catalog.to_regclass('cron.job') is null then
    return query select u, false, false, null::timestamptz, null::text
                   from pg_catalog.unnest(v_jobs) as u;
    return;
  end if;
  if pg_catalog.to_regclass('cron.job_run_details') is not null then
    v_historico := 'r.start_time, r.status::text';
    v_juncao := 'left join lateral (select d.start_time, d.status from cron.job_run_details d
                                     where d.jobid = j.jobid order by d.runid desc limit 1) r on true';
  end if;
  return query execute
    'select u, j.jobid is not null, coalesce(j.active, false), ' || v_historico || '
       from pg_catalog.unnest($1) as u
       left join lateral (select c.jobid, c.active from cron.job c
                           where c.jobname = u and c.database = pg_catalog.current_database()
                           order by c.active desc, c.jobid desc limit 1) j on true ' || v_juncao
    using v_jobs;
end;
$$;
revoke all on function public.promo_tarefas_agenda_saude() from public, anon, authenticated;
grant execute on function public.promo_tarefas_agenda_saude() to service_role;

-- -----------------------------------------------------------------------------
-- 9. compra.emitida passa a sair tambem pelo kit (chave 'compra:{oc}')
-- -----------------------------------------------------------------------------
-- Funcao real do Supply com dois acrescimos: monta v_ids/v_dados uma vez e,
-- depois da integration_outbox legada (Estoki), publica pelo barramento do kit
-- com a chave de negocio 'compra:{oc}'. O receptor do Estoki e idempotente
-- (advisory lock por OC + ON CONFLICT DO NOTHING), entao a dupla entrega e
-- segura. Guarda de versao: so publica se eventos_publicar de 6 argumentos existe.

CREATE OR REPLACE FUNCTION public.publicar_compra_emitida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c_tipo    constant text := 'compra.emitida';
  c_emis    constant text[] := ARRAY['enviado', 'em_transito']::text[];
  v_chave   text := 'compra.emitida:' || NEW.id::text;
  v_sol     record;
  v_cot     record;
  v_singu   text;
  v_itens   jsonb;
  v_ids     jsonb;
  v_dados   jsonb;
  v_faltam  text[] := '{}';
  v_motivo  text;
BEGIN
  IF NOT (NEW.status = ANY (c_emis)) THEN
    RETURN NEW;
  END IF;
  -- Em UPDATE so publica na transicao de emissao; status que nao mudou nao e'
  -- emissao nova.
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Ja publicado (ex.: OC que voltou e foi emitida de novo): nada novo.
  IF EXISTS (SELECT 1 FROM public.integration_outbox o
              WHERE o.payload ->> 'idempotency_key' = v_chave) THEN
    RETURN NEW;
  END IF;

  -- Falha aqui nunca bloqueia a OC: vira rastro em evento_publicacao_falha.
  BEGIN
    SELECT s.origem_sistema, s.champions_pedido_id, s.champions_item_id, s.quantidade,
           s.produto_id, s.produto_sku
      INTO v_sol
      FROM public.solicitacoes s
     WHERE s.id = NEW.solicitacao_id;

    SELECT f.singu_company_id::text INTO v_singu
      FROM public.fornecedores f WHERE f.id = NEW.fornecedor_id;

    IF v_sol.champions_pedido_id IS NULL THEN v_faltam := v_faltam || 'champions_pedido_id'::text; END IF;
    IF v_sol.champions_item_id IS NULL THEN v_faltam := v_faltam || 'itens.champions_item_id'::text; END IF;
    IF v_singu IS NULL THEN v_faltam := v_faltam || 'singu_fornecedor_id'::text; END IF;
    IF NULLIF(btrim(NEW.numero), '') IS NULL THEN v_faltam := v_faltam || 'numero'::text; END IF;
    IF NEW.valor_total IS NULL THEN v_faltam := v_faltam || 'valor_total'::text; END IF;
    IF NEW.data_previsao IS NULL THEN v_faltam := v_faltam || 'previsao_chegada'::text; END IF;

    IF array_length(v_faltam, 1) IS NULL THEN
      -- Itens da OC; cada um leva o pedido e o item do Champions de origem (N2)
      -- e o SKU do produto, unica chave que o Estoki usa para achar o item.
      SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'champions_pedido_id', v_sol.champions_pedido_id::text,
               'champions_item_id', v_sol.champions_item_id::text,
               'supply_pedido_item_id', i.id::text,
               'descricao', i.descricao,
               'quantidade', i.quantidade,
               'unidade', i.unidade,
               'valor_unitario', i.valor_unitario,
               'sku', p.codigo
             )) ORDER BY i.created_at, i.id)
        INTO v_itens
        FROM public.pedido_itens i
        LEFT JOIN public.produtos p ON p.id = i.produto_id
       WHERE i.pedido_id = NEW.id;

      -- OC sem linha em pedido_itens (a maioria hoje): a quantidade comprada
      -- e' a da cotacao vencedora, ou a da solicitacao.
      IF v_itens IS NULL THEN
        SELECT c.quantidade, c.valor_unitario INTO v_cot
          FROM public.cotacoes c WHERE c.id = NEW.cotacao_id;
        IF COALESCE(v_cot.quantidade, v_sol.quantidade) IS NOT NULL THEN
          v_itens := jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'champions_pedido_id', v_sol.champions_pedido_id::text,
            'champions_item_id', v_sol.champions_item_id::text,
            'quantidade', COALESCE(v_cot.quantidade, v_sol.quantidade),
            'valor_unitario', v_cot.valor_unitario,
            'sku', COALESCE(NULLIF(btrim(v_sol.produto_sku), ''),
                            (SELECT p.codigo FROM public.produtos p WHERE p.id = v_sol.produto_id))
          )));
        END IF;
      END IF;

      IF v_itens IS NULL OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                     WHERE NOT (e.value ? 'quantidade')) THEN
        v_faltam := v_faltam || 'itens.quantidade'::text;
      END IF;
      -- Sem SKU o Estoki recusaria o lote inteiro: fica aqui como dado faltando.
      IF v_itens IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) e
                                              WHERE e.value ? 'sku') THEN
        v_faltam := v_faltam || 'itens.sku'::text;
      END IF;
    END IF;

    IF array_length(v_faltam, 1) IS NOT NULL THEN
      v_motivo := 'contrato_incompleto:' || array_to_string(v_faltam, ',');
      INSERT INTO public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
      VALUES (c_tipo, v_chave, 'supply', v_motivo);
      INSERT INTO public.system_alerts (tenant_id, alert_type, severity, title, description, source, metadata)
      VALUES (NEW.tenant_id, 'compra_emitida_nao_publicada', 'MEDIUM',
              'OC ' || COALESCE(NEW.numero, NEW.id::text) || ' sem compra.emitida',
              'A OC foi emitida e o evento nao saiu: ' || v_motivo ||
              '. O Estoki nao recebe lote previsto ate o dado ser completado.',
              'publicar_compra_emitida',
              jsonb_build_object('pedido_id', NEW.id, 'numero', NEW.numero,
                                 'solicitacao_id', NEW.solicitacao_id, 'motivo', v_motivo));
      RETURN NEW;
    END IF;

    v_ids := jsonb_strip_nulls(jsonb_build_object(
      'supply_pedido_compra_id', NEW.id::text,
      'champions_pedido_id', v_sol.champions_pedido_id::text,
      'champions_item_id', v_sol.champions_item_id::text,
      'singu_fornecedor_id', v_singu
    ));
    v_dados := jsonb_strip_nulls(jsonb_build_object(
      'numero', NEW.numero,
      'valor_total', NEW.valor_total,
      -- data_previsao e' data local (Brasil): meia-noite de Sao Paulo.
      'previsao_chegada', to_jsonb(NEW.data_previsao::timestamp AT TIME ZONE 'America/Sao_Paulo'),
      'moeda', COALESCE(NULLIF(btrim(NEW.moeda), ''), NULLIF(btrim(NEW.currency), '')),
      'itens', v_itens
    ));

    INSERT INTO public.integration_outbox (tenant_id, target, endpoint, payload)
    VALUES (
      NEW.tenant_id,
      'estoki',
      'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
      jsonb_build_object(
        'evento_id', gen_random_uuid(),
        'tipo', c_tipo,
        'versao', 1,
        'origem', 'supply',
        'ocorrido_em', now(),
        'idempotency_key', v_chave,
        'ids', v_ids,
        'dados', v_dados
      )
    )
    ON CONFLICT ((payload ->> 'idempotency_key')) WHERE payload ? 'idempotency_key' DO NOTHING;

    -- E076: o mesmo fato sai pelo barramento do kit (outbox + outbox_entregas),
    -- chave de negocio 'compra:{oc}'. O receptor do Estoki e idempotente
    -- (advisory lock por OC + ON CONFLICT DO NOTHING), entao a via legada acima
    -- pode coexistir. Guarda de versao: sem a de 6 argumentos, nao publica.
    IF to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') IS NOT NULL THEN
      PERFORM public.eventos_publicar(
        p_tipo => c_tipo,
        p_origem => 'supply',
        p_dados => v_dados,
        p_ids => v_ids,
        p_chave_unica => 'compra:' || NEW.id::text,
        p_versao => 1);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- Erro de verdade (banco, extensao, dado corrompido): nao fingir sucesso. O
    -- motivo legivel so chega a quem chamou se a transacao sobreviver; por isso
    -- o RAISE carrega o texto do erro original.
    RAISE WARNING 'compra.emitida falhou para a OC %: %', NEW.numero, SQLERRM;
    RAISE;
  END;

  RETURN NEW;
END;
$function$;


-- -----------------------------------------------------------------------------
-- 10. Liberacao da coleta: publica compra.coleta_autorizada (Supply -> Loggi)
-- -----------------------------------------------------------------------------
-- Negocio: a Logistica so planeja a coleta quando o Supply avisa que ela foi
-- autorizada. O contrato compra.coleta_autorizada v1 pede ids.supply_pedido_compra_id
-- e dados.autorizada_em (obrigatorios), e aceita disponivel_a_partir_de,
-- tipo_coleta (interna|externa), volumes e peso_kg. O consumidor (Loggi) e
-- idempotente por supply_pedido_compra_id. A chave inclui o instante da
-- autorizacao: autorizar de novo no mesmo segundo nao duplica; num instante
-- novo, e uma nova autorizacao.
-- Nao existe coluna de localizacao da coleta no Supply: o contrato nao pede.
create or replace function public.supply_autorizar_coleta(
  p_pedido_id uuid,
  p_autorizada_em timestamptz default now(),
  p_disponivel_a_partir_de date default null,
  p_tipo_coleta text default null,
  p_volumes integer default null,
  p_peso_kg numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_ped record;
  v_ids jsonb;
  v_dados jsonb;
  v_chave text;
  v_evento uuid;
  v_singu text;
  v_champ text;
  v_autorizada timestamptz := coalesce(p_autorizada_em, now());
begin
  if p_pedido_id is null then
    raise exception 'coleta_sem_pedido' using errcode = '22023';
  end if;
  if p_tipo_coleta is not null and p_tipo_coleta not in ('interna', 'externa') then
    raise exception 'tipo_coleta_invalido: % (use interna ou externa)', p_tipo_coleta using errcode = '22023';
  end if;
  if p_volumes is not null and p_volumes < 1 then
    raise exception 'volumes_invalido: informe ao menos 1 volume' using errcode = '22023';
  end if;
  if p_peso_kg is not null and p_peso_kg < 0 then
    raise exception 'peso_invalido: peso_kg nao pode ser negativo' using errcode = '22023';
  end if;

  select p.id, p.numero, p.status, f.singu_company_id, s.champions_pedido_id
    into v_ped
    from public.pedidos p
    left join public.fornecedores f on f.id = p.fornecedor_id
    left join public.solicitacoes s on s.id = p.solicitacao_id
   where p.id = p_pedido_id;
  if not found then
    raise exception 'pedido_desconhecido: a OC % nao existe no Supply.', p_pedido_id using errcode = 'P0002';
  end if;

  v_singu := case when btrim(coalesce(v_ped.singu_company_id::text, '')) ~* c_uuid
                  then lower(v_ped.singu_company_id::text) end;
  v_champ := case when btrim(coalesce(v_ped.champions_pedido_id::text, '')) ~* c_uuid
                  then lower(v_ped.champions_pedido_id::text) end;

  v_ids := jsonb_strip_nulls(jsonb_build_object(
    'supply_pedido_compra_id', v_ped.id::text,
    'champions_pedido_id', v_champ,
    'singu_fornecedor_id', v_singu));
  v_dados := jsonb_strip_nulls(jsonb_build_object(
    'autorizada_em', v_autorizada,
    'disponivel_a_partir_de', to_char(p_disponivel_a_partir_de, 'YYYY-MM-DD'),
    'tipo_coleta', p_tipo_coleta,
    'volumes', p_volumes,
    'peso_kg', p_peso_kg));
  v_chave := 'compra:' || v_ped.id::text || ':coleta:'
             || to_char(v_autorizada at time zone 'America/Sao_Paulo', 'YYYYMMDDHH24MISS');

  v_evento := public.eventos_publicar(
    p_tipo => 'compra.coleta_autorizada',
    p_origem => 'supply',
    p_dados => v_dados,
    p_ids => v_ids,
    p_chave_unica => v_chave,
    p_versao => 1);

  return jsonb_build_object(
    'pedido_id', v_ped.id, 'oc', v_ped.numero, 'chave_unica', v_chave,
    'evento_id', v_evento, 'publicado', v_evento is not null);
end;
$$;
revoke all on function public.supply_autorizar_coleta(uuid, timestamptz, date, text, integer, numeric) from public, anon, authenticated;
grant execute on function public.supply_autorizar_coleta(uuid, timestamptz, date, text, integer, numeric) to service_role;
comment on function public.supply_autorizar_coleta(uuid, timestamptz, date, text, integer, numeric) is
  'Autoriza a coleta de uma OC e publica compra.coleta_autorizada no barramento (Supply -> Loggi). So service_role.';

-- -----------------------------------------------------------------------------
-- 11. Destino do evento no Supply: Loggi (coleta autorizada); Estoki garantido
-- -----------------------------------------------------------------------------
-- O segredo (PROMO_EVENTOS_LOGGI) ja existe no Supply. O destino Supply->Design
-- NAO e cadastrado: o Design ainda nao tem inbox de eventos nem o segredo no
-- Supply (desvio e). Quando o Design tiver receptor, o cadastro e uma linha igual
-- a esta — nao se publica para destino que ainda nao existe.
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo)
values ('loggi', 'https://jvfhclubfpxrtrrazrgr.supabase.co/functions/v1/eventos-inbox',
        array['compra.coleta_autorizada']::text[], 'PROMO_EVENTOS_LOGGI', true)
on conflict (nome) do update
  set url = excluded.url,
      segredo_env = excluded.segredo_env,
      ativo = true,
      tipos = (select array_agg(distinct x order by x)
                 from unnest(public.evento_destinos.tipos || excluded.tipos) as x);

-- Estoki: mantem o cadastro existente e so garante o tipo compra.emitida.
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo)
values ('estoki', 'https://ookjbflsnoefnsixrspc.supabase.co/functions/v1/eventos-inbox',
        array['compra.emitida']::text[], 'PROMO_EVENTOS_ESTOKI', true)
on conflict (nome) do update
  set tipos = (select array_agg(distinct x order by x)
                 from unnest(public.evento_destinos.tipos || excluded.tipos) as x);

-- -----------------------------------------------------------------------------
-- 12. Prova final: o que a E076 promete tem que existir ao sair da migration
-- -----------------------------------------------------------------------------
do $do$
declare
  v_q integer;
  v_c integer;
  v_r integer;
  v_j integer := 0;
begin
  select count(*) into v_q from public.tarefa_quadros where sistema = 'supply' and slug = 'compras' and ativo;
  if v_q <> 1 then
    raise exception 'ERRO quadro_compras_ausente: esperado 1, achei %.', v_q;
  end if;
  select count(*) into v_c
    from public.tarefa_colunas c
    join public.tarefa_quadros q on q.id = c.quadro_id
   where q.sistema = 'supply' and q.slug = 'compras';
  if v_c < 6 then
    raise exception 'ERRO colunas_do_quadro_ausentes: esperado 6, achei %.', v_c;
  end if;
  select count(*) into v_r from public.regras_tarefa where sistema = 'supply' and ativa and nome like 'R-%';
  if v_r <> 4 then
    raise exception 'ERRO regras_do_supply_ausentes: esperado 4, achei %.', v_r;
  end if;
  if to_regprocedure('public.prazo_reclamacao(uuid,date,date)') is null then
    raise exception 'ERRO funcao_prazo_reclamacao_ausente';
  end if;
  if to_regprocedure('public.supply_processar_evento_tarefas(uuid,text,text,jsonb)') is null then
    raise exception 'ERRO funcao_ponte_ausente';
  end if;
  if to_regprocedure('public.tarefas_varrer_prazos(timestamptz)') is null then
    raise exception 'ERRO funcao_varredura_ausente';
  end if;
  if to_regprocedure('public.supply_autorizar_coleta(uuid,timestamptz,date,text,integer,numeric)') is null then
    raise exception 'ERRO funcao_autorizar_coleta_ausente';
  end if;
  if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') is null then
    raise exception 'ERRO eventos_publicar_6_ausente';
  end if;
  if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text)') is not null then
    raise exception 'ERRO eventos_publicar_5_ainda_existe';
  end if;
  if to_regclass('public.evento_fila_saude') is null then
    raise exception 'ERRO view_fila_saude_ausente';
  end if;
  if not exists (select 1 from public.evento_destinos where nome = 'loggi' and ativo and 'compra.coleta_autorizada' = any(tipos)) then
    raise exception 'ERRO destino_loggi_ausente';
  end if;
  if not exists (select 1 from public.evento_destinos where nome = 'estoki' and 'compra.emitida' = any(tipos)) then
    raise exception 'ERRO destino_estoki_ausente';
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    select count(*) into v_j from cron.job where jobname = 'tarefas-varrer-prazos';
    if v_j <> 1 then
      raise exception 'ERRO job_varredura_prazos_nao_agendado: achei %.', v_j;
    end if;
  end if;
end
$do$;
