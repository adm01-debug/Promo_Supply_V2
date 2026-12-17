/**
 * Regras do cadastro de requisito de qualificacao.
 *
 * Espelham o que o banco aceita em `public.qualification_requirements`:
 *   - `name` e `category` sao NOT NULL (sem DEFAULT util para `name`);
 *   - `applies_to_types` tem CHECK: NULL, ou pelo menos um valor, todos dentro
 *     de {nacional, internacional, local} (`qualification_requirements_applies_to_types_check`);
 *   - `weight` e `integer NOT NULL DEFAULT 10`, `validity_days` e `integer` nulo.
 *
 * O banco nao tem CHECK de peso nem de nome, entao a validacao de peso >= 1 e
 * de nome nao vazio vive aqui: `calculate_supplier_qualification_score` so
 * divide quando `v_total_weight > 0`, logo peso 0 ou negativo nao quebra nada
 * mas tambem nao conta -- requisito que nao conta e requisito invisivel.
 */

import { TIPOS_DE_FORNECEDOR, type TipoDeFornecedor } from './documentoQualificacao';

export const NOME_MINIMO = 3;
export const NOME_MAXIMO = 120;
export const DESCRICAO_MAXIMA = 500;
export const CATEGORIA_MAXIMA = 60;
export const PESO_MINIMO = 1;
export const PESO_MAXIMO = 100;
/** 10 anos: acima disso e erro de digitacao, nao politica. */
export const VALIDADE_MAXIMA_DIAS = 3650;

export const CATEGORIA_PADRAO = 'geral';

/** Os tres unicos valores que o CHECK de `applies_to_types` aceita. */
export const TIPOS_VALIDOS = Object.keys(TIPOS_DE_FORNECEDOR) as TipoDeFornecedor[];

export interface FormularioRequisito {
  name: string;
  description: string;
  category: string;
  is_mandatory: boolean;
  is_active: boolean;
  /** Texto porque vem de `<input type="number">`, que entrega string. */
  weight: string;
  /** Vazio = sem validade (coluna NULL). */
  validity_days: string;
  applies_to_types: string[];
}

export const REQUISITO_NOVO: FormularioRequisito = {
  name: '',
  description: '',
  category: CATEGORIA_PADRAO,
  is_mandatory: true,
  is_active: true,
  weight: '10',
  validity_days: '',
  applies_to_types: [...TIPOS_VALIDOS],
};

/** Linha do banco, no minimo que esta tela precisa. */
export interface RequisitoDoBanco {
  id: string;
  name: string;
  description: string | null;
  category: string;
  is_mandatory: boolean;
  is_active: boolean;
  weight: number;
  validity_days: number | null;
  applies_to_types: string[] | null;
}

/** Linha do banco -> formulario, para abrir a edicao ja preenchida. */
export function paraOFormulario(req: RequisitoDoBanco): FormularioRequisito {
  return {
    name: req.name ?? '',
    description: req.description ?? '',
    category: req.category ?? CATEGORIA_PADRAO,
    is_mandatory: req.is_mandatory,
    is_active: req.is_active,
    weight: String(req.weight ?? 10),
    validity_days: req.validity_days == null ? '' : String(req.validity_days),
    applies_to_types: [...(req.applies_to_types ?? [])],
  };
}

/**
 * Primeiro erro do formulario, ou null. `outros` sao os requisitos que ja
 * existem, para avisar de nome repetido: o banco nao tem UNIQUE em `name`, e
 * requisito duplicado infla o denominador da nota sem ninguem perceber.
 */
