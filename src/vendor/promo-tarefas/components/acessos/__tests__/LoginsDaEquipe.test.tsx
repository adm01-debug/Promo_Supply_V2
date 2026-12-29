/** 0.23.4: a lista do administrador de acessos, pelo componente real. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { criarFonteDeLogins, type LinhaLogin } from '../../../adapters/supabaseLogins';
import { LoginsDaEquipe } from '../LoginsDaEquipe';

const linha = (extra: Partial<LinhaLogin>): LinhaLogin => ({
  colaborador_id: null, nome: null, email: null, motivo: 'login_sem_pessoa', conta: null, conta_email: null,
  login_esta_com: null, recado: null, pedido_em: null, ...extra,
});
const ANA = linha({ colaborador_id: 'p-ana', nome: 'Ana Souza', motivo: 'automatico_desligado', conta: 'c-ana', conta_email: 'ana@empresa.invalid' });
const BIA = linha({ colaborador_id: 'p-bia', nome: 'Bia Lima', motivo: 'sem_login_com_este_email' });
const PEDIU = linha({ conta: 'c-bia', conta_email: 'bia@fora.invalid', recado: 'sou a Bia' });
const CAIO = linha({ colaborador_id: 'p-caio', nome: 'Caio Reis', motivo: 'ja_ligada', conta: 'c-caio', conta_email: 'caio@empresa.invalid' });

function montar(pendentes: LinhaLogin[], ligadas: LinhaLogin[] = [], falha?: string) {
  const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
    if (fn === 'acesso_login_pendencias') {
      return falha === 'lista' ? { data: null, error: { message: 'sem_permissao' } } : { data: args.p_ligadas ? ligadas : pendentes, error: null };
    }
    return falha ? { data: null, error: { message: falha } } : { data: null, error: null };
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fonte = criarFonteDeLogins({ rpc, from: vi.fn() } as any);
  render(<QueryClientProvider client={new QueryClient()}><LoginsDaEquipe fonte={fonte} /></QueryClientProvider>);
  return rpc;
}
const secao = (nome: string) => within(screen.getByRole('region', { name: nome }));
const escrever = (rotulo: RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

afterEach(cleanup);

describe('LoginsDaEquipe', () => {
  it('mostra os três grupos, com o motivo em português e o recado', async () => {
    montar([ANA, BIA, PEDIU], [CAIO]);
    await screen.findByTestId('logins-da-equipe');
    expect(secao('Pessoas sem login').getByText(/a ligação é feita por você/)).toBeTruthy();
    expect(secao('Pessoas sem login').getByText(/não existe login com este e-mail/)).toBeTruthy();
    expect(secao('Entraram e não foram reconhecidos').getByText('Recado: sou a Bia')).toBeTruthy();
    expect(secao('Pessoas com login').getByText('Entra com caio@empresa.invalid')).toBeTruthy();
  });

  it('liga quem tem o login conhecido, só depois de dizer quem pediu', async () => {
    const rpc = montar([ANA]);
    await screen.findByTestId('logins-da-equipe');
    fireEvent.click(secao('Pessoas sem login').getByRole('button', { name: 'Ligar' }));
    expect((screen.getByRole('button', { name: 'Ligar login' }) as HTMLButtonElement).disabled).toBe(true);
    escrever(/Quem pediu/, ' Ana ');
    fireEvent.click(screen.getByRole('button', { name: 'Ligar login' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('acesso_login_ligar',
      { p_colaborador: 'p-ana', p_conta: 'c-ana', p_pedido_por: 'Ana', p_motivo: null }));
    await waitFor(() => expect(rpc.mock.calls.filter(([f]) => f === 'acesso_login_pendencias')).toHaveLength(4));
  });

  it('login desconhecido: o administrador escolhe de quem é; e da ficha, escolhe o login', async () => {
    const rpc = montar([BIA, PEDIU]);
    await screen.findByTestId('logins-da-equipe');
    fireEvent.click(secao('Entraram e não foram reconhecidos').getByRole('button', { name: 'Ligar' }));
    escrever(/De quem é este login/, 'p-bia');
    escrever(/Quem pediu/, 'Bia');
    escrever(/Como você conferiu/, 'crachá');
    fireEvent.click(screen.getByRole('button', { name: 'Ligar login' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('acesso_login_ligar',
      { p_colaborador: 'p-bia', p_conta: 'c-bia', p_pedido_por: 'Bia', p_motivo: 'crachá' }));
    await waitFor(() => expect(screen.queryByLabelText(/Quem pediu/)).toBeNull());
    fireEvent.click(secao('Pessoas sem login').getByRole('button', { name: 'Ligar' }));
    expect(within(screen.getByLabelText(/Login desta pessoa/)).getByText('bia@fora.invalid')).toBeTruthy();
  });

  it('sem login para escolher, explica o que fazer em vez de um formulário morto', async () => {
    montar([BIA]);
    await screen.findByTestId('logins-da-equipe');
    fireEvent.click(secao('Pessoas sem login').getByRole('button', { name: 'Ligar' }));
    expect(screen.getByText(/Peça à pessoa que entre no sistema uma vez/)).toBeTruthy();
    expect(screen.queryByLabelText(/Quem pediu/)).toBeNull();
  });

  it('desliga com motivo; a recusa do banco aparece em português e o formulário continua aberto', async () => {
    const rpc = montar([], [CAIO], 'nao_desligue_a_si_mesmo');
    await screen.findByTestId('logins-da-equipe');
    fireEvent.click(screen.getByRole('button', { name: 'Desligar' }));
    escrever(/Motivo/, 'login errado');
    fireEvent.click(screen.getByRole('button', { name: 'Desligar login' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Ninguém desliga o próprio login');
    expect(rpc).toHaveBeenCalledWith('acesso_login_desligar', { p_colaborador: 'p-caio', p_motivo: 'login errado' });
  });

  it('quem não é administrador vê o porquê, e os vazios dizem que está tudo certo', async () => {
    montar([], [], 'lista');
    expect((await screen.findByRole('alert')).textContent).toContain('Só o administrador de acessos');
    cleanup();
    montar([]);
    expect(await screen.findByText('Todas as pessoas ativas têm login.')).toBeTruthy();
  });
});
