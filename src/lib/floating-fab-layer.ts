import { useEffect } from "react";

const ATTR = "data-fab-layer";
let supressores = 0;

function aplicar() {
  if (typeof document === "undefined") return;
  if (supressores > 0) document.body.setAttribute(ATTR, "hidden");
  else document.body.removeAttribute(ATTR);
}

/**
 * Esconde a coluna de botoes flutuantes (`.floating-fab`) enquanto `ativo`.
 * Conta os supressores porque mais de uma camada pode pedir a supressao ao
 * mesmo tempo (barra de selecao + painel do assistente): a primeira a sair nao
 * devolve os FABs enquanto a outra ainda estiver na tela.
 */
export function useSuppressFloatingFabs(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;
    supressores += 1;
    aplicar();
    return () => {
      supressores = Math.max(0, supressores - 1);
      aplicar();
    };
  }, [ativo]);
}
