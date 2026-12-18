// Modulo puro da trilha de auditoria financeira (public.financial_audit_logs).
// A tabela e alimentada pelo gatilho `trg_audit_pagamentos` em public.pagamentos,
// que grava to_jsonb(OLD)/to_jsonb(NEW) a cada INSERT/UPDATE/DELETE. Aqui so se
// interpreta o que o banco gravou: nenhuma regra de negocio nova.

export interface TrilhaRow {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  old_data: unknown;
  new_data: unknown;
  user_id: string | null;
  ip_address: string | null;
  created_at: string;
}

export type AcaoTrilha = 'INSERT' | 'UPDATE' | 'DELETE' | 'OUTRA';

export const ROTULO_ACAO: Record<AcaoTrilha, string> = {
  INSERT: 'Criado',
  UPDATE: 'Alterado',
  DELETE: 'Excluido',
  OUTRA: 'Nao identificada',
};

// Rotulos das colunas de public.pagamentos que aparecem no diff.
export const ROTULO_CAMPO: Record<string, string> = {
  numero: 'Numero',
  pedido_id: 'Pedido',
  fornecedor_id: 'Fornecedor',
  valor: 'Valor',
  valor_pago: 'Valor pago',
  status: 'Status',
  data_vencimento: 'Vencimento',
  data_pagamento: 'Data do pagamento',
  data_agendamento: 'Agendamento',
  forma_pagamento: 'Forma de pagamento',
  dados_bancarios: 'Dados bancarios',
  numero_nf: 'Nota fiscal',
  chave_nf: 'Chave da NF',
  aprovador_id: 'Aprovador',
  data_aprovacao: 'Data da aprovacao',
  observacoes: 'Observacoes',
  comprovante_url: 'Comprovante',
  cost_center_id: 'Centro de custo',
};

// Conta bancaria do fornecedor nao vai para a tela: so se diz que mudou.
const CAMPOS_MASCARADOS = new Set(['dados_bancarios']);
// Ruido tecnico: nao e alteracao que o negocio precise ver.
const CAMPOS_IGNORADOS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'tenant_id', 'organization_id',
]);

export interface Diferenca {
  campo: string;
  rotulo: string;
  de: string | null;
  para: string | null;
  mascarado: boolean;
}

export interface ResumoTrilha {
  total: number;
  criados: number;
  alterados: number;
  excluidos: number;
  autores: number;
  ultimoRegistro: string | null;
}

export function objetoDoSnapshot(valor: unknown): Record<string, unknown> | null {
  if (valor == null || typeof valor !== 'object' || Array.isArray(valor)) return null;
  return valor as Record<string, unknown>;
}

export function acaoDaLinha(row: Pick<TrilhaRow, 'action'>): AcaoTrilha {
  const bruto = (row.action ?? '').toUpperCase();
  if (bruto === 'INSERT' || bruto === 'UPDATE' || bruto === 'DELETE') return bruto;
  return 'OUTRA';
}

// O gatilho usa to_jsonb(OLD) tambem no INSERT (vem null) e to_jsonb(NEW) no
// DELETE (vem null): o identificador sai de qualquer um dos dois lados.
export function identificacaoDoPagamento(row: Pick<TrilhaRow, 'old_data' | 'new_data' | 'entity_id'>): string {
  const novo = objetoDoSnapshot(row.new_data);
  const antigo = objetoDoSnapshot(row.old_data);
  const numero = novo?.numero ?? antigo?.numero;
  if (typeof numero === 'string' && numero.trim() !== '') return numero;
  return row.entity_id ? `#${row.entity_id.slice(0, 8)}` : '-';
}

export function valorDoPagamento(row: Pick<TrilhaRow, 'old_data' | 'new_data'>): number | null {
  const novo = objetoDoSnapshot(row.new_data);
  const antigo = objetoDoSnapshot(row.old_data);
  for (const bruto of [novo?.valor, antigo?.valor]) {
    if (typeof bruto === 'number' && Number.isFinite(bruto)) return bruto;
    if (typeof bruto === 'string' && bruto.trim() !== '' && Number.isFinite(Number(bruto))) {
      return Number(bruto);
    }
  }
  return null;
}

function texto(valor: unknown): string | null {
  if (valor == null) return null;
  if (typeof valor === 'string') return valor === '' ? null : valor;
  if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor);
  return JSON.stringify(valor);
}

export function diferencasEntre(
  antigoBruto: unknown,
  novoBruto: unknown,
): Diferenca[] {
  const antigo = objetoDoSnapshot(antigoBruto);
  const novo = objetoDoSnapshot(novoBruto);
  const campos = new Set<string>([
    ...Object.keys(antigo ?? {}),
    ...Object.keys(novo ?? {}),
  ]);
  const saida: Diferenca[] = [];
  for (const campo of campos) {
    if (CAMPOS_IGNORADOS.has(campo)) continue;
    const de = antigo ? antigo[campo] : undefined;
    const para = novo ? novo[campo] : undefined;
    const mudou = JSON.stringify(de ?? null) !== JSON.stringify(para ?? null);
    if (!mudou) continue;
    const mascarado = CAMPOS_MASCARADOS.has(campo);
    saida.push({
      campo,
      rotulo: ROTULO_CAMPO[campo] ?? campo,
      de: mascarado ? null : texto(de),
      para: mascarado ? null : texto(para),
      mascarado,
    });
  }
  return saida.sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
}

export function resumoTrilha(rows: TrilhaRow[]): ResumoTrilha {
  const lista = Array.isArray(rows) ? rows : [];
  const autores = new Set<string>();
  let criados = 0;
  let alterados = 0;
  let excluidos = 0;
  let ultimoRegistro: string | null = null;
  for (const row of lista) {
    const acao = acaoDaLinha(row);
    if (acao === 'INSERT') criados += 1;
    else if (acao === 'UPDATE') alterados += 1;
    else if (acao === 'DELETE') excluidos += 1;
    if (row.user_id) autores.add(row.user_id);
    if (typeof row.created_at === 'string' && !Number.isNaN(Date.parse(row.created_at))) {
      if (ultimoRegistro == null || Date.parse(row.created_at) > Date.parse(ultimoRegistro)) {
        ultimoRegistro = row.created_at;
      }
    }
  }
  return { total: lista.length, criados, alterados, excluidos, autores: autores.size, ultimoRegistro };
}

export function ordenarTrilha(rows: TrilhaRow[]): TrilhaRow[] {
  return [...(Array.isArray(rows) ? rows : [])].sort((a, b) => {
    const da = Date.parse(a.created_at ?? '');
    const db = Date.parse(b.created_at ?? '');
    const va = Number.isNaN(da) ? 0 : da;
    const vb = Number.isNaN(db) ? 0 : db;
    return vb - va;
  });
}

export function filtrarTrilha(
  rows: TrilhaRow[],
  termo: string,
  nomePorUsuario: Record<string, string> = {},
): TrilhaRow[] {
  const lista = Array.isArray(rows) ? rows : [];
  const busca = (termo ?? '').trim().toLowerCase();
  if (busca === '') return lista;
  return lista.filter((row) => {
    const autor = row.user_id ? (nomePorUsuario[row.user_id] ?? '') : '';
    const alvo = [
      identificacaoDoPagamento(row),
      ROTULO_ACAO[acaoDaLinha(row)],
      row.ip_address ?? '',
      autor,
      row.entity_id ?? '',
    ].join(' ').toLowerCase();
    return alvo.includes(busca);
  });
}
