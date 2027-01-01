import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import {
  useXbzIntegration, type XbzCarrinhoItem, type XbzCarrinhoResumo, type XbzPedidoGerado,
} from '@/hooks/useXbzIntegration';
import { useCooldown } from '@/hooks/useCooldown';

import { formatBRL } from './xbzHelpers';
import {
  chaveItem, itemAlterado, itemComEdicao, marcadoParaEnvio, pendenciasParaPedido, positivo,
  type XbzItemEdicao,
} from './xbzCarrinho';
import { XbzCarrinhoItemRow, type XbzOpcao } from './XbzCarrinhoItemRow';
import { COMPRA_XBZ_PAUSADA } from './pausaCompraXbz';

interface XbzCarrinhoTabProps {
  canGenerateOrders: boolean;
  canWrite: boolean;
  /** Muda quando algo foi incluído fora desta aba: relê os itens sem perder edições. */
  versao?: number;
  /**
   * Compras aprovadas do Supply que podem virar pedido na XBZ. O backend confere a
   * alçada da compra escolhida e a trava é por compra: sem ela não há pedido.
   */
  compras?: XbzCompraOpcao[];
}

interface Opcoes {
  entregas: XbzOpcao[] | null;
  pagamentos: XbzOpcao[] | null;
  empresas: XbzOpcao[] | null;
}

/** Compra aprovada do Supply que autoriza o pedido ao fornecedor. */
export interface XbzCompraOpcao {
  id: string;
  rotulo: string;
}

/** Por que não dá para gerar pedido agora; `null` = pode. */
function motivoBloqueio(itens: XbzCarrinhoItem[], edicoes: Record<string, XbzItemEdicao>): string | null {
  if (COMPRA_XBZ_PAUSADA) return COMPRA_XBZ_PAUSADA;
  if (itens.some((item, i) => itemAlterado(item, edicoes[chaveItem(item, i)]))) {
    return 'Salve ou descarte as alterações antes de gerar pedidos.';
  }
  const marcados = itens.filter(marcadoParaEnvio);
  if (marcados.length === 0) return 'Marque "Enviar" em ao menos um item e salve.';
  if (marcados.some((item) => pendenciasParaPedido(item).length > 0)) {
    return 'Há item marcado para envio com dados faltando.';
  }
  return null;
}

const nomeDaOpcao = (opcoes: XbzOpcao[] | null, id: unknown): string =>
  opcoes?.find((o) => o.id === positivo(id))?.nome ?? `Código ${positivo(id)}`;

