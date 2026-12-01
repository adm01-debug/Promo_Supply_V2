import { higienizarNomeArquivo, validarFilePathNota } from "./filePath.ts";

// Assert local em vez de deno.land/std: o modulo sob teste e TypeScript puro e
// assim a suite roda sem baixar nada da rede.
function assertEquals<T>(atual: T, esperado: T, msg?: string): void {
  if (atual !== esperado) {
    throw new Error(`${msg ?? "valores diferentes"}: esperado ${String(esperado)}, veio ${String(atual)}`);
  }
}

const EU = "11111111-1111-1111-1111-111111111111";
const OUTRO = "22222222-2222-2222-2222-222222222222";

Deno.test("aceita o caminho que o front grava", () => {
  const r = validarFilePathNota(`uploads/${EU}/1764600000000-nf-123.pdf`, EU);
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.path, `uploads/${EU}/1764600000000-nf-123.pdf`);
});

Deno.test("QA-023: recusa ponto codificado em percent (o desvio que passava)", () => {
  // Comeca com o prefixo do proprio usuario e nao contem a sequencia literal "..",
  // entao a checagem antiga (includes("..") + startsWith(prefixo)) deixava passar.
  const ataque = `uploads/${EU}/%2e%2e/%2e%2e/uploads/${OUTRO}/nf-alheia.pdf`;
  const r = validarFilePathNota(ataque, EU);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 400);
});

Deno.test("QA-023: recusa percent em dupla codificacao e barra codificada", () => {
  for (
    const ataque of [
      `uploads/${EU}/%252e%252e/uploads/${OUTRO}/nf.pdf`,
      `uploads/${EU}%2f%2e%2e%2fuploads%2f${OUTRO}%2fnf.pdf`,
      `uploads/${EU}/%2E%2E/nf.pdf`,
    ]
  ) {
    const r = validarFilePathNota(ataque, EU);
    assertEquals(r.ok, false, `deveria recusar: ${ataque}`);
  }
});

Deno.test("recusa travessia literal, caminho absoluto e barra invertida", () => {
  for (
    const ataque of [
      `uploads/${EU}/../${OUTRO}/nf.pdf`,
      `/uploads/${EU}/nf.pdf`,
      `uploads\\${EU}\\nf.pdf`,
      `uploads/${EU}/sub/nf.pdf`,
      `uploads/${EU}/`,
      "nf.pdf",
      `outra-pasta/${EU}/nf.pdf`,
    ]
  ) {
    const r = validarFilePathNota(ataque, EU);
    assertEquals(r.ok, false, `deveria recusar: ${ataque}`);
    if (!r.ok) assertEquals(r.status, 400);
  }
});

Deno.test("caminho bem formado de outro usuario responde 403, nao 400", () => {
  const r = validarFilePathNota(`uploads/${OUTRO}/nf.pdf`, EU);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 403);
});

Deno.test("recusa entrada que nao e string, vazia ou gigante", () => {
  for (const entrada of [undefined, null, 42, {}, "", `uploads/${EU}/${"a".repeat(600)}.pdf`]) {
    assertEquals(validarFilePathNota(entrada, EU).ok, false);
  }
});

Deno.test("recusa caractere de controle e nulo no nome", () => {
  assertEquals(validarFilePathNota(`uploads/${EU}/nf\u0000.pdf`, EU).ok, false);
  assertEquals(validarFilePathNota(`uploads/${EU}/nf\n.pdf`, EU).ok, false);
});

Deno.test("higienizacao do nome casa com o que a validacao aceita", () => {
  const casos: Array<[string, string]> = [
    ["NF 123 (via única).pdf", "NF_123_via_unica.pdf"],
    ["../../etc/passwd", "etc_passwd"],
    ["nota%2e%2e.pdf", "nota_2e_2e.pdf"],
    ["ação fiscal.PDF", "acao_fiscal.PDF"],
  ];
  for (const [entrada, esperado] of casos) {
    const nome = higienizarNomeArquivo(entrada);
    assertEquals(nome, esperado, `higienizacao de ${entrada}`);
    // O nome higienizado sempre monta um caminho que a validacao aceita.
    assertEquals(validarFilePathNota(`uploads/${EU}/${nome}`, EU).ok, true, `validacao de ${nome}`);
  }
});

Deno.test("higienizacao nunca devolve nome vazio nem iniciado por ponto", () => {
  for (const entrada of ["...", "", "....."]) {
    const nome = higienizarNomeArquivo(entrada);
    assertEquals(nome.startsWith("."), false, `nome: ${nome}`);
    assertEquals(nome.length > 0, true);
    assertEquals(validarFilePathNota(`uploads/${EU}/${nome}`, EU).ok, true);
  }
});
