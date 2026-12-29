import { assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { REMETENTE_PADRAO, resolveRemetente } from "../_shared/remetente.ts";

Deno.test("alerta sai pelo dominio da empresa quando nao ha remetente configurado", () => {
  assertMatch(REMETENTE_PADRAO, /@promobrindes\.com\.br>$/);
  assertEquals(resolveRemetente(undefined), REMETENTE_PADRAO);
  assertEquals(resolveRemetente(" Alertas <a@promobrindes.com.br> "), "Alertas <a@promobrindes.com.br>");
});

Deno.test("nenhuma funcao manda e-mail por dominio que nao existe", () => {
  const achados: string[] = [];
  const raiz = new URL("../", import.meta.url);
  const varrer = (dir: URL) => {
    for (const e of Deno.readDirSync(dir)) {
      const filho = new URL(e.name + (e.isDirectory ? "/" : ""), dir);
      if (e.isDirectory) varrer(filho);
      else if (e.name.endsWith(".ts") && !/[._]test\.ts$/.test(e.name)) {
        if (/@(promo-supply\.app|promosupply\.com\.br)/.test(Deno.readTextFileSync(filho))) achados.push(filho.pathname);
      }
    }
  };
  varrer(raiz);
  assertEquals(achados, []);
});
