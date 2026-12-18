import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

// Captura as props de animacao que o framer-motion receberia.
vi.mock('framer-motion', () => {
  const Captura = (props: Record<string, unknown>) => (
    <div data-animate={JSON.stringify(props.animate ?? null)} data-style={JSON.stringify(props.style ?? null)} />
  );
  return { motion: new Proxy({}, { get: () => Captura }) };
});
vi.mock('@/lib/utils', () => ({ cn: (...a: string[]) => a.filter(Boolean).join(' ') }));
vi.mock('lucide-react', () => ({
  Sparkles: () => null, Heart: () => null, Star: () => null,
  CheckCircle2: () => null, Trophy: () => null, Target: () => null, Flame: () => null,
  Crown: () => null, Gift: () => null, TrendingUp: () => null, Medal: () => null, Rocket: () => null,
}));

import { Confetti as ConfettiParticula, Sparkle, FloatingHeart } from '../celebration-particles';

const primeiro = (container: HTMLElement) => container.querySelector('[data-animate]')!;

describe('particulas de celebracao: trajeto estavel entre re-renders', () => {
  it('Confetti mantem o mesmo trajeto quando o pai re-renderiza', () => {
    const { container, rerender } = render(<ConfettiParticula color="bg-primary" delay={0} startX={10} />);
    const antes = primeiro(container).getAttribute('data-animate');
    rerender(<ConfettiParticula color="bg-primary" delay={0} startX={10} />);
    expect(primeiro(container).getAttribute('data-animate')).toBe(antes);
    expect(antes).not.toBeNull();
  });

  it('Sparkle mantem a mesma posicao quando o pai re-renderiza', () => {
    const { container, rerender } = render(<Sparkle delay={0.2} />);
    const antes = primeiro(container).getAttribute('data-style');
    rerender(<Sparkle delay={0.2} />);
    expect(primeiro(container).getAttribute('data-style')).toBe(antes);
  });

  it('FloatingHeart mantem o mesmo x quando o pai re-renderiza', () => {
    const { container, rerender } = render(<FloatingHeart delay={0.3} />);
    const assinatura = () => JSON.stringify(JSON.parse(
      `[${primeiro(container).getAttribute('data-animate') ?? 'null'},${primeiro(container).getAttribute('data-style') ?? 'null'}]`,
    ));
    const antes = assinatura();
    rerender(<FloatingHeart delay={0.3} />);
    expect(assinatura()).toBe(antes);
  });
});
