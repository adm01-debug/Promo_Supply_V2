// licitacao_propostas.score_total nunca era gravado (a coluna ficava em 0) e a tela nao
// mostrava nenhuma nota, entao o ranking `order by score_total` do hook era aleatorio.
// Aqui o total passa a ser calculado pelo tipo de julgamento da licitacao.

/** Peso da nota tecnica em `tecnica_preco` (preco fica com o complemento). */
export const PESO_TECNICA_EM_TECNICA_E_PRECO = 0.6;

const limitar = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));
const arredondar = (n: number) => Math.round(n * 100) / 100;

/** 100 no valor estimado, cai 1 ponto por 1% acima dele; abaixo do estimado nao passa de 100. */
export function calcularScorePreco(valorProposta: number, valorEstimado: number | null | undefined): number {
  const estimado = valorEstimado || 0;
  if (estimado <= 0) return 50;
  return arredondar(limitar(100 - (valorProposta / estimado - 1) * 100));
}

export function calcularScoreTotal(
  tipo: string | null | undefined,
  scorePreco: number | null | undefined,
  scoreTecnico: number | null | undefined,
): number {
  const preco = limitar(scorePreco ?? 0);
  const tecnico = limitar(scoreTecnico ?? 0);
  if (tipo === 'melhor_tecnica') return arredondar(tecnico);
  if (tipo === 'tecnica_preco') {
    return arredondar(tecnico * PESO_TECNICA_EM_TECNICA_E_PRECO + preco * (1 - PESO_TECNICA_EM_TECNICA_E_PRECO));
  }
  return arredondar(preco);
}

export const exigeNotaTecnica = (tipo: string | null | undefined) =>
  tipo === 'tecnica_preco' || tipo === 'melhor_tecnica';
