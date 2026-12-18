import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { montarContextoFornecedores, SELECT_FORNECEDORES_CONTEXTO } from "./contexto_fornecedores.ts";

Deno.test("select não pede a coluna inexistente categorias_atendidas e usa o vínculo real", () => {
  assertEquals(SELECT_FORNECEDORES_CONTEXTO.includes("categorias_atendidas"), false);
  assertEquals(SELECT_FORNECEDORES_CONTEXTO.includes("fornecedor_categorias(categorias(nome))"), true);
});

Deno.test("achata os nomes das categorias vinculadas por fornecedor", () => {
  const ctx = montarContextoFornecedores([
    {
      razao_social: "Gráfica Alfa Ltda",
      nome_fantasia: "Alfa",
      fornecedor_categorias: [{ categorias: { nome: "Canetas" } }, { categorias: { nome: "Brindes" } }],
    },
  ]);
  assertEquals(ctx, [{ razao_social: "Gráfica Alfa Ltda", nome_fantasia: "Alfa", categorias: ["Canetas", "Brindes"] }]);
});

Deno.test("fornecedor sem vínculo ou com categoria nula vira lista vazia, não omite o fornecedor", () => {
  const ctx = montarContextoFornecedores([
    { razao_social: "Beta SA", nome_fantasia: null, fornecedor_categorias: [] },
    { razao_social: "Gama ME", fornecedor_categorias: [{ categorias: null }] },
    { razao_social: "Delta", fornecedor_categorias: null },
  ]);
  assertEquals(ctx.map((f) => f.categorias), [[], [], []]);
  assertEquals(ctx.length, 3);
});

Deno.test("consulta que falhou (null) vira [] e não a string 'null' no prompt", () => {
  assertEquals(JSON.stringify(montarContextoFornecedores(null)), "[]");
});
