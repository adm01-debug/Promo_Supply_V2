import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { StatusBadge } from '../HistoricoHelpers';
import { StatusIndicator } from '@/components/ui/indicators/StatusIndicator';
import type { PurchaseRecord } from '@/hooks/usePurchaseHistory';
import type { StatusType } from '@/components/ui/indicators/StatusIndicator';

// O StatusIndicator de `@/components/ui/indicators` ficou sem nenhum importador
// de producao quando o barrel `ui/status-indicators.tsx` foi apagado (845a57ad),
// e a tela de historico passou a ter um badge proprio. Estes casos travam a
// ligacao: o rotulo do dominio de compras continua, agora vindo do componente
// compartilhado.
describe('StatusBadge do historico usa o StatusIndicator compartilhado', () => {
  const casos: Array<[PurchaseRecord['status'], string]> = [
    ['pending', 'Pendente'],
    ['shipped', 'Enviado'],
    ['delivered', 'Entregue'],
    ['returned', 'Devolvido'],
  ];

  casos.forEach(([status, rotulo]) => {
    it(`${status} mostra "${rotulo}"`, () => {
      const { container } = render(<StatusBadge status={status} />);
      expect(container.textContent).toContain(rotulo);
    });
  });

  it('status fora do vocabulario nao derruba a linha', () => {
    const { container } = render(
      <StatusBadge status={'cancelado_pelo_erp' as PurchaseRecord['status']} />,
    );
    expect(container.textContent).toContain('Pendente');
  });
});

describe('StatusIndicator', () => {
  it('status desconhecido cai em neutral em vez de lancar', () => {
    const { container } = render(
      <StatusIndicator status={'nao_existe' as StatusType} animated={false} />,
    );
    expect(container.textContent).toContain('Neutro');
  });
});
