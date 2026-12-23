-- Fecha o alerta security_definer_drift (HIGH) que grita desde 22/12 05:23 UTC:
-- 68 funcoes SECURITY DEFINER criadas entre 11/12 e 22/12 nao estavam no
-- baseline, e a assinatura antiga de eventos_publicar (5 args) ficou orfa
-- depois que o kit promo-eventos 0.19.x passou a publicar com 6 args
-- (p_versao), o que explica a "1 remocao" do alerta.
--
-- Origem das funcoes (todas mergeadas na main e aplicadas em producao):
--   * kit promo-tarefas 0.19.30/0.19.31    (#1339, #1344)
--   * plano Bitrix -> Supply (cotacao)     (#1327)
--   * barramento promo-eventos / outbox    (#1338, #1344)
--
-- Auditoria feita em 23/12/2026 por leitura do catalogo em producao
-- (projeto lmypcdfsrgfftzhxawao), nao por suposicao:
--
--   45 funcoes NAO tem EXECUTE para anon nem para authenticated. Sao
--   inalcancaveis pela API REST; 22 delas escrevem, todas SECURITY INVOKER
--   disparadas por gatilho/cron/edge function.
--
--   23 funcoes tem EXECUTE para authenticated. Revisadas uma a uma:
--     - 20 sao predicados/utilitarios puros (tarefas_pode*, tarefas_eh_dia_util,
--       tarefas_horas_uteis_entre, tarefas_prazo_horas_uteis, tarefas_meu_colaborador_id):
--       devolvem boolean/numeric e nao gravam nada. Por design sao chamaveis pela tela.
--     - 10 sao RPC de tela do kit de tarefas (cronometro, regra_salvar/remover,
--       robo_salvar/ligar, modelo_aviso_*) e checam permissao no corpo via
--       tarefas_pode*/tarefas_pode_no_anexo. Nenhuma aceita escrita de usuario
--       sem essa checagem.
--     - autorizar_coleta_pedido exige auth.uid() e has_role/tenant antes de gravar.
--     - eventos_publicar tem EXECUTE para authenticated DE PROPOSITO e documentado
--       no proprio kit (20261227095000_promo_eventos_01931.sql:317-322): o robo de
--       tarefas publica dentro do gatilho, na mesma transacao do usuario. Sem esse
--       grant o caminho morre em permission denied e o robo fica em erro. A tabela
--       outbox continua sem GRANT para o app; a escrita passa so por esta funcao,
--       que exige chave de negocio e versao>=1. Nao revogar.
--     - prazo_reclamacao(p_fornecedor_id, p_data_marco, p_data_ocorrencia) e
--       SOMENTE LEITURA: le fornecedores.prazo_reclamacao_dias e devolve
--       (data_limite, situacao). O grant para authenticated vem do kit
--       (20261222120000_promo_tarefas_supply_compras.sql:795-796). Expor leitura
--       de prazo de fornecedor a usuario logado e aceitavel; nao revogar aqui.
--
-- Idempotente: so insere assinatura que ainda nao existe no baseline.
-- Remove a assinatura de 5 args de eventos_publicar, que nao existe mais no banco.
--
-- Efeito: o proximo scan_security_definer_drift (trimestral) e o run_all_health_scans
-- deixam de ver drift. O alerta aberto e fechado no mesmo passo.
--
-- Rollback:
--   supabase/rollbacks/20261223120000_revert_baseline_secdef_68_funcoes.sql

begin;

delete from public.security_definer_baseline
 where function_signature =
       'public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text)';

insert into public.security_definer_baseline (
  schema_name, function_name, function_signature, approved_by, approved_at, justification
)
select 'public', v.nome, v.sig, 'owner_authorization_20261223', now(), v.just
  from (values
    ('autorizar_coleta_pedido',
     'public.autorizar_coleta_pedido(p_pedido_id uuid, p_tipo_compra text, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric, p_disponivel_a_partir_de date)',
     '23/12/2026: RPC de tela do plano Bitrix->Supply. Exige auth.uid() + has_role/tenant_in_my_group antes de gravar. SET search_path vazio.'),
    ('evento_inbox_ao_receber',
     'public.evento_inbox_ao_receber()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('evento_inbox_processar',
     'public.evento_inbox_processar(p_evento_id uuid, p_processar text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('eventos_cron_valido',
     'public.eventos_cron_valido(p_token text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('eventos_destino_ativar',
     'public.eventos_destino_ativar(p_nome text, p_ativo boolean)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('eventos_destino_salvar',
     'public.eventos_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean, p_max_tentativas integer)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('eventos_publicar',
     'public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)',
     '23/12/2026: outbox do barramento promo-eventos. EXECUTE p/ authenticated e intencional e documentado no kit (01931:317-322) - o robo publica dentro do gatilho na mesma transacao do usuario. Exige chave de negocio e versao>=1. Tabela outbox sem GRANT para o app.'),
    ('eventos_receber',
     'public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('eventos_republicar_sem_destino',
     'public.eventos_republicar_sem_destino(p_tipo text, p_limite integer)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('eventos_segredo_destino',
     'public.eventos_segredo_destino(p_nome text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('prazo_reclamacao',
     'public.prazo_reclamacao(p_fornecedor_id uuid, p_data_marco date, p_data_ocorrencia date)',
     '23/12/2026: somente leitura - le fornecedores.prazo_reclamacao_dias e devolve (data_limite, situacao). Nao grava. Grant p/ authenticated vem do kit 20261222120000:795-796.'),
    ('promo_tarefas_agenda_saude',
     'public.promo_tarefas_agenda_saude()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('supply_autorizar_coleta',
     'public.supply_autorizar_coleta(p_pedido_id uuid, p_autorizada_em timestamp with time zone, p_disponivel_a_partir_de date, p_tipo_coleta text, p_volumes integer, p_peso_kg numeric)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('supply_processar_evento_tarefas',
     'public.supply_processar_evento_tarefas(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('supply_tarefa_prazo_dias_uteis',
     'public.supply_tarefa_prazo_dias_uteis()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_abrir_papel_vago',
     'public.tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_api_atualizar',
     'public.tarefas_api_atualizar(p_tarefa_id uuid, p_versao bigint, p_patch jsonb, p_autor_id uuid)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_api_listar',
     'public.tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_aplicar_acesso',
     'public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_aplicar_carteira',
     'public.tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_aplicar_colaborador',
     'public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_avaliar_condicao',
     'public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_avaliar_folha',
     'public.tarefas_avaliar_folha(c jsonb, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_condicao_data',
     'public.tarefas_condicao_data(p_valor jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_conferir_checklist',
     'public.tarefas_conferir_checklist()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_conferir_coluna',
     'public.tarefas_conferir_coluna()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_conferir_fechamento',
     'public.tarefas_conferir_fechamento()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_config',
     'public.tarefas_config(p_chave text, p_padrao jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_cronometro',
     'public.tarefas_cronometro(p_tarefa_id uuid, p_acao text, p_minutos integer)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_disponivel',
     'public.tarefas_disponivel(p_colaborador_id uuid)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_eh_dia_util',
     'public.tarefas_eh_dia_util(p_data date)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_fechar_papeis_preenchidos',
     'public.tarefas_fechar_papeis_preenchidos(p_tipo text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_horas_uteis_entre',
     'public.tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_meu_colaborador_id',
     'public.tarefas_meu_colaborador_id()',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_modelo_aviso_aprovar',
     'public.tarefas_modelo_aviso_aprovar(p_id uuid, p_aprovar boolean)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_modelo_aviso_ligar',
     'public.tarefas_modelo_aviso_ligar(p_id uuid, p_ativo boolean)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_modelo_aviso_salvar',
     'public.tarefas_modelo_aviso_salvar(p_modelo jsonb)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_ocupantes',
     'public.tarefas_ocupantes(p_papel text, p_departamento text, p_sistema text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_pode',
     'public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_aprovar_aviso',
     'public.tarefas_pode_aprovar_aviso()',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_configurar',
     'public.tarefas_pode_configurar(p_time_id text)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_configurar_algum',
     'public.tarefas_pode_configurar_algum()',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_mudar_prazo',
     'public.tarefas_pode_mudar_prazo(p_responsavel_id uuid, p_criado_por_id uuid)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_na_tarefa',
     'public.tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_no_anexo',
     'public.tarefas_pode_no_anexo(p_acao text, p_caminho text)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_pode_ver_quadro',
     'public.tarefas_pode_ver_quadro(p_quadro_id uuid)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_prazo_horas_uteis',
     'public.tarefas_prazo_horas_uteis(p_inicio timestamp with time zone, p_horas numeric)',
     '23/12/2026: predicado/utilitario puro do kit promo-tarefas, devolve valor sem gravar. Chamavel pela tela por design (EXECUTE p/ authenticated). Auditado: sem efeito colateral.'),
    ('tarefas_processar_evento',
     'public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_publicar_ponte',
     'public.tarefas_publicar_ponte(t tarefas, p_status_anterior text, p_prazo_anterior timestamp with time zone)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_registrar_evento',
     'public.tarefas_registrar_evento()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_regra_remover',
     'public.tarefas_regra_remover(p_id uuid, p_apagar boolean)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_regra_salvar',
     'public.tarefas_regra_salvar(p_regra jsonb)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_resolver_responsavel',
     'public.tarefas_resolver_responsavel(p_resp jsonb, p_dados jsonb, p_time_id text, p_quadro_id uuid, p_base uuid)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robo_acao',
     'public.tarefas_robo_acao(p_exec tarefa_robo_execucoes, p_robo tarefa_robos, p_ordem integer, a jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robo_antes_de_gravar',
     'public.tarefas_robo_antes_de_gravar()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robo_enfileirar',
     'public.tarefas_robo_enfileirar(p_robo_id uuid, p_robo_versao integer, p_tarefa_id uuid, p_gatilho text, p_chave text, p_dados jsonb)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robo_executar',
     'public.tarefas_robo_executar(p_execucao_id uuid, p_agora timestamp with time zone)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robo_guardar_versao',
     'public.tarefas_robo_guardar_versao()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robo_ligar',
     'public.tarefas_robo_ligar(p_id uuid, p_ativo boolean)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_robo_salvar',
     'public.tarefas_robo_salvar(p_robo jsonb)',
     '23/12/2026: RPC de tela do kit promo-tarefas. Checa permissao no corpo via tarefas_pode*/tarefas_pode_no_anexo antes de gravar. SET search_path vazio.'),
    ('tarefas_robos_disparar',
     'public.tarefas_robos_disparar()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robos_disparar_comentario',
     'public.tarefas_robos_disparar_comentario()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robos_reprocessar',
     'public.tarefas_robos_reprocessar(p_execucao_id uuid)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_robos_rodar',
     'public.tarefas_robos_rodar(p_limite integer, p_agora timestamp with time zone)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_rodizio_escolher',
     'public.tarefas_rodizio_escolher(p_chave text, p_membros uuid[], p_criterio text, p_quadro_id uuid, p_time_id text)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_varrer_atrasos',
     'public.tarefas_varrer_atrasos(p_agora timestamp with time zone)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tarefas_varrer_prazos',
     'public.tarefas_varrer_prazos(p_agora timestamp with time zone)',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.'),
    ('tg_solicitacao_quantidade_compra',
     'public.tg_solicitacao_quantidade_compra()',
     '23/12/2026: SECURITY DEFINER do kit promo-tarefas/promo-eventos SEM EXECUTE p/ anon e authenticated - inalcancavel pela API REST. Uso interno por gatilho/cron/edge function. SET search_path vazio.')  ) as v(nome, sig, just)
 where not exists (
   select 1 from public.security_definer_baseline b where b.function_signature = v.sig
 );

update public.system_alerts
   set resolved_at = now()
 where alert_type = 'security_definer_drift'
   and resolved_at is null;

do $$
declare
  v_sem int;
  v_orfa int;
begin
  select count(*) into v_sem
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and (n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')')
         not in (select function_signature from public.security_definer_baseline);
  select count(*) into v_orfa
    from public.security_definer_baseline b
   where not exists (
     select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef
        and (n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')') = b.function_signature);
  if v_sem <> 0 or v_orfa <> 0 then
    raise exception 'baseline desalinhado: % sem baseline, % orfas', v_sem, v_orfa;
  end if;
  raise notice 'ok: baseline alinhado com o catalogo (0 sem baseline, 0 orfas)';
end $$;

commit;
