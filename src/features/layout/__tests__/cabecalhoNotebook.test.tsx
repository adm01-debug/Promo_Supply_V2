import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import fs from "node:fs";
import path from "node:path";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HeaderActions } from "@/features/layout/components/HeaderActions";

vi.mock("@/components/admin/DependencyHealthBadge", () => ({ default: () => null }));
vi.mock("@/features/empresas", () => ({ EmpresaSelector: () => null }));
vi.mock("@/features/layout/components/RealNotificationCenter", () => ({
  RealNotificationCenter: () => <button>Notificações</button>,
}));
vi.mock("@/features/layout/components/SLASettingsPanel", () => ({
  SLASettingsPanel: () => <button>SLA</button>,
}));
vi.mock("@/features/layout/components/UserMenu", () => ({ UserMenu: () => <button>Usuário</button> }));
vi.mock("@/features/layout/components/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/features/layout/components/LanguageSwitcher", () => ({ LanguageSwitcher: () => null }));

const fonte = (rel: string): string => fs.readFileSync(path.resolve(process.cwd(), rel), "utf-8");

// jsdom não calcula layout: aqui se prova que as ações secundárias têm um segundo caminho e que o
// cabeçalho deixa o resto encolher. As medidas em pixel foram feitas no navegador.
describe("cabecalho em notebook: nenhuma acao fica fora da tela", () => {
  it("as acoes secundarias continuam acessiveis pelo menu Mais acoes", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <TooltipProvider>
          <HeaderActions onOpenCommandPalette={vi.fn()} onRestartTour={vi.fn()} />
        </TooltipProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
    const menu = within(screen.getByRole("dialog"));

    for (const nome of [
      "Configurações de acessibilidade",
      "Configurações de feedback",
      "Atalhos de teclado",
      "Ver tour de introdução",
    ]) {
      expect(menu.getByRole("button", { name: nome })).toBeTruthy();
    }
  });

  it("o container mede a propria largura e a busca pode encolher", () => {
    const layout = fonte("src/features/layout/components/MainLayout.tsx");

    expect(layout).toContain("@container/cabecalho");
    expect(layout).toMatch(/flex-1 min-w-\S+ max-w-2xl/);
    expect(fonte("src/features/layout/components/AdvancedSearch.tsx")).toContain("max-w-full");
  });
});
