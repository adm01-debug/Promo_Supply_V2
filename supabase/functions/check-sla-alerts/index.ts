import { verifyCronSecret, getAuthUser, buildCorsHeaders } from "../_shared/security.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { EdgeLogger } from "../_shared/logger.ts";
import { recordCronHeartbeat } from "../_shared/cronHealth.ts";
import { detectConsecutiveFailures } from "./failures.ts";
import { insertNotification } from "../_shared/notifications.ts";
import {
  carregarDestinatariosPorPapel,
  destinatariosDoTenant,
} from "../_shared/destinatariosPorPapel.ts";
import { carregarLimitesSla, faixaDoPrazo, somarDias } from "./limitesSla.ts";
import { cobrarPrazoDosFornecedores, dataBR, diaEmSaoPaulo } from "./prazoFornecedor.ts";

/** Papeis que recebem aviso de pagamento vencido. */
const PAPEIS_PAGAMENTO = ["admin", "finance"] as const;

// A edge importa a lib flutuante (@2): `ReturnType<typeof createClient>` resolve
// para uma instanciacao diferente do client real. `Db` documenta o contrato
// minimo usado pelas helpers locais, a mesma convencao de _shared/notifications.ts.
// deno-lint-ignore no-explicit-any
type Db = any;

interface AlertResult {
  sla_warnings: number;
  sla_critical: number;
  pending_approvals: number;
  overdue_payments: number;
  integration_failures_detected: number;
  notifications_sent: number;
  notifications_skipped: number;
  prazo_pedidos_em_risco: number;
  prazo_cobrancas: number;
  prazo_grupos: number;
  prazo_fornecedores: number;
  prazo_sem_comprador: number;
  prazo_sem_contato: number;
}

async function insertIfNotDuplicate(
  supabase: Db,
  notif: { user_id: string; tenant_id?: string | null; type: string; title: string; message: string; priority: string; data?: Record<string, unknown>; action_url?: string; action_label?: string },
  today: string
): Promise<boolean> {
  const res = await insertNotification(supabase, notif, { dedupeSince: today });
  return res.ok;
}


const INTEGRATION_FAILURE_THRESHOLD = 3;
const INTEGRATION_LOOKBACK_MS = 6 * 60 * 60 * 1000; // 6h: só alerta falhas numa janela recente

const INTEGRATION_SOURCES = [
  { table: 'spot_api_sync_log' as const, keyColumn: 'endpoint', label: 'SPOT' },
] as const;

interface IntegrationFailure {
  label: string;
  name: string;
  count: number;
  lastAt: string;
}

