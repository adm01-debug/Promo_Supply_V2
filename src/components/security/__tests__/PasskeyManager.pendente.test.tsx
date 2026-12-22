import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PasskeyManager } from '../PasskeyManager';

// Etapa QA 061 (SEC-11): o cartao anunciava "Faca login usando biometria ou chave
// de seguranca" e deixava cadastrar passkey, enquanto o servidor recusava o login
// (webauthn-authenticate/index.ts era fail-closed). A PR #1063 implementou a
// verificacao de assinatura COSE e reativou o login; o cadastro nao precisa
// mais ficar bloqueado.

vi.mock('@/hooks/useWebAuthn', () => ({
  useWebAuthn: () => ({
    isSupported: true,
    isLoading: false,
    credentials: [],
    fetchCredentials: vi.fn().mockResolvedValue(undefined),
    isPlatformAuthenticatorAvailable: vi.fn().mockResolvedValue(true),
    registerPasskey: vi.fn(),
    deleteCredential: vi.fn(),
  }),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'a@b.c' } }),
}));

describe('PasskeyManager / anuncio honesto (SEC-11)', () => {
  it('nao anuncia mais verificacao pendente no servidor (PR #1063 implementou)', () => {
    render(<PasskeyManager />);
    expect(screen.queryByText(/verificação de assinatura no servidor está pendente/i)).toBeNull();
  });

  it('botao Adicionar Passkey fica habilitado', () => {
    render(<PasskeyManager />);
    expect(screen.getByRole('button', { name: /Adicionar Passkey/i })).not.toBeDisabled();
  });
});
