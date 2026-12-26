import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const init = vi.fn();
const captureException = vi.fn();

vi.mock("@sentry/react", () => ({
  init: (...args: unknown[]) => init(...args),
  captureException: (...args: unknown[]) => captureException(...args),
}));

const carregar = async () => {
  vi.resetModules();
  return import("@/lib/sentry");
};

describe("initSentry", () => {
  beforeEach(() => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("PROD", true);
    init.mockClear();
    captureException.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("sem VITE_SENTRY_DSN não inicializa nada", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", "");
    const { initSentry } = await carregar();
    initSentry();
    expect(init).not.toHaveBeenCalled();
  });

  it("em producao liga sem gravacao de tela, sem desempenho e sem query string", async () => {
    vi.stubEnv("VITE_SENTRY_DSN", "https://chave@o1.ingest.de.sentry.io/1");
    const { initSentry } = await carregar();
    initSentry();

    expect(init).toHaveBeenCalledTimes(1);
    const opcoes = init.mock.calls[0][0];
    expect(opcoes.replaysSessionSampleRate).toBe(0);
    expect(opcoes.replaysOnErrorSampleRate).toBe(0);
    expect(opcoes.tracesSampleRate).toBe(0);
    expect(opcoes.dataCollection.urlQueryParams).toBe(false);
    expect(opcoes.dataCollection.httpBodies).toEqual([]);
    expect(opcoes.dataCollection.userInfo).toBe(false);

    const trilha = opcoes.beforeBreadcrumb({
      category: "navigation",
      message: "abriu a tela",
      data: { to: "/solicitacoes?busca=maria.silva@cliente.com.br" },
    });
    expect(trilha.data.to).toBe("/solicitacoes");

    const span = opcoes.beforeSendSpan({
      trace_id: "t",
      span_id: "s",
      name: "GET /pedidos?id=1",
      start_timestamp: 0,
      status: "ok",
      is_segment: true,
      attributes: { "http.url": "https://api/pedidos?cpf=123.456.789-09" },
    });
    expect(span.name).toBe("GET /pedidos");
    expect(span.attributes["http.url"]).toBe("https://api/pedidos");

    const evento = opcoes.beforeSend({ message: "falhou para 123.456.789-09" });
    expect(evento.message).toBe("falhou para [cpf]");
  });
});

describe("captureException", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("em producao envia o erro ao Sentry", async () => {
    vi.stubEnv("DEV", false);
    const { captureException: enviar } = await carregar();
    const erro = new Error("quebrou");
    enviar(erro);
    expect(captureException).toHaveBeenCalledWith(erro);
  });

  it("em dev só escreve no console", async () => {
    vi.stubEnv("DEV", true);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { captureException: enviar } = await carregar();
    enviar(new Error("quebrou"));
    expect(consoleError).toHaveBeenCalled();
    expect(captureException).not.toHaveBeenCalled();
  });
});
