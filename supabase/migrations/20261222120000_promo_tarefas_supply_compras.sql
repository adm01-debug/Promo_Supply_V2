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
--   * Termina com um bloco DO que prova que os objetos existem; se algum faltar a
--     migration aborta em vez de deixar o motor meio instalado.
--
-- Desvios do texto do plano, todos com motivo (ver corpo da PR):
--   (a) o plano manda "eventos_destino_salvar + eventos_destino_ativar": essas
--       funcoes nao existem no kit; o cadastro de destino e INSERT/UPDATE em
--       evento_destinos, que e o que o kit entrega.
--   (b) a coluna de chave na outbox e `chave_unica` (nao `chave_negocio`).
--   (c) o status de tarefa cancelada e 'cancelled' (o check de tarefas nao aceita
--       'cancelada').
--   (d) nao existe tabela de gravadora no Supply: gravadora e fornecedor com
--       tipo='local' no mesmo cadastro, e e dai que o prazo sai.
--   (e) o destino Supply->Design NAO e cadastrado: o Promo Design V2 nao tem
--       edge de inbox de eventos nem o segredo PROMO_EVENTOS_DESIGN no Supply.
--       Publicar para um destino que nao existe seria evento morto.
--   (f) `comprovantes_enviados` e `acesso_usuario.time_id` (copia do
--       promo-acessos, dono unico da tabela). Sem o time_id, a tela do quadro
--       nao deixa ninguem de Compras ver a fila.
--   (g) R-17 e a reclamacao R-22 usam prazo em DIAS uteis, porque o aceite exige
--       comparar com `data_limite` (data), e a coluna `tarefas.prazo` nao aceita
--       data sem hora -- `regras_tarefa.prazo_dias_uteis` passa a existir para
--       isso.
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
do $do$
declare
  v_sql text;
begin
  v_sql := pg_catalog.pg_read_file('promo-tarefas/promo_eventos_modelo.sql');
  if v_sql is null or btrim(v_sql) = '' then
    raise exception 'ERRO kit_de_eventos_ilegivel: promo-tarefas/promo_eventos_modelo.sql nao foi encontrado nesta base.'
      using errcode = 'P0001';
  end if;
  execute v_sql;
end
$do$;
