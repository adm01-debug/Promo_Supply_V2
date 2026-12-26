import { z } from "https://esm.sh/zod@3.22.4";
import { EdgeLogger } from "./logger.ts";
import { safeErrorMessage } from "./security.ts";
import {
  ehErroDeContrato,
  erroCorpoNaoEJson,
  erroDeIssuesZod,
  respostaDeContrato,
  type ContratoRef,
} from "./contrato_erro.ts";

/**
 * Enhanced validation utility that automatically logs failures to telemetry.
 */
export async function validateBody<T>(
  req: Request,
  schema: z.ZodSchema<T>,
  logger?: EdgeLogger,
  contrato?: ContratoRef,
): Promise<T> {
  let body: any;
  try {
    body = await req.json();
  } catch (error) {
    // Etapa contratos: antes isto virava `Error("Invalid JSON body")` e
    // `errorResponse` devolvia 400 com forma propria. Agora e o 422 unico.
    const erro = erroCorpoNaoEJson(contrato);
    if (logger) logger.error(erro.message, { error: safeErrorMessage(error), code: erro.code });
    throw erro;
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    // Os issues seguem tipados dentro do erro: `errorResponse` nao precisa mais
    // reparsear a mensagem para montar a lista de campos.
    const erro = erroDeIssuesZod(result.error.errors, contrato);
    if (logger) {
      logger.warn(erro.message, {
        // Somente a forma do corpo: `sanitizeContext` do logger so esconde chaves
        // de primeiro nivel, entao logar `body` cru gravaria cpf/cartao/senha
        // aninhados em telemetry_logs.
        bodyKeys: body && typeof body === "object" && !Array.isArray(body)
          ? Object.keys(body as Record<string, unknown>)
          : typeof body,
        validationErrors: result.error.errors,
        code: erro.code,
        fields: erro.fields.map((f) => f.field),
      });
    }
    throw erro;
  }

  return result.data;
}

/**
 * Standardized error response with proper status codes and logging.
 */
export function errorResponse(
  error: unknown,
  logger?: EdgeLogger,
  headers: Record<string, string> = {},
) {
  const requestId = logger?.getRequestId() || "req_" + crypto.randomUUID().slice(0, 8);

  // Falha de contrato tem forma propria (422 + code/message/fields) e nao passa
  // pela categorizacao por texto abaixo, que so existe para erros soltos.
  if (ehErroDeContrato(error)) {
    return respostaDeContrato(error, requestId, headers);
  }

  const message = safeErrorMessage(error);
  
  let status = 500;
  let details: any = undefined;

  // Pattern matching for error categorization
  const msgLower = message.toLowerCase();
  
  if (msgLower.includes('validation error') || msgLower.includes('invalid json')) {
    status = 400;
  } else if (msgLower.includes('auth') || msgLower.includes('autorizado') || msgLower.includes('sessão inválida') || msgLower.includes('unauthorized')) {
    status = 401;
  } else if (msgLower.includes('security error') || msgLower.includes('isolation violation') || msgLower.includes('permission denied')) {
    status = 403;
  } else if (msgLower.includes('not found')) {
    status = 404;
  }

  // Extract validation details if available from Zod error message
  if (status === 400 && message.includes('Validation error:')) {
    details = {
      validation_error: true,
      fields: message.replace('Validation error: ', '').split(', ')
    };
  }

  if (logger && status === 500) {
    logger.error("Internal Server Error occurred", { error: message, requestId });
  }

  return new Response(JSON.stringify({ 
    error: message,
    requestId,
    status: "error",
    timestamp: new Date().toISOString(),
    details,
    code: status
  }), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

/**
 * Ensures a request is using a supported HTTP method.
 */
export function validateMethod(req: Request, methods: string[]) {
  if (!methods.includes(req.method)) {
    throw new Error(`Method ${req.method} not allowed. Use: ${methods.join(', ')}`);
  }
}


