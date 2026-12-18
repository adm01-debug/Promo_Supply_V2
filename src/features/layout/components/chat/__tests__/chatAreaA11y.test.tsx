import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ChatArea } from "@/features/layout/components/chat/ChatArea";

const contato = {
  id: "c1",
  name: "Vendedor Alfa",
  company: "Empresa Alfa",
  online: true,
  fornecedorId: "f1",
};

// O menu do cabecalho navega de verdade (QA botoes/mocks 60-62), entao o
// componente precisa de Router no teste.
const renderArea = () =>
  render(
    <MemoryRouter>
      <ChatArea
      selectedContact={contato}
      messages={[]}
      loadingNotes={false}
      typingUsers={[]}
      newMessage="Mensagem"
      sendingMessage={false}
      messagesEndRef={{ current: null as unknown as HTMLDivElement }}
      onMessageChange={vi.fn()}
      onKeyPress={vi.fn()}
        onSendMessage={vi.fn()}
        onInsertEmoji={vi.fn()}
      />
    </MemoryRouter>,
  );

describe("ChatArea - nome acess\u00edvel dos controles s\u00f3-\u00edcone", () => {
  it("nomeia as a\u00e7\u00f5es do cabe\u00e7alho do contato", () => {
    renderArea();

    // Os dois rotulos passaram a dizer o estado real: o contato deste teste nao
    // tem telefone cadastrado, e chamada de video nao existe neste sistema.
    expect(
      screen.getByRole("button", { name: "Ligar para o contato (sem telefone cadastrado)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chamada de v\u00eddeo (n\u00e3o dispon\u00edvel)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mais a\u00e7\u00f5es do contato" })).toBeInTheDocument();
  });

  it("nomeia as a\u00e7\u00f5es do compositor de mensagem", () => {
    renderArea();

    // Sem anexo: contact_notes so guarda texto, entao o botao "Anexar arquivo" nao existe.
    expect(screen.queryByRole("button", { name: "Anexar arquivo" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inserir emoji" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar mensagem" })).toBeInTheDocument();
  });

  it("n\u00e3o deixa nenhum bot\u00e3o do chat sem nome acess\u00edvel", () => {
    renderArea();

    const botoes = screen.getAllByRole("button");
    expect(botoes.length).toBeGreaterThanOrEqual(5);
    for (const botao of botoes) {
      expect(botao).toHaveAccessibleName();
    }
  });
});
