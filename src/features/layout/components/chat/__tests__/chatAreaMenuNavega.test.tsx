import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ChatArea } from "@/features/layout/components/chat/ChatArea";

/**
 * QA (botões/mocks 60-63): os quatro itens do menu do cabeçalho do chat não
 * tinham `onClick` — o menu abria e nenhum item fazia nada. Este teste clica em
 * cada um e confere o destino real, com o nome do fornecedor no link (as duas
 * telas de destino leem `?busca=`).
 */

const contato = {
  id: "c1",
  name: "Vendedor Alfa",
  company: "Empresa Alfa & Cia",
  online: true,
  fornecedorId: "f1",
};

function Sonda() {
  const loc = useLocation();
  return <div data-testid="rota">{loc.pathname + loc.search}</div>;
}

function renderArea() {
  return render(
    <MemoryRouter initialEntries={["/chat"]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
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
              <Sonda />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

/** Radix abre o menu no pointerDown do gatilho. */
function abrirMenu() {
  const gatilho = screen.getByRole("button", { name: "Mais ações do contato" });
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false, pointerType: "mouse" });
  fireEvent.click(gatilho);
}

describe("ChatArea — menu do contato navega de verdade", () => {
  it("'Ver perfil completo' leva a /fornecedores com a busca pelo fornecedor", async () => {
    renderArea();
    abrirMenu();
    fireEvent.click(await screen.findByText("Ver perfil completo"));
    await waitFor(() => {
      expect(screen.getByTestId("rota").textContent).toBe(
        "/fornecedores?busca=Empresa%20Alfa%20%26%20Cia",
      );
    });
  });

  it("'Histórico de cotações' leva a /historico-compras com a busca", async () => {
    renderArea();
    abrirMenu();
    fireEvent.click(await screen.findByText("Histórico de cotações"));
    await waitFor(() => {
      expect(screen.getByTestId("rota").textContent).toBe(
        "/historico-compras?busca=Empresa%20Alfa%20%26%20Cia",
      );
    });
  });

  it("'Análise de performance' leva a /supplier-performance", async () => {
    renderArea();
    abrirMenu();
    fireEvent.click(await screen.findByText("Análise de performance"));
    await waitFor(() => {
      expect(screen.getByTestId("rota").textContent).toBe("/supplier-performance");
    });
  });

  it("'Bloquear fornecedor' fica desabilitado e diz que nao esta liberado", async () => {
    renderArea();
    abrirMenu();
    const item = await screen.findByText(/Bloquear fornecedor/);
    expect(item.textContent).toContain("não liberado");
    fireEvent.click(item);
    // Clicar num item desabilitado nao pode navegar para lugar nenhum.
    expect(screen.getByTestId("rota").textContent).toBe("/chat");
  });
});

describe("ChatArea — acao de ligar usa o telefone cadastrado", () => {
  it("sem telefone, o botao fica desabilitado", () => {
    renderArea();
    const botao = screen.getByRole("button", {
      name: "Ligar para o contato (sem telefone cadastrado)",
    });
    expect(botao).toBeDisabled();
  });

  it("com telefone, o botao habilita e anuncia o numero", () => {
    render(
      <MemoryRouter>
        <ChatArea
          selectedContact={{ ...contato, telefone: "(11) 98888-7777" }}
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
    const botao = screen.getByRole("button", { name: "Ligar para (11) 98888-7777" });
    expect(botao).toBeEnabled();
  });

  it("chamada de video fica sempre desabilitada (nao existe infraestrutura)", () => {
    renderArea();
    expect(screen.getByRole("button", { name: "Chamada de vídeo (não disponível)" })).toBeDisabled();
  });
});
