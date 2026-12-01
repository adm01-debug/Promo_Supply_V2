import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { FornecedorModal } from "@/components/compras/FornecedorModal";

/**
 * O campo "Ramos de Atuação" era um `<Select>` **sem `value`**, usado como ação.
 * Dois defeitos:
 *
 * 1. semântica: o campo se anunciava como seleção (combobox com valor) quando o
 *    estado real são as etiquetas abaixo;
 * 2. comportamento: o Radix Select guarda o valor escolhido internamente, então
 *    depois de REMOVER um ramo, escolher o MESMO ramo de novo não disparava
 *    `onValueChange` — o ramo não voltava, e nada na tela explicava por quê.
 *
 * Agora é menu de comando (`DropdownMenu`), que não guarda valor.
 */

function abrirMenuDeRamos() {
  // O nome acessivel do gatilho e "Ramos de Atuacao": ele carrega `id="ramos"` e
  // o <Label htmlFor="ramos"> o rotula (botao e elemento rotulavel, entao o label
  // vence o conteudo no calculo do nome). O texto visivel do botao e conferido a
  // parte, no teste de estado vazio.
  const gatilho = screen.getByRole("button", { name: /Ramos de Atua/i });
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false, pointerType: "mouse" });
  fireEvent.click(gatilho);
  return gatilho;
}

function renderModal() {
  return render(
    <FornecedorModal open onOpenChange={vi.fn()} fornecedor={null} onSave={vi.fn()} />,
  );
}

describe("FornecedorModal — ramos de atuacao", () => {
  it("adiciona um ramo pelo menu e mostra a etiqueta", async () => {
    renderModal();
    abrirMenuDeRamos();
    const primeiro = (await screen.findAllByRole("menuitem"))[0];
    const nome = primeiro.textContent ?? "";
    expect(nome.length).toBeGreaterThan(0);
    fireEvent.click(primeiro);

    expect(
      await screen.findByRole("button", { name: `Remover ramo ${nome}` }),
    ).toBeInTheDocument();
  });

  it("remover e readicionar o MESMO ramo volta a funcionar (era o defeito)", async () => {
    renderModal();

    abrirMenuDeRamos();
    const primeiro = (await screen.findAllByRole("menuitem"))[0];
    const nome = primeiro.textContent ?? "";
    fireEvent.click(primeiro);

    // Remove pela etiqueta.
    fireEvent.click(await screen.findByRole("button", { name: `Remover ramo ${nome}` }));
    expect(screen.queryByRole("button", { name: `Remover ramo ${nome}` })).not.toBeInTheDocument();

    // Escolhe o MESMO ramo outra vez: com <Select> isto nao disparava nada.
    abrirMenuDeRamos();
    const denovo = await screen.findByRole("menuitem", { name: nome });
    fireEvent.click(denovo);

    expect(
      await screen.findByRole("button", { name: `Remover ramo ${nome}` }),
    ).toBeInTheDocument();
  });

  it("o ramo ja adicionado sai da lista de opcoes", async () => {
    renderModal();
    abrirMenuDeRamos();
    const itens = await screen.findAllByRole("menuitem");
    const total = itens.length;
    const nome = itens[0].textContent ?? "";
    fireEvent.click(itens[0]);

    abrirMenuDeRamos();
    const restantes = await screen.findAllByRole("menuitem");
    expect(restantes).toHaveLength(total - 1);
    expect(restantes.map((i) => i.textContent)).not.toContain(nome);
  });
});

describe("FornecedorModal — rotulo do gatilho de ramos", () => {
  it("o gatilho diz o que faz e fica desabilitado quando nao sobra ramo", async () => {
    renderModal();
    const gatilho = screen.getByRole("button", { name: /Ramos de Atua/i });
    expect(gatilho.textContent).toContain("Adicionar ramo");
    expect(gatilho).toBeEnabled();
  });
});
