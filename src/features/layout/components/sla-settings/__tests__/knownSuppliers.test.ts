import { describe, it, expect, vi } from 'vitest';

vi.mock('react', () => ({
  ...vi.importActual('react'),
  useState: vi.fn((v: unknown) => [v, vi.fn()]),
  forwardRef: (fn: unknown) => fn,
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [], error: null }) }) }),
    }),
  },
}));
vi.mock('@/stores/slaSettingsStore', () => ({
  useSLASettingsStore: vi.fn(() => ({ supplierConfigs: [], updateSupplierConfig: vi.fn() })),
}));
vi.mock('@/components/ui/dialog', () => ({ Dialog: {}, DialogContent: {}, DialogHeader: {}, DialogTitle: {}, DialogDescription: {}, DialogFooter: {} }));
vi.mock('@/components/ui/button', () => ({ Button: {} }));
vi.mock('@/components/ui/input', () => ({ Input: {} }));
vi.mock('@/components/ui/label', () => ({ Label: {} }));
vi.mock('@/components/ui/badge', () => ({ Badge: {} }));
vi.mock('@/components/ui/slider', () => ({ Slider: {} }));
vi.mock('@/components/ui/separator', () => ({ Separator: {} }));
vi.mock('lucide-react', () => ({
  Settings: { displayName: 'Settings' },
  Building2: { displayName: 'Building2' },
  AlertTriangle: { displayName: 'AlertTriangle' },
  ChevronDown: { displayName: 'ChevronDown' },
  ChevronUp: { displayName: 'ChevronUp' },
  Save: { displayName: 'Save' },
}));

import { KNOWN_SUPPLIERS } from '../SupplierThresholdConfig';

// ─── SupplierThresholdConfig ──────────────────────────────────────────────────

describe('SupplierThresholdConfig', () => {
  it('configura por fornecedor apenas a partir do cadastro real', async () => {
    // A lista fixa (KNOWN_SUPPLIERS) saiu: os fornecedores vêm de `fornecedores`
    // com status ativo — ver knownSuppliers.test.ts.
    const { KNOWN_SUPPLIERS } = await import('../SupplierThresholdConfig');
    expect(KNOWN_SUPPLIERS).toBeUndefined();
  });
});