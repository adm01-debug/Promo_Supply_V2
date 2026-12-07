import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DevolucaoRastreioSection } from '../DevolucaoRastreioSection';

const base = { id: 'd1', status: 'em_transito', nf_devolucao: null, transportadora: null, codigo_rastreamento: null };

describe('DevolucaoRastreioSection', () => {
  it('exibe NF, transportadora e rastreio gravados', () => {
    render(
      <DevolucaoRastreioSection
        devolucao={{ ...base, nf_devolucao: '123', transportadora: 'Jadlog', codigo_rastreamento: 'AA123456789BR' }}
        onSalvar={vi.fn()}
      />,
    );
    expect(screen.getByText('123')).toBeTruthy();
    expect(screen.getByText('Jadlog')).toBeTruthy();
    expect(screen.getByText('AA123456789BR')).toBeTruthy();
  });

  it('mostra traco quando nada foi informado e orienta o preenchimento', () => {
    render(<DevolucaoRastreioSection devolucao={base} onSalvar={vi.fn()} />);
    expect(screen.getAllByText('—')).toHaveLength(3);
    expect(screen.getByText(/Informe a NF de devolução/)).toBeTruthy();
  });

  it('nao oferece edicao antes da aprovacao', () => {
    render(<DevolucaoRastreioSection devolucao={{ ...base, status: 'solicitada' }} onSalvar={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('edita, valida e salva chamando o hook com os valores digitados', async () => {
    const onSalvar = vi.fn().mockResolvedValue(true);
    render(<DevolucaoRastreioSection devolucao={base} onSalvar={onSalvar} />);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('NF de devolução'), { target: { value: '555' } });
    fireEvent.change(screen.getByLabelText('Transportadora'), { target: { value: 'Total Express' } });
    fireEvent.change(screen.getByLabelText('Código de rastreio'), { target: { value: 'ab12345br' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith('d1', {
      nf_devolucao: '555', transportadora: 'Total Express', codigo_rastreamento: 'ab12345br',
    }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull());
  });

  it('rastreio invalido mostra erro e nao chama o hook', () => {
    const onSalvar = vi.fn();
    render(<DevolucaoRastreioSection devolucao={base} onSalvar={onSalvar} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Código de rastreio'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Código de rastreio inválido/);
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it('falha ao salvar mantem o formulario aberto com o que foi digitado', async () => {
    const onSalvar = vi.fn().mockResolvedValue(false);
    render(<DevolucaoRastreioSection devolucao={base} onSalvar={onSalvar} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('NF de devolução'), { target: { value: '777' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onSalvar).toHaveBeenCalled());
    expect((screen.getByLabelText('NF de devolução') as HTMLInputElement).value).toBe('777');
  });

  it('cancelar descarta a edicao', () => {
    render(<DevolucaoRastreioSection devolucao={{ ...base, nf_devolucao: '123' }} onSalvar={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('NF de devolução'), { target: { value: '999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('123')).toBeTruthy();
  });
});
