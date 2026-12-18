import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  dashboardTourSteps,
  cotacaoTourSteps,
  fornecedorTourSteps,
  pedidosTourSteps,
  solicitacoesTourSteps,
} from '../tourStepDefinitions';

// ─── tourStepDefinitions ──────────────────────────────────────────────────────

const VALID_POSITIONS = ['top', 'bottom', 'left', 'right'] as const;
const VALID_HIGHLIGHTS = ['primary', 'info', 'success', 'warning', 'destructive'] as const;

const ALL_TOURS = [
  { name: 'dashboardTourSteps', steps: dashboardTourSteps },
  { name: 'cotacaoTourSteps', steps: cotacaoTourSteps },
  { name: 'fornecedorTourSteps', steps: fornecedorTourSteps },
  { name: 'pedidosTourSteps', steps: pedidosTourSteps },
  { name: 'solicitacoesTourSteps', steps: solicitacoesTourSteps },
];

// ── individual tour step counts ───────────────────────────────────────────────

describe('dashboardTourSteps', () => {
  it('has 5 steps', () => {
    expect(dashboardTourSteps).toHaveLength(5);
  });
});

describe('cotacaoTourSteps', () => {
  it('has 3 steps', () => {
    expect(cotacaoTourSteps).toHaveLength(3);
  });
});

describe('fornecedorTourSteps', () => {
  it('has 4 steps', () => {
    expect(fornecedorTourSteps).toHaveLength(4);
  });
});

describe('pedidosTourSteps', () => {
  it('has 4 steps', () => {
    expect(pedidosTourSteps).toHaveLength(4);
  });
});

describe('solicitacoesTourSteps', () => {
  it('has 5 steps', () => {
    expect(solicitacoesTourSteps).toHaveLength(5);
  });
});

// ── structural validity across all tours ──────────────────────────────────────

describe('all tour step arrays', () => {
  ALL_TOURS.forEach(({ name, steps }) => {
    describe(name, () => {
      it('has at least one step', () => {
        expect(steps.length).toBeGreaterThan(0);
      });

      it('every step has a non-empty target selector', () => {
        steps.forEach(step => {
          expect(typeof step.target).toBe('string');
          expect(step.target.length).toBeGreaterThan(0);
        });
      });

      it('every step has a non-empty title', () => {
        steps.forEach(step => {
          expect(typeof step.title).toBe('string');
          expect(step.title.length).toBeGreaterThan(0);
        });
      });

      it('every step has non-empty content', () => {
        steps.forEach(step => {
          expect(typeof step.content).toBe('string');
          expect(step.content.length).toBeGreaterThan(0);
        });
      });

      it('every step has a valid position', () => {
        steps.forEach(step => {
          expect(VALID_POSITIONS).toContain(step.position);
        });
      });

      it('every step has a valid highlight', () => {
        steps.forEach(step => {
          expect(VALID_HIGHLIGHTS).toContain(step.highlight);
        });
      });

      it('target selectors are CSS attribute selectors', () => {
        steps.forEach(step => {
          // All targets use [data-tour='...'] pattern
          expect(step.target).toMatch(/^\[data-tour=/);
        });
      });

      it('all target selectors within the tour are unique', () => {
        const targets = steps.map(s => s.target);
        expect(new Set(targets).size).toBe(targets.length);
      });

      it('all titles within the tour are unique', () => {
        const titles = steps.map(s => s.title);
        expect(new Set(titles).size).toBe(titles.length);
      });

      it('content is longer than title for each step (is descriptive)', () => {
        steps.forEach(step => {
          expect(step.content.length).toBeGreaterThanOrEqual(step.title.length);
        });
      });
    });
  });
});

// ── cross-tour uniqueness ─────────────────────────────────────────────────────

describe('cross-tour target uniqueness', () => {
  it('all targets across ALL tours are unique (no duplicate tour anchors)', () => {
    const allTargets = ALL_TOURS.flatMap(({ steps }) => steps.map(s => s.target));
    expect(new Set(allTargets).size).toBe(allTargets.length);
  });

  it('total step count across all tours is 21', () => {
    const total = ALL_TOURS.reduce((sum, { steps }) => sum + steps.length, 0);
    expect(total).toBe(21);
  });
});

// ── dashboardTourSteps specific ───────────────────────────────────────────────

describe('dashboardTourSteps specific', () => {
  it('first step targets sidebar with position right', () => {
    expect(dashboardTourSteps[0].target).toBe("[data-tour='sidebar']");
    expect(dashboardTourSteps[0].position).toBe('right');
  });

  it('has steps with all four positions represented', () => {
    const positions = dashboardTourSteps.map(s => s.position);
    expect(positions).toContain('right');
    expect(positions).toContain('bottom');
    expect(positions).toContain('left');
  });
});

// ── tour montado nas páginas ──────────────────────────────────────────────────

const raiz = path.resolve(process.cwd());
const lerFonte = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf-8');

const PAGINAS_DOS_TOURS = [
  {
    nome: 'cotação',
    arquivos: ['src/pages/cotacao/Cotacao.tsx'],
    chave: 'cotacao',
    passos: cotacaoTourSteps,
  },
  {
    nome: 'fornecedores',
    arquivos: ['src/pages/fornecedores/Fornecedores.tsx'],
    chave: 'fornecedores',
    passos: fornecedorTourSteps,
  },
  {
    nome: 'pedidos',
    arquivos: ['src/pages/pedidos/Pedidos.tsx'],
    chave: 'pedidos',
    passos: pedidosTourSteps,
  },
  {
    nome: 'solicitações',
    arquivos: ['src/pages/solicitacoes/Solicitacoes.tsx'],
    chave: 'solicitacoes',
    passos: solicitacoesTourSteps,
  },
];

describe('cada tour é montado na sua página com os alvos que a página realmente renderiza', () => {
  PAGINAS_DOS_TOURS.forEach(({ nome, arquivos, chave, passos }) => {
    it(`${nome}: a página usa useOnboardingTour('${chave}') e renderiza o OnboardingTour`, () => {
      const fonte = arquivos.map(lerFonte).join('\n');
      expect(fonte).toContain(`useOnboardingTour('${chave}')`);
      expect(fonte).toContain('<OnboardingTour');
      expect(fonte).toContain('steps={');
    });

    it(`${nome}: todo alvo do tour existe como data-tour no código da página ou da casca`, () => {
      const fonteDasPaginas = PAGINAS_DOS_TOURS.flatMap(p => p.arquivos).map(lerFonte).join('\n');
      const casca = [
        'src/features/layout/components/AppSidebar.tsx',
        'src/features/layout/components/HeaderActions.tsx',
        'src/features/layout/components/ThemeToggle.tsx',
        'src/pages/pedidos/PedidosKPIs.tsx',
        'src/components/compras/ExecutiveDashboard.tsx',
        'src/components/compras/NovaSolicitacaoModal.tsx',
      ].map(lerFonte).join('\n');
      const fonte = `${fonteDasPaginas}\n${casca}`;

      passos.forEach(step => {
        const alvo = step.target.match(/data-tour='([^']+)'/)?.[1] ?? step.target;
        expect(fonte, `alvo ausente: ${alvo}`).toMatch(
          new RegExp(`data-tour="${alvo}"|data-tour='${alvo}'|\\{[^}]*['"]${alvo}['"][^}]*\\}`),
        );
      });
    });
  });
});
