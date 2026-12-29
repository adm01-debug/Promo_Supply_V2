// Runbooks operacionais por alert_type.
// Cada entrada descreve: sintoma, impacto e passos sugeridos de remediação.
// Mantido como código para versionamento e revisão em PRs.

export type Runbook = {
  title: string;
  symptom: string;
  impact: string;
  steps: string[];
  references?: { label: string; url: string }[];
};

const RUNBOOKS: Record<string, Runbook> = {
  xid_wraparound_warning: {
    title: "Aviso de XID Wraparound",
    symptom: "Idade de transação (datfrozenxid) aproximando-se do limite de 2 bilhões.",
    impact: "Se não tratado, o PostgreSQL entra em shutdown para prevenir corrupção.",
    steps: [
      "Rodar VACUUM (FREEZE, VERBOSE) nas maiores tabelas quentes.",
      "Verificar autovacuum_freeze_max_age e reduzir se necessário.",
      "Checar transações preparadas antigas (SELECT * FROM pg_prepared_xacts).",
      "Encerrar sessões idle-in-transaction antigas via pg_terminate_backend.",
    ],
  },
  replication_lag_critical: {
    title: "Lag de replicação crítico",
    symptom: "Réplica com mais de 60s de atraso em relação ao primary.",
    impact: "Leituras stale, failover arriscado e RPO comprometido.",
    steps: [
      "Verificar largura de banda entre primary e réplica.",
      "Checar consultas long-running na réplica (max_standby_streaming_delay).",
      "Confirmar wal_keep_size e slot de replicação ativo.",
      "Se persistir >5min, escalar para SRE de plantão.",
    ],
  },
  deadlock_detected: {
    title: "Deadlock detectado",
    symptom: "Uma ou mais transações abortadas por conflito de locks.",
    impact: "Falhas intermitentes de escrita e retries no cliente.",
    steps: [
      "Inspecionar deadlock_snapshots para ver as queries envolvidas.",
      "Ordenar acessos a tabelas sempre na mesma sequência no código.",
      "Reduzir escopo de transações (BEGIN/COMMIT curtos).",
      "Considerar SELECT ... FOR UPDATE SKIP LOCKED em filas.",
    ],
  },
  sequence_overflow_warning: {
    title: "Sequence próxima do overflow",
    symptom: "Sequência com >80% do valor máximo consumido.",
    impact: "Falhas de INSERT quando o teto for atingido (int4 → 2.1bi).",
    steps: [
      "Migrar coluna para BIGINT via ALTER TABLE ... ALTER COLUMN ... TYPE BIGINT.",
      "Ajustar a sequence com ALTER SEQUENCE ... AS bigint MAXVALUE ...",
      "Validar impacto em índices e FKs dependentes.",
    ],
  },
  unused_indexes_detected: {
    title: "Índices sem uso",
    symptom: "Índices com idx_scan = 0 há mais de 30 dias.",
    impact: "Escritas mais lentas e desperdício de espaço em disco.",
    steps: [
      "Confirmar via pg_stat_user_indexes que idx_scan continua 0.",
      "Verificar se o índice não é usado por constraint UNIQUE ou FK.",
      "DROP INDEX CONCURRENTLY em janela de baixo tráfego.",
    ],
  },
  fk_without_index: {
    title: "FK sem índice de suporte",
    symptom: "Chave estrangeira sem índice na coluna filha.",
    impact: "DELETE/UPDATE no pai varre a tabela filha inteira (seq scan).",
    steps: [
      "CREATE INDEX CONCURRENTLY em (coluna_fk) na tabela filha.",
      "Reexecutar public.scan_unindexed_foreign_keys() para confirmar remediação.",
    ],
  },
  long_running_transaction: {
    title: "Transação de longa duração",
    symptom: "Backend com transação aberta há mais de 5 minutos.",
    impact: "Bloqueia autovacuum, causa bloat e amplifica risco de wraparound.",
    steps: [
      "Identificar pid via pg_stat_activity (state, xact_start, query).",
      "Contatar o dono da sessão antes de encerrar, se possível.",
      "pg_terminate_backend(pid) em último caso.",
    ],
  },
  slack_webhook_down: {
    title: "Watchdog Slack falhando",
    symptom: "Envios para o webhook do Slack retornando erro consecutivo.",
    impact: "Alertas críticos podem não chegar ao time on-call.",
    steps: [
      "Validar URL do webhook em Secrets (SLACK_WEBHOOK_URL).",
      "Testar manualmente com curl -X POST -H 'Content-Type: application/json'.",
      "Se rotacionado, atualizar a secret e reprocessar fila de alertas.",
    ],
  },
  SYSTEM_ERROR: {
    title: "Erro de aplicacao registrado (SYSTEM_ERROR)",
    symptom:
      "Uma edge function gravou log com level='error' em public.telemetry_logs; o gatilho trigger_check_telemetry_alerts chamou public.check_telemetry_alerts(), que grava a severidade HIGH fixa.",
    impact:
      "Um alerta aberto significa 'houve erro nas ultimas 24h', nao '1 problema pendente': public.resolve_stale_system_error_alerts(), chamada por public.cron_watchdog() (job 123 cron-watchdog-15min, */15 * * * *), fecha o alerta 24h depois de metadata.last_seen. Erros repetidos do mesmo (message, tenant_id) viram metadata.occurrences na mesma linha.",
    steps: [
      "Ler o prefixo [<funcao>] do titulo: ele vem de supabase/functions/_shared/logger.ts:63 e diz qual edge falhou (91% dos 468 alertas sao [spot-api]).",
      "Conferir metadata.occurrences e metadata.last_seen: occurrences alto com last_seen antigo e rajada ja encerrada; last_seen recente e erro ativo.",
      "Ler o erro original em public.telemetry_logs (level='error', mesma message e janela) - o alerta so traz o texto sanitizado por sanitizeContext (supabase/functions/_shared/logger.ts:87).",
      "Para [spot-api], o resultado real da sincronizacao esta em public.spot_api_sync_log: o job 121 spot-api-sync-orders-30min usa net.http_post assincrono, entao 'succeeded' em cron.job_run_details nao prova que a SPOT respondeu.",
      "Resolvida a causa, nao e preciso fechar a mao: o watchdog fecha 24h apos o ultimo evento.",
    ],
  },
  xbz_sync_stalled: {
    title: "Espelho XBZ parado",
    symptom:
      "public.xbz_sync_watchdog() - o unico objeto do banco que insere este alerta - nao viu dado novo nem batimento de tenant nas ultimas 2h (greatest(v_last_data, v_tenant_hb) contra t.xbz_last_sync_at).",
    impact:
      "Preco, estoque e pedidos XBZ exibidos em Compras ficam velhos. A condicao usa coalesce(c.is_active,true) sem checar deleted_at, entao credencial desativada por soft delete continua gerando alerta.",
    steps: [
      "Abrir /catalogo-xbz, aba Espelho: ela mostra a ultima sincronizacao real (src/pages/catalogo-xbz/XbzEspelhoTab.tsx:23,47; limite de 2h em xbzEspelho.ts:99).",
      "Se a aba mostra o espelho em dia, o alerta e de outro tenant ou de credencial inativa - conferir metadata.tenant_id da linha.",
      "Procurar erro de credencial/autenticacao em public.telemetry_logs na mesma janela.",
      "Nunca resolver criando tabela, cron ou edge de catalogo neste projeto: produto, estoque e preco nascem no Promo Gifts V4 (AGENTS.md, secao Catalogo e fornecedores).",
      "Voltando o dado, o proprio xbz_sync_watchdog fecha o alerta no tique seguinte.",
    ],
  },
  stale_alerts: {
    title: "Alertas antigos sem tratamento (stale_alerts)",
    symptom:
      "public.scan_stale_alerts() (SECURITY DEFINER) encontrou alertas abertos ha muito tempo e mantem um alerta HIGH por origem (tipo + severidade), atualizado a cada varredura desde a migration 20261209160000.",
    impact:
      "Esta familia e invisivel nas telas hoje: /admin/telemetria corta pelo .limit(50) sobre created_at desc (src/components/admin/telemetry/SystemAlertsView.tsx:30 - 73 alertas sao mais novos) e /admin/health filtra .is('resolved_at', null) (src/pages/admin/HealthDashboard.tsx:244-248). So abre por URL direta.",
    steps: [
      "Abrir pelo id: /admin/health/alerts/<id>.",
      "Tratar os alertas citados em metadata antes de fechar este - ele e um resumo, nao a causa.",
      "Conferir se o scanner continua agendado: o cron run-all-health-scans-hourly ('17 * * * *') cobre os 13 scanners, inclusive scan_stale_alerts() (modelo em supabase/migrations/20260712195527_2f3ed84f-104a-4828-8d30-2e569a97d1e9.sql:114-126).",
    ],
  },
  "migrate-helper": {
    title: "Alerta fantasma da edge migrate-helper",
    symptom:
      "4 alertas HIGH gerados em 09-12/11/2026, quando public.check_telemetry_alerts() ainda nao tinha deduplicacao e gravava uma linha por evento.",
    impact:
      "Nenhum: a funcao migrate-helper foi removida do codigo e do projeto, e as 4 linhas estao fechadas com a nota de resolucao de 04/12 no proprio description.",
    steps: [
      "Nao ha acao: as 4 linhas estao resolvidas e a edge nao existe mais.",
      "Se o tipo reaparecer, algum cliente voltou a chamar a edge - procurar o chamador em public.telemetry_logs pela mesma janela.",
      "Ao conferir autoria de resolucao, lembrar que resolved_by e NULL em 100% da tabela (0 de 489 alertas resolvidos tem autor).",
    ],
  },
};

