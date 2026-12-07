import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { EliteImage } from '../EliteImage';

vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: () => 'div' }),
  AnimatePresence: ({ children }: { children: unknown }) => children,
}));
vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

// O componente pre-carrega com `new Image()` e escuta onerror/onload.
// O jsdom nunca dispara esses eventos, entao o teste os emula.
let ultimaImg: { onerror: null | (() => void); onload: null | (() => void) };

beforeEach(() => {
  ultimaImg = { onerror: null, onload: null };
  vi.stubGlobal('Image', class {
    onerror: null | (() => void) = null;
    onload: null | (() => void) = null;
    set src(_v: string) { ultimaImg = this as unknown as typeof ultimaImg; }
  });
});

describe('EliteImage', () => {
  it('mostra o fallback do dominio quando o pre-carregamento falha', async () => {
    render(<EliteImage src="/quebrada.png" alt="Produto" fallback={<span>sem foto</span>} />);

    await act(async () => { ultimaImg.onerror?.(); });

    expect(screen.getByText('sem foto')).toBeInTheDocument();
    expect(screen.queryByText('Erro ao carregar')).not.toBeInTheDocument();
  });

  it('mantem a mensagem padrao quando nao ha fallback proprio', async () => {
    render(<EliteImage src="/x.png" alt="Produto" />);

    await act(async () => { ultimaImg.onerror?.(); });

    expect(screen.getByText('Erro ao carregar')).toBeInTheDocument();
  });
});
