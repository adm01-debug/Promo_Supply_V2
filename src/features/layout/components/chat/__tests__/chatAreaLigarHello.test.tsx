import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { ChatArea } from "@/features/layout/components/chat/ChatArea";

/**
 * O botao "Ligar" do cabecalho do chat abria `tel:`, ou seja, o discador do
 * aparelho de quem clicou: a ligacao saia de um celular pessoal, sem gravacao e
 * sem registro. Agora abre a central de chamadas (Hello V3) com o telefone do
 * fornecedor; telefone incompleto desabilita o botao em vez de gerar link quebrado.
 */

const contato = {
  id: "c1",
  name: "Vendedor Alfa",
  company: "Empresa Alfa & Cia",
  online: true,
  fornecedorId: "f1",
  unreadCount: 0,
};

function montar(telefone?: string) {
  return render(
    <MemoryRouter>
      <ChatArea
        selectedContact={{ ...contato, telefone }}
        messages={[]}
        loadingNotes={false}
        typingUsers={[]}
        newMessage=""
        sendingMessage={false}
        messagesEndRef={{ current: null as unknown as HTMLDivElement }}
        onMessageChange={vi.fn()}
        onKeyPress={vi.fn()}
        onSendMessage={vi.fn()}
        onInsertEmoji={vi.fn()}
      />
    </MemoryRouter>,
  );
}

describe("ChatArea — ligar abre a central de chamadas", () => {
  let abrir: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    abrir = vi.spyOn(window, "open").mockImplementation(() => null);
  });

  afterEach(() => {
    abrir.mockRestore();
  });

  it("abre o Hello com telefone normalizado, origem, ref do fornecedor e nome", () => {
    montar("(11) 98888-7777");
    fireEvent.click(screen.getByRole("button", { name: "Ligar para (11) 98888-7777" }));

    expect(abrir).toHaveBeenCalledTimes(1);
    const url = String(abrir.mock.calls[0][0]);
    expect(url).toContain("/calls?");
    expect(url).toContain("tel=5511988887777");
    expect(url).toContain("origem=supply");
    expect(url).toContain("ref=f1");
    expect(url).toContain("nome=Vendedor+Alfa");
    expect(abrir.mock.calls[0][1]).toBe("_blank");
    expect(abrir.mock.calls[0][2]).toBe("noopener,noreferrer");
  });

  it("telefone incompleto desabilita o botao e nao abre nada", () => {
    montar("1234");
    const botao = screen.getByRole("button", { name: "Ligar para 1234" });
    expect(botao).toBeDisabled();
    expect(botao.getAttribute("title")).toContain("incompleto");
    fireEvent.click(botao);
    expect(abrir).not.toHaveBeenCalled();
  });

  it("sem telefone cadastrado o botao segue desabilitado", () => {
    montar(undefined);
    expect(
      screen.getByRole("button", { name: "Ligar para o contato (sem telefone cadastrado)" }),
    ).toBeDisabled();
    expect(abrir).not.toHaveBeenCalled();
  });
});
