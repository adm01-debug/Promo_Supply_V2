/**
 * EDG-07 (parte 2): a resposta do fiscal-orchestrator dizia `success: true` e
 * `"agendado para reprocessamento"` mesmo quando o despacho a SEFAZ falhava
 * (`dispatched === false`, evento gravado como `failed`).
 *
 * Nada no repositorio reprocessa `fiscal_events.status = 'failed'`: nao existe
 * cron, edge nem chamador que leia `failed` e reenvie o evento. A promessa era
 * falsa e o chamador nao tinha como distinguir envio de falha.
 *
 * Este teste trava a fonte: `success` tem de acompanhar `dispatched`, e a
 * mensagem de falha nao pode prometer reprocessamento automatico.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const FONTE = new URL('./index.ts', import.meta.url);

/** Codigo sem linhas de comentario: eles citam os valores antigos de proposito. */
const codigo = (): string =>
  Deno.readTextFileSync(FONTE)
    .split('\n')
    .filter((l) => {
      const t = l.trimStart();
      return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*');
    })
    .join('\n');

Deno.test('success da resposta acompanha o despacho, nao e literal true', () => {
  const src = codigo();
  assert(!/\bsuccess:\s*true\b/.test(src), 'success: true fixo ainda aparece na edge');
  assertEquals(src.match(/\bsuccess:\s*dispatched\b/g)?.length, 1, 'success deve ser exatamente `dispatched`');
});

Deno.test('mensagem de falha nao promete reprocessamento automatico', () => {
  const src = codigo();
  assert(!src.includes('agendado para reprocessamento'), 'a mensagem antiga ainda e devolvida');
  assert(
    src.includes('sem reprocessador automatico'),
    'a mensagem de falha deve dizer que nao ha reprocessador automatico',
  );
});

Deno.test('o status gravado do evento continua sent/failed', () => {
  const src = codigo();
  assert(
    /status:\s*dispatched\s*\?\s*"sent"\s*:\s*"failed"/.test(src),
    'a edge deve gravar sent/failed conforme o despacho',
  );
});