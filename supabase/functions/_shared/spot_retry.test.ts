// Ciclo do spot-api com erro 22: o retry TEM de acontecer depois de reautenticar.
//
// Historia (29/12/2026): em 8 ciclos do dia a unica chamada registrada foi o
// erro 22 e o ciclo morreu ali. Causa: ao reautenticar, callSpot relancava o
// erro sem a marca `retryable`, entao shouldRetrySpot caia no teste de mensagem
// e a frase "Sessao SPOT invalida - reautenticando" nao casa. O retry desistia
// na primeira tentativa e os outros status do ciclo nao eram consultados.

import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { retry } from "./retry.ts";
import { describeSpotError, erroAposReautenticacao, shouldRetrySpot } from "./spot_api.ts";

type ErroComSpot = Error & { spot?: ReturnType<typeof describeSpotError> };

function erroCru22(): ErroComSpot {
  const info = describeSpotError("22")!;
  const e = new Error(info.message) as ErroComSpot;
  e.spot = info;
  return e;
}

Deno.test("spot 22: o erro cru nao e retentado antes de reautenticar", () => {
  // A troca de token acontece FORA do retry, entao o erro original nao repete.
  assertEquals(describeSpotError("22")!.retryable, false);
  assertEquals(shouldRetrySpot(erroCru22()), false);
});

Deno.test("spot 22: apos reautenticar, o retry repete a chamada", async () => {
  // Usa a funcao REAL que o callSpot chama depois de trocar o token.
  const info = describeSpotError("22")!;
  const reenviado = erroAposReautenticacao(erroCru22(), info);
  assertEquals(shouldRetrySpot(reenviado), true);

  let tentativas = 0;
  const resultado = await retry(
    async () => {
      tentativas += 1;
      if (tentativas === 1) throw reenviado;
      return "pedidos-do-status";
    },
    { retries: 3, baseDelayMs: 1, maxDelayMs: 2, shouldRetry: shouldRetrySpot },
  );

  assertEquals(tentativas, 2);
  assertEquals(resultado, "pedidos-do-status");
});

Deno.test("spot 22: relancar sem retryable derruba o ciclo (regressao)", async () => {
  let tentativas = 0;
  let abortou = false;
  try {
    await retry(
      async () => {
        tentativas += 1;
        throw erroCru22();
      },
      { retries: 3, baseDelayMs: 1, maxDelayMs: 2, shouldRetry: shouldRetrySpot },
    );
  } catch {
    abortou = true;
  }
  assert(abortou, "tinha de propagar o erro");
  assertEquals(tentativas, 1, "sem retryable o retry desiste na primeira tentativa");
});