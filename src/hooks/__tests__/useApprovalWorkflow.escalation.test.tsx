import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useApprovalWorkflow } from '../useApprovalWorkflow';

// Etapa QA 082 (HK-04): a escalacao inseria a etapa do aprovador escalado SEM
// organization_id, e fetchPendingSteps filtra por organization_id — a etapa nascia
// invisivel para quem deveria aprovar. O UPDATE tambem era cego: dois navegadores
// com a tela aberta criavam duas etapas para o mesmo workflow.
//
// QA J3-17: o escalonamento saiu do navegador. Escrever 'escalated' com o
// privilegio da aba aberta deixava o workflow escalado e sem etapa nenhuma
// quando a policy de `approval_steps` recusava o insert (so admin/coordinator),
// e isso rodava para qualquer papel, em toda aba aberta. Quem escala agora e o
// cron `approval-escalation-check` com service_role, que cria a etapa com
// organization_id e tenant_id (a garantia do HK-04 foi para
// supabase/functions/check-approval-escalations/index.ts) e desfaz o
// escalonamento se a etapa nao nascer. O que sobrou aqui e a releitura -- e e
// isso que estes testes guardam: o navegador nao escreve.

const APROVADOR = 'u-escalado';

// Referencia estavel: um objeto novo a cada chamada mudaria `fetchPendingWorkflows`
// a cada render e o efeito de bootstrap entraria em loop de fetch.
const auth = vi.hoisted(() => ({
  user: { id: 'u1' },
  organizationId: 'df60b900-ede4-45db-8573-da40d13bf767',
}));

vi.mock('@/features/auth/hooks/useAuthContext', () => ({
  useAuth: () => auth,
}));

vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// Os hooks internos fazem seus proprios fetches e alimentam estado a cada render;
// aqui so a escalacao importa, entao eles entram estaveis e sem rede.
vi.mock('../useApprovalRules', () => ({
  useApprovalRules: () => ({
    rules: [], delegations: [], loading: false,
    fetchRules: async () => {},
    fetchDelegations: async () => {},
    findApplicableRule: () => null,
    findApplicableRuleRPC: async () => null,
    getEffectiveApprover: async () => [],
    saveRule: async () => {},
    deleteRule: async () => {},
    saveDelegation: async () => {},
  }),
}));

vi.mock('../useApprovalHistory', () => ({
  useApprovalHistory: () => ({ allHistory: [], fetchAllHistory: async () => {} }),
}));

vi.mock('../useWorkflowDLQ', () => ({
  useWorkflowDLQ: () => ({
    pushToDLQ: () => {},
    dlqEntries: [],
    retryableEntries: [],
    retryEntry: async () => false,
    removeEntry: () => {},
    clearDLQ: () => {},
  }),
}));

const stepsInseridos: Record<string, unknown>[] = [];
const workflowsAtualizados: Record<string, unknown>[] = [];
let linhasEscaladas = 1;

const workflowVencido = {
  id: 'wf1',
  etapa_atual: 1,
  solicitacao_id: 's1',
  status: 'pending',
  approval_rules: {
    escalacao_automatica: true,
    escalacao_para: APROVADOR,
    tempo_limite_horas: 2,
  },
};

function criarBuilder(resultado: unknown) {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'lt', 'is', 'order', 'or', 'in', 'limit']) {
    builder[metodo] = () => builder;
  }
  builder.insert = (payload: Record<string, unknown>) => {
    if (payload && 'workflow_id' in payload && 'aprovador_id' in payload) stepsInseridos.push(payload);
    return { then: (resolve: (v: unknown) => unknown) => resolve({ data: null, error: null }) };
  };
  builder.update = (payload: Record<string, unknown>) => {
    workflowsAtualizados.push(payload);
    return builder;
  };
  builder.then = (resolve: (v: unknown) => unknown) => resolve({ data: resultado, error: null });
  return builder;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'approval_workflows') {
        const builder = criarBuilder([workflowVencido]);
        builder.update = (payload: Record<string, unknown>) => {
          workflowsAtualizados.push(payload);
          return criarBuilder(Array.from({ length: linhasEscaladas }, (_, i) => ({ id: `wf${i + 1}` })));
        };
        return builder;
      }
      return criarBuilder([]);
    },
  },
}));

describe('useApprovalWorkflow · checkEscalations (HK-04 / QA J3-17)', () => {
  beforeEach(() => {
    stepsInseridos.length = 0;
    workflowsAtualizados.length = 0;
    linhasEscaladas = 1;
  });

  it('nao marca nenhum workflow como escalado a partir do navegador', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());

    await act(async () => {
      await result.current.checkEscalations();
    });

    expect(workflowsAtualizados.filter((w) => w.status === 'escalated')).toHaveLength(0);
  });

  it('nao insere etapa de aprovacao a partir do navegador', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());

    await act(async () => {
      await result.current.checkEscalations();
    });

    expect(stepsInseridos).toHaveLength(0);
  });

  it('a chamada resolve sem erro, so relendo o estado do servidor', async () => {
    const { result } = renderHook(() => useApprovalWorkflow());

    await expect(
      act(async () => {
        await result.current.checkEscalations();
      }),
    ).resolves.not.toThrow();
  });
});

// A garantia do HK-04 -- a etapa do escalonamento nasce com organization_id e
// tenant_id, e sem ela o escalonamento e desfeito -- agora vive no servidor.
describe('check-approval-escalations · a etapa do escalonamento nasce no cron (QA J3-17)', () => {
  const fonte = readFileSync(
    join(process.cwd(), 'supabase/functions/check-approval-escalations/index.ts'),
    'utf-8',
  );

  it('insere a etapa do aprovador escalado', () => {
    // #1595: o destinatario e resolvido pelo papel (destino -> aprovador_id).
    const insert = fonte.slice(fonte.indexOf("from('approval_steps')\n          .insert({"));

    expect(insert).toContain('aprovador_id: destino');
    expect(insert).toContain('organization_id: workflow.organization_id');
    expect(insert).toContain('tenant_id: tenantId');
    expect(insert).toContain('workflow_id: workflow.id');
  });

  it('desfaz o escalonamento quando a etapa nao nasce, em vez de prender a solicitacao', () => {
    expect(fonte).toContain('const desfazEscalonamento');
    expect(fonte).toContain('escalado_em: null');
    expect(fonte).toContain('if (novaEtapaError) {');
  });

  // A etapa criada tem de ser DECIDIVEL. `approveStep` recusa quando o status do
  // workflow nao e 'pending' ("Este fluxo de aprovacao ja foi encerrado") e quando
  // `step.etapa !== workflow.etapa_atual` ("Etapa fora de ordem"). Marcar
  // 'escalated' sem avancar `etapa_atual` deixava a etapa visivel na fila do novo
  // aprovador e impossivel de aprovar.
  it('nao fecha o workflow ao escalonar: o status nao e trocado para escalated', () => {
    const bloco = fonte.slice(
      fonte.indexOf('.from(\'approval_workflows\')'),
      fonte.indexOf('const desfazEscalonamento'),
    );

    expect(bloco).not.toContain("status: 'escalated'");
  });

  it('avanca etapa_atual junto com a etapa criada, para a ordem bater', () => {
    expect(fonte).toContain('const etapaEscalada');
    expect(fonte).toContain('etapa_atual: etapaEscalada');
    expect(fonte).toContain('etapa: etapaEscalada');
  });
});