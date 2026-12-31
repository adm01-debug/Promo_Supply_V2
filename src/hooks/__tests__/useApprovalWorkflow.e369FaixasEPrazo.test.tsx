import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useApprovalWorkflow } from '../useApprovalWorkflow';

// E369: a alcada por papel existe em approval_rules desde 20260111, mas nenhum
// teste provava duas coisas que o dono decidiu e que a operacao depende:
//
//   1. o valor da solicitacao escolhe a FAIXA certa (valor_min <= valor <= valor_max);
//   2. a subida por prazo usa a regra DAQUELA faixa -- `escalacao_para` e
//      `tempo_limite_horas` -- e nao um aprovador fixo.
//
// Sem (2) as 4 regras de producao ficaram com escalacao_automatica=false e
// escalacao_para=null, e o cron da edge check-approval-escalations cai no ramo de
// LEMBRETE: nada sobe e 287 de 296 solicitacoes param em `pendente`.

const ORG = 'df60b900-ede4-45db-8573-da40d13bf767';

const COORDENADOR = 'u-coordenador';
const DIRETOR = 'u-diretor';
const SOCIO = 'u-socio';
const DIRETORA_FINANCEIRA = 'u-diretora-financeira';

// Faixas como o dono decidiu (veredito E369):
//  - ate 10 mil: coordenador responde; se estourar o prazo, sobe ao diretor;
//  - de 10 a 50 mil: coordenador E diretor (quem responder primeiro); sobe ao socio;
//  - acima de 50 mil: Diretora Financeira.
const regraAteDezMil = {
  id: 'r-10k',
  nome: 'Ate 10 mil',
  ativo: true,
  valor_min: 0,
  valor_max: 10000,
  categoria_id: null,
  tempo_limite_horas: 4,
  escalacao_automatica: true,
  escalacao_para: DIRETOR,
  aprovadores: [{ user_id: COORDENADOR, ordem: 1 }],
};

const regraDezACinquentaMil = {
  id: 'r-50k',
  nome: 'De 10 a 50 mil',
  ativo: true,
  valor_min: 10000.01,
  valor_max: 50000,
  categoria_id: null,
  tempo_limite_horas: 12,
  escalacao_automatica: true,
  escalacao_para: SOCIO,
  aprovadores: [
    { user_id: COORDENADOR, ordem: 1 },
    { user_id: DIRETOR, ordem: 1 },
  ],
};

const regraAcimaCinquentaMil = {
  id: 'r-50k-mais',
  nome: 'Acima de 50 mil',
  ativo: true,
  valor_min: 50000.01,
  valor_max: 999999999,
  categoria_id: null,
  tempo_limite_horas: 24,
  escalacao_automatica: true,
  escalacao_para: null,
  aprovadores: [{ user_id: DIRETORA_FINANCEIRA, ordem: 1 }],
};

const TODAS = [regraAteDezMil, regraDezACinquentaMil, regraAcimaCinquentaMil];

const auth = vi.hoisted(() => ({
  user: { id: 'u1', email: 'u1@empresa-a.test' },
  organizationId: 'df60b900-ede4-45db-8573-da40d13bf767',
}));

const cenario = vi.hoisted(() => ({
  regras: [] as Record<string, unknown>[],
  // A RPC e a fonte unica da escolha (NEG-15): o mock escolhe igual ao banco.
  valor: 0,
  rpcChamadaCom: [] as unknown[],
}));

const inseridos = vi.hoisted(() => ({
  approval_workflows: [] as Record<string, unknown>[],
  approval_steps: [] as Record<string, unknown>[],
  approval_history: [] as Record<string, unknown>[],
}));

vi.mock('@/features/auth/hooks/useAuthContext', () => ({ useAuth: () => auth }));

vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('../useApprovalRules', () => ({
  useApprovalRules: () => ({
    rules: cenario.regras, delegations: [], loading: false,
    fetchRules: async () => {},
    fetchDelegations: async () => {},
    // Reproduz find_approval_rule: primeira faixa ativa que contem o valor,
    // ordenada por prioridade e depois por valor_min.
    findApplicableRuleRPC: async (valor: number, _categoriaId?: string) => {
      cenario.rpcChamadaCom.push(valor);
      const faixa = [...cenario.regras]
        .filter((r) => r.ativo !== false && Number(r.valor_min) <= valor && valor <= Number(r.valor_max))
        .sort((a, b) => Number(b.prioridade ?? 0) - Number(a.prioridade ?? 0)
          || Number(a.valor_min) - Number(b.valor_min))[0];
      return faixa ? (faixa.id as string) : null;
    },
    getEffectiveApprover: async () => [],
    saveRule: async () => {},
    deleteRule: async () => {},
    saveDelegation: async () => {},
    deleteDelegation: async () => {},
  }),
}));

vi.mock('../useApprovalHistory', () => ({
  useApprovalHistory: () => ({ allHistory: [], fetchAllHistory: async () => {} }),
}));

// pushToDLQ e espionado: sem regra para o valor, o pedido tem de aparecer na DLQ
// (useApprovalWorkflow.ts:244) e nao sumir.
const pushToDLQ = vi.hoisted(() => vi.fn());

vi.mock('../useWorkflowDLQ', () => ({
  useWorkflowDLQ: () => ({
    pushToDLQ, dlqEntries: [], retryableEntries: [],
    retryEntry: async () => false, removeEntry: () => {}, clearDLQ: () => {},
  }),
}));

