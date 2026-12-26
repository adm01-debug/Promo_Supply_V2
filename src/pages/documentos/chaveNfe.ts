// Layout da chave: cUF(2) AAMM(4) CNPJ(14) modelo(2) serie(3) numero(9) tpEmis(1) cNF(8) DV(1).
const FORMATO = /^\d{6}[0-9A-Z]{12}\d{26}$/;

function digitoVerificador(corpo: string): number {
  let soma = 0;
  for (let i = 0; i < corpo.length; i++) {
    const peso = 2 + (i % 8);
    soma += (corpo.charCodeAt(corpo.length - 1 - i) - 48) * peso;
  }
  const resto = 11 - (soma % 11);
  return resto >= 10 ? 0 : resto;
}

/** Motivo pelo qual a chave nao pode ser manifestada como NF-e, ou null se puder. */
export function motivoChaveNaoManifestavel(chave: string): string | null {
  if (!FORMATO.test(chave)) return "A chave de acesso não tem o formato de 44 posições.";
  if (digitoVerificador(chave.slice(0, 43)) !== Number(chave[43])) {
    return "O dígito verificador da chave de acesso não confere.";
  }
  if (chave.slice(20, 22) !== "55") return "A chave não é de NF-e (modelo 55): só NF-e pode ser manifestada.";
  return null;
}
