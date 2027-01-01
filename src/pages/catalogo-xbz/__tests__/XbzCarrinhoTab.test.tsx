import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Estes casos valem para a compra ligada; a pausa tem teste próprio.
vi.mock('../pausaCompraXbz', () => ({ COMPRA_XBZ_PAUSADA: null }));

const invoke = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));

import { clearXbzStaticCache } from '@/hooks/useXbzIntegration';
import { XbzCarrinhoTab } from '../XbzCarrinhoTab';

beforeAll(() => {
  // O jsdom não implementa o que o Select do Radix usa para abrir.
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.scrollIntoView = () => {};
});

const item = {
  id: 9, produtoNome: 'Caneta', quantidade: 50, vendaMinima: 50, vendaEmMultiplos: 10,
  acrescimoPercentualVendaAbaixoDoMinimo: 15, precoTotalComTaxas: 123.45, campoNovoDaXbz: 'mantido',
};
const completo = {
  ...item, entregaTipoId: 30, pagtoTipoSelecionadoId: 4, pedidoPessoaId: 17617, gerarPedido: 1,
};

/** Respostas do proxy por ação; cada teste troca o que precisa. */
let respostas: Record<string, unknown>;
const responder = (action: string) => {
  const data = respostas[action];
  if (data instanceof Error) {
    return Promise.resolve({ data: null, error: { message: data.message, context: { status: 400 } } });
  }
  return Promise.resolve({ data: { data }, error: null });
};
const corpos = (action: string) =>
  invoke.mock.calls.map(([, opts]) => (opts as { body: Record<string, unknown> }).body).filter((b) => b.action === action);

beforeEach(() => {
  invoke.mockReset();
  invoke.mockImplementation((_fn: string, opts: { body: { action: string } }) => responder(opts.body.action));
  clearXbzStaticCache();
  respostas = {
    carrinhoResumo: { itensNoCarrinhoQtd: 1 },
    carrinhoListar: [item],
    entregaTipos: [{ id: 30, nome: 'Transportadora' }],
    pagamentoTipos: [{ id: 4, nome: 'PIX' }],
    empresasGrupo: [{ id: 17617, textoCombo: 'Empresa Matriz' }],
    itemAlterar: {},
    gerarPedidos: [{ pedidoId: 77, pedidoNumero: 'P77', produtoNome: 'Caneta', duplicidadeDetectada: true }],
  };
});

const COMPRA_XBZ = { id: 'aaaaaaaa-0000-4000-8000-000000000001', rotulo: 'SC-0001 · Caneta · 50 un' };
const tela = (compras = [COMPRA_XBZ]) => render(<XbzCarrinhoTab canGenerateOrders canWrite compras={compras} />);
const botaoGerar = () => screen.getByRole('button', { name: 'Gerar pedidos na XBZ' });
const linha = () => screen.findByRole('listitem', { name: 'Caneta' });

async function escolher(user: ReturnType<typeof userEvent.setup>, onde: HTMLElement, campo: string, opcao: string) {
  await user.click(within(onde).getByRole('combobox', { name: campo }));
  await user.click(await screen.findByRole('option', { name: opcao }));
}

/** Escolhe a compra aprovada no seletor nativo que autoriza o pedido no proxy. */
async function escolherCompra(user: ReturnType<typeof userEvent.setup>, indice = 0) {
  const combo = screen.getAllByRole('combobox', { name: 'Compra que autoriza o pedido' })[indice];
  await waitFor(() => expect(combo).toBeEnabled());
  await user.selectOptions(combo, COMPRA_XBZ.id);
}

