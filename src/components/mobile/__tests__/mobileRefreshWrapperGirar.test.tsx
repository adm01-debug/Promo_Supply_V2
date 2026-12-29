import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MobileRefreshWrapper } from "../MobileRefreshWrapper";

const tela = vi.hoisted(() => ({ celular: true }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => tela.celular }));

const pagina = (onRefresh: () => Promise<void>) => (
  <MobileRefreshWrapper onRefresh={onRefresh}>
    <input aria-label="busca" />
    <input type="checkbox" aria-label="item" />
  </MobileRefreshWrapper>
);

async function puxar(alvo: HTMLElement) {
  fireEvent.touchStart(alvo, { touches: [{ clientY: 0 }] });
  fireEvent.touchMove(alvo, { touches: [{ clientY: 300 }] });
  await act(async () => {
    fireEvent.touchEnd(alvo);
  });
}

describe("MobileRefreshWrapper ao girar a tela", () => {
  beforeEach(() => {
    tela.celular = true;
  });

  it.each([
    ["celular para deitado", true],
    ["deitado para celular", false],
  ])("mantém o texto digitado e a seleção (%s)", (_nome, comecaNoCelular) => {
    tela.celular = comecaNoCelular;
    const onRefresh = vi.fn(async () => {});
    const { rerender } = render(pagina(onRefresh));
    const busca = screen.getByLabelText("busca");
    fireEvent.change(busca, { target: { value: "caneca" } });
    fireEvent.click(screen.getByLabelText("item"));

    tela.celular = !comecaNoCelular;
    rerender(pagina(onRefresh));

    expect(screen.getByLabelText("busca")).toBe(busca);
    expect(screen.getByLabelText("busca")).toHaveValue("caneca");
    expect(screen.getByLabelText("item")).toBeChecked();
  });

  it("puxar para atualizar segue funcionando no celular, inclusive depois de girar", async () => {
    const onRefresh = vi.fn(async () => {});
    const { rerender } = render(pagina(onRefresh));
    await puxar(screen.getByLabelText("busca"));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    tela.celular = false;
    rerender(pagina(onRefresh));
    await puxar(screen.getByLabelText("busca"));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    tela.celular = true;
    rerender(pagina(onRefresh));
    await puxar(screen.getByLabelText("busca"));
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });
});
