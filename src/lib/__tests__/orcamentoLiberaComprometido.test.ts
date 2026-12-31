/**
 * J1-32: o `valor_comprometido` do centro de custo nunca era liberado quando a
 * solicitacao terminava.
 *
 * Tres funcoes do banco decidem quem segura `department_budgets.valor_comprometido`:
 *
 *   public.solicitacao_retem_orcamento      (usada pelo gatilho da solicitacao)
 *   public.handle_pedido_budget_realization (gatilho do pedido)
 *   public.recalculate_department_budgets   (recalculo manual do dono)
 *
 * Elas TEM de concordar sobre quais estados de `solicitacoes.status` ainda
 * seguram dinheiro. Em 02/12/2026 nao concordavam: a migration 20261202050000
 * tirou `concluida` das duas ultimas e deixou `solicitacao_retem_orcamento`
 * dizendo que uma solicitacao concluida ainda reserva o valor -- medido chamando
 * a funcao em producao com um id sem pedido:
 *   pendente/em_cotacao/aprovada/em_andamento/concluida -> true
 *   rejeitada/cancelada                                 -> false
 * Como o gatilho so devolve na transicao "retinha -> nao retem mais", a
 * solicitacao que encerra sem pedido em gasto prendia o valor para sempre.
 *
 * O teste le a ULTIMA definicao de cada funcao na ordem de aplicacao das
 * migrations (nao o banco: aqui nao se fala com producao) e cobra o acordo.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATIONS_DIR = resolve(process.cwd(), 'supabase/migrations');
const MIGRATION = '20261204022000_orcamento_libera_comprometido.sql';

/**
 * Estados que `solicitacoes.status` aceita, lidos do CHECK de producao em
 * 02/12/2026 (nenhuma migration do repo declara essa constraint):
 *   solicitacoes_status_check CHECK ((status = ANY (ARRAY['pendente'::text,
 *   'em_cotacao'::text, 'aprovada'::text, 'rejeitada'::text,
 *   'em_andamento'::text, 'concluida'::text, 'cancelada'::text])))
 * Estado fora desta lista dentro de uma funcao e' comparacao que nunca casa --
 * foi exatamente assim ('finalizada') que a conversao de comprometido nasceu
 * morta antes de 20261128230000.
 */
const STATUS_VALIDOS = [
  'pendente',
  'em_cotacao',
  'aprovada',
  'rejeitada',
  'em_andamento',
  'concluida',
  'cancelada',
] as const;

/** Estados terminais: encerraram e nunca mais viram compra. */
const STATUS_TERMINAIS = ['cancelada', 'rejeitada', 'concluida'] as const;

function arquivosSql(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();
}

/**
 * Corpo da ultima definicao da funcao na ordem de aplicacao. Aceita qualquer
 * dollar-quote ($$ ou $function$), porque as migrations usam as duas formas.
 */
function corpoDaUltimaDefinicao(nomeFuncao: string): { arquivo: string; corpo: string } {
  const marcador = `CREATE OR REPLACE FUNCTION public.${nomeFuncao}(`;
  const arquivos = arquivosSql();
  for (let i = arquivos.length - 1; i >= 0; i--) {
    const sql = readFileSync(join(MIGRATIONS_DIR, arquivos[i]), 'utf8');
    const inicio = sql.lastIndexOf(marcador);
    if (inicio < 0) continue;
    const abre = /\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(inicio));
    if (!abre) {
      throw new Error(`${arquivos[i]}: ${nomeFuncao} sem dollar-quote de abertura`);
    }
    const tag = abre[0];
    const corpoInicio = inicio + abre.index + tag.length;
    const fim = sql.indexOf(tag, corpoInicio);
    if (fim < 0) {
      throw new Error(`${arquivos[i]}: corpo de ${nomeFuncao} sem ${tag} de fechamento`);
    }
    return { arquivo: arquivos[i], corpo: sql.slice(corpoInicio, fim) };
  }
  throw new Error(`nenhuma migration define public.${nomeFuncao}(`);
}

