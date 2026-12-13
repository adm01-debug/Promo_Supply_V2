import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('framer-motion', () => {
  const Captura = (props: Record<string, unknown>) => (
    <div data-initial={JSON.stringify(props.initial ?? null)} data-style={JSON.stringify(props.style ?? null)} />
  );
  return { motion: new Proxy({}, { get: () => Captura }) };
});
vi.mock('@/lib/utils', () => ({ cn: (...a: string[]) => a.filter(Boolean).join(' ') }));
vi.mock('@/components/ui/button', () => ({ Button: ({ children }: { children: unknown }) => children }));
vi.mock('lucide-react', () => ({
  PartyPopper: () => null, Rocket: () => null, Star: () => null, Sparkles: () => null,
}));

import { Confetti } from '../TourVisualComponents';

describe('confete do tutorial: pecas estaveis entre re-renders', () => {
  it('as 50 pecas mantem posicao e cor quando o tutorial re-renderiza', () => {
    const { container, rerender } = render(<Confetti />);
    const antes = Array.from(container.querySelectorAll('[data-initial]')).map(
      (n) => n.getAttribute('data-initial')! + n.getAttribute('data-style')!,
    );
    expect(antes).toHaveLength(50);
    rerender(<Confetti />);
    const depois = Array.from(container.querySelectorAll('[data-initial]')).map(
      (n) => n.getAttribute('data-initial')! + n.getAttribute('data-style')!,
    );
    expect(depois).toEqual(antes);
  });
});
