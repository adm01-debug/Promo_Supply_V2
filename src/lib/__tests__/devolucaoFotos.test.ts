import { describe, it, expect } from 'vitest';
import {
  validarArquivoFoto,
  fotosParaArray,
  mesclarFotos,
  removerFoto,
  MAX_FOTOS_POR_ITEM,
  TAMANHO_MAXIMO_FOTO_BYTES,
} from '../devolucaoFotos';

const makeFile = (name: string, type: string, size: number): File => {
  const file = new File([new Uint8Array(size)], name, { type });
  return file;
};

describe('validarArquivoFoto', () => {
  it('aceita imagem dentro do limite', () => {
    expect(validarArquivoFoto(makeFile('defeito.jpg', 'image/jpeg', 1024))).toBeNull();
  });

  it('rejeita arquivo que não é imagem', () => {
    expect(validarArquivoFoto(makeFile('laudo.pdf', 'application/pdf', 1024))).toMatch(/só fotos/);
  });

  it('rejeita imagem maior que o limite', () => {
    expect(validarArquivoFoto(makeFile('grande.jpg', 'image/jpeg', TAMANHO_MAXIMO_FOTO_BYTES + 1))).toMatch(/maior que 8MB/);
  });
});

describe('fotosParaArray', () => {
  it('retorna [] para null/undefined (coluna nunca usada)', () => {
    expect(fotosParaArray(null)).toEqual([]);
    expect(fotosParaArray(undefined)).toEqual([]);
  });

  it('mantém array de strings e descarta entradas inválidas', () => {
    expect(fotosParaArray(['a/b.jpg', '', 123, null, 'c/d.jpg'])).toEqual(['a/b.jpg', 'c/d.jpg']);
  });

  it('aceita string avulsa como formato legado', () => {
    expect(fotosParaArray('a/b.jpg')).toEqual(['a/b.jpg']);
  });
});

describe('mesclarFotos', () => {
  it('soma fotos novas às existentes', () => {
    const r = mesclarFotos(['a.jpg'], ['b.jpg', 'c.jpg']);
    expect(r.fotos).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(r.descartadas).toBe(0);
  });

  it('limita ao máximo por item e reporta descartadas', () => {
    const atuais = Array.from({ length: MAX_FOTOS_POR_ITEM - 1 }, (_, i) => `f${i}.jpg`);
    const r = mesclarFotos(atuais, ['nova1.jpg', 'nova2.jpg']);
    expect(r.fotos.length).toBe(MAX_FOTOS_POR_ITEM);
    expect(r.descartadas).toBe(1);
  });

  it('não aceita novas fotos quando já está no limite', () => {
    const atuais = Array.from({ length: MAX_FOTOS_POR_ITEM }, (_, i) => `f${i}.jpg`);
    const r = mesclarFotos(atuais, ['extra.jpg']);
    expect(r.fotos).toEqual(atuais);
    expect(r.descartadas).toBe(1);
  });
});

describe('removerFoto', () => {
  it('remove pelo caminho exato', () => {
    expect(removerFoto(['a.jpg', 'b.jpg'], 'a.jpg')).toEqual(['b.jpg']);
  });

  it('não altera quando o caminho não existe', () => {
    expect(removerFoto(['a.jpg'], 'x.jpg')).toEqual(['a.jpg']);
  });
});
