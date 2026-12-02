import { validarActionUrl } from "./actionUrl.ts";

// Helper local: importar de deno.land/esm.sh nao funciona neste ambiente.
function assertEquals(atual: unknown, esperado: unknown, msg?: string) {
  const a = JSON.stringify(atual);
  const e = JSON.stringify(esperado);
  if (a !== e) throw new Error(`${msg ?? "diferente"}: ${a} !== ${e}`);
}

Deno.test("os formatos reais de producao passam", () => {
  for (const bom of ["/aprovacoes", "/pedidos/8b1f", "/pedidos/8b1f?aba=itens", "/relatorios#sla"]) {
    assertEquals(validarActionUrl(bom), { ok: true, valor: bom }, bom);
  }
});

Deno.test("ausente, nulo e vazio viram null, nao erro", () => {
  for (const vazio of [undefined, null, "", "   "]) {
    assertEquals(validarActionUrl(vazio), { ok: true, valor: null }, String(vazio));
  }
});

Deno.test("URL absoluta de host de fora e recusada na gravacao", () => {
  const r = validarActionUrl("https://evil.example.com/pix");
  assertEquals(r.ok, false);
});

Deno.test("protocolo perigoso e recusado", () => {
  for (const mau of ["javascript:alert(1)", "data:text/html,<script>", "file:///etc/passwd"]) {
    assertEquals(validarActionUrl(mau).ok, false, mau);
  }
});

Deno.test("URL relativa de protocolo nao passa por caminho interno", () => {
  assertEquals(validarActionUrl("//evil.example.com/x").ok, false);
  assertEquals(validarActionUrl("/\\evil.example.com/x").ok, false);
});

Deno.test("escape percentual e recusado (dupla decodificacao)", () => {
  assertEquals(validarActionUrl("/pedidos/%2e%2e%2fadmin").ok, false);
});

Deno.test("espaco, newline e caractere de controle sao recusados", () => {
  for (const mau of ["/pedidos /1", "/pedidos\n/1", "/pedidos\u0000"]) {
    assertEquals(validarActionUrl(mau).ok, false, JSON.stringify(mau));
  }
});

Deno.test("tipo errado e recusado", () => {
  for (const mau of [123, {}, [], true]) {
    assertEquals(validarActionUrl(mau).ok, false, JSON.stringify(mau));
  }
});

Deno.test("valor gigante e recusado", () => {
  assertEquals(validarActionUrl("/" + "a".repeat(600)).ok, false);
});

Deno.test("espaco nas pontas e aparado, nao recusado", () => {
  assertEquals(validarActionUrl("  /aprovacoes  "), { ok: true, valor: "/aprovacoes" });
});
