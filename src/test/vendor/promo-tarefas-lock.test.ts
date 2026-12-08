/**
 * DEC-01: a cópia do promo-tarefas (assinatura dos eventos, RB-008) não é
 * editada aqui. A checagem oficial (scripts/check-promo-tarefas.mjs, copiada do
 * promo-tarefas) recalcula o hash de cada pasta registrada em
 * .promo-tarefas.lock e lista o que foi editado, criado ou apagado.
 * Mudança no módulo só por PR em adm01-debug/promo-tarefas + novo vendor-sync.
 */
import { describe, expect, it } from 'vitest';

import { conferir } from '../../../scripts/check-promo-tarefas.mjs';

describe('cópia vendor do promo-tarefas', () => {
  it('bate com o hash do .promo-tarefas.lock', () => {
    expect(conferir(process.cwd())).toEqual([]);
  });
});