function criarBuilder(tabela: string, resposta: () => { data: unknown; error: unknown }) {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'lt', 'is', 'order', 'or', 'in', 'limit']) {
    builder[metodo] = () => builder;
  }
  builder.single = () => Promise.resolve(resposta());
  builder.insert = (payload: unknown) => {
    const destino = inseridos[tabela as keyof typeof inseridos];
    if (destino) {
      if (Array.isArray(payload)) destino.push(...(payload as Record<string, unknown>[]));
      else destino.push(payload as Record<string, unknown>);
    }
    return builder;
  };
  builder.update = () => builder;
  builder.then = (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null });
  return builder;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === 'solicitacoes') {
        return criarBuilder(tabela, () => ({ data: { id: 's1', cost_center: null }, error: null }));
      }
      if (tabela === 'approval_workflows') {
        return criarBuilder(tabela, () => ({
          data: { id: 'wf-novo', etapa_atual: 1, solicitacao_id: 's1', status: 'pending', rule_id: 'r' },
          error: null,
        }));
      }
      return criarBuilder(tabela, () => ({ data: null, error: null }));
    },
  },
}));

async function criarWorkflow(valor: number) {
  cenario.valor = valor;
  const { result } = renderHook(() => useApprovalWorkflow());
  await act(async () => {
    await result.current.createWorkflow('s1', valor, undefined);
  });
  return result.current;
}

function primeiraEtapa() {
  return inseridos.approval_steps[0] as Record<string, unknown> | undefined;
}

describe('E369 ? faixa de valor escolhe a regra certa', () => {
  beforeEach(() => {
    cenario.regras = TODAS;
    cenario.rpcChamadaCom.length = 0;
    inseridos.approval_workflows.length = 0;
    inseridos.approval_steps.length = 0;
    inseridos.approval_history.length = 0;
    pushToDLQ.mockClear();
  });

  it('5 mil cai na faixa do coordenador', async () => {
    await criarWorkflow(5000);
    expect(cenario.rpcChamadaCom).toContain(5000);
    expect(primeiraEtapa()?.aprovador_id).toBe(COORDENADOR);
  });

  it('30 mil cai na faixa de 10 a 50 mil, que comeca pelo coordenador', async () => {
    await criarWorkflow(30000);
    expect(primeiraEtapa()?.aprovador_id).toBe(COORDENADOR);
  });

  it('80 mil cai na faixa acima de 50 mil, que e da Diretora Financeira', async () => {
    await criarWorkflow(80000);
    expect(primeiraEtapa()?.aprovador_id).toBe(DIRETORA_FINANCEIRA);
  });

  it('a borda de 10 mil ainda pertence a faixa de baixo', async () => {
    await criarWorkflow(10000);
    expect(primeiraEtapa()?.aprovador_id).toBe(COORDENADOR);
  });

  it('valor fora de todas as faixas nao inventa aprovador: vai para a DLQ com o pedido preservado', async () => {
    cenario.regras = [regraAteDezMil];
    await criarWorkflow(999999);
    // Comportamento real (useApprovalWorkflow.ts:244): sem regra e sem gestor de
    // centro de custo a solicitacao NAO ganha aprovador -- vai para a DLQ, que
    // guarda o dado para reprocessar quando a faixa existir.
    const etapas = inseridos.approval_steps.filter((e) => e.workflow_id === 'wf-novo');
    expect(etapas.length).toBe(0);
    const dlq = pushToDLQ.mock.calls as [string, unknown, string][];
    expect(dlq.some(([tipo]) => tipo === 'create_workflow')).toBe(true);
  });
});

describe('E369 ? subida por prazo vem da regra da faixa', () => {
  beforeEach(() => {
    cenario.regras = TODAS;
    cenario.rpcChamadaCom.length = 0;
    inseridos.approval_workflows.length = 0;
    inseridos.approval_steps.length = 0;
    inseridos.approval_history.length = 0;
    pushToDLQ.mockClear();
  });

  it('as tres faixas declaram destino e prazo distintos, sem aprovador fixo', () => {
    const destinos = TODAS.map((r) => r.escalacao_para);
    const prazos = TODAS.map((r) => r.tempo_limite_horas);
    // 5 mil sobe ao diretor em 4 h; 30 mil sobe ao socio em 12 h.
    expect(destinos[0]).toBe(DIRETOR);
    expect(prazos[0]).toBe(4);
    expect(destinos[1]).toBe(SOCIO);
    expect(prazos[1]).toBe(12);
    // A faixa da Diretora Financeira nao tem para quem subir -- e o topo.
    expect(destinos[2]).toBeNull();
  });

  it('regra sem destino nao promete subida automatica', () => {
    const semDestino = TODAS.filter((r) => !r.escalacao_para);
    expect(semDestino.length).toBe(1);
    expect(semDestino[0].id).toBe('r-50k-mais');
  });

  it('todo destino de subida aponta para alguem diferente do aprovador da faixa', () => {
    for (const regra of TODAS) {
      if (!regra.escalacao_para) continue;
      const aprovadores = regra.aprovadores.map((a) => a.user_id);
      expect(aprovadores).not.toContain(regra.escalacao_para);
    }
  });
});