/** Estados citados numa lista `<expr> IN ('a', 'b')` do corpo. */
function statusDaLista(corpo: string, expressao: string): string[] {
  const achado = new RegExp(`${expressao}\\s*\\(([^)]*)\\)`).exec(corpo);
  if (!achado) {
    throw new Error(`nao achei a lista "${expressao} (...)" no corpo`);
  }
  return achado[1]
    .split(',')
    .map((valor) => valor.trim().replace(/'/g, ''))
    .filter(Boolean);
}

describe('J1-32 comprometido do orcamento', () => {
  it('solicitacao concluida nao retem mais comprometido', () => {
    const { arquivo, corpo } = corpoDaUltimaDefinicao('solicitacao_retem_orcamento');
    const terminais = statusDaLista(corpo, 'p_status IN');
    expect(
      terminais,
      `${arquivo}: solicitacao_retem_orcamento ainda trata 'concluida' como reserva de orcamento; ` +
        'o gatilho da solicitacao nunca devolve o valor e o comprometido fica preso',
    ).toEqual([...STATUS_TERMINAIS]);
  });

  /**
   * Desde 20270111110000 o `recalculate_department_budgets` nao le mais
   * `solicitacoes.status`: le o razao (`orcamento_saldo_do_razao`), alimentado
   * por `orcamento_sincronizar`. Quem decide os terminais agora sao a funcao do
   * gatilho da solicitacao, a do pedido e a conciliacao.
   */
  it('as funcoes que mexem no comprometido concordam sobre os terminais', () => {
    // `handle_pedido_budget_realization` saiu da comparacao: desde 20270111110000
    // ele e' corpo vazio (RETURN COALESCE(NEW, OLD)) e quem converte o
    // comprometido em utilizado e' o gatilho novo `orcamento_ao_mudar`.
    const fontes: Array<[string, string]> = [
      ['solicitacao_retem_orcamento', 'p_status IN'],
      ['orcamento_sincronizar', 's.status IN'],
    ];
    const porFuncao = fontes.map(([funcao, expressao]) => {
      const { corpo } = corpoDaUltimaDefinicao(funcao);
      return [funcao, [...statusDaLista(corpo, expressao)].sort()] as const;
    });
    // `orcamento_sincronizar` lista os estados que AINDA retem (aprovada,
    // em_andamento, concluida) e nao os terminais: o que importa e que nenhum
    // estado fora do CHECK apareca.
    const esperado = [...STATUS_TERMINAIS].sort();
    for (const [funcao, terminais] of porFuncao) {
      if (funcao === 'orcamento_sincronizar') continue;
      expect(
        terminais,
        `${funcao} discorda das outras sobre quais estados encerram a reserva: ` +
          'recalculo e gatilho divergentes fazem o comprometido oscilar conforme quem rodar por ultimo',
      ).toEqual(esperado);
    }
  });

  it('nenhuma funcao cita estado que o CHECK de solicitacoes.status nao aceita', () => {
    const fontes: Array<[string, string]> = [
      ['solicitacao_retem_orcamento', 'p_status IN'],
      ['orcamento_sincronizar', 's.status IN'],
    ];
    for (const [funcao, expressao] of fontes) {
      const { corpo } = corpoDaUltimaDefinicao(funcao);
      for (const status of statusDaLista(corpo, expressao)) {
        expect(
          STATUS_VALIDOS as readonly string[],
          `${funcao} compara status com '${status}', que solicitacoes_status_check nao aceita: ` +
            'comparacao que nunca casa, o mesmo defeito de \'finalizada\'',
        ).toContain(status);
      }
    }
  });

  it('o gatilho antigo do pedido nao mexe mais no comprometido', () => {
    const { arquivo, corpo } = corpoDaUltimaDefinicao('handle_pedido_budget_realization');
    // Desde 20270111110000 a conversao saiu do gatilho antigo e foi para o
    // razao (`orcamento_ao_mudar`): manter a subtracao aqui contaria duas vezes.
    expect(
      corpo,
      `${arquivo}: o pedido ainda subtrai do comprometido; com o razao novo o valor seria contado duas vezes`,
    ).not.toContain('valor_comprometido');
    expect(
      corpo.replace(/\s+/g, ' '),
      `${arquivo}: o gatilho antigo nao deve passar de neutro; qualquer contagem aqui soma em dobro`,
    ).toMatch(/BEGIN RETURN COALESCE\(NEW, OLD\); END/);
  });

  it('a migration e idempotente, nao mexe em dado e prova o que criou', () => {
    const arquivos = arquivosSql();
    expect(arquivos, `${MIGRATION} nao esta em supabase/migrations/`).toContain(MIGRATION);
    expect(
      arquivos.filter((nome) => nome.startsWith(MIGRATION.slice(0, 14))),
      'duas migrations com a mesma versao: o apply no merge nao sabe a ordem',
    ).toEqual([MIGRATION]);

    const sql = readFileSync(join(MIGRATIONS_DIR, MIGRATION), 'utf8');
    // O apply acontece no merge e pode reexecutar: so forma idempotente.
    expect(sql.match(/CREATE OR REPLACE FUNCTION/g) ?? []).toHaveLength(2);
    expect(sql).not.toMatch(/CREATE FUNCTION\s/);
    // Fora dos corpos (que legitimamente dao UPDATE em department_budgets), a
    // migration nao toca dado: recalcular o comprometido preso e decisao do dono.
    const foraDosCorpos = sql.replace(/\$([A-Za-z_][A-Za-z0-9_]*)?\$[\s\S]*?\$\1?\$/g, ' $CORPO$ ');
    for (const proibido of [/\bUPDATE\s+public\./i, /\bDELETE\s+FROM/i, /\bDROP\s+TABLE/i, /\bINSERT\s+INTO/i]) {
      expect(
        foraDosCorpos,
        `migration de correcao de funcao nao pode ter ${proibido} no nivel de cima`,
      ).not.toMatch(proibido);
    }
    // A prova tem de cobrar comportamento, nao so texto do corpo.
    expect(sql, 'migration sem bloco DO $prova$').toContain('DO $prova$');
    const prova = sql.slice(sql.indexOf('DO $prova$'));
    expect(prova).toContain('solicitacao_retem_orcamento(v_fake, \'concluida\')');
    expect(prova).toMatch(/RAISE EXCEPTION/);
    expect(prova).toContain('solicitacoes_status_check');
  });
});
