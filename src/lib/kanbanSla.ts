/**
 * Prazo do card no Kanban de solicitacoes.
 *
 * A regra antiga media a IDADE do card em horas e pintava de vermelho acima de
 * 72h / amarelo acima de 48h, ignorando `data_necessidade` -- o unico prazo que o
 * solicitante informou. Um pedido com necessidade para amanha ficava verde mesmo
 * com o prazo estourado, e um pedido sem urgencia esperando 4 dias ficava vermelho
 * so por ser antigo.
 *
 * Aqui o alerta vem da data de necessidade:
 * - vencida (data_necessidade < hoje)            -> "critical"
 * - vence nas proximas 48h                       -> "warning"
 * - sem data_necessidade, cai na idade do card   -> 72h critico / 48h atencao
 */
export type KanbanSlaStatus = "ok" | "warning" | "critical";

export const HORAS_ATENCAO_POR_IDADE = 48;
export const HORAS_CRITICO_POR_IDADE = 72;
const HORAS_JANELA_DE_AVISO = 48;

const SO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `solicitacoes.data_necessidade` e uma coluna DATE ("2026-12-26", sem hora).
 *
 * `new Date("2026-12-26")` e meia-noite **UTC**: no Brasil (UTC-3) isso e 21h do
 * dia 25, entao o card ficava vermelho tres horas antes de o dia pedido comecar
 * e seguia vermelho o dia inteiro em que ainda estava no prazo.
 *
 * Uma data sem hora vence no FIM do dia pedido, no fuso de quem olha. Com hora
 * explicita o valor e respeitado como veio.
 */
function prazoDaDataDeNecessidade(valor: string): Date {
  const m = SO_DATA.exec(valor);
  if (!m) return new Date(valor);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
}

export function statusSlaKanban(params: {
  status: string;
  createdAt: string;
  dataNecessidade?: string | null;
  agora?: Date;
}): KanbanSlaStatus {
  const { status, createdAt, dataNecessidade, agora = new Date() } = params;
  if (status === "concluida" || status === "cancelada") return "ok";

  if (dataNecessidade) {
    const prazo = prazoDaDataDeNecessidade(dataNecessidade);
    if (!Number.isNaN(prazo.getTime())) {
      const horasParaOPrazo = (prazo.getTime() - agora.getTime()) / 3_600_000;
      if (horasParaOPrazo < 0) return "critical";
      if (horasParaOPrazo <= HORAS_JANELA_DE_AVISO) return "warning";
      return "ok";
    }
  }

  const idadeEmHoras = (agora.getTime() - new Date(createdAt).getTime()) / 3_600_000;
  if (idadeEmHoras > HORAS_CRITICO_POR_IDADE) return "critical";
  if (idadeEmHoras > HORAS_ATENCAO_POR_IDADE) return "warning";
  return "ok";
}