async function detectIntegrationFailures(
  supabase: Db
): Promise<IntegrationFailure[]> {
  const now = Date.now();
  const failures: IntegrationFailure[] = [];

  for (const source of INTEGRATION_SOURCES) {
    const select = `status, created_at, error_message, ${source.keyColumn}`;
    const { data, error } = await supabase
      .from(source.table)
      .select(select)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error || !data) {
      console.warn(JSON.stringify({ level: 'WARN', event: 'integration_failure_check_skip', table: source.table, error: String(error) }));
      continue;
    }

    const rows = (data as Array<Record<string, string>>).map((row) => ({
      key: String(row[source.keyColumn] ?? 'desconhecido'),
      status: row.status,
      created_at: row.created_at,
    }));
    const detected = detectConsecutiveFailures(rows, INTEGRATION_FAILURE_THRESHOLD, INTEGRATION_LOOKBACK_MS, now);
    for (const f of detected) {
      failures.push({ label: source.label, name: f.key, count: f.count, lastAt: f.lastAt });
    }
  }

  return failures;
}

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: cors });
  }
  // Invocacao por cron (pg_net) usa CRON_SECRET; o botao manual do front
  // envia o JWT do usuario autenticado. Aceitamos ambas: cron autorizado ou
  // usuario valido (ex: membro logado acionando a verificacao na UI).
  let authorized = false;
  const cronDenied = verifyCronSecret(req);
  if (!cronDenied) {
    authorized = true;
  } else {
    const { user } = await getAuthUser(req);
    if (user) authorized = true;
  }
  if (!authorized) {
    // `cronDenied` e sempre uma Response neste ramo; o fallback garante que o
    // handler nunca devolva null para o Deno.serve.
    return cronDenied ?? new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  // O logger nasce fora do try para o catch conseguir persistir a falha em
  // telemetry_logs: dentro do bloco ele saia do escopo e o catch estourava
  // ReferenceError antes de registrar o erro.
  const requestId = req.headers.get('x-request-id') || crypto.randomUUID();
  const logger = new EdgeLogger('check-sla-alerts', requestId);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    logger.info('Starting SLA and alerts check...');

    const now = new Date();
    // Dia civil de Sao Paulo: em UTC, entre 21h e 24h o `toISOString()` ja
    // esta no dia seguinte e o pedido com previsao para hoje saia vencido.
    const today = diaEmSaoPaulo(now);
    const limites = await carregarLimitesSla(supabase, logger);

    const result: AlertResult = {
      sla_warnings: 0,
      sla_critical: 0,
      pending_approvals: 0,
      overdue_payments: 0,
      integration_failures_detected: 0,
      notifications_sent: 0,
      notifications_skipped: 0,
      prazo_pedidos_em_risco: 0,
      prazo_cobrancas: 0,
      prazo_grupos: 0,
      prazo_fornecedores: 0,
      prazo_sem_comprador: 0,
      prazo_sem_contato: 0,
    };

    // 1. Check for orders with SLA warnings (janela de atencao da empresa)
    const { data: warningRows, error: ordersWarningError } = await supabase
      .from('pedidos')
      .select('id, numero, data_previsao, fornecedor:fornecedores(razao_social), comprador_id, tenant_id')
      .in('status', ['pendente', 'aprovado', 'enviado', 'em_transito'])
      .lte('data_previsao', somarDias(now, limites.maiorAtencao))
      .gt('data_previsao', today);

    if (ordersWarningError) {
      logger.error('Error checking order SLA warnings', { error: ordersWarningError });
    } else {
      const ordersWarning = (warningRows ?? []).filter(
        (o) => faixaDoPrazo(o.data_previsao!, now, limites.de(o.tenant_id)) === 'atencao',
      );
      result.sla_warnings = ordersWarning.length;
      logger.info(`Found ${result.sla_warnings} orders with SLA warnings`);

      for (const order of ordersWarning) {
        if (order.comprador_id) {
          const sent = await insertIfNotDuplicate(supabase, {
            user_id: order.comprador_id,
            tenant_id: order.tenant_id,
            type: 'sla_warning',
            title: `Alerta SLA: ${order.numero}`,
            message: `Pedido ${order.numero} vence em breve (${dataBR(order.data_previsao!)})`,
            priority: 'high',
            data: { pedido_id: order.id, pedido_numero: order.numero },
            action_url: `/pedidos?id=${order.id}`,
            action_label: 'Ver Pedido',
          }, today);
          if (sent) result.notifications_sent++;
          else result.notifications_skipped++;
        }
      }
    }

    // 2. Check for orders with critical SLA (janela critica da empresa ou vencido)
    const { data: criticalRows, error: ordersCriticalError } = await supabase
      .from('pedidos')
      .select('id, numero, data_previsao, fornecedor:fornecedores(razao_social), comprador_id, tenant_id')
      .in('status', ['pendente', 'aprovado', 'enviado', 'em_transito'])
      .lte('data_previsao', somarDias(now, limites.maiorCritico));

    if (ordersCriticalError) {
      logger.error('Error checking critical SLA', { error: ordersCriticalError });
    } else {
      const ordersCritical = (criticalRows ?? []).filter(
        (o) => faixaDoPrazo(o.data_previsao!, now, limites.de(o.tenant_id)) === 'critico',
      );
      result.sla_critical = ordersCritical.length;
      logger.info(`Found ${result.sla_critical} orders with critical SLA`);

      for (const order of ordersCritical) {
        if (order.comprador_id) {
          const isOverdue = order.data_previsao!.slice(0, 10) < today;
          const sent = await insertIfNotDuplicate(supabase, {
            user_id: order.comprador_id,
            tenant_id: order.tenant_id,
            type: isOverdue ? 'sla_overdue' : 'sla_critical',
            title: isOverdue ? `SLA Vencido: ${order.numero}` : `SLA Crítico: ${order.numero}`,
            message: `Pedido ${order.numero} ${isOverdue ? 'está atrasado' : order.data_previsao === today ? 'vence hoje' : `vence em ${new Date(order.data_previsao!).toLocaleDateString('pt-BR')}`}!`,
            priority: 'critical',
            data: { pedido_id: order.id, pedido_numero: order.numero },
            action_url: `/pedidos?id=${order.id}`,
            action_label: 'Ver Pedido',
          }, today);
          if (sent) result.notifications_sent++;
          else result.notifications_skipped++;
        }
      }
    }

    // 3. Check for pending approvals (solicitações)
    const { data: pendingApprovals, error: approvalsError } = await supabase
      .from('solicitacoes')
      .select('id, numero, titulo, solicitante_id, aprovador_id, tenant_id')
      .eq('status', 'pendente')
      .order('created_at', { ascending: true })
      .limit(20);

    if (approvalsError) {
      logger.error('Error checking pending approvals', { error: approvalsError });
    } else {
      result.pending_approvals = pendingApprovals?.length || 0;
      logger.info(`Found ${result.pending_approvals} pending approvals`);

      const { data: approvers } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'coordinator']);

      const approverIds = [...new Set((approvers || []).map(a => a.user_id))];

      if (result.pending_approvals > 0 && approverIds.length > 0) {
        for (const approverId of approverIds) {
          const sent = await insertIfNotDuplicate(supabase, {
            user_id: approverId,
            type: 'order_created',
            title: `${result.pending_approvals} Aprovações Pendentes`,
            message: `Existem ${result.pending_approvals} solicitações aguardando aprovação`,
            priority: 'medium',
            data: { count: result.pending_approvals },
            action_url: '/aprovacoes',
            action_label: 'Ver Aprovações',
          }, today);
          if (sent) result.notifications_sent++;
          else result.notifications_skipped++;
        }
      }
    }

    // 4. Check for overdue payments
    const { data: overduePayments, error: paymentsError } = await supabase
      .from('pagamentos')
      .select('id, numero, data_vencimento, valor, fornecedor:fornecedores(razao_social), created_by, tenant_id')
      .in('status', ['pendente', 'aprovado'])
      .lt('data_vencimento', today);

    if (paymentsError) {
      logger.error('Error checking overdue payments', { error: paymentsError });
    } else {
      result.overdue_payments = overduePayments?.length || 0;
      logger.info(`Found ${result.overdue_payments} overdue payments`);

      // `user_roles` nao tem tenant: `.in('role', ['admin','finance'])` devolve o
      // financeiro de TODAS as empresas, e o laco abaixo notificava cada pagamento
      // vencido a essa lista inteira. Estampar `tenant_id: payment.tenant_id` na
      // linha nao resolvia -- o `user_id` que recebe continuava sendo de outra
      // empresa. Com um segundo cliente na base, o financeiro de um veria o
      // vencimento do outro. O tenant de cada destinatario vem do proprio perfil.
      const destinatariosFinanceiro = await carregarDestinatariosPorPapel(
        supabase,
        PAPEIS_PAGAMENTO,
      );

      for (const payment of overduePayments || []) {
        for (const userId of destinatariosDoTenant(destinatariosFinanceiro, payment.tenant_id)) {
          const sent = await insertIfNotDuplicate(supabase, {
            user_id: userId,
            tenant_id: payment.tenant_id,
            type: 'payment_overdue',
            title: `Pagamento Vencido: ${payment.numero}`,
            message: `Pagamento ${payment.numero} de R$ ${Number(payment.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} está vencido`,
            priority: 'critical',
            data: { pagamento_id: payment.id, pagamento_numero: payment.numero },
            action_url: '/pagamentos',
            action_label: 'Ver Pagamento',
          }, today);
          if (sent) result.notifications_sent++;
          else result.notifications_skipped++;
        }
      }
    }

    // 5. Detect repeated consecutive integration failures (SPOT sync, ERP sync)
    const integrationFailures = await detectIntegrationFailures(supabase);
    result.integration_failures_detected = integrationFailures.length;

    if (integrationFailures.length > 0) {
      const { data: admins } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'coordinator']);
      const adminIds = [...new Set((admins || []).map(a => a.user_id))];

      for (const failure of integrationFailures) {
        const title = `Integração ${failure.label}: ${failure.count} falhas consecutivas`;
        const message = `A integração ${failure.label} (${failure.name}) acumula **${failure.count} falhas consecutivas** desde ${new Date(failure.lastAt).toLocaleString('pt-BR')}. Verifique o credenciamento e a disponibilidade do serviço.`;
        for (const userId of adminIds) {
          const sent = await insertIfNotDuplicate(supabase, {
            user_id: userId,
            type: 'integration_failure',
            title,
            message,
            priority: 'critical',
            data: { integration: failure.label, name: failure.name, count: failure.count, last_at: failure.lastAt },
            action_url: '/catalogo-spot',
            action_label: 'Ver Integrações',
          }, today);
          if (sent) result.notifications_sent++;
          else result.notifications_skipped++;
        }
      }
      logger.warn('Integration failures detected', { failures: integrationFailures });
    }

    // 6. Cobranca de prazo do fornecedor (tarefa [28] da coordenacao): pedido em
    // risco vira aviso ao comprador, mensagem no grupo de compras e, quando o
    // cadastro do fornecedor tem telefone, cobranca direta pelo Zapp. A
    // notificacao ao comprador e a trava: o mesmo pedido nao e cobrado duas
    // vezes dentro da janela.
    const prazo = await cobrarPrazoDosFornecedores({ supabase, logger, agora: now, limites });
    Object.assign(result, prazo);

    logger.info('Alert check complete', { result });

    await recordCronHeartbeat(supabase as any, "check-sla-alerts");
    return new Response(
      JSON.stringify({
        success: true,
        checked_at: now.toISOString(),
        ...result,
      }),
      { headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Error in check-sla-alerts', { error: errorMessage, stack: error instanceof Error ? error.stack : undefined });
    const supabaseForHb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    await recordCronHeartbeat(supabaseForHb as any, "check-sla-alerts", errorMessage);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  }
});
