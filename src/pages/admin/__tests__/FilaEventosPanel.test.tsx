import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

/**
 * A fila de eventos de integracao (outbox do kit + integration_outbox legada) tinha
 * cron, alerta e DLQ no banco e ZERO tela: entrega morta ficava morta para sempre e
 * ninguem via. Este teste prova a tela e o botao que devolve o evento para a fila.
 */

const h = vi.hoisted(() => ({
  saude: [] as unknown[],
  travadas: [] as unknown[],
  legada: [] as unknown[],
  erroSaude: null as { message: string } | null,
  rpc: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (fn: string, args: Record<string, unknown>) => h.rpc(fn, args),
    from: () => ({
      select: () => ({
        order: () => ({ limit: () => Promise.resolve({ data: h.legada, error: null }) }),
      }),
    }),
  },
}));
vi.mock("@/lib/feedbackToast", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

import FilaEventosPanel from "../FilaEventosPanel";

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FilaEventosPanel />
    </QueryClientProvider>,
  );

const destino = (o: Record<string, unknown> = {}) => ({
  destino: "champions",
  ativo: true,
  pendentes: 3,
  com_erro: 1,
  mortos: 2,
  sem_destino: 0,
  idade_minutos: 95,
  ...o,
});

const travada = (o: Record<string, unknown> = {}) => ({
  evento_id: "aaaa-1",
  tipo: "compra.emitida",
  origem: "supply",
  destino: "champions",
  status: "morto",
  tentativas: 5,
  proxima_tentativa_em: "2026-12-17T00:00:00Z",
  ultimo_erro: "HTTP 500",
  ocorrido_em: "2026-12-16T23:00:00Z",
  ...o,
});

describe("painel da fila de eventos de integracao", () => {
  beforeEach(() => {
    h.saude = [];
    h.travadas = [];
    h.legada = [];
    h.erroSaude = null;
    h.rpc.mockReset();
    h.rpc.mockImplementation((fn: string) => {
      if (fn === "admin_fila_eventos_saude") return Promise.resolve({ data: h.saude, error: h.erroSaude });
      if (fn === "admin_fila_eventos_travadas") return Promise.resolve({ data: h.travadas, error: null });
      return Promise.resolve({ data: { reenfileirado: true, status_anterior: "morto" }, error: null });
    });
  });

  it("le a fila pelas RPCs de admin, nao pela tabela (RLS sem policy)", async () => {
    h.saude = [destino()];
    montar();
    await screen.findAllByText("champions");
    expect(h.rpc).toHaveBeenCalledWith("admin_fila_eventos_saude", {});
    expect(h.rpc).toHaveBeenCalledWith("admin_fila_eventos_travadas", { p_limite: 50 });
  });

  it("mostra o resumo por destino e marca destino com entrega morta como parada", async () => {
    h.saude = [destino()];
    montar();
    expect((await screen.findAllByText("champions")).length).toBeGreaterThan(0);
    expect(screen.getByText("parada")).toBeInTheDocument();
    expect(screen.getAllByText("2 h").length).toBeGreaterThan(1); // resumo + linha do destino
  });

  it("fila vazia nao vira numero inventado", async () => {
    montar();
    expect(await screen.findByText(/Nenhum destino cadastrado/)).toBeInTheDocument();
    expect(screen.getByText(/nenhuma entrega desistida/)).toBeInTheDocument();
  });

  it("avisa quando houve evento publicado sem destino", async () => {
    h.saude = [destino({ sem_destino: 4, mortos: 0 })];
    montar();
    expect(await screen.findByText(/Evento publicado sem destino/)).toBeInTheDocument();
    expect(screen.getByText(/4 evento\(s\)/)).toBeInTheDocument();
  });

  it("reenfileira a entrega travada pela RPC do kit", async () => {
    h.saude = [destino()];
    h.travadas = [travada()];
    montar();
    const botao = await screen.findByRole("button", { name: /Reenfileirar/ });
    fireEvent.click(botao);
    await waitFor(() =>
      expect(h.rpc).toHaveBeenCalledWith("admin_fila_eventos_reenfileirar", {
        p_evento_id: "aaaa-1",
        p_destino: "champions",
      }),
    );
  });

  it("reenfileira o morto da outbox legada e nao oferece botao para entregue", async () => {
    h.saude = [destino({ mortos: 0, com_erro: 0, pendentes: 0, idade_minutos: 0 })];
    h.legada = [
      { id: "leg-1", target: "zapp", endpoint: "/x", status: "dead", retries: 7, next_attempt_at: null, last_error: "HTTP 502", created_at: "2026-12-16T10:00:00Z" },
      { id: "leg-2", target: "zapp", endpoint: "/x", status: "delivered", retries: 0, next_attempt_at: null, last_error: null, created_at: "2026-12-16T11:00:00Z" },
    ];
    montar();
    expect(await screen.findByText(/2 evento\(s\)/)).toBeInTheDocument();
    const botoes = screen.getAllByRole("button", { name: /Reenfileirar/ });
    expect(botoes).toHaveLength(1);
    fireEvent.click(botoes[0]);
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith("admin_outbox_reenfileirar", { p_id: "leg-1" }));
  });

  it("erro da RPC aparece na tela em vez de painel vazio", async () => {
    h.erroSaude = { message: "permission denied for function admin_fila_eventos_saude" };
    montar();
    expect(await screen.findByText("Fila indisponível")).toBeInTheDocument();
    expect(screen.getByText(/permission denied/)).toBeInTheDocument();
  });
});
