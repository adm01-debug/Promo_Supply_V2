import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Package, Check, AlertCircle, Loader2, Search, Camera,
  WifiOff, Wifi, RefreshCw, ChevronRight, CheckCircle2,
  ClipboardCheck, X, Save, Truck, Calendar, Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "@/lib/feedbackToast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { ReceivingFormView } from "./ReceivingFormView";
import { lancarEntradaEstoque, vincularProdutosAosItens } from "./entradaEstoque";

import {
  type PendingOrder,
  type OrderItem,
  type ReceivingEntry,
  OFFLINE_STORAGE_KEY,
  getOfflineEntries,
  saveOfflineEntries,
  getCachedOrders,
  getCachedOrdersInfo,
  limparSincronizadas,
  saveCachedOrders,
  statusFromReceived,
  aplicarStatusRecebimento,
  buildReceivingObservation,
  gravarItensRecebidos,
  falhaDefinitiva,
  resumoDaFila,
} from "./recebimentoHelpers";
import type { CamposStatusPedido } from "./recebimentoHelpers";
import { createComplementaryOrder } from "./pedidoComplementar";
import {
  CHECKLIST_VAZIO,
  formatarNota,
  registrarChecklist,
  validarChecklist,
  NOTA_MAXIMA,
  type ChecklistDraft,
} from "./recebimentoChecklist";

const atualizarPedido = async (pedidoId: string, campos: CamposStatusPedido) =>
  await supabase.from("pedidos").update(campos).eq("id", pedidoId);

/**
 * `.select("id")` devolve as linhas afetadas: 0 linhas = a RLS filtrou em silencio.
 *
 * `quantidadeBase` e a quantidade que estava no banco quando a conferencia abriu. Com
 * ela o UPDATE vira compare-and-set: se outro recebedor gravou nesse meio tempo, o
 * filtro nao casa, 0 linhas voltam e a contagem dele fica no banco. Sem a trava, o
 * valor absoluto da tela apagava a quantidade do outro conferente (o ultimo a salvar
 * vencia) e `pedido_itens` nao esta na publication do realtime, entao nenhuma das duas
 * telas via a gravacao da outra.
 */
const atualizarItem = async (
  itemId: string,
  quantidade: number,
  quantidadeBase?: number | null,
) => {
  const alvo = supabase
    .from("pedido_itens")
    .update({ quantidade_recebida: quantidade })
    .eq("id", itemId);
  // O compare-and-set tem de ser IDEMPOTENTE: a linha que ja esta no valor alvo
  // tambem casa. Sem isso, a fila offline travava para sempre --
  // `gravarItensRecebidos` reprocessa a entrada do primeiro item e com a
  // `quantidade_base` original, entao o item que a propria entrada ja gravou na
  // tentativa anterior nao casava mais, voltavam 0 linhas, a funcao retornava no
  // PRIMEIRO item e nunca alcancava o que faltava: a quantidade e as observacoes
  // do restante nunca chegavam ao banco e o pedido nao avancava de status.
  // Aceitar o alvo nao reabre a corrida entre conferentes: se outro gravou um
  // valor DIFERENTE, o filtro continua nao casando.
  const comTrava =
    quantidadeBase === undefined
      ? alvo
      : quantidadeBase === null
        ? alvo.or(`quantidade_recebida.is.null,quantidade_recebida.eq.${quantidade}`)
        : alvo.or(
            `quantidade_recebida.eq.${quantidadeBase},quantidade_recebida.eq.${quantidade}`,
          );
  return await comTrava.select("id");
};

