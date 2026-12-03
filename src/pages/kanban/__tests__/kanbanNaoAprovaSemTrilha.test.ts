import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// QA J3-24: o Kanban fazia `update({ status: newStatus })` cru em `solicitacoes`,
// e `VALID_TRANSITIONS` permite `pendente -> aprovada` e `em_cotacao -> aprovada`.
// Ou seja: aprovar uma compra em um clique, sem fluxo de aprovacao e sem registro
// de quem decidiu nem de qual valor foi autorizado -- a MESMA causa raiz que foi
// corrigida no painel de urgencia, por outra porta.
//
// A regra agora mora em src/features/aprovacoes/decidirSolicitacao.ts e tem testes
// de comportamento proprios. Este guard cobra que o Kanban PASSE por ela: e a
// ligacao que faltava, e e ela que reabriria o furo se alguem voltar ao update cru.

const FONTE = readFileSync(join(process.cwd(), 'src/pages/kanban/KanbanWorkflow.tsx'), 'utf-8');

describe('Kanban nao aprova por fora da regra de alcada (QA J3-24)', () => {
  it('usa decidirSolicitacao para aprovar e rejeitar', () => {
    expect(FONTE).toContain('@/features/aprovacoes/decidirSolicitacao');
    expect(FONTE).toContain('decidirSolicitacao({');
    expect(FONTE).toMatch(/DECISOES_DE_ALCADA[\s\S]{0,80}"aprovada",\s*"rejeitada"/);
  });

  it('manda para /aprovacoes quando ha fluxo aberto, em vez de decidir', () => {
    expect(FONTE).toContain('situacao === "fluxo_aberto"');
    expect(FONTE).toContain('navigate("/aprovacoes")');
  });

  it('avisa quando a trilha de auditoria nao gravou, em vez de dizer so sucesso', () => {
    expect(FONTE).toContain('avisoDeTrilha');
    expect(FONTE).toMatch(/trilha de auditoria n[aã]o foi gravada/);
  });

  it('a guarda de alcada vem ANTES do caminho de update direto', () => {
    // O caminho direto continua existindo para os status que NAO sao decisao de
    // alcada (em_cotacao, em_andamento, concluida, cancelada); o que nao pode e
    // 'aprovada' chegar nele.
    const posGuarda = FONTE.indexOf('DECISOES_DE_ALCADA.has(newStatus)');
    const posUpdateCru = FONTE.indexOf('.update({ status: newStatus })');

    expect(posGuarda).toBeGreaterThan(-1);
    expect(posUpdateCru).toBeGreaterThan(posGuarda);
  });
});