// Familias cujo alert_type carrega o nome do job/edge no final
// (ex.: cron_heartbeat.stale.check-expiry-alerts). Resolvidas por prefixo,
// porque busca por chave exata nunca casaria com elas.
const RUNBOOKS_POR_PREFIXO: Record<string, Runbook> = {
  "cron_heartbeat.stale.": {
    title: "Batimento de rotina atrasado (cron_heartbeat)",
    symptom:
      "public.cron_watchdog() (job 123, */15) viu cron_heartbeats.last_run_at mais velho que a folga de 7200s em relacao ao ultimo run do job em cron.job_run_details. O sufixo do alert_type e a edge/rotina.",
    impact:
      "Em geral falso positivo: nas 12 ocorrencias medidas, created_at do alerta e metadata.last_job_run sao simultaneos (delta de -8,7 ms a +40,3 ms) e todas fecharam em ~900s no tique seguinte - corrida de agendamento, nao rotina parada. Entrega tambem e fraca: 4 de 12 com dispatch_status='delivered', 8 com 'no_subscribers'.",
    steps: [
      "Comparar created_at do alerta com metadata.last_job_run: diferenca de milissegundos e corrida de agendamento, pode ignorar.",
      "So tratar como rotina parada se o alerta ficar aberto por mais de ~20 min (dois tiques do job 123).",
      "Conferir o run real em cron.job_run_details pelo jobname do sufixo e o batimento em public.cron_heartbeats - as edges so chamam upsert_cron_heartbeat (supabase/functions/_shared/cronHealth.ts:5,23,32,41), nenhuma insere alerta.",
      "Batimento compartilhado engana: os jobs 115 e 117 apontam para a mesma edge check-expiry-alerts, entao um batimento serve os dois e o alerta pode culpar o job errado (o comentario em public.cron_watchdog() promete prioridade por jobname, mas o SELECT nao implementa).",
    ],
  },
  "cron_watchdog.stalled.": {
    title: "Rotina sem execucao dentro do SLA (cron_watchdog)",
    symptom:
      "public.cron_watchdog() nao achou execucao do job dentro do SLA. O sufixo do alert_type e o jobname em cron.job.",
    impact:
      "Rotina de verdade parada atrasa o que ela entrega (cobranca de aprovacao, follow-up de cotacao, relatorio semanal). As 4 linhas existentes sao de 22/11/2026 e ja estao fechadas.",
    steps: [
      "Olhar metadata.last_run: null significa que o watchdog nunca viu execucao, e o SLA aplicado e greatest(periodo + 3600s, 600s) (supabase/migrations/20261205103000:109) - 10140 min para job semanal; o SLA de 3x o periodo vale so para job com historico.",
      "Conferir no cron.job se o jobname do sufixo existe e esta active, e em cron.job_run_details se houve run.",
      "Os jobs 113-120 fazem SELECT public._invoke_edge_function('<edge>') e o 121 usa public._invoke_spot_sync('getOrders'); a chamada e assincrona, entao 'succeeded' no cron nao prova que a edge respondeu - ler o log da propria edge.",
      "Linha nova nesta familia merece investigacao; as antigas de 22/11 nao.",
    ],
  },
  autovacuum_starvation: {
    title: "Autovacuum nao esta dando conta da tabela",
    symptom:
      "public.scan_autovacuum_starvation() achou tabela com percentual alto de linhas mortas e vacuum antigo. O metadata traz dead_pct, n_dead_tup, n_live_tup e last_vacuum_hours.",
    impact:
      "Tabela cresce em disco, consulta fica lenta e o risco de XID wraparound sobe. Em tabela de pedido ou cotacao isso aparece como tela lenta.",
    steps: [
      "Rodar o comando pronto em metadata.fix_sql (visivel em 'Metadata bruto' nesta tela).",
      "Se voltar a aparecer, baixar autovacuum_vacuum_scale_factor so dessa tabela (ALTER TABLE ... SET).",
      "Procurar transacao longa segurando o vacuum: o alerta long_running_txn costuma vir junto.",
    ],
  },
  toast_bloat: {
    title: "Tabela com TOAST inflado",
    symptom:
      "public.scan_toast_bloat() viu a parte TOAST (colunas JSONB/TEXT grandes) desproporcional ao heap. O metadata traz heap_mb, toast_mb, toast_ratio e large_columns.",
    impact: "Disco e backup crescem, e leitura dessas colunas fica caras.",
    steps: [
      "Ver em metadata.large_columns qual coluna pesa.",
      "Avaliar compressao LZ4 na coluna (ALTER TABLE ... ALTER COLUMN ... SET COMPRESSION lz4) - a sugestao vem no proprio metadata.",
      "Se for log ou payload historico, decidir retencao com o dono antes de apagar nada.",
    ],
  },
  replication_slot: {
    title: "Slot de replicacao retendo WAL",
    symptom:
      "public.scan_replication_slots() achou slot com atraso de WAL alto ou inativo. O metadata traz slot_name, wal_lag_pretty, is_active e xmin_age.",
    impact:
      "Slot inativo impede o Postgres de descartar WAL: o disco enche e o banco para de aceitar escrita. E tambem travam vacuum pelo xmin preso.",
    steps: [
      "Conferir is_active no metadata: slot inativo e o caso grave.",
      "Identificar quem deveria consumir o slot (replica, CDC, ferramenta de ETL) antes de remover.",
      "Slot orfao confirmado: remover com pg_drop_replication_slot(slot_name) - destrutivo para quem o consome, confirmar com o dono.",
    ],
  },
  replication_conflict_spike: {
    title: "Pico de conflitos de replicacao",
    symptom:
      "public.scan_deadlocks_and_conflicts() mediu aumento de conflitos por hora em replica. O metadata traz conflicts_per_hour, delta_conflicts e elapsed_minutes.",
    impact: "Consulta em replica e cancelada no meio; relatorio que le da replica falha de forma intermitente.",
    steps: [
      "Rodar o metadata.diagnostic_sql para ver o tipo de conflito.",
      "Conflito de snapshot: avaliar hot_standby_feedback ou max_standby_streaming_delay.",
      "Se o pico for pontual e nao repetir na proxima hora, nao ha acao.",
    ],
  },
  invalid_index: {
    title: "Indice invalido",
    symptom:
      "public.scan_invalid_and_duplicate_indexes() achou indice com indisvalid/indisready falso - sobra de CREATE INDEX CONCURRENTLY interrompido.",
    impact: "O indice ocupa disco, e mantido nas escritas e nao e usado por consulta nenhuma.",
    steps: [
      "Confirmar pelo metadata.diagnostic_sql que ainda esta invalido.",
      "DROP INDEX CONCURRENTLY no indice de metadata.index_name.",
      "Recriar com CREATE INDEX CONCURRENTLY e acompanhar ate o fim, para nao deixar outro invalido.",
    ],
  },
  duplicate_index: {
    title: "Indice duplicado",
    symptom:
      "public.scan_invalid_and_duplicate_indexes() achou dois ou mais indices com a mesma definicao. O metadata diz qual manter (keep_index) e qual sobra (duplicate_index).",
    impact: "Escrita paga duas vezes pelo mesmo indice e o espaco em metadata.size_bytes esta desperdicado.",
    steps: [
      "Conferir que o duplicado nao sustenta constraint UNIQUE nem FK.",
      "Rodar o metadata.fix_sql (DROP INDEX CONCURRENTLY do duplicado) em horario de baixo movimento.",
      "Reexecutar o scanner para confirmar que o alerta nao volta.",
    ],
  },
  lock_wait: {
    title: "Consulta travada esperando lock",
    symptom:
      "public.scan_lock_waits() achou sessao bloqueada por outra. O metadata traz blocked_pid, blocker_pid, wait_seconds, lock_type e as duas queries.",
    impact: "Usuario ve tela parada ou erro de timeout; se o bloqueador for transacao aberta, o travamento nao se resolve sozinho.",
    steps: [
      "Ler metadata.blocker_query: ela diz quem esta segurando.",
      "Avisar o dono da sessao antes de derrubar, quando houver como identificar.",
      "Em ultimo caso, pg_terminate_backend(metadata.blocker_pid) - o metadata.fix_sql ja vem pronto.",
    ],
  },
  schema_hygiene_updated_at: {
    title: "Tabela com updated_at que ninguem atualiza",
    symptom:
      "public.scan_schema_hygiene() achou tabela com coluna updated_at mas sem gatilho BEFORE UPDATE chamando update_updated_at_column(). Severidade MEDIUM, deduplicada por tabela por 30 dias.",
    impact:
      "O updated_at so muda se o codigo mandar o valor na mao: a data de alteracao mente, auditoria perde o rastro e cache por data de alteracao nao invalida.",
    steps: [
      "Rodar o CREATE TRIGGER pronto em metadata.fix_sql para a tabela de metadata.table_name.",
      "Conferir com metadata.diagnostic_sql que o gatilho ficou ativo.",
      "Como e MEDIUM, o sininho do topo nao toca por este tipo - acompanhar pela tela de alertas.",
    ],
  },
  health_scan_failure: {
    title: "Scanner de saude falhou",
    symptom:
      "public.run_all_health_scans() terminou com pelo menos um dos 13 scanners em erro e abriu um alerta CRITICAL. O metadata traz run_id e o resultado de cada scanner.",
    impact:
      "Enquanto um scanner falha, a familia de problema que ele vigia fica sem deteccao - e o silencio parece saude.",
    steps: [
      "Ler metadata.results e achar o scanner com ok=false e a mensagem de erro.",
      "Confirmar em public.health_scan_runs pelo run_id (o job 1 apaga esse historico depois de 7 dias).",
      "Erro de permissao ou objeto inexistente e bug do scanner: corrigir por migration, nao desligar o cron run-all-health-scans-hourly.",
    ],
  },
  security_definer_drift: {
    title: "Funcao com permissao elevada fora do inventario aprovado",
    symptom:
      "public.scan_security_definer_drift() comparou as funcoes SECURITY DEFINER de public com public.security_definer_baseline e achou diferenca. metadata.added traz as que existem e nao estao aprovadas; metadata.removed, as que o baseline cita e nao existem mais. HIGH quando ha adicao, MEDIUM quando so ha remocao. Um alerta aberto por vez: o cron security-definer-drift-daily (05:23 UTC) atualiza o mesmo alerta.",
    impact:
      "Funcao SECURITY DEFINER roda com o poder do dono do banco e passa por cima da RLS. Uma que entrou sem revisao e caminho pronto para ler ou escrever dado de qualquer empresa; uma que saiu pode ter deixado tela ou gatilho chamando o que nao existe.",
    steps: [
      "Ler metadata.added e decidir por assinatura: legitima (aprovar) ou nao deveria ser SECURITY DEFINER (corrigir por migration).",
      "Aprovar e dar INSERT da assinatura em public.security_definer_baseline por migration, com quem aprovou no commit.",
      "Ler metadata.removed e tirar do baseline o que foi removido de proposito; se a remocao nao foi intencional, a funcao faltando e o bug.",
      "Depois de ajustar, rodar SELECT public.scan_security_definer_drift(): sem diferenca o alerta se fecha sozinho (resolved_at).",
    ],
  },
  temp_file_spill: {
    title: "Consulta derramando em disco",
    symptom:
      "public.scan_temp_files_spill() comparou pg_stat_database com o snapshot da hora anterior em public.temp_file_snapshots e viu o banco escrevendo arquivo temporario. metadata traz delta_bytes, delta_files e o SQL de diagnostico. MEDIUM a partir de 100 MB na hora, HIGH a partir de 1 GB, CRITICAL a partir de 10 GB; um unico alerta aberto por banco (dedupe_key temp_spill:<banco>), atualizado no lugar enquanto o spill continua e fechado sozinho na primeira rodada em que o banco nao derrama mais nada.",
    impact:
      "Sort ou hash join que nao cabe na memoria vai para o disco: a consulta que derrama fica lenta e disputa disco com todo o resto, entao a tela de quem nem usa aquela consulta tambem demora.",
    steps: [
      "Rodar o SQL de metadata.diagnostic_sql para ver quais consultas escrevem mais temp_blks_written.",
      "Na consulta campea, procurar ORDER BY ou agregacao sem indice que sustente a ordem - indice certo elimina o sort.",
      "Enquanto nao houver indice, subir work_mem so naquela sessao (SET LOCAL work_mem) em vez de no banco todo.",
      "Pico pontual de importacao ou relatorio grande nao e defeito: resolver o alerta e seguir.",
    ],
  },
  idle_in_transaction: {
    title: "Sessao parada com transacao aberta",
    symptom:
      "public.scan_idle_in_transaction() achou sessao em pg_stat_activity no estado 'idle in transaction' (ou aborted) acima do limite. metadata traz pid, usuario, aplicacao, idade da transacao e a ultima consulta; um alerta por pid enquanto o anterior estiver aberto.",
    impact:
      "Transacao aberta segura lock e impede o VACUUM de limpar versao antiga de linha: a tabela incha, a consulta de todo mundo fica lenta e a escrita de outro usuario pode travar esperando o lock.",
    steps: [
      "Confirmar que a sessao ainda existe: SELECT pid, state, xact_start, query FROM pg_stat_activity WHERE pid = <metadata.pid>.",
      "Olhar metadata.application_name: pool da aplicacao que esqueceu o commit, sessao de MCP/psql aberta por engano ou job que morreu no meio.",
      "Sessao abandonada e sem dono: encerrar com SELECT pg_terminate_backend(<pid>) - o rollback e automatico.",
      "Se repetir no mesmo application_name, a causa esta no cliente (falta commit/rollback no caminho de erro), nao no banco.",
    ],
  },
  "scan_sla_": {
    title: "Scanner de saude fora do SLA",
    symptom:
      "public.scan_scan_runs_sla() (cron scan-runs-sla-hourly, minuto 47) comparou public.admin_scan_runs_sla_status() com o SLA de cada scanner catalogado. O sufixo do alert_type e a gravidade: 'late' abre HIGH, 'critical' abre CRITICAL. metadata traz scan_name, age_minutes, sla_minutes e last_status.",
    impact:
      "Scanner atrasado nao e' defeito visivel na tela, e sim cegueira: enquanto ele nao roda, o problema que ele vigia (retencao de LGPD, KPI do painel, drift de SECURITY DEFINER) acontece sem alerta nenhum.",
    steps: [
      "Olhar metadata.scan_name e conferir o job em cron.job e a ultima execucao em cron.job_run_details.",
      "last_status com erro: ler a mensagem do run; atraso sem erro costuma ser job inativo ou desagendado.",
      "O proprio scanner resolve o alerta quando o scan volta a rodar dentro do SLA (resolution_reason scanner_back_to_ok), entao nao precisa fechar a mao.",
      "Scanner removido do catalogo tambem fecha sozinho, com resolution_reason scanner_removed_from_catalog.",
    ],
  },
  slow_query_hotspot: {
    title: "Consulta lenta repetida",
    symptom:
      "public.scan_slow_query_hotspots() achou em extensions.pg_stat_statements consulta com 50 chamadas ou mais e media de 500 ms ou mais, fora dos papeis de administracao. MEDIUM a partir de 500 ms, HIGH a partir de 2 s, CRITICAL a partir de 10 s; no maximo 20 por rodada e um alerta por consulta a cada 6 horas. metadata traz queryid, mean_ms, calls, total_ms e o SQL de diagnostico.",
    impact:
      "Nao e' erro, e' espera: a tela que depende dessa consulta demora na mesma proporcao, e o tempo total (total_ms) e' CPU do banco que falta para todo o resto. Media alta com muitas chamadas e' o que derruba a percepcao de lentidao do sistema.",
    steps: [
      "Pegar o texto completo com o SQL de metadata.diagnostic_sql (o snippet do alerta tem 300 caracteres).",
      "Rodar EXPLAIN (ANALYZE, BUFFERS) nesse texto: procurar Seq Scan em tabela grande, JOIN sem indice ou sort indo para o disco.",
      "Media alta com stddev_ms alto e' plano instavel (parametro ruim ou estatistica velha): rodar ANALYZE na tabela antes de criar indice.",
      "Consulta de catalogo ou do painel do Supabase nao conta como defeito do produto - pg_timezone_names ja esta excluida de proposito.",
    ],
  },
  db_connection_saturation: {
    title: "Conexoes do banco perto do limite",
    symptom:
      "public.scan_connection_saturation() comparou pg_stat_activity com max_connections. Abre HIGH a partir de 70% e CRITICAL a partir de 90%; metadata traz total_connections, max_connections, usage_pct, a quebra por estado (by_state) e as 5 aplicacoes com mais conexoes (top_apps). Nao tem guarda de repeticao: enquanto o uso ficar acima do limite, repete um alerta por hora de proposito.",
    impact:
      "Quando as conexoes acabam, o banco recusa a proxima: login, busca e aprovacao passam a dar erro para todo mundo ao mesmo tempo. Medido em 06/12/2026 o uso era de 15 de 60 conexoes (25%), entao alerta aqui e' mudanca de patamar, nao ruido.",
    steps: [
      "Olhar metadata.top_apps: uma aplicacao com dezenas de conexoes e' pool mal configurado ou processo que nao devolve conexao.",
      "Olhar metadata.by_state: muita conexao em 'idle in transaction' e' o bug de BEGIN sem COMMIT - ver tambem o runbook de transacao aberta.",
      "Sobrecarga real de trafego: usar o pooler (porta 6543, modo transaction) nas chamadas do front em vez de conexao direta.",
      "Nunca subir max_connections como primeira reacao: cada conexao custa memoria e o banco pode ficar pior do que esta.",
    ],
  },
  low_cache_hit_ratio: {
    title: "Banco lendo do disco em vez da memoria",
    symptom:
      "public.scan_cache_hit_ratio() comparou leitura em cache com leitura em disco por tabela (pg_statio_user_tables) e achou taxa abaixo de 95% com pelo menos 10000 leituras. metadata traz a tabela, heap_ratio e idx_ratio; uma tabela alertada no maximo uma vez por dia.",
    impact:
      "Taxa baixa significa que a tabela nao cabe na memoria do banco: cada consulta nela vai ao disco e demora muito mais, mesmo com indice certo. Costuma anteceder a reclamacao de 'o sistema ficou lento' sem erro nenhum na tela.",
    steps: [
      "Ver o tamanho da tabela citada em metadata: tabela que cresceu e passou a nao caber e' retencao de dado faltando, nao falta de memoria.",
      "idx_ratio baixo com heap_ratio alto aponta indice grande demais ou pouco usado - cruzar com o alerta de indice sem uso.",
      "Tabela de log ou historico: aplicar retencao ou particionar antes de pensar em plano maior.",
      "Se a tabela e' pequena e a taxa e' baixa, costuma ser acesso raro (cache frio) e nao defeito: resolver o alerta e seguir.",
    ],
  },
  fk_missing_cascade: {
    title: "Chaves estrangeiras sem politica de exclusao",
    symptom:
      "public.scan_fk_without_cascade() varreu as FK de public e achou as que estao em ON DELETE NO ACTION (ou com UPDATE NO ACTION). O alerta e' um por gravidade, nao um por chave: HIGH quando o pai e' tenants/organizations/profiles/user_roles, MEDIUM nos outros pais, LOW quando so o UPDATE esta sem politica. metadata traz total, as 20 primeiras em amostra (cada uma com coluna, se a coluna e obrigatoria e o suggested_sql ja com a politica certa daquele caso) e o diagnostic_sql que lista todas.",
    impact:
      "Sem politica de exclusao, apagar um cliente, uma empresa ou um usuario trava com erro de chave estrangeira, ou deixa registro orfao que aparece na tela sem dono. E' o que faz 'excluir' falhar sem explicacao e o que suja relatorio.",
    steps: [
      "Comecar pelo nivel HIGH: sao as FK que apontam para tenant/empresa/usuario, onde a exclusao e' pedida de verdade.",
      "Rodar o diagnostic_sql do metadata (public.scan_fk_without_cascade_listar()) para ver a lista completa do nivel.",
      "O suggested_sql ja vem com a politica do caso e o motivo no comentario: RESTRICT quando o pai e tenant/empresa/usuario (exclusao tem de falhar alto, nao varrer o tenant em silencio), SET NULL quando a coluna aceita nulo, CASCADE so quando a coluna e obrigatoria. Documento fiscal congelado nunca deve cair em CASCADE.",
      "Aplicar o suggested_sql em migration, uma tabela por vez, e conferir depois que o DELETE do pai faz o que foi decidido.",
    ],
  },
  db_missing_pk_or_replica_identity: {
    title: "Tabela sem chave primaria utilizavel",
    symptom:
      "public.scan_tables_without_pk() varreu as tabelas permanentes de public e achou tabela sem chave primaria, ou com REPLICA IDENTITY quebrada (NOTHING, DEFAULT sem PK, ou apontando para indice invalido). CRITICAL quando a tabela esta numa publicacao de replicacao, quando a identity e' NOTHING ou quando passa de 1 milhao de linhas; HIGH nos outros casos. metadata traz table_name, finding, estimated_rows, replica_identity, in_publication e o fix_sql.",
    impact:
      "Sem chave primaria nao existe 'esta linha': editar ou excluir um registro pela tela pode pegar a linha errada ou nao pegar nenhuma, e duplicata entra sem ninguem barrar. Se a tabela estiver em replicacao, o UPDATE e o DELETE nem chegam ao destino - o relatorio fica desatualizado sem erro na tela.",
    steps: [
      "Olhar table_name e finding no metadata: tabela nova criada por migration sem PK e' o caso comum, e o conserto e' na migration.",
      "Antes de aplicar o fix_sql de no_primary_key, conferir se a tabela ja tem coluna que identifica a linha (um id, um par de colunas unico): usar ela em vez de criar um id novo.",
      "Se houver duplicata, o ADD PRIMARY KEY falha - limpar a duplicata primeiro, com o dono decidindo qual linha fica.",
      "Tabela em publicacao (in_publication=true) e' prioridade: ate ela ter identity valida, alteracao nela nao replica.",
    ],
  },
  financeiro_recusou_aviso: {
    title: "Financeiro recusou um aviso de Compras",
    symptom:
      "O Finance recebeu o pedido de pagamento, o encerramento ou a solução de ocorrência desta OC e não aceitou o conteúdo (evento compra.aviso_recusado).",
    impact:
      "Nada mudou no Financeiro: as parcelas e o saldo continuam como estavam antes do aviso recusado. O pagamento pode atrasar até Compras corrigir.",
    steps: [
      "Abrir a OC pelo metadata.pedido_id e ler a frase do Financeiro na aba de pagamentos.",
      "Corrigir o que ela pede e enviar de novo. O alerta fecha sozinho quando o Financeiro aceitar.",
      "Se a frase pedir o TI, olhar evento_inbox_erros no Finance pelo metadata.aviso_id.",
    ],
  },
  triagem_: {
    title: "Triagem do fabricante nao liberou o saldo da OC",
    symptom:
      "O evento triagem.ok do Estoki chegou pela edge eventos-inbox e a RPC public.registrar_triagem_ok gravou a conferencia do fabricante na OC: triagem_parcial (liberacao='parcial'), triagem_retenida (OC ainda nao aprovada pelo Compras) ou triagem_conferir_quantidade (OC com mais de um item, entao a quantidade recebida nao e escrita no item). metadata traz pedido_id, evento_id, liberacao, quantidades, lote e estoki_triagem_id.",
    impact:
      "O saldo do fabricado (RN-21 / DD-48) so vai para o Financeiro com liberacao total e OC ja aprovada - nos outros casos o dinheiro fica retido. A OC nao muda de status nem ganha data_entrega por causa da triagem: quem marca recebimento continua sendo o conferente/Compras.",
    steps: [
      "Abrir a OC pelo metadata.pedido_id e ler o cartao 'Triagem do fabricante' na aba de pagamentos: ele mostra liberacao, quantidades, lote e a triagem do Estoki.",
      "triagem_parcial: conferir com o fabricante a quantidade que faltou e esperar nova triagem total; o alerta fecha sozinho quando a triagem total chegar.",
      "triagem_retenida: a OC ainda esta pendente no Compras - aprovar a OC e pedir nova triagem ao Estoki, ou liberar o restante pela conferencia de Compras.",
      "triagem_conferir_quantidade: OC com mais de um item; conferir item por item a mao antes de mexer no pagamento.",
      "Nao resolver o alerta sem conferir a OC: fechar aqui nao libera parcela nenhuma no Financeiro.",
    ],
  },
};