export default function RecebimentoOffline() {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<PendingOrder | null>(null);
  const [receivedQty, setReceivedQty] = useState<Record<string, number>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [generalNote, setGeneralNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [offlineEntries, setOfflineEntries] = useState<ReceivingEntry[]>(getOfflineEntries);
  const [generateComplementary, setGenerateComplementary] = useState(true);
  const [checklist, setChecklist] = useState<ChecklistDraft>(CHECKLIST_VAZIO);
  // Entrada no estoque: sem escolher o CD nao da para saber onde somar (existe uma
  // linha de `estoque` por produto e localizacao), entao a escolha e do conferente.
  const [lancarEstoque, setLancarEstoque] = useState(false);
  const [localizacaoEstoque, setLocalizacaoEstoque] = useState("");
  const [produtoPorItem, setProdutoPorItem] = useState<Record<string, string>>({});
  const [locaisEstoque, setLocaisEstoque] = useState<string[]>([]);
  const [produtosEstoque, setProdutosEstoque] = useState<Array<{ id: string; codigo: string | null; nome: string }>>([]);
  // Idade do cache usado offline: "Usando dados em cache" nao dizia de quando.
  const [cachedAt, setCachedAt] = useState<string | null>(null);

  // Online/offline detection
  useEffect(() => {
    const handleOnline = () => { setIsOnline(true); toast.success("Conexão restaurada!"); };
    const handleOffline = () => { setIsOnline(false); toast.warning("Sem conexão — modo offline ativo"); };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Opcoes do painel de entrada no estoque: CDs que tem linha de estoque e produtos do
  // cadastro (para vincular item que ainda nao tem produto no pedido).
  const carregarOpcoesEstoque = useCallback(async () => {
    if (!isOnlineRef.current) return;
    // Falha de leitura (RLS, tabela indisponivel) nao pode derrubar a tela de
    // recebimento: o painel de estoque fica sem opcoes e avisa, o resto funciona.
    try {
      const [estoqueRes, produtosRes] = await Promise.all([
        supabase.from("estoque").select("localizacao"),
        supabase.from("produtos").select("id, codigo, nome").eq("ativo", true).order("nome").limit(500),
      ]);
      if (!estoqueRes?.error) {
        const locais = Array.from(
          new Set((estoqueRes?.data ?? []).map(e => e.localizacao as string | null).filter((l): l is string => Boolean(l))),
        ).sort();
        setLocaisEstoque(locais);
        setLocalizacaoEstoque(prev => (prev && locais.includes(prev) ? prev : ""));
      }
      if (!produtosRes?.error) {
        setProdutosEstoque((produtosRes?.data ?? []) as Array<{ id: string; codigo: string | null; nome: string }>);
      }
    } catch (err: unknown) {
      logger.warn("Nao foi possivel carregar as opcoes de entrada no estoque", { error: err });
    }
  }, []);

  // Fetch pending orders
  const fetchOrders = useCallback(async () => {
    if (!isOnlineRef.current) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: pedidos, error } = await supabase
        .from("pedidos")
        .select(`
          id, numero, valor_total, status, observacoes, data_previsao,
          fornecedor:fornecedores(razao_social),
          pedido_itens(id, descricao, quantidade, quantidade_recebida, unidade, valor_unitario, produto_id, pim_product_id, pim_variant_id, codigo_fornecedor, ncm, ipi_rate)
        `)
        .in("status", ["aprovado", "enviado", "em_transito", "parcial"])
        .order("data_previsao", { ascending: true });

      if (error) throw error;

      const mapped: PendingOrder[] = (pedidos || []).map((p) => ({
        id: p.id,
        numero: p.numero,
        fornecedor_nome: (p.fornecedor as { razao_social?: string } | null)?.razao_social || "Fornecedor",
        data_previsao: p.data_previsao,
        valor_total: p.valor_total || 0,
        status: p.status,
        observacoes: p.observacoes,
        itens: ((p.pedido_itens || []) as Array<{ id: string; descricao: string; quantidade: number; quantidade_recebida: number; unidade: string; valor_unitario: number; produto_id: string | null; pim_product_id: string | null; pim_variant_id: string | null; codigo_fornecedor: string | null; ncm: string | null; ipi_rate: number | null }>).map((i) => ({
          id: i.id,
          descricao: i.descricao,
          quantidade: i.quantidade,
          quantidade_recebida: i.quantidade_recebida,
          unidade: i.unidade,
          valor_unitario: i.valor_unitario,
          produto_id: i.produto_id,
          pim_product_id: i.pim_product_id,
          pim_variant_id: i.pim_variant_id,
          codigo_fornecedor: i.codigo_fornecedor,
          ncm: i.ncm,
          ipi_rate: i.ipi_rate,
        })),
      }));

      setOrders(mapped);
      setCachedAt(null);
      // Cache for offline use
      saveCachedOrders(mapped);
    } catch (err: unknown) {
      // Try cached data
      const cache = getCachedOrdersInfo();
      if (cache) {
        setOrders(cache.orders);
        setCachedAt(cache.savedAt);
        toast.info("Usando dados em cache");
      } else {
        toast.error("Erro ao buscar pedidos");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    carregarOpcoesEstoque();
  }, [carregarOpcoesEstoque, isOnline]);

  // On mount, load cached orders if offline
  useEffect(() => {
    if (!isOnline) {
      const cache = getCachedOrdersInfo();
      if (cache) {
        setOrders(cache.orders);
        setCachedAt(cache.savedAt);
        setLoading(false);
      }
    }
  }, [isOnline]);

  const filteredOrders = useMemo(() => {
    if (!search) return orders;
    const q = search.toLowerCase();
    return orders.filter(o =>
      o.numero.toLowerCase().includes(q) || o.fornecedor_nome.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const selectOrder = (order: PendingOrder) => {
    setSelectedOrder(order);
    const initial: Record<string, number> = {};
    const notes: Record<string, string> = {};
    order.itens.forEach(item => {
      initial[item.id] = item.quantidade_recebida || 0;
      notes[item.id] = "";
    });
    setReceivedQty(initial);
    setItemNotes(notes);
    setGeneralNote("");
    setChecklist(CHECKLIST_VAZIO);
    // O vinculo ja existente no pedido vale como escolha; o conferente so precisa
    // escolher produto para item que ainda nao tem nenhum.
    setProdutoPorItem(
      Object.fromEntries(
        order.itens
          .filter(item => item.produto_id)
          .map(item => [item.id, item.produto_id as string]),
      ),
    );
  };

  const totalOrdered = selectedOrder?.itens.reduce((s, i) => s + i.quantidade, 0) || 0;
  const totalReceived = Object.values(receivedQty).reduce((s, q) => s + q, 0);
  const progress = totalOrdered > 0 ? (totalReceived / totalOrdered) * 100 : 0;
  const isComplete = selectedOrder?.itens.every(i => (receivedQty[i.id] || 0) >= i.quantidade) || false;

  const handleSave = useCallback(async () => {
    if (!selectedOrder) return;
    // Conferencia de qualidade incompleta barra ANTES de gravar o recebimento.
    const erroChecklist = isOnline ? validarChecklist(checklist) : null;
    if (erroChecklist) {
      toast.error(erroChecklist);
      return;
    }
    setSaving(true);

    const entry: ReceivingEntry = {
      pedido_id: selectedOrder.id,
      pedido_numero: selectedOrder.numero,
      items: selectedOrder.itens.map(item => ({
        item_id: item.id,
        quantidade_recebida: receivedQty[item.id] || 0,
        observacao: itemNotes[item.id] || "",
        // Base do compare-and-set: o que o banco tinha quando este pedido foi aberto.
        quantidade_base: item.quantidade_recebida ?? null,
      })),
      observacao_geral: generalNote,
      timestamp: new Date().toISOString(),
      synced: false,
      localizacao_estoque: lancarEstoque ? localizacaoEstoque || null : null,
      produto_por_item: lancarEstoque ? produtoPorItem : undefined,
    };

    if (isOnline) {
      try {
        const erroItens = await gravarItensRecebidos(entry.items, atualizarItem);
        if (erroItens) {
          // A RLS filtra em silencio e o supabase-js nao lanca: guarda a entrada para
          // o sync tentar de novo em vez de anunciar recebimento registrado.
          const definitiva = falhaDefinitiva(erroItens);
          const entries = [
            ...offlineEntries,
            definitiva ? { ...entry, bloqueada: { motivo: erroItens, em: new Date().toISOString() } } : entry,
          ];
          saveOfflineEntries(entries);
          setOfflineEntries(entries);
          toast.warning(`Recebimento nao registrado: ${erroItens}`);
          // A mensagem manda recarregar o pedido; fazer isso aqui, senao o
          // formulario (e o `orders` em memoria) seguem com a base velha e o
          // proximo clique falha igual -- so um F5 resolvia.
          if (definitiva) {
            setSelectedOrder(null);
            fetchOrders();
          }
          setSaving(false);
          return;
        }

        const newStatus = statusFromReceived(selectedOrder.itens, receivedQty);
        if (newStatus) {
          const erroStatus = await aplicarStatusRecebimento(
            atualizarPedido,
            selectedOrder.id,
            selectedOrder.status,
            newStatus,
            buildReceivingObservation(itemNotes, generalNote, selectedOrder.observacoes ?? null),
          );
          if (erroStatus) {
            // A quantidade foi gravada, mas o pedido nao avancou: guarda a entrada
            // para o sync tentar de novo em vez de anunciar recebimento registrado.
            const entries = [...offlineEntries, entry];
            saveOfflineEntries(entries);
            setOfflineEntries(entries);
            toast.warning(`Quantidade salva, mas o status do pedido nao mudou: ${erroStatus}`);
            setSaving(false);
            return;
          }
        }

        entry.synced = true;
        toast.success(isComplete ? "Recebimento completo registrado!" : "Recebimento parcial registrado!");

        // Entrada no estoque: sem isso a mercadoria e dada como recebida e o saldo do
        // CD fica igual. O vinculo do produto fica gravado no item para o proximo
        // recebimento do mesmo pedido ser automatico.
        if (entry.localizacao_estoque) {
          const vinculos = Object.fromEntries(
            selectedOrder.itens
              .filter(item => !item.produto_id && (receivedQty[item.id] || 0) > 0 && produtoPorItem[item.id])
              .map(item => [item.id, produtoPorItem[item.id]]),
          );
          if (Object.keys(vinculos).length > 0) {
            const { erro } = await vincularProdutosAosItens(vinculos);
            if (erro) toast.warning(`Recebimento salvo, mas o vinculo do produto falhou: ${erro}`);
          }
          const resultado = await lancarEntradaEstoque({
            pedidoNumero: selectedOrder.numero,
            localizacao: entry.localizacao_estoque,
            itens: selectedOrder.itens.map(item => ({
              item_id: item.id,
              quantidade: receivedQty[item.id] || 0,
              produto_id: item.produto_id ?? produtoPorItem[item.id] ?? null,
            })),
            usuarioId: user?.id ?? null,
          });
          if (resultado.erro) {
            toast.warning(`Recebimento salvo, mas a entrada no estoque falhou: ${resultado.erro}`);
          } else if (resultado.lancados > 0) {
            toast.success(`${resultado.lancados} item(ns) deram entrada no estoque (${entry.localizacao_estoque}).`);
          }
          if (resultado.semProduto > 0) {
            toast.info(`${resultado.semProduto} item(ns) sem produto vinculado: não deram entrada no estoque.`);
          }
          if (resultado.semLinhaDeEstoque > 0) {
            toast.warning(
              `${resultado.semLinhaDeEstoque} item(ns) não têm linha de estoque em ${entry.localizacao_estoque}: entrada não lançada.`,
            );
          }
        }

        if (checklist.enabled) {
          const resultado = await registrarChecklist(selectedOrder.id, checklist, user?.id ?? null);
          if (resultado.ok) {
            toast.success(
              `Conferência de qualidade registrada: nota ${formatarNota(resultado.overall)}/${NOTA_MAXIMA}${resultado.rejected ? " (rejeitada)" : ""}`,
            );
          } else {
            toast.warning(`Recebimento salvo, mas a conferência de qualidade falhou: ${resultado.error}`);
          }
        }

        if (!isComplete && totalReceived > 0 && generateComplementary) {
          const result = await createComplementaryOrder(selectedOrder, receivedQty);
          if (result.created) {
            toast.info(`Pedido complementar ${result.numero} criado com ${result.itemCount} item(ns) pendente(s)`);
            // QA J6-21: o saldo saiu do pedido original; sem o aviso o conferente ve
            // o valor do original cair e nao sabe por que.
            if (result.valorOriginalAjustado != null) {
              toast.info(
                `Pedido original ajustado para ${result.valorOriginalAjustado.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} (o saldo foi para o complementar)`,
              );
            }
            if (result.error) toast.warning(result.error);
          } else if (result.reason === "duplicate") {
            toast.warning(
              `Pedido complementar nao gerado: o saldo deste pedido ja virou o complementar ${result.numero ?? "existente"}`,
            );
          } else if (result.reason === "no-tenant") {
            toast.warning("Pedido complementar nao gerado: pedido original sem empresa definida");
          } else if (result.reason === "error") {
            toast.warning("Recebimento salvo, mas o pedido complementar falhou: " + (result.error || "erro desconhecido"));
          }
        }

        setSelectedOrder(null);
        fetchOrders();
      } catch (err: unknown) {
        // Save offline if sync fails
        const entries = [...offlineEntries, entry];
        saveOfflineEntries(entries);
        setOfflineEntries(entries);
        toast.warning("Salvo localmente — sincronizará quando a conexão retornar");
      }
    } else {
      const entries = [...offlineEntries, entry];
      saveOfflineEntries(entries);
      setOfflineEntries(entries);
      toast.info("Recebimento salvo offline — sincronizará automaticamente");
      setSelectedOrder(null);
    }

    setSaving(false);
  }, [selectedOrder, receivedQty, itemNotes, generalNote, isOnline, isComplete, totalReceived, offlineEntries, fetchOrders, generateComplementary, checklist, user?.id, lancarEstoque, localizacaoEstoque, produtoPorItem]);

  /**
   * Dados minimos do pedido para o sync: quantidade pedida (para decidir o status) e
   * observacoes atuais (o recebimento acrescenta em vez de substituir).
   */
  const buscarPedidoParaSync = useCallback(async (pedidoId: string) => {
    const { data, error } = await supabase
      .from("pedidos")
      .select("status, observacoes, pedido_itens(id, quantidade)")
      .eq("id", pedidoId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      status: data.status as string,
      observacoes: (data.observacoes as string | null) ?? null,
      itens: ((data.pedido_itens || []) as Array<{ id: string; quantidade: number }>).map(i => ({
        id: i.id,
        quantidade: i.quantidade,
      })),
    };
  }, []);

  // Auto-sync when coming back online
  const syncOfflineEntries = useCallback(async () => {
    // Entrada bloqueada nao entra na tentativa: a base dela nunca volta a casar,
    // entao insistir so repetiria o mesmo erro e manteria a fila crescendo.
    const unsynced = offlineEntries.filter(e => !e.synced && !e.bloqueada);
    if (unsynced.length === 0 || !isOnline) return;

    setSyncing(true);
    let syncedCount = 0;
    let bloqueadasAgora = 0;

    for (const entry of unsynced) {
      try {
        const erroItens = await gravarItensRecebidos(entry.items, atualizarItem);
        if (erroItens) throw new Error(erroItens);

        const emMemoria = orders.find(o => o.id === entry.pedido_id);
        // O sync roda na montagem, quando `orders` ainda esta vazio (fetchOrders e
        // assincrono): sem buscar o pedido no banco o bloco abaixo era pulado e a
        // entrada era marcada como sincronizada com as observacoes e o status perdidos.
        const pedido = emMemoria
          ? {
              status: emMemoria.status,
              observacoes: emMemoria.observacoes ?? null,
              itens: emMemoria.itens as Array<{ id: string; quantidade: number }>,
            }
          : await buscarPedidoParaSync(entry.pedido_id);
        if (!pedido) {
          throw new Error(`Pedido ${entry.pedido_numero} nao encontrado para gravar status e observacoes`);
        }

        const newStatus = statusFromReceived(
          pedido.itens,
          Object.fromEntries(entry.items.map(i => [i.item_id, i.quantidade_recebida])),
        );
        if (newStatus) {
          const erroStatus = await aplicarStatusRecebimento(
            atualizarPedido,
            entry.pedido_id,
            pedido.status,
            newStatus,
            buildReceivingObservation(
              Object.fromEntries(entry.items.map(i => [i.item_id, i.observacao])),
              entry.observacao_geral,
              pedido.observacoes,
            ),
          );
          if (erroStatus) throw new Error(erroStatus);
        }

        // Entrada no estoque das entradas conferidas offline: o CD e os vinculos
        // foram escolhidos na tela antes de salvar. Falha aqui nao bloqueia o sync
        // (a quantidade ja esta gravada); vira aviso para o conferente relancar.
        if (entry.localizacao_estoque) {
          const resultado = await lancarEntradaEstoque({
            pedidoNumero: entry.pedido_numero,
            localizacao: entry.localizacao_estoque,
            itens: entry.items.map(item => ({
              item_id: item.item_id,
              quantidade: item.quantidade_recebida,
              produto_id: entry.produto_por_item?.[item.item_id] ?? null,
            })),
            usuarioId: user?.id ?? null,
          });
          if (resultado.erro) {
            toast.warning(`Recebimento sincronizado, mas a entrada no estoque falhou: ${resultado.erro}`);
          } else if (resultado.lancados > 0) {
            toast.success(`${resultado.lancados} item(ns) deram entrada no estoque (${entry.localizacao_estoque}).`);
          }
        }

        entry.synced = true;
        syncedCount++;
      } catch (err: unknown) {
        const motivo = err instanceof Error ? err.message : 'Erro desconhecido';
        // Falha definitiva marca a entrada: ela sai do laco de tentativas e passa a
        // aparecer na tela com o motivo, em vez de ficar na fila para sempre
        // recebendo "tente sincronizar de novo".
        if (falhaDefinitiva(motivo)) {
          entry.bloqueada = { motivo, em: new Date().toISOString() };
          bloqueadasAgora++;
        }
      }
    }

    // Sem nada sincronizado NEM bloqueado nada muda: reescrever o array aqui
    // re-dispararia o efeito de sync em laco enquanto a falha for transitoria.
    if (syncedCount > 0 || bloqueadasAgora > 0) {
      // A entrada sincronizada nao serve mais para nada (os contadores so olham as
      // nao sincronizadas) e ficava para sempre no localStorage: a fila crescia a
      // cada recebimento ate estourar a cota e derrubar a gravacao seguinte.
      const restantes = limparSincronizadas(offlineEntries);
      saveOfflineEntries(restantes);
      setOfflineEntries(restantes);
    }
    if (syncedCount > 0) {
      toast.success(`${syncedCount} recebimento(s) sincronizado(s)!`);
      fetchOrders();
    }
    // Dois grupos, dois avisos: insistir resolve o primeiro e nunca o segundo.
    const aindaNaFila = unsynced.length - syncedCount - bloqueadasAgora;
    if (aindaNaFila > 0) {
      toast.warning(`${aindaNaFila} recebimento(s) ainda na fila — tente sincronizar de novo`);
    }
    if (bloqueadasAgora > 0) {
      toast.error(
        `${bloqueadasAgora} recebimento(s) nao podem mais sincronizar: a conferencia precisa ser refeita na tela. Veja o motivo na lista abaixo.`,
      );
      fetchOrders();
    }
    setSyncing(false);
  }, [offlineEntries, isOnline, fetchOrders, orders, buscarPedidoParaSync, user?.id]);

  useEffect(() => {
    if (isOnline && offlineEntries.some(e => !e.synced)) {
      syncOfflineEntries();
    }
  }, [isOnline, syncOfflineEntries, offlineEntries]);

  const { pendentes: unsyncedCount, bloqueadas: bloqueadasCount } = resumoDaFila(offlineEntries);
  const entradasBloqueadas = offlineEntries.filter(e => !e.synced && e.bloqueada);

  /**
   * Descarte de entrada travada. So o conferente faz isso, e so depois de ver o
   * motivo: a entrada guarda uma conferencia que nao chegou ao pedido, logo apagar
   * sozinho seria perder contagem de material recebido.
   */
  const descartarEntrada = useCallback((timestamp: string) => {
    const restantes = offlineEntries.filter(e => e.timestamp !== timestamp);
    saveOfflineEntries(restantes);
    setOfflineEntries(restantes);
    toast.info("Conferencia descartada da fila. Refaca o recebimento deste pedido na tela.");
  }, [offlineEntries]);

  return (
    
      <div className="space-y-6 p-4 md:p-6 max-w-4xl mx-auto">
        {/* Offline Banner */}
        <div className={cn(
          "flex items-center justify-between p-3 rounded-lg border transition-colors",
          isOnline ? "bg-success/5 border-success/20" : "bg-warning/10 border-warning/30"
        )}>
          <div className="flex items-center gap-2">
            {isOnline ? <Wifi className="w-4 h-4 text-success" /> : <WifiOff className="w-4 h-4 text-warning" />}
            <span className="text-sm font-medium">
              {isOnline ? "Online — dados sincronizados" : "Offline — salvando localmente"}
            </span>
            {cachedAt && (
              <span className="text-xs text-muted-foreground">
                lista de {format(parseISO(cachedAt), "dd/MM 'às' HH:mm")}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unsyncedCount > 0 && (
              <Badge variant="outline" className="text-warning border-warning/30">
                {unsyncedCount} pendente{unsyncedCount > 1 ? "s" : ""}
              </Badge>
            )}
            {bloqueadasCount > 0 && (
              <Badge variant="outline" className="text-destructive border-destructive/30">
                {bloqueadasCount} travada{bloqueadasCount > 1 ? "s" : ""}
              </Badge>
            )}
            {isOnline && unsyncedCount > 0 && (
              <Button size="sm" variant="outline" onClick={syncOfflineEntries} disabled={syncing}>
                {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                <span className="ml-1">Sincronizar</span>
              </Button>
            )}
          </div>
        </div>

        {entradasBloqueadas.length > 0 && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-2">
            <p className="text-sm font-medium text-destructive">
              {entradasBloqueadas.length} conferencia(s) nao podem mais sincronizar
            </p>
            <p className="text-xs text-muted-foreground">
              Tentar de novo nao resolve: o pedido mudou no banco desde a conferencia. Refaca o
              recebimento na tela e depois descarte a entrada travada.
            </p>
            <ul className="space-y-2">
              {entradasBloqueadas.map(entrada => (
                <li
                  key={entrada.timestamp}
                  className="flex items-start justify-between gap-3 rounded border border-destructive/20 bg-background p-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Pedido {entrada.pedido_numero}</p>
                    <p className="text-xs text-muted-foreground break-words">{entrada.bloqueada?.motivo}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => descartarEntrada(entrada.timestamp)}
                  >
                    Descartar
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <PageHeader
          title="Recebimento de Materiais"
          description="Conferência de entregas — funciona offline"
          icon={ClipboardCheck}
        />

        {/* Order Selection View */}
        {!selectedOrder ? (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar pedido por número ou fornecedor..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Nenhum pedido pendente de recebimento</p>
                <p className="text-sm mt-1">Todos os pedidos foram recebidos</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredOrders.map(order => {
                  const itemsTotal = order.itens.reduce((s, i) => s + i.quantidade, 0);
                  const itemsReceived = order.itens.reduce((s, i) => s + (i.quantidade_recebida || 0), 0);
                  const orderProgress = itemsTotal > 0 ? (itemsReceived / itemsTotal) * 100 : 0;

                  return (
                    <Card
                      key={order.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Selecionar pedido ${order.numero}`}
                      className="cursor-pointer hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => selectOrder(order)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectOrder(order);
                        }
                      }}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-mono text-sm font-semibold">{order.numero}</span>
                              <Badge variant="outline" className="text-xs">
                                {order.status === "parcial" ? "Receb. Parcial" : "Aguardando"}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Building2 className="w-3 h-3" /> {order.fornecedor_nome}
                              </span>
                              {order.data_previsao && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {format(parseISO(order.data_previsao), "dd/MM/yyyy")}
                                </span>
                              )}
                            </div>
                            {orderProgress > 0 && (
                              <div className="mt-2 flex items-center gap-2">
                                <Progress value={orderProgress} className="h-1.5 flex-1" />
                                <span className="text-xs text-muted-foreground">{Math.round(orderProgress)}%</span>
                              </div>
                            )}
                          </div>
                          <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <ReceivingFormView
            order={selectedOrder}
            receivedQty={receivedQty}
            itemNotes={itemNotes}
            generalNote={generalNote}
            saving={saving}
            isOnline={isOnline}
            onBack={() => setSelectedOrder(null)}
            onSetReceivedQty={setReceivedQty}
            onSetItemNotes={setItemNotes}
            onSetGeneralNote={setGeneralNote}
            onSave={handleSave}
            totalOrdered={totalOrdered}
            totalReceived={totalReceived}
            progress={progress}
            isComplete={isComplete}
            generateComplementary={generateComplementary}
            onSetGenerateComplementary={setGenerateComplementary}
            checklist={checklist}
            onSetChecklist={setChecklist}
            locaisEstoque={locaisEstoque}
            produtos={produtosEstoque}
            lancarEstoque={lancarEstoque}
            onSetLancarEstoque={setLancarEstoque}
            localizacaoEstoque={localizacaoEstoque}
            onSetLocalizacaoEstoque={setLocalizacaoEstoque}
            produtoPorItem={produtoPorItem}
            onSetProdutoDoItem={(itemId, produtoId) =>
              setProdutoPorItem(prev => ({ ...prev, [itemId]: produtoId }))
            }
          />
        )}
      </div>
    
  );
}
