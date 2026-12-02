/**
 * Etapa 021: valida o `action_url` ANTES de gravar em `notifications`.
 *
 * Por que no servidor: `src/features/layout/destinoNotificacao.ts` ja bloqueia
 * host de fora na hora de ABRIR o link, mas isso e a ultima linha. Quem
 * conseguisse gravar uma notificacao (edge, trigger, integracao) continuava
 * conseguindo gravar `https://evil.example.com/...` na tabela, e o bloqueio
 * aparecia so como erro na tela do usuario. Aqui o valor invalido nem entra.
 *
 * Medido em producao em 2026-12-01: de 174 notificacoes, 149 tem `action_url` e
 * TODAS as 149 sao relativas (`/aprovacoes`, `/pedidos/<id>`), nenhuma absoluta.
 * Entao exigir caminho relativo nao quebra nenhum fluxo existente e fecha o
 * open redirect na origem. Se algum dia um link absoluto for necessario, a
 * recusa vem como 400 explicito, nao como comportamento silencioso.
 *
 * Sem imports de proposito: assim roda em `deno test` sem rede.
 */

export type ActionUrlResultado =
  | { ok: true; valor: string | null }
  | { ok: false; motivo: string };

/** Teto generoso: o maior `action_url` real em producao tem 48 caracteres. */
const TAMANHO_MAX = 512;

/** Caracteres de controle e espaco nao pertencem a um caminho de rota. */
const CONTROLE = /[\u0000-\u001f\u007f\s]/;

export function validarActionUrl(bruto: unknown): ActionUrlResultado {
  if (bruto === undefined || bruto === null || bruto === "") {
    return { ok: true, valor: null };
  }
  if (typeof bruto !== "string") {
    return { ok: false, motivo: "action_url deve ser string" };
  }
  const valor = bruto.trim();
  if (valor === "") return { ok: true, valor: null };

  if (valor.length > TAMANHO_MAX) {
    return { ok: false, motivo: `action_url maior que ${TAMANHO_MAX} caracteres` };
  }
  if (CONTROLE.test(valor)) {
    return { ok: false, motivo: "action_url tem espaco ou caractere de controle" };
  }
  // `//host/x` e `/\host` sao URL relativa de protocolo: parecem internas e levam para fora.
  if (valor.startsWith("//") || valor.startsWith("/\\")) {
    return { ok: false, motivo: "action_url aponta para outro host (comeca com // ou /\\)" };
  }
  if (!valor.startsWith("/")) {
    return {
      ok: false,
      motivo: "action_url deve ser caminho do app comecando com / (URL absoluta nao e aceita)",
    };
  }
  // `%` abre caminho para dupla decodificacao entre o banco, o React Router e o
  // navegador; nenhum action_url real usa escape.
  if (valor.includes("%")) {
    return { ok: false, motivo: "action_url nao pode conter %" };
  }
  return { ok: true, valor };
}