export function XbzCarrinhoTab({ canGenerateOrders, canWrite, versao, compras = [] }: XbzCarrinhoTabProps) {
  const {
    loading, getCarrinhoResumo, getCarrinhoItens, salvarItem, removerItem, gerarPedidos,
    getEntregaTipos, getPagamentoTipos, getEmpresasGrupo,
  } = useXbzIntegration();
  const [resumo, setResumo] = useState<XbzCarrinhoResumo | null>(null);
  /** `undefined` = carregando; `null` = não deu para ler; `[]` = vazio. */
  const [itens, setItens] = useState<XbzCarrinhoItem[] | null | undefined>(undefined);
  const [opcoes, setOpcoes] = useState<Opcoes>({ entregas: [], pagamentos: [], empresas: [] });
  const [edicoes, setEdicoes] = useState<Record<string, XbzItemEdicao>>({});
  const [gerados, setGerados] = useState<XbzPedidoGerado[] | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [compraId, setCompraId] = useState<string>('');
  const { remaining: cooldown, active: cooldownActive, start: startCooldown } = useCooldown(30);

  const load = useCallback(async () => {
    const [r, lista] = await Promise.all([getCarrinhoResumo(), getCarrinhoItens()]);
    setResumo(r);
    setItens(lista);
    return lista;
  }, [getCarrinhoResumo, getCarrinhoItens]);

  const loadOpcoes = useCallback(async () => {
    const [entregas, pagamentos, empresas] = await Promise.all([
      getEntregaTipos(), getPagamentoTipos(), getEmpresasGrupo(),
    ]);
    setOpcoes({
      entregas: Array.isArray(entregas) ? entregas : null,
      pagamentos: Array.isArray(pagamentos) ? pagamentos : null,
      empresas: Array.isArray(empresas)
        ? empresas.map((e) => ({
          id: positivo(e.id),
          nome: String(e.textoCombo || e.razaoSocialNome || e.nomeFantasia || `Código ${e.id}`),
        })).filter((e) => e.id > 0)
        : null,
    });
  }, [getEntregaTipos, getPagamentoTipos, getEmpresasGrupo]);

  // As respostas chegam depois do efeito; o estado muda no then, não no corpo.
  useEffect(() => {
    let vivo = true;
    void Promise.all([getCarrinhoResumo(), getCarrinhoItens()]).then(([r, lista]) => {
      if (!vivo) return;
      setResumo(r);
      setItens(lista);
    });
    return () => { vivo = false; };
  }, [versao, getCarrinhoResumo, getCarrinhoItens]);
  useEffect(() => {
    let vivo = true;
    void Promise.all([getEntregaTipos(), getPagamentoTipos(), getEmpresasGrupo()]).then(([entregas, pagamentos, empresas]) => {
      if (!vivo) return;
      setOpcoes({
        entregas: Array.isArray(entregas) ? entregas : null,
        pagamentos: Array.isArray(pagamentos) ? pagamentos : null,
        empresas: Array.isArray(empresas)
          ? empresas.map((e) => ({
            id: positivo(e.id),
            nome: String(e.textoCombo || e.razaoSocialNome || e.nomeFantasia || `Código ${e.id}`),
          })).filter((e) => e.id > 0)
          : null,
      });
    });
    return () => { vivo = false; };
  }, [getEntregaTipos, getPagamentoTipos, getEmpresasGrupo]);

  const descartar = useCallback((chave: string) => {
    setEdicoes(({ [chave]: _descartada, ...resto }) => resto);
  }, []);

  const handleSalvar = useCallback(async (item: XbzCarrinhoItem, chave: string) => {
    const salvo = await salvarItem(itemComEdicao(item, edicoes[chave]));
    // Relê mesmo na falha: em "resultado desconhecido" a XBZ pode ter gravado.
    await load();
    if (salvo) descartar(chave);
  }, [salvarItem, edicoes, load, descartar]);

  const handleRemover = useCallback(async (itemId: number, chave: string) => {
    await removerItem(itemId);
    descartar(chave);
    await load();
  }, [removerItem, descartar, load]);

  const handlePedirConfirmacao = useCallback(async () => {
    // O carrinho é o mesmo do portal: relê antes de listar o que será emitido.
    const atuais = await load();
    if (atuais && !motivoBloqueio(atuais, edicoes) && compraId) setConfirmOpen(true);
  }, [load, edicoes, compraId]);

  const handleGenerate = useCallback(async () => {
    setConfirmOpen(false);
    setGerados(null);
    const result = compraId ? await gerarPedidos(compraId) : null;
    // Espelha a janela de deduplicação do backend (30s): novo clique nesse
    // intervalo seria rejeitado com 409, então bloqueamos o botão antes.
    if (result !== null) {
      setGerados(result);
      startCooldown();
    }
    await load();
  }, [compraId, gerarPedidos, load, startCooldown]);

  const marcados = (itens ?? []).filter(marcadoParaEnvio);
  const bloqueio = itens ? motivoBloqueio(itens, edicoes) : null;
  const semOpcoes = Object.values(opcoes).some((lista) => lista === null);
  const indicador = (valor: unknown, formatar: (n: number) => string) =>
    resumo ? formatar(Number(valor ?? 0)) : '—';

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Carrinho XBZ</CardTitle>
          <CardDescription>
            {resumo?.pessoaRazaoSocial ? String(resumo.pessoaRazaoSocial) : 'Itens no carrinho do portal XBZ'}
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => { void load(); void loadOpcoes(); }}
          disabled={loading}
          aria-label="Atualizar carrinho XBZ"
        >
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />}
          Atualizar
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-border p-4">
            <p className="text-xs text-muted-foreground">Itens</p>
            <p className="text-2xl font-semibold">{indicador(resumo?.itensNoCarrinhoQtd, String)}</p>
          </div>
          <div className="rounded-lg border border-border p-4">
            <p className="text-xs text-muted-foreground">Valor no carrinho</p>
            <p className="text-2xl font-semibold">{indicador(resumo?.itensNoCarrinhoValor, formatBRL)}</p>
          </div>
          <div className="rounded-lg border border-border p-4">
            <p className="text-xs text-muted-foreground">Selecionados (com impostos)</p>
            <p className="text-2xl font-semibold">{indicador(resumo?.itensSelecionadosValorTotal, formatBRL)}</p>
          </div>
        </div>

        {semOpcoes ? (
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível carregar as opções de entrega, pagamento ou empresa. Clique em Atualizar.
            </AlertDescription>
          </Alert>
        ) : null}

        {itens === undefined ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando carrinho…</p>
        ) : itens === null ? (
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível ler o carrinho na XBZ. Isso não quer dizer que ele esteja vazio:
              clique em Atualizar.
            </AlertDescription>
          </Alert>
        ) : itens.length === 0 ? (
          <p className="text-sm text-muted-foreground">Carrinho vazio.</p>
        ) : (
          <ul className="space-y-4">
            {itens.map((item, indice) => {
              const chave = chaveItem(item, indice);
              return (
                <XbzCarrinhoItemRow
                  key={chave}
                  item={item}
                  edicao={edicoes[chave] ?? {}}
                  entregas={opcoes.entregas ?? []}
                  pagamentos={opcoes.pagamentos ?? []}
                  empresas={opcoes.empresas ?? []}
                  canWrite={canWrite}
                  ocupado={loading}
                  onEditar={(mudanca) => setEdicoes((atual) => ({ ...atual, [chave]: { ...atual[chave], ...mudanca } }))}
                  onDescartar={() => descartar(chave)}
                  onSalvar={() => void handleSalvar(item, chave)}
                  onRemover={() => void handleRemover(positivo(item.id), chave)}
                />
              );
            })}
          </ul>
        )}

        {gerados ? (
          <Alert>
            <AlertDescription>
              {gerados.length === 0 ? (
                'A XBZ não devolveu número de pedido. Confira a aba Pedidos antes de tentar de novo.'
              ) : (
                <ul aria-label="Resultado da geração de pedidos" className="space-y-1">
                  {gerados.map((pedido, i) => (
                    <li key={`${pedido.pedidoId ?? 'sem-pedido'}-${i}`}>
                      {positivo(pedido.pedidoId)
                        ? `Pedido ${pedido.pedidoNumero ?? pedido.pedidoId} gerado`
                        : 'Pedido não gerado'}
                      {pedido.produtoNome ? ` — ${pedido.produtoNome}` : ''}
                      {pedido.duplicidadeDetectada ? (
                        <span className="block text-warning">
                          Atenção: possível pedido duplicado. {String(pedido.duplicidadeDetalhes ?? '')}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </AlertDescription>
          </Alert>
        ) : null}

        {canGenerateOrders ? (
          <>
            <Alert>
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertDescription>
                Gerar pedidos cria pedidos reais na XBZ a partir dos itens marcados em "Enviar". A ação é auditada.
              </AlertDescription>
            </Alert>
            <Button
              onClick={() => void handlePedirConfirmacao()}
              disabled={loading || !itens || bloqueio !== null || !compraId || cooldownActive}
              aria-label="Gerar pedidos na XBZ"
            >
              {cooldownActive ? `Aguarde ${cooldown}s…` : 'Gerar pedidos na XBZ'}
            </Button>
            {bloqueio && itens && (itens.length > 0 || COMPRA_XBZ_PAUSADA) ? (
              <p className="text-sm text-muted-foreground">{bloqueio}</p>
            ) : null}
            <div className="space-y-1">
              <label htmlFor="xbz-compra" className="text-sm font-medium">
                Compra que autoriza o pedido
              </label>
              <select
                id="xbz-compra"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={compraId}
                onChange={(e) => setCompraId(e.target.value)}
                disabled={compras.length === 0}
              >
                <option value="">
                  {compras.length === 0 ? 'Nenhuma compra aprovada para pedir' : 'Escolha a compra aprovada'}
                </option>
                {compras.map((c) => (
                  <option key={c.id} value={c.id}>{c.rotulo}</option>
                ))}
              </select>
              {!compraId && compras.length > 0 ? (
                <p className="text-sm text-muted-foreground">
                  O pedido ao fornecedor precisa apontar a compra que o autorizou: é a alçada conferida antes de enviar.
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar emissão de pedidos</AlertDialogTitle>
              <AlertDialogDescription>
                Os itens abaixo serão convertidos em pedidos reais na XBZ, um pedido por item.
                Esta operação não pode ser desfeita automaticamente.
                {compras.find((c) => c.id === compraId) ? ` Compra: ${compras.find((c) => c.id === compraId)!.rotulo}.` : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ul aria-label="Itens que serão pedidos" className="max-h-64 space-y-2 overflow-y-auto text-sm">
              {marcados.map((item, i) => (
                <li key={chaveItem(item, i)}>
                  <span className="font-medium">
                    {positivo(item.quantidade)} × {String(item.produtoNome ?? item.produtoId ?? '—')}
                  </span>
                  <span className="block text-muted-foreground">
                    {nomeDaOpcao(opcoes.entregas, item.entregaTipoId)}
                    {' · '}{nomeDaOpcao(opcoes.pagamentos, item.pagtoTipoSelecionadoId)}
                    {' · '}{nomeDaOpcao(opcoes.empresas, item.pedidoPessoaId)}
                    {' · '}{formatBRL(typeof item.precoTotalComTaxas === 'number' ? item.precoTotalComTaxas : null)}
                  </span>
                  {item.duplicidadeDetectada ? (
                    <span className="block text-warning">
                      Possível pedido duplicado. {String(item.duplicidadeDetalhes ?? '')}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleGenerate}>Confirmar e gerar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