describe('XbzCarrinhoTab', () => {
  it.each([
    ['array', [item]],
    ['{itens}', { itens: [item] }],
    ['{dados}', { dados: [item] }],
  ])('lista os itens na resposta em formato %s, com o total com impostos', async (_nome, resposta) => {
    respostas.carrinhoListar = resposta;
    tela();
    expect(within(await linha()).getByText(/R\$\s123,45/)).toBeInTheDocument();
  });

  it('carrinho vazio e erro de leitura são telas diferentes', async () => {
    respostas.carrinhoListar = {};
    const vazio = tela();
    expect(await screen.findByText('Carrinho vazio.')).toBeInTheDocument();
    vazio.unmount();

    respostas.carrinhoListar = new Error('XBZ fora do ar');
    tela();
    expect(await screen.findByText(/Não foi possível ler o carrinho/)).toBeInTheDocument();
    expect(screen.queryByText('Carrinho vazio.')).not.toBeInTheDocument();
    expect(botaoGerar()).toBeDisabled();
  });

  it('item só com o id não quebra e não habilita gerar pedidos', async () => {
    respostas.carrinhoListar = [{ id: 1 }];
    tela();
    await screen.findByRole('listitem', { name: '—' });
    expect(botaoGerar()).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Salvar item' })).not.toBeInTheDocument();
  });

  it('marcado mas incompleto não habilita gerar e diz o que falta', async () => {
    respostas.carrinhoListar = [{ ...item, gerarPedido: 1 }];
    tela();
    expect(within(await linha()).getByText('Falta: entrega, pagamento, empresa')).toBeInTheDocument();
    expect(botaoGerar()).toBeDisabled();
  });

  it('salva o item completo com entrega, pagamento, empresa, OC e Enviar', async () => {
    const user = userEvent.setup();
    tela();
    const l = await linha();
    await escolher(user, l, 'Entrega', 'Transportadora');
    await escolher(user, l, 'Pagamento', 'PIX');
    await escolher(user, l, 'Empresa', 'Empresa Matriz');
    await user.type(within(l).getByLabelText('Ordem de compra'), 'OC-1');
    await user.click(within(l).getByRole('checkbox', { name: 'Enviar' }));
    // Alteração não salva: o que a XBZ tem ainda é o anterior.
    expect(botaoGerar()).toBeDisabled();

    await user.click(within(l).getByRole('button', { name: 'Salvar item' }));

    await waitFor(() => expect(corpos('itemAlterar')).toHaveLength(1));
    expect(corpos('itemAlterar')[0].item).toEqual({
      ...item, entregaTipoId: 30, pagtoTipoSelecionadoId: 4, pedidoPessoaId: 17617, gerarPedido: 1, clienteOC: 'OC-1',
    });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Salvar item' })).not.toBeInTheDocument());
  });

  it('abaixo do mínimo avisa o acréscimo sem bloquear; fora do múltiplo bloqueia', async () => {
    const user = userEvent.setup();
    tela();
    const l = await linha();
    const quantidade = within(l).getByLabelText('Quantidade');

    await user.clear(quantidade);
    await user.type(quantidade, '20');
    expect(within(l).getByText(/acréscimo de 15%/)).toBeInTheDocument();
    expect(within(l).getByRole('button', { name: 'Salvar item' })).toBeEnabled();

    await user.clear(quantidade);
    await user.type(quantidade, '55');
    expect(within(l).getByText('Use um múltiplo de 10.')).toBeInTheDocument();
    expect(within(l).getByRole('button', { name: 'Salvar item' })).toBeDisabled();
  });

  it('confirma listando os itens marcados e mostra o número gerado e a duplicidade', async () => {
    const user = userEvent.setup();
    respostas.carrinhoListar = [completo];
    tela();
    await linha();

    // Sem a compra aprovada escolhida o pedido não sai: a alçada é conferida no proxy.
    expect(botaoGerar()).toBeDisabled();
    await escolherCompra(user);
    await waitFor(() => expect(botaoGerar()).toBeEnabled());

    await user.click(botaoGerar());
    const dialogo = await screen.findByRole('alertdialog');
    const lista = within(dialogo).getByRole('list', { name: 'Itens que serão pedidos' });
    expect(lista).toHaveTextContent('50 × Caneta');
    expect(lista).toHaveTextContent('Transportadora · PIX · Empresa Matriz');
    expect(dialogo).toHaveTextContent('SC-0001 · Caneta · 50 un');
    expect(corpos('gerarPedidos')).toHaveLength(0);

    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar e gerar' }));

    await waitFor(() => expect(corpos('gerarPedidos')).toHaveLength(1));
    const resultado = await screen.findByRole('list', { name: 'Resultado da geração de pedidos' }, { timeout: 3000 });
    expect(resultado).toHaveTextContent('Pedido P77 gerado — Caneta');
    expect(resultado).toHaveTextContent('possível pedido duplicado');
    expect(corpos('gerarPedidos')).toEqual([{
      action: 'gerarPedidos',
      confirm: true,
      solicitacaoId: COMPRA_XBZ.id,
    }]);
  });

  it('sem compra aprovada escolhida não há como gerar pedido', async () => {
    const user = userEvent.setup();
    respostas.carrinhoListar = [completo];
    const primeiro = tela([]);
    await linha();
    const comboVazio = screen.getByRole('combobox', { name: 'Compra que autoriza o pedido' });
    expect(comboVazio).toBeDisabled();
    expect(comboVazio).toHaveTextContent('Nenhuma compra aprovada para pedir');
    expect(botaoGerar()).toBeDisabled();
    primeiro.unmount();
    // Com a compra aprovada escolhida o botão é liberado.
    tela();
    await linha();
    expect(botaoGerar()).toBeDisabled();
    await escolherCompra(user);
    await waitFor(() => expect(botaoGerar()).toBeEnabled());
  });

  it('relê o carrinho antes de confirmar: item que mudou no portal não abre a confirmação', async () => {
    const user = userEvent.setup();
    respostas.carrinhoListar = [completo];
    tela();
    await linha();
    await escolherCompra(user);
    await waitFor(() => expect(botaoGerar()).toBeEnabled());

    respostas.carrinhoListar = [{ ...completo, gerarPedido: 0 }];
    await user.click(botaoGerar());

    await waitFor(() => expect(botaoGerar()).toBeDisabled());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('sem permissão de gerar pedidos o botão não aparece', async () => {
    render(<XbzCarrinhoTab canGenerateOrders={false} canWrite />);
    await linha();
    expect(screen.queryByRole('button', { name: 'Gerar pedidos na XBZ' })).not.toBeInTheDocument();
  });
});
