/** Quem criou a solicitação não a aprova nem rejeita; cancelar continua permitido. */
export const AVISO_PEDIDO_PROPRIO =
  'Você criou esta solicitação: outro administrador ou coordenador precisa decidir.';

export const ehPedidoProprio = (
  solicitanteId: string | null | undefined,
  usuarioId: string | null | undefined,
): boolean => !!usuarioId && solicitanteId === usuarioId;