// Os 8 runbooks acima nasceram com chaves que nenhum scanner gera: o texto esta
// certo, a chave nao. Estes apelidos ligam o alert_type real ao runbook existente,
// em vez de duplicar o texto.
const ALIAS_DE_TIPO: Record<string, string> = {
  xid_wraparound: "xid_wraparound_warning",
  xid_wraparound_db: "xid_wraparound_warning",
  sequence_exhaustion: "sequence_overflow_warning",
  unused_index: "unused_indexes_detected",
  unindexed_fk: "fk_without_index",
  long_running_txn: "long_running_transaction",
  deadlock_spike: "deadlock_detected",
};

const GENERIC_RUNBOOK: Runbook = {
  title: "Runbook genérico",
  symptom: "Alerta sem runbook dedicado ainda.",
  impact: "Investigação manual necessária.",
  steps: [
    "Verificar metadata do alerta para pistas do scanner que disparou.",
    "Consultar health_scan_runs para ver a execução correspondente.",
    "Cruzar com logs de audit_logs e telemetry_logs no mesmo horário.",
    "Registrar aprendizado em DOCS/CODEBASE_ATLAS após resolução.",
  ],
};

export function getRunbook(alertType: string | null | undefined): Runbook {
  if (!alertType) return GENERIC_RUNBOOK;
  const exato = RUNBOOKS[alertType];
  if (exato) return exato;
  const apelido = ALIAS_DE_TIPO[alertType];
  if (apelido && RUNBOOKS[apelido]) return RUNBOOKS[apelido];
  const prefixo = Object.keys(RUNBOOKS_POR_PREFIXO)
    .filter((p) => alertType.startsWith(p))
    .sort((a, b) => b.length - a.length)[0];
  return prefixo ? RUNBOOKS_POR_PREFIXO[prefixo] : GENERIC_RUNBOOK;
}
