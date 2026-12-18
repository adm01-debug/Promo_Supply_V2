/**
 * Questionário técnico do RFx (`public.sourcing_event_questions`).
 *
 * A tabela existe, tem RLS de escrita para admin/coordinator/buyer/finance
 * (`sourcing_event_questions_escrita_ordem`), tem `peso` para pontuar a resposta —
 * e **nenhuma tela do app a lia ou escrevia**. Medido em 17/12/2026:
 * `useLicitacoes.ts:411` busca as perguntas e `:437` as devolve em `questions`;
 * `grep -rn "\.questions" src --include=*.tsx` não acha nenhum consumidor, e a
 * única outra ocorrência de `sourcing_event_questions` em `src/` é o tipo gerado.
 * Ou seja: o questionário só podia nascer por SQL direto no banco.
 *
 * Este módulo tem a regra; a tela e o hook ficam ao lado.
 */

/** Valores do enum `public.question_type` (docs/contexto/supabase/types-enums.md). */
export type TipoDePergunta = 'text' | 'number' | 'single_choice' | 'multi_choice' | 'file' | 'date';

export const TIPOS_DE_PERGUNTA: ReadonlyArray<{ id: TipoDePergunta; rotulo: string; temOpcoes: boolean }> = [
  { id: 'text', rotulo: 'Texto livre', temOpcoes: false },
  { id: 'number', rotulo: 'Número', temOpcoes: false },
  { id: 'single_choice', rotulo: 'Escolha única', temOpcoes: true },
  { id: 'multi_choice', rotulo: 'Múltipla escolha', temOpcoes: true },
  { id: 'file', rotulo: 'Arquivo', temOpcoes: false },
  { id: 'date', rotulo: 'Data', temOpcoes: false },
];

export function rotuloDoTipo(tipo: string): string {
  return TIPOS_DE_PERGUNTA.find((t) => t.id === tipo)?.rotulo ?? tipo;
}

export function tipoTemOpcoes(tipo: string): boolean {
  return TIPOS_DE_PERGUNTA.find((t) => t.id === tipo)?.temOpcoes ?? false;
}

/** Uma pergunta como a tela a edita. */
export interface PerguntaEmEdicao {
  pergunta: string;
  type: TipoDePergunta;
  ajuda: string;
  obrigatoria: boolean;
  peso: number;
  /** Uma opção por linha, como a pessoa digita. */
  opcoes: string;
}

export const PERGUNTA_VAZIA: PerguntaEmEdicao = {
  pergunta: '',
  type: 'text',
  ajuda: '',
  obrigatoria: true,
  peso: 0,
  opcoes: '',
};

/** `peso` é `numeric(5,2)`: cabe 0..999.99. A tela não deixa passar disso. */
export const PESO_MAXIMO = 999.99;

export function pesoValido(valor: unknown): number {
  const n = typeof valor === 'number' ? valor : Number.parseFloat(String(valor ?? ''));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(PESO_MAXIMO, Math.round(n * 100) / 100);
}

/** Opções digitadas (uma por linha) viram lista, sem vazias nem repetidas. */
export function opcoesDoTexto(texto: string): string[] {
  const vistas = new Set<string>();
  const saida: string[] = [];
  for (const linha of texto.split('\n')) {
    const v = linha.trim();
    if (!v || vistas.has(v)) continue;
    vistas.add(v);
    saida.push(v);
  }
  return saida;
}

/** Caminho inverso, para abrir a pergunta no formulário. */
export function textoDasOpcoes(opcoes: unknown): string {
  if (!Array.isArray(opcoes)) return '';
  return opcoes.filter((o) => typeof o === 'string').join('\n');
}

/** `null` quando a pergunta pode ser gravada; senão a frase do erro. */
export function erroDaPergunta(p: PerguntaEmEdicao): string | null {
  const texto = p.pergunta.trim();
  if (texto.length < 3) return 'Escreva a pergunta (mínimo 3 caracteres).';
  if (texto.length > 500) return 'A pergunta passa de 500 caracteres.';
  if (tipoTemOpcoes(p.type) && opcoesDoTexto(p.opcoes).length < 2) {
    return 'Pergunta de escolha precisa de pelo menos 2 opções, uma por linha.';
  }
  if (!tipoTemOpcoes(p.type) && p.opcoes.trim() !== '') {
    return `Tipo "${rotuloDoTipo(p.type)}" não usa lista de opções.`;
  }
  if (pesoValido(p.peso) !== p.peso) return `Peso precisa estar entre 0 e ${PESO_MAXIMO}.`;
  return null;
}

/** Linha pronta para o banco, a partir do formulário. */
export function linhaParaOBanco(
  p: PerguntaEmEdicao,
  eventId: string,
  tenantId: string,
  ordem: number,
): Record<string, unknown> {
  return {
    event_id: eventId,
    tenant_id: tenantId,
    ordem,
    type: p.type,
    pergunta: p.pergunta.trim(),
    ajuda: p.ajuda.trim() || null,
    obrigatoria: p.obrigatoria,
    peso: pesoValido(p.peso),
    opcoes: tipoTemOpcoes(p.type) ? opcoesDoTexto(p.opcoes) : null,
  };
}

/** Próxima `ordem` livre: a maior existente + 1, começando em 1. */
export function proximaOrdem(perguntas: ReadonlyArray<{ ordem?: number | null }>): number {
  const maior = perguntas.reduce((m, p) => Math.max(m, typeof p.ordem === 'number' ? p.ordem : 0), 0);
  return maior + 1;
}

/** Soma dos pesos; serve para a tela dizer quanto o questionário vale. */
export function somaDosPesos(perguntas: ReadonlyArray<{ peso?: number | string | null }>): number {
  const total = perguntas.reduce((s, p) => s + pesoValido(p.peso), 0);
  return Math.round(total * 100) / 100;
}

/** Resumo do cabeçalho: quantas perguntas, quantas obrigatórias, peso total. */
export function resumoDoQuestionario(
  perguntas: ReadonlyArray<{ obrigatoria?: boolean | null; peso?: number | string | null }>,
): string {
  if (perguntas.length === 0) return 'Nenhuma pergunta cadastrada';
  const obrigatorias = perguntas.filter((p) => p.obrigatoria).length;
  const peso = somaDosPesos(perguntas);
  const partes = [
    perguntas.length === 1 ? '1 pergunta' : `${perguntas.length} perguntas`,
    `${obrigatorias} obrigatória${obrigatorias === 1 ? '' : 's'}`,
  ];
  if (peso > 0) partes.push(`peso total ${peso}`);
  return partes.join(' · ');
}
