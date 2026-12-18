import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const chamadas = vi.hoisted(() => ({ queries: [] as { table: string; orFilter?: string; tenant?: string }[] }));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (table: string) => {
    const obj: Record<string, unknown> = {
      select: () => obj,
      eq: (col: string, value: string) => {
        if (col === 'tenant_id') chamadas.queries.push({ table, tenant: value });
        return obj;
      },
      // o tenant ja foi anotado no eq(); aqui so completa a mesma chamada
      or: (filter: string) => {
        const ultima = chamadas.queries[chamadas.queries.length - 1];
        if (ultima && ultima.table === table && ultima.orFilter === undefined) ultima.orFilter = filter;
        else chamadas.queries.push({ table, orFilter: filter });
        return obj;
      },
      limit: () => Promise.resolve({ data: [] }),
    };
    return obj;
  };
  return { supabase: { from: (table: string) => builder(table) } };
});

vi.mock("@/features/auth", () => ({
  useAuth: () => ({ tenantId: "tenant-teste", organizationId: "org-teste" }),
}));

vi.mock("@/hooks/useRecentlyViewed", () => ({
  useRecentlyViewed: () => ({ addRecentItem: () => undefined, getMostRecent: () => [] }),
}));

import { AdvancedSearch } from "@/features/layout/components/AdvancedSearch";

if (!(globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver) {
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
if (!HTMLElement.prototype.scrollIntoView) {
  HTMLElement.prototype.scrollIntoView = () => undefined;
}

function abrir() {
  render(
    <MemoryRouter>
      <AdvancedSearch />
    </MemoryRouter>,
  );
}

describe("AdvancedSearch - filtro ilike e atalho (G3/G8)", () => {
  beforeEach(() => {
    chamadas.queries.length = 0;
  });
  afterEach(() => cleanup());

  it("Ctrl+K nao abre a busca avancada (atalho pertence ao CommandPalette)", () => {
    abrir();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Ctrl+Shift+K abre a busca avancada", () => {
    abrir();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "K", ctrlKey: true, shiftKey: true, bubbles: true }));
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("escapa os curingas do termo antes de mandar para o filtro ilike", async () => {
    abrir();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "K", ctrlKey: true, shiftKey: true, bubbles: true }));
    });
    const campo = screen.getByPlaceholderText(/Pesquisar solicita/i);
    fireEvent.change(campo, { target: { value: "a%b(c" } });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(chamadas.queries.length).toBe(5);
    for (const q of chamadas.queries) {
      expect(q.orFilter).not.toContain("a%b");
      expect(q.orFilter).toContain("a\\%b\\(c");
    }
  });
});
