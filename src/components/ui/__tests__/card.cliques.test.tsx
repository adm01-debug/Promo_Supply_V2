import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "../card";

describe("Card", () => {
  // O brilho de hover cobre o cartao inteiro: sem `pointer-events-none` ele engole o clique de
  // tudo que nao e posicionado (radio, checkbox, rotulo, textarea).
  it("o brilho decorativo nao intercepta o clique dos controles do cartao", () => {
    const { container } = render(
      <Card>
        <input type="checkbox" aria-label="Aceite" />
      </Card>,
    );
    expect(container.firstElementChild?.firstElementChild).toHaveClass("absolute", "inset-0", "pointer-events-none");
  });
});
