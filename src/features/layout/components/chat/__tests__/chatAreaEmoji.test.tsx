import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ChatArea } from "@/features/layout/components/chat/ChatArea";

const contato = {
  id: "c1",
  name: "Vendedor Alfa",
  company: "Empresa Alfa",
  online: false,
  fornecedorId: "f1",
};

const renderArea = (onInsertEmoji = vi.fn()) => {
  render(
    <MemoryRouter>
      <ChatArea
        selectedContact={contato}
        messages={[]}
        loadingNotes={false}
        typingUsers={[]}
        newMessage=""
        sendingMessage={false}
        messagesEndRef={{ current: null as unknown as HTMLDivElement }}
        onMessageChange={vi.fn()}
        onKeyPress={vi.fn()}
        onSendMessage={vi.fn()}
        onInsertEmoji={onInsertEmoji}
      />
    </MemoryRouter>,
  );
  return onInsertEmoji;
};

describe("ChatArea - seletor de emoji", () => {
  it("abre a lista ao clicar em 'Inserir emoji' e devolve o emoji escolhido", () => {
    const onInsertEmoji = renderArea();

    expect(screen.queryByRole("button", { name: "Inserir 👍" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Inserir emoji" }));
    fireEvent.click(screen.getByRole("button", { name: "Inserir 👍" }));

    expect(onInsertEmoji).toHaveBeenCalledTimes(1);
    expect(onInsertEmoji).toHaveBeenCalledWith("👍");
  });

  it("nao oferece anexo: o chat grava so texto em contact_notes", () => {
    renderArea();
    expect(screen.queryByRole("button", { name: "Anexar arquivo" })).not.toBeInTheDocument();
  });
});
