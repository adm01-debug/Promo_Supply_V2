/**
 * Monitoramento de erros das telas (Sentry online, dados na Europa).
 *
 * Decisão do dono em 25/12/2026: nenhuma informação de pessoa sai do sistema.
 * Sem gravação de tela, sem rótulo de tela e sem query string no que é enviado —
 * a última barreira é `lib/sentryPrivacidade`. Sem `VITE_SENTRY_DSN` nada é
 * enviado (o projeto e a chave são do chat do Sentry).
 */
import * as Sentry from "@sentry/react";
import {
  assinaturaDoEvento,
  criarTetoPorSessao,
  limparEvento,
  limparSpan,
  limparTrilha,
} from "@/lib/sentryPrivacidade";

let initialized = false;

export function initSentry(): void {
  if (initialized) return;
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!import.meta.env.PROD || !dsn) return;

  const cabeNoTeto = criarTetoPorSessao();

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    // Sem desempenho: só erro. Nada de span, que carrega endereço com filtro.
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    // GUARD: a partir do SDK 11 a coleta vem LIGADA por padrão (IP, cookies, cabeçalhos,
    // corpo e query string das requisições). Cada categoria é desligada às claras.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ["user-agent"] },
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari(-web)?-extension:\/\//],
    beforeBreadcrumb: limparTrilha,
    beforeSendSpan: limparSpan,
    beforeSend(event) {
      limparEvento(event);
      // O plano gratuito aceita 5.000 erros por mês somando todos os sistemas.
      return cabeNoTeto(assinaturaDoEvento(event)) ? event : null;
    },
  });
  initialized = true;
}

/** Envia um erro das telas. Em dev só mostra no console. */
export function captureException(error: unknown): void {
  if (import.meta.env.DEV) {
    console.error("[captureException]", error);
    return;
  }
  Sentry.captureException(error);
}
