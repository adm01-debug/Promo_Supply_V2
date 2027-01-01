// Testes da chave geral do convite: sem variavel, o portal nao emite nem aceita convite.
//
// Run with: deno test supabase/functions/portal-fornecedor-convite
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { conviteLiberado, recusaDaChave } from "./chave.ts";

const ler = (valor: string | undefined) => (_nome: string) => valor;

Deno.test("sem a variavel, o convite nasce desligado", () => {
  assertEquals(conviteLiberado(ler(undefined)), false);
  assertEquals(conviteLiberado(ler("")), false);
  assertEquals(conviteLiberado(ler("desligado")), false);
});

Deno.test("so a palavra habilitado liga, sem diferenciar caixa nem espaco", () => {
  assert(conviteLiberado(ler("habilitado")));
  assert(conviteLiberado(ler("  HABILITADO  ")));
  assertEquals(conviteLiberado(ler("sim")), false);
});

Deno.test("criar e aceitar sao recusados com a chave desligada", () => {
  assert(recusaDaChave("criar", ler(undefined)) !== null);
  assert(recusaDaChave("aceitar", ler(undefined)) !== null);
  assert(recusaDaChave("criar", ler("habilitado")) === null);
  assert(recusaDaChave("aceitar", ler("habilitado")) === null);
});

Deno.test("revogar nunca depende da chave: tirar acesso tem de funcionar sempre", () => {
  assertEquals(recusaDaChave("revogar", ler(undefined)), null);
});
