/**
 * Idade do espelho do catalogo do Promo Gifts V4.
 *
 * O catalogo de compras e uma COPIA LOCAL do PIM (decisao do dono, 06/12/2026 —
 * AGENTS.md, secao "Catalogo e fornecedores"), mantida pelo cron
 * `sincronizar-produtos-gifts`, que roda UMA VEZ POR DIA as 06:00 UTC
 * (supabase/migrations/20261206310000_produtos_sync_gifts_cron.sql:114-116).
 *
 * Cada linha copiada guarda `produtos.gifts_sincronizado_em` e `produtos.origem`
 * ('gifts' ou 'manual') desde a 20261206300000_produtos_espelho_gifts.sql:26,36.
 * Nenhuma tela lia essas colunas: se o cron parasse, o comprador seguia cotando
 * sobre custo velho sem aviso nenhum. A falha era silenciosa.
 */

/**
 * A partir de quantas horas o espelho esta atrasado. O cron roda diario; 30h =
 * um ciclo inteiro (24h) mais 6h de folga para fila e execucao. Abaixo disso a
 * execucao do dia ainda pode estar a caminho.
 */
export const HORAS_LIMITE_DO_ESPELHO = 30;

/** Situacao do espelho, na ordem em que a tela se importa. */
export type SituacaoDoEspelho = 'sem-espelho' | 'nunca' | 'atrasado' | 'em-dia';

export interface ResumoDoEspelho {
  /** Quantos produtos do catalogo vieram do PIM (`origem = 'gifts'`). */
  do_gifts?: number | null;
  /** Sincronizacao mais NOVA entre eles. */
  espelho_mais_recente?: string | null;
  /** Sincronizacao mais ANTIGA entre eles. */
  espelho_mais_antigo?: string | null;
}

export interface EstadoDoEspelho {
  situacao: SituacaoDoEspelho;
  /** Frase curta para a tela. */
  texto: string;
  /** Segunda linha: o produto que ficou mais para tras. `null` quando nao cabe. */
  detalhe: string | null;
  /** Horas desde a sincronizacao mais nova; `null` se nunca sincronizou. */
  horas: number | null;
}

/** Horas inteiras desde `iso`. `null` para valor ausente ou invalido. */
export function idadeEmHoras(iso: string | null | undefined, agora: Date): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return Math.max(0, Math.floor((agora.getTime() - d.getTime()) / 3600000));
}

/** "há 3 h", "há 2 dias" — sem obrigar o usuario a fazer a conta. */
export function rotuloDaIdade(horas: number | null): string {
  if (horas === null) return 'nunca';
  if (horas < 1) return 'há menos de 1 h';
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

/**
 * Resume o que a tela deve dizer sobre o espelho.
 *
 * - `sem-espelho`: a organizacao nao tem produto vindo do PIM. Nao ha espelho
 *   para estar atrasado, entao nao se cobra nada.
 * - `nunca`: ha produto do PIM, mas nenhum com data de sincronizacao. Espelho
 *   gravado por algum caminho que nao o cron, ou dado antigo.
 * - `atrasado`: a sincronizacao mais nova passou de `HORAS_LIMITE_DO_ESPELHO`.
 * - `em-dia`: o cron rodou dentro da janela.
 */
export function estadoDoEspelho(
  resumo: ResumoDoEspelho | null | undefined,
  agora: Date,
): EstadoDoEspelho {
  const doGifts = resumo?.do_gifts ?? 0;
  if (!resumo || doGifts <= 0) {
    return {
      situacao: 'sem-espelho',
      texto: 'Nenhum produto espelhado do Promo Gifts V4.',
      detalhe: null,
      horas: null,
    };
  }

  const horas = idadeEmHoras(resumo.espelho_mais_recente, agora);
  if (horas === null) {
    return {
      situacao: 'nunca',
      texto: `${quantidade(doGifts)} ${doGifts === 1 ? 'produto veio' : 'produtos vieram'} do Promo Gifts V4, mas sem data de sincronização.`,
      detalhe: 'A cópia local pode estar desatualizada: nada registra quando ela foi atualizada.',
      horas: null,
    };
  }

  const horasDoMaisAntigo = idadeEmHoras(resumo.espelho_mais_antigo, agora);
  const detalhe =
    horasDoMaisAntigo !== null && horasDoMaisAntigo > HORAS_LIMITE_DO_ESPELHO
      ? `Produto mais atrasado da cópia: ${rotuloDaIdade(horasDoMaisAntigo)}.`
      : null;

  if (horas > HORAS_LIMITE_DO_ESPELHO) {
    return {
      situacao: 'atrasado',
      texto: `Cópia do Promo Gifts V4 atualizada ${rotuloDaIdade(horas)} — a sincronização diária não rodou. Custo e estoque podem estar velhos.`,
      detalhe,
      horas,
    };
  }

  return {
    situacao: 'em-dia',
    texto: `Cópia do Promo Gifts V4 atualizada ${rotuloDaIdade(horas)} · ${quantidade(doGifts)} ${doGifts === 1 ? 'produto' : 'produtos'} do PIM.`,
    detalhe,
    horas,
  };
}

/** Milhar com ponto, como o resto da tela de catalogo. */
function quantidade(n: number): string {
  return n.toLocaleString('pt-BR');
}

/** Rotulo da origem de UM produto, para o selo na linha e no detalhe. */
export function rotuloDaOrigem(origem: string | null | undefined): string {
  return origem === 'gifts' ? 'Promo Gifts V4' : 'Cadastro local';
}
