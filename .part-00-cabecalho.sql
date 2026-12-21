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