export function erroDoRequisito(
  form: FormularioRequisito,
  outros: Array<{ id: string; name: string }> = [],
  idEmEdicao?: string,
): string | null {
  const nome = form.name.trim();
  if (nome.length < NOME_MINIMO) return `O nome precisa de pelo menos ${NOME_MINIMO} caracteres`;
  if (nome.length > NOME_MAXIMO) return `O nome passa de ${NOME_MAXIMO} caracteres`;

  const repetido = outros.some(
    (o) => o.id !== idEmEdicao && (o.name ?? '').trim().toLowerCase() === nome.toLowerCase(),
  );
  if (repetido) return 'Já existe um requisito com esse nome';

  if (form.description.trim().length > DESCRICAO_MAXIMA) {
    return `A descrição passa de ${DESCRICAO_MAXIMA} caracteres`;
  }

  const categoria = form.category.trim();
  if (categoria === '') return 'A categoria não pode ficar em branco';
  if (categoria.length > CATEGORIA_MAXIMA) return `A categoria passa de ${CATEGORIA_MAXIMA} caracteres`;

  const peso = Number(form.weight);
  if (!Number.isInteger(peso)) return 'O peso precisa ser um número inteiro';
  if (peso < PESO_MINIMO || peso > PESO_MAXIMO) {
    return `O peso precisa ficar entre ${PESO_MINIMO} e ${PESO_MAXIMO}`;
  }

  if (form.validity_days.trim() !== '') {
    const dias = Number(form.validity_days);
    if (!Number.isInteger(dias)) return 'A validade precisa ser um número inteiro de dias';
    if (dias < 1 || dias > VALIDADE_MAXIMA_DIAS) {
      return `A validade precisa ficar entre 1 e ${VALIDADE_MAXIMA_DIAS} dias`;
    }
  }

  if (form.applies_to_types.length === 0) {
    return 'Escolha pelo menos um tipo de fornecedor, senão o requisito não entra na nota de ninguém';
  }
  const invalido = form.applies_to_types.find((t) => !TIPOS_VALIDOS.includes(t as TipoDeFornecedor));
  if (invalido) return `Tipo de fornecedor inválido: ${invalido}`;

  return null;
}

/**
 * Formulario -> payload do insert/update. Chamar so depois de `erroDoRequisito`
 * devolver null; os tipos saem na ordem de `TIPOS_VALIDOS` para a coluna nao
 * mudar de conteudo so porque o usuario clicou em outra ordem.
 */
export function paraOBanco(form: FormularioRequisito): {
  name: string;
  description: string | null;
  category: string;
  is_mandatory: boolean;
  is_active: boolean;
  weight: number;
  validity_days: number | null;
  applies_to_types: string[];
} {
  const descricao = form.description.trim();
  return {
    name: form.name.trim(),
    description: descricao === '' ? null : descricao,
    category: form.category.trim(),
    is_mandatory: form.is_mandatory,
    is_active: form.is_active,
    weight: Number(form.weight),
    validity_days: form.validity_days.trim() === '' ? null : Number(form.validity_days),
    applies_to_types: TIPOS_VALIDOS.filter((t) => form.applies_to_types.includes(t)),
  };
}

/**
 * Quanto pesa, por tipo de fornecedor, o conjunto de requisitos ativos e
 * obrigatorios -- o mesmo denominador que
 * `calculate_supplier_qualification_score` usa (`is_active = true AND
 * is_mandatory = true AND v_supplier_type = ANY(applies_to_types)`).
 * Serve para a tela dizer o que o cadastro muda na nota antes de salvar.
 */
export function pesoPorTipo(requisitos: RequisitoDoBanco[]): Record<TipoDeFornecedor, number> {
  const total = { nacional: 0, internacional: 0, local: 0 } as Record<TipoDeFornecedor, number>;
  for (const req of requisitos) {
    if (!req.is_active || !req.is_mandatory) continue;
    for (const tipo of req.applies_to_types ?? []) {
      if (TIPOS_VALIDOS.includes(tipo as TipoDeFornecedor)) {
        total[tipo as TipoDeFornecedor] += req.weight ?? 0;
      }
    }
  }
  return total;
}

/**
 * Frase do que a desativacao faz. Desativar NAO apaga: `supplier_documents`
 * aponta para o requisito com `ON DELETE CASCADE`, entao excluir levaria junto
 * o historico de documentos -- por isso a tela so desativa.
 */
export function efeitoDaDesativacao(req: RequisitoDoBanco, documentos: number): string {
  const pesoTexto = req.is_mandatory
    ? `Vale ${req.weight} ponto(s) na nota de ${aplicacaoCurta(req.applies_to_types)}.`
    : 'Não é obrigatório, então não pesa na nota.';
  const docsTexto =
    documentos > 0
      ? ` ${documentos} documento(s) já enviado(s) continuam guardados, mas deixam de contar.`
      : ' Nenhum documento foi enviado para ele.';
  return `${pesoTexto}${docsTexto}`;
}

/** "Fabricante, Distribuidora" — tipos em portugues, ou aviso de que nao vale para ninguem. */
export function aplicacaoCurta(tipos: string[] | null | undefined): string {
  const rotulos = (tipos ?? [])
    .map((t) => (TIPOS_DE_FORNECEDOR as Record<string, string | undefined>)[t])
    .filter((r): r is string => !!r);
  return rotulos.length > 0 ? rotulos.join(', ') : 'nenhum tipo';
}
