import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { STATUS_CONFIG, extractSpotProductId, openExternalSpotUrl, quantidadeDeCompra } from '../spotHelpers';
import { toast } from '@/lib/feedbackToast';

// ─── STATUS_CONFIG ────────────────────────────────────────────────────────────

describe('STATUS_CONFIG', () => {
  const expectedKeys = [
    'Submetida',
    'Em processamento',
    'Processada',
    'Aguardando Pagamento',
    'Pago',
    'Pendencia Layout',
    'Em Separação',
    'Em Produção',
    'Expedida',
    'Anulada',
  ];

  it('has 10 entries', () => {
    expect(Object.keys(STATUS_CONFIG)).toHaveLength(10);
  });

  it.each(expectedKeys)('has key "%s"', (key) => {
    expect(STATUS_CONFIG).toHaveProperty(key);
  });

  it('each entry has a variant and label', () => {
    Object.entries(STATUS_CONFIG).forEach(([, entry]) => {
      expect(typeof entry.label).toBe('string');
      expect(['default', 'secondary', 'destructive', 'outline']).toContain(entry.variant);
    });
  });

  it('Anulada is destructive', () => {
    expect(STATUS_CONFIG['Anulada'].variant).toBe('destructive');
  });

  it('Pago is default', () => {
    expect(STATUS_CONFIG['Pago'].variant).toBe('default');
  });

  it('label matches readable text', () => {
    expect(STATUS_CONFIG['Pendencia Layout'].label).toBe('Pendência Layout');
  });
});

// ─── extractSpotProductId ─────────────────────────────────────────────────────

describe('extractSpotProductId', () => {
  it('extracts numeric id from pathname', () => {
    expect(extractSpotProductId('https://www.spotgifts.com.br/produtos/12345')).toBe('12345');
  });

  it('extracts numeric id from pathname with trailing slash', () => {
    expect(extractSpotProductId('https://www.spotgifts.com.br/produtos/99999/')).toBe('99999');
  });

  it('extracts prod param when no numeric path segment', () => {
    expect(extractSpotProductId('https://www.spotgifts.com.br/busca?prod=777')).toBe('777');
  });

  it('returns fallback for unrecognized URL', () => {
    expect(extractSpotProductId('https://www.spotgifts.com.br/sem-id', 'N/A')).toBe('N/A');
  });

  it('returns empty string fallback by default when no id found', () => {
    expect(extractSpotProductId('https://www.spotgifts.com.br/')).toBe('');
  });

  it('handles relative path — resolves against base and extracts id', () => {
    expect(extractSpotProductId('/produtos/42')).toBe('42');
  });

  it('handles invalid URL with fallback', () => {
    expect(extractSpotProductId('not a url', 'fallback')).toBe('fallback');
  });

  it('returns empty string default fallback for invalid URL', () => {
    expect(extractSpotProductId(':::bad:::')).toBe('');
  });

  it('numeric id in deeper nested path', () => {
    expect(extractSpotProductId('/categoria/brindes/123')).toBe('123');
  });

  it('uses prod param over fallback when available', () => {
    expect(extractSpotProductId('/page?prod=555', 'fallback')).toBe('555');
  });
});

// ─── openExternalSpotUrl ──────────────────────────────────────────────────────

describe('openExternalSpotUrl', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let windowOpenSpy: any;

  beforeEach(() => {
    windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    vi.clearAllMocks();
  });

  it('opens valid spotgifts.com.br URL in new tab', () => {
    openExternalSpotUrl('https://www.spotgifts.com.br/produto/123');
    expect(windowOpenSpy).toHaveBeenCalledWith(
      'https://www.spotgifts.com.br/produto/123',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('accepts spotgifts.com.br without www', () => {
    openExternalSpotUrl('https://spotgifts.com.br/produto/456');
    expect(windowOpenSpy).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('resolves relative URL against spotgifts.com.br base', () => {
    openExternalSpotUrl('/produto/789');
    expect(windowOpenSpy).toHaveBeenCalledWith(
      'https://www.spotgifts.com.br/produto/789',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('blocks external hostname with error toast', () => {
    openExternalSpotUrl('https://evil.example.com/payload');
    expect(windowOpenSpy).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('URL externa inválida bloqueada por segurança');
  });

  it('blocks http://spotgifts.evil.com (subdomain attack)', () => {
    openExternalSpotUrl('https://spotgifts.evil.com/path');
    expect(windowOpenSpy).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('resolves colon-prefixed string as relative path against base (opens window)', () => {
    openExternalSpotUrl(':::not-a-url:::');
    expect(windowOpenSpy).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });
});

// ─── quantidadeDeCompra (QA J10-13) ───────────────────────────────────────────
// O botao "Adicionar" mandava 1 unidade e ignorava o lote minimo do fornecedor,
// que vem do PIM em `min_quantity`. A regra fica aqui e a tela so exibe o aviso.

describe('quantidadeDeCompra', () => {
  it('aceita quantidade igual ou acima do minimo', () => {
    expect(quantidadeDeCompra(50, 50)).toBe(50);
    expect(quantidadeDeCompra(120, 50)).toBe(120);
  });

  it('recusa quantidade abaixo do minimo do fornecedor', () => {
    expect(quantidadeDeCompra(10, 50)).toBeNull();
    expect(quantidadeDeCompra(49, 50)).toBeNull();
  });

  it('sem minimo informado, basta ser pelo menos 1', () => {
    expect(quantidadeDeCompra(1, null)).toBe(1);
    expect(quantidadeDeCompra(1, undefined)).toBe(1);
    expect(quantidadeDeCompra(7, 0)).toBe(7);
  });

  it('recusa zero, negativa, fracao abaixo do piso e valor invalido', () => {
    expect(quantidadeDeCompra(0, 1)).toBeNull();
    expect(quantidadeDeCompra(-3, null)).toBeNull();
    expect(quantidadeDeCompra(Number.NaN, null)).toBeNull();
    expect(quantidadeDeCompra(2.7, 3)).toBeNull();
  });

  it('trunca fracao quando o resultado ainda respeita o minimo', () => {
    expect(quantidadeDeCompra(10.9, 5)).toBe(10);
  });
});
