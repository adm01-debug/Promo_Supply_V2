import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openExternalUrl } from '../security';

// `sanitize`, `isDangerous` e `auditLog` saíram na E188: não tinham nenhum
// chamador fora do próprio arquivo. O que restou de `security.ts` é `openExternalUrl`.
describe('openExternalUrl', () => {
  let open: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    open = vi.fn();
    vi.stubGlobal('open', open);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('abre http e https com noopener,noreferrer', () => {
    openExternalUrl('https://www.example.com/path?query=value');
    openExternalUrl('http://intranet.local/x');
    expect(open).toHaveBeenCalledTimes(2);
    expect(open).toHaveBeenNthCalledWith(1, 'https://www.example.com/path?query=value', '_blank', 'noopener,noreferrer');
  });

  it('bloqueia protocolo perigoso e URL inválida', () => {
    openExternalUrl('javascript:alert(1)');
    openExternalUrl('data:text/html,<script>alert(1)</script>');
    openExternalUrl('vbscript:msgbox(1)');
    openExternalUrl('nao-e-url');
    openExternalUrl('file:///etc/passwd');
    expect(open).not.toHaveBeenCalled();
  });

  it('não abre nada com valor vazio', () => {
    openExternalUrl(null);
    openExternalUrl(undefined);
    openExternalUrl('');
    expect(open).not.toHaveBeenCalled();
  });
});