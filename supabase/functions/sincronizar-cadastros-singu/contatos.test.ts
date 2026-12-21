import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  agruparPorEmpresa,
  montarContatos,
  normalizarTelefoneContato,
  type RegistroContato,
} from "./contatos.ts";

Deno.test("normalizarTelefoneContato aceita E.164, nacional e rejeita sem DDD", () => {
  assertEquals(normalizarTelefoneContato("+554430352001"), "+554430352001");
  assertEquals(normalizarTelefoneContato("(44) 3035-2001"), "+554430352001");
  assertEquals(normalizarTelefoneContato("4430352001"), "+554430352001");
  assertEquals(normalizarTelefoneContato("+55 (11) 4002-8922 ramal 23"), "+551140028922");
  assertEquals(normalizarTelefoneContato("3035-2001"), null);
  assertEquals(normalizarTelefoneContato(""), null);
  assertEquals(normalizarTelefoneContato(null), null);
});

Deno.test("montarContatos prefere WhatsApp a fixo principal", () => {
  const fones: RegistroContato[] = [
    { id: "a", numero_e164: "+554430352001", phone_type: "fixo_comercial", is_primary: true, is_whatsapp: false },
    { id: "b", numero_e164: "+5544999990000", phone_type: "celular", is_primary: false, is_whatsapp: true },
  ];
  const saida = montarContatos(fones, [], []);
  assertEquals(saida.telefone, "+5544999990000");
});

Deno.test("montarContatos preserva o numero que o comprador ja usa", () => {
  const fones: RegistroContato[] = [
    { id: "a", numero_e164: "+554430352001", phone_type: "fixo_comercial", is_primary: true, is_whatsapp: false },
  ];
  // Mesmo numero com e sem o 9 do celular nao e trocado.
  assertEquals(montarContatos(fones, [], [], "+5544999990000").telefone, "+5544999990000");
  assertEquals(montarContatos(fones, [], [], "(44) 99999-0000").telefone, "+5544999990000");
  // Numero diferente: o cadastro operacional vence o catalogo do Singu.
  assertEquals(montarContatos(fones, [], [], "+5544988887777").telefone, "+5544988887777");
  // Sem cadastro, usa o do Singu.
  assertEquals(montarContatos(fones, [], []).telefone, "+554430352001");
});

Deno.test("montarContatos escolhe e-mail primario e organiza endereco", () => {
  const emails: RegistroContato[] = [
    { id: "1", email: "sac@fornecedor.com", email_type: "sac", is_primary: false },
    { id: "2", email: "Vendas@Fornecedor.com", email_type: "comercial", is_primary: true },
  ];
  const enderecos: RegistroContato[] = [
    {
      id: "9",
      tipo: "comercial",
      is_primary: true,
      tipo_logradouro: "Rua",
      logradouro: "Padre Francisco Alves Maia",
      numero: "74",
      complemento: "Casa",
      bairro: "Paulo VI",
      cidade: "Caico",
      estado: "rn",
      cep: "59300000",
    },
  ];
  const saida = montarContatos([], emails, enderecos);
  assertEquals(saida.email, "vendas@fornecedor.com");
  assertEquals(saida.endereco, "Rua Padre Francisco Alves Maia, 74, Casa, Paulo VI, Caico/RN - CEP 59300-000");
  assertEquals(saida.cidade, "Caico");
  assertEquals(saida.estado, "RN");
  assertEquals(saida.cep, "59300-000");
});

Deno.test("agruparPorEmpresa ignora linha sem company_id", () => {
  const mapa = agruparPorEmpresa([
    { company_id: "x", id: "1" },
    { company_id: "x", id: "2" },
    { company_id: null, id: "3" },
  ]);
  assertEquals(mapa.get("x")?.length, 2);
  assertEquals(mapa.size, 1);
});
