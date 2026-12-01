import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { PAPEIS_POR_HREF } from "@/routes/papeisPorRota";

/**
 * QA-016/017: o menu lateral escondia os 12 itens de /admin/* por papel, mas
 * mostrava Aprovações e Auditoria para qualquer sessão — embora as rotas das
 * duas já exigissem papel no `ProtectedRoute`. O usuário clicava e batia na tela
 * de acesso negado.
 *
 * Este teste lê as duas pontas e exige que casem: toda rota guardada que o menu
 * oferece tem de ter o MESMO conjunto de papéis no mapa que o menu consome.
 */

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf-8");

/** `path="/x" element={<ProtectedRoute requiredRole={ROLES_Y}` → { "/x": "ROLES_Y" } */
function papeisDasRotas(): Map<string, string> {
  const fonte = ler("src/routes/AppRoutes.tsx");
  const re = /path="([^"]+)" element=\{<ProtectedRoute requiredRole=\{([A-Z_]+)\}/g;
  const mapa = new Map<string, string>();
  for (const m of fonte.matchAll(re)) mapa.set(m[1], m[2]);
  return mapa;
}

/** `href: "/x"` de cada item do menu. */
function hrefsDoMenu(): string[] {
  const fonte = ler("src/features/layout/components/AppSidebar.tsx");
  return [...fonte.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
}

/** Nome da constante → lista de papéis, lida do módulo compartilhado. */
function constantes(): Map<string, string[]> {
  const fonte = ler("src/routes/papeisPorRota.ts");
  const re = /export const (ROLES_[A-Z_]+): AppRole\[\] = \[([^\]]*)\];/g;
  const mapa = new Map<string, string[]>();
  for (const m of fonte.matchAll(re)) {
    mapa.set(
      m[1],
      m[2]
        .split(",")
        .map((v) => v.trim().replace(/"/g, ""))
        .filter(Boolean),
    );
  }
  return mapa;
}

describe("QA-016/017 — menu e rota exigem o mesmo papel", () => {
  it("AppRoutes.tsx usa as constantes do modulo compartilhado, nao copias locais", () => {
    const fonte = ler("src/routes/AppRoutes.tsx");
    expect(fonte).toContain('from "@/routes/papeisPorRota"');
    // Uma redeclaracao local traria a deriva de volta.
    expect(fonte).not.toMatch(/^const ROLES_[A-Z_]+: AppRole\[\]/m);
  });

  it("o menu consome PAPEIS_POR_HREF no filtro de visibilidade", () => {
    const fonte = ler("src/features/layout/components/AppSidebar.tsx");
    expect(fonte).toContain("PAPEIS_POR_HREF[item.href]");
  });

  it("toda rota guardada que o menu oferece tem os mesmos papeis no mapa", () => {
    const rotas = papeisDasRotas();
    const consts = constantes();
    const semCobertura: string[] = [];
    const divergentes: string[] = [];

    for (const href of hrefsDoMenu()) {
      const nomeConst = rotas.get(href);
      if (!nomeConst) continue; // rota sem guarda: menu aberto de propósito
      const esperado = consts.get(nomeConst);
      expect(esperado, `constante ${nomeConst} nao existe em papeisPorRota.ts`).toBeDefined();
      const noMapa = PAPEIS_POR_HREF[href];
      if (!noMapa) {
        semCobertura.push(`${href} (rota exige ${nomeConst})`);
        continue;
      }
      if ([...noMapa].sort().join(",") !== [...(esperado ?? [])].sort().join(",")) {
        divergentes.push(`${href}: menu=${noMapa.join("/")} rota=${(esperado ?? []).join("/")}`);
      }
    }

    expect(semCobertura, "itens de menu apontando para rota guardada e sem papel no mapa").toEqual([]);
    expect(divergentes, "itens de menu com papel diferente do da rota").toEqual([]);
  });

  it("Aprovacoes e Auditoria deixam de aparecer para comprador", () => {
    expect(PAPEIS_POR_HREF["/aprovacoes"]).toEqual(["admin", "coordinator", "finance"]);
    expect(PAPEIS_POR_HREF["/auditoria"]).toEqual(["admin"]);
    expect(PAPEIS_POR_HREF["/aprovacoes"]).not.toContain("buyer");
    expect(PAPEIS_POR_HREF["/auditoria"]).not.toContain("buyer");
  });

  it("nenhum href do mapa aponta para rota que nao existe mais", () => {
    const rotas = papeisDasRotas();
    const orfaos = Object.keys(PAPEIS_POR_HREF).filter((href) => !rotas.has(href));
    expect(orfaos, "href no mapa sem rota guardada correspondente").toEqual([]);
  });
});
