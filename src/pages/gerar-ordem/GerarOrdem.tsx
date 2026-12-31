import { useState, useMemo, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { logger } from '@/lib/logger';
import { 
  FileText, 
  Building2, 
  Package, 
  Calculator,
  MessageSquare,
  Mail,
  Copy,
  Check,
  ArrowLeft,
  Send,
  Printer,
  Truck,
  Percent,
  StickyNote
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { usePedidos } from "@/features/pedidos";
import { useCotacoes } from "@/features/cotacoes";
import { Loader2 } from "lucide-react";
import { buscarProdutoPorIdEstrito, camposFiscaisAusentes } from "@/hooks/useCatalogoPim";

import { getTipoLabel, buildWhatsAppMessage, buildEmailMessage, formatarEnderecoEntrega, descontoSuperaSubtotal, pedidoSemSolicitacao, ocsQueImpedemNovaOrdem, resolverCotacaoVencedora } from './gerarOrdemHelpers';
import { formatCurrency } from "@/lib/utils";
import { buildZappConversaUrl } from "@/lib/zappWeb";
import { formatDateBR } from "@/lib/dateUtils";
import { generateOrderPDF } from "@/lib/pdfGenerator";
import { LegacyFornecedor } from "@/types/legacyTypes";
import { useAuth } from "@/features/auth";
import { quantidadeAComprarNaTela } from "@/lib/solicitacoesHelpers";
import { avisoDeHomologacao } from "@/pages/qualificacao/homologacao";

const GerarOrdem = () => {
  const { user, tenantId, selectedEmpresaId } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const solicitacaoId = searchParams.get("solicitacao");
  const cotacaoId = searchParams.get("cotacao");

  const [copiado, setCopiado] = useState<string | null>(null);
  const [mensagemWhatsApp, setMensagemWhatsApp] = useState("");
  const [mensagemEmail, setMensagemEmail] = useState("");
  const [assuntoEmail, setAssuntoEmail] = useState("");
  const [frete, setFrete] = useState(0);
  const [desconto, setDesconto] = useState(0);
  const [observacoes, setObservacoes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { createPedido } = usePedidos();
  const { cotacoes } = useCotacoes({ solicitacao_id: solicitacaoId || undefined });

  /**
   * QA J4-15 / J4-16 / J4-23: nada impedia DUAS ordens de compra para a mesma
   * solicitacao. O `isSubmitting` cobre o duplo clique, mas nao cobre duas abas,
   * nem reabrir /gerar-ordem?solicitacao=<id> depois da OC pronta -- e cada OC
   * nova consome o orcamento outra vez (trg_pedido_budget_sync).
   *
   * Indice unico em `pedidos.solicitacao_id` NAO serve: o pedido complementar do
   * recebimento parcial reusa a mesma solicitacao de proposito
   * (src/pages/recebimento/pedidoComplementar.ts:70), e producao ja tem 34
   * pedidos para 8 solicitacoes distintas -- o indice nem poderia ser criado.
   * Por isso a trava e aqui, no caminho que emite a OC.
   *
   * 'cancelado' nao conta: OC cancelada nao bloqueia emitir outra.
   */
  const { data: ocsExistentes = [] } = useQuery({
    queryKey: ['gerar-ordem-ocs-existentes', solicitacaoId],
    queryFn: async () => {
      if (!solicitacaoId) return [];
      const { data, error } = await supabase
        .from('pedidos')
        .select('id, numero, status, created_at')
        .eq('solicitacao_id', solicitacaoId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return ocsQueImpedemNovaOrdem(data ?? []);
    },
    enabled: !!solicitacaoId,
    staleTime: 0,
  });
  const jaTemOC = ocsExistentes.length > 0;

  // Fetch solicitacao from Supabase
  const { data: solicitacaoData } = useQuery({
    queryKey: ['gerar-ordem-solicitacao', solicitacaoId],
    queryFn: async () => {
      if (!solicitacaoId) return null;
      const { data, error } = await supabase
        .from('solicitacoes')
        .select('*')
        .eq('id', solicitacaoId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!solicitacaoId,
  });

  // Etapa QA 227: o e-mail ao fornecedor imprimia o placeholder "[Endereco da
  // empresa]". O endereco real vem de `tenants.endereco_fiscal` da empresa em
  // foco no seletor do header; empresa sem endereco cadastrado omite o bloco.
  const empresaId = selectedEmpresaId ?? tenantId ?? null;
  const { data: empresaEntrega } = useQuery({
    queryKey: ['gerar-ordem-empresa', empresaId],
    queryFn: async () => {
      if (!empresaId) return null;
      const { data, error } = await supabase
        .from('tenants')
        .select('name, nome_fantasia, razao_social, endereco_fiscal')
        .eq('id', empresaId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!empresaId,
    staleTime: 300_000,
  });

  const pimProductId = (solicitacaoData as { pim_product_id?: string | null } | null)?.pim_product_id ?? null;
  const pimVariantId = (solicitacaoData as { pim_variant_id?: string | null } | null)?.pim_variant_id ?? null;

  const {
    data: pimProduto,
    isLoading: pimCarregando,
    isError: pimErro,
    error: pimErroDetalhe,
  } = useQuery({
    queryKey: ['gerar-ordem-pim-produto', pimProductId, pimVariantId],
    // Etapa 169: antes usava buscarProdutoPorId, que devolve null quando a bridge
    // falha. A tela lia isso como "produto sem NCM/IPI" e gravava a OC em branco.
    // A variante entra na consulta porque o codigo no fornecedor e por variante:
    // sem ela o documento congelava a referencia de outra cor/tamanho.
    queryFn: () => buscarProdutoPorIdEstrito(pimProductId as string, pimVariantId),
    enabled: !!pimProductId,
    retry: false,
  });

  // Achar o produto nao prova que ele tem dado fiscal: a tela tratava qualquer
  // produto encontrado como congelavel e emitia a OC com `ncm`/`ipi_rate` nulos
  // em silencio. O congelamento e exigencia fiscal, entao falta de campo bloqueia.
  const fiscalAusente = pimProduto ? camposFiscaisAusentes(pimProduto) : [];
  const pimBloqueia =
    !!pimProductId && (pimCarregando || pimErro || !pimProduto || fiscalAusente.length > 0);
  const avisoCatalogo = !pimProductId
    ? null
    : pimCarregando
      ? 'Consultando o catalogo PIM para travar NCM, IPI e codigo do fornecedor...'
      : pimErro
        ? `Catalogo PIM indisponivel: ${pimErroDetalhe instanceof Error ? pimErroDetalhe.message : String(pimErroDetalhe)}. A ordem de compra fica bloqueada para nao gravar NCM, IPI e codigo do fornecedor em branco.`
        : !pimProduto
          ? `O produto ${pimProductId} nao foi encontrado no catalogo PIM. Sem NCM, IPI e codigo do fornecedor a ordem nao e emitida.`
          : fiscalAusente.length > 0
            ? `O catalogo PIM nao tem ${fiscalAusente.join(', ')} para este produto. O congelamento fiscal da ordem de compra ficaria incompleto, por isso a ordem nao e emitida. Complete o cadastro no Promo Gifts V4 e recarregue.`
            : null;

  // Fetch fornecedores
  const { data: fornecedoresData = [] } = useQuery({
    queryKey: ['gerar-ordem-fornecedores'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, cnpj, email, telefone, tipo')
       .eq('status', 'ativo');
      if (error) throw error;
      return data || [];
    },
    staleTime: 60_000,
  });

  // Cotacao alvo: preco de origem da OC. Sem ela nao ha valor real para gravar.
  // J4-24: quem define fornecedor, preco, frete e o cotacao_id gravado e' a
  // cotacao vencedora. O `?cotacao=` da URL nao escolhe mais nada; quando
  // aponta para outra cotacao, a tela avisa que foi ignorado.
    const { cotacao: selectedCotacao, divergente: cotacaoUrlDivergente } =
      resolverCotacaoVencedora(cotacoes, cotacaoId);

    const quantidadeCotacao = Number(selectedCotacao?.quantidade ?? 0) || Number(solicitacaoData?.quantidade ?? 0);
    // A ordem de compra sai com a quantidade A COMPRAR (vendida + sobra de
    // perdas: 2% ou 3% em vidro/porcelana, MANUAL P21/P22). O banco calcula em
    // `solicitacoes.quantidade_compra`; sem ela (linha antiga), a mesma conta
    // feita aqui. A quantidade vendida continua na solicitacao, para conferir.
    // `quantidade_compra` e `grupo_material` nascem na migration
    // 20261221130000 e ainda nao aparecem no tipo gerado do select.
    const dadosCompra = solicitacaoData as
      | { quantidade_compra?: number | null; grupo_material?: string | null }
      | null;
    const quantidadeCompra = Number(dadosCompra?.quantidade_compra ?? 0)
      || quantidadeAComprarNaTela(
        Number(solicitacaoData?.quantidade ?? 0) || quantidadeCotacao,
        dadosCompra?.grupo_material ?? null,
      );
    // D08 = bloquear: o preco da OC so pode vir da cotacao vencedora. O valor
    // estimado da solicitacao e' chute do solicitante; usa-lo aqui emitia OC
    // com preco "estimado" no lugar do preco fechado com o fornecedor.
    const valorUnitario = Number(selectedCotacao?.valor_unitario ?? 0);

    // Create a unified data shape
  const solicitacao = {
    id: solicitacaoData?.id || 'N/A',
    produto: solicitacaoData?.descricao || 'Produto',
      quantidade: quantidadeCotacao,
      quantidadeReal: quantidadeCompra,
    tipo: 'produto',
    empresa: 'Promo Supply',
    vendedor: '',
    prazoEntrega: solicitacaoData?.data_necessidade || new Date().toISOString(),
      valorUnitario,
    fornecedorSelecionado: '',
  };

  const fornecedor = useMemo(() => {
    if (selectedCotacao?.fornecedor_id) {
      const found = fornecedoresData.find(f => f.id === selectedCotacao.fornecedor_id);
      if (found) return found;
    }
    // Sem cotacao selecionada nao ha fornecedor definido. Cair no primeiro
    // fornecedor ativo gerava OC para o fornecedor errado, sem aviso.
    return {
      id: '',
      razao_social: 'Selecione um fornecedor',
      nome_fantasia: 'N/A',
      cnpj: 'N/A',
      email: 'N/A',
      telefone: 'N/A',
      tipo: 'N/A',
    };
  }, [selectedCotacao, fornecedoresData]);

  // RB-020: homologacao do fornecedor da OC. So avisa, nao bloqueia; a leitura e
  // liberada a quem compra pela policy `fornecedor_homologacao_leitura`.
  // `isPending` (e nao `isLoading`): sem conexao a leitura fica pausada, sem
  // dado e sem erro. Sem `placeholderData`, para um fornecedor nao herdar a
  // homologacao do anterior.
  const {
    data: homologacao,
    isPending: homologacaoCarregando,
    isError: homologacaoErro,
  } = useQuery({
    queryKey: ['gerar-ordem-homologacao', fornecedor.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedor_homologacao')
        .select('desfecho, provisorio_limite, provisorio_expira_em')
        .eq('fornecedor_id', fornecedor.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!fornecedor.id,
    staleTime: 0,
    placeholderData: undefined,
  });

  // O numero da OC e gerado por trigger no insert; so existe depois de gravar.
  const [ordemNumero, setOrdemNumero] = useState<string | null>(null);
  // Mensagem e PDF sao gerados depois do insert; antes disso nao ha numero de OC.
  const numeroParaMensagem = ordemNumero ?? 'Ordem ainda nao emitida';

  // Calculos financeiros — frete e desconto vem da cotacao vencedora; o `|| 12`
    // era placeholder de maquete e o frete fixo de 150 inventava valor na OC.
    const subtotal = solicitacao.valorUnitario * solicitacao.quantidadeReal;
  const total = subtotal + frete - desconto;
  // QA J12/J4-13: o input de desconto nao tinha teto (`min={0}` e so dica do
  // navegador, e nao vale para valor digitado ou colado). Com desconto acima do
  // subtotal o total virava NEGATIVO e a ordem era emitida assim, gravando
  // `valor_total` negativo em `pedidos`. O cenario de QA pede "bloqueio:
  // desconto nao pode superar o subtotal".
  const descontoInvalido = descontoSuperaSubtotal(desconto, subtotal);

  // Falha de leitura nao e "sem homologacao": a tela diz que nao conseguiu conferir.
  const avisoHomologacao = !fornecedor.id
    ? null
    : homologacaoCarregando
      ? 'Conferindo a homologação do fornecedor...'
      : homologacaoErro
        ? 'Não foi possível conferir a homologação do fornecedor. Confira em Qualificação antes de emitir.'
        : avisoDeHomologacao(homologacao ?? null, total);

    useEffect(() => {
      if (!selectedCotacao) return;
      setFrete(Number(selectedCotacao.valor_frete ?? 0));
      const bruto = Number(selectedCotacao.valor_unitario ?? 0) * quantidadeCotacao;
      const pct = Number(selectedCotacao.desconto_percentual ?? 0);
      setDesconto(pct > 0 ? Number(((bruto * pct) / 100).toFixed(2)) : 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCotacao?.id, selectedCotacao?.valor_frete, selectedCotacao?.desconto_percentual, selectedCotacao?.valor_unitario, quantidadeCotacao]);

  // QA J4-12: a condicao de pagamento dos documentos que vao ao fornecedor vem da
  // cotacao escolhida, nao de um literal. J4-24 (residuo): a escolha e' a mesma da
  // OC -- a vencedora --, e nao `?cotacao=` da URL, como ainda acontecia aqui
  // enquanto o pedido gravado (linha 386) ja usava a vencedora.
  const condicaoPagamentoDaCotacao = selectedCotacao?.condicao_pagamento ?? null;

  const gerarMensagemWhatsApp = () => {
    setMensagemWhatsApp(buildWhatsAppMessage(
      { nome_fantasia: fornecedor.nome_fantasia || '', razao_social: fornecedor.razao_social },
      solicitacao, numeroParaMensagem, total, frete, desconto, observacoes,
      condicaoPagamentoDaCotacao,
    ));
  };

  const gerarMensagemEmail = () => {
    const { assunto, corpo } = buildEmailMessage(
      solicitacao, numeroParaMensagem, subtotal, total, frete, desconto, observacoes,
      {
        empresa:
          empresaEntrega?.nome_fantasia ||
          empresaEntrega?.razao_social ||
          empresaEntrega?.name ||
          null,
        endereco: formatarEnderecoEntrega(empresaEntrega?.endereco_fiscal),
      },
      condicaoPagamentoDaCotacao,
    );
    setAssuntoEmail(assunto);
    setMensagemEmail(corpo);
  };

  const copiarMensagem = (tipo: string, texto: string) => {
    navigator.clipboard.writeText(texto);
    setCopiado(tipo);
    toast({
      title: "Copiado!",
      description: "Mensagem copiada para a área de transferência",
    });
    setTimeout(() => setCopiado(null), 2000);
  };

  const abrirWhatsApp = () => {
    const url = buildZappConversaUrl(fornecedor.telefone, {
      ref: solicitacaoData?.id ?? undefined,
      texto: mensagemWhatsApp,
    });

    if (!url) {
      toast({
        title: "Fornecedor sem telefone válido",
        description: "Cadastre o telefone do fornecedor para abrir a conversa no Zapp.",
        variant: "destructive",
      });
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const abrirEmail = () => {
    const url = `mailto:${fornecedor.email}?subject=${encodeURIComponent(assuntoEmail)}&body=${encodeURIComponent(mensagemEmail)}`;
    window.open(url, "_blank");
  };

  const finalizarOrdem = async () => {
    // Mural 9997: `pedidos.solicitacao_id` e NOT NULL. Sem `?solicitacao=` o insert
    // ia com nulo e o banco recusava depois da ordem toda preenchida.
    if (pedidoSemSolicitacao(solicitacaoId)) {
      toast({
        title: "Ordem sem solicitacao",
        description: "Abra a ordem a partir de uma solicitacao aprovada: todo pedido precisa da solicitacao de origem.",
        variant: "destructive"
      });
      return;
    }

    if (!solicitacaoData || !fornecedor.id) {
      toast({
        title: "Erro",
        description: "Dados insuficientes para gerar a ordem.",
        variant: "destructive"
      });
      return;
    }

    // A OC so nasce de solicitacao aprovada: para pendente/em_cotacao/rejeitada o UPDATE de
    // status e recusado pelo banco, e a OC ficava gravada sem nenhuma aprovacao vigente.
    if (solicitacaoData.status !== 'aprovada') {
      toast({
        title: "Erro",
        description: `A solicitação está em "${solicitacaoData.status}" e só gera ordem de compra quando estiver aprovada.`,
        variant: "destructive"
      });
      return;
    }

        // Sem cotacao nao existe preco negociado: gerar a OC com valor estimado (ou
        // com um padrao) gravaria valor errado no pedido e no financeiro.
        if (!selectedCotacao || !(solicitacao.valorUnitario > 0) || !(solicitacao.quantidadeReal > 0)) {
          toast({
            title: "Erro",
            description: "Selecione a cotação vencedora: a ordem de compra é emitida com o preço dela.",
            variant: "destructive"
          });
          return;
        }

    if (jaTemOC) {
      const lista = ocsExistentes.map((p) => p.numero).join(', ');
      toast({
        title: ocsExistentes.length > 1 ? "Esta solicitação já tem ordens de compra" : "Esta solicitação já tem ordem de compra",
        description: `${lista} — emitir outra consumiria o orçamento de novo. Para comprar o saldo de um recebimento parcial, use o pedido complementar na tela de Recebimento.`,
        variant: "destructive"
      });
      return;
    }

    // Etapa 169: sem NCM/IPI/codigo do fornecedor a OC nasce incompleta e ainda
    // exibia "Ordem Gerada!". Bloqueia quando o PIM falhou ou nao tem o produto.
    if (pimBloqueia) {
      toast({
        title: "Catalogo PIM indisponivel",
        description: avisoCatalogo ?? "Nao foi possivel congelar NCM, IPI e codigo do fornecedor.",
        variant: "destructive"
      });
      return;
    }

    if (descontoInvalido) {
      toast({
        title: "Desconto maior que o subtotal",
        description: `O desconto (${formatCurrency(desconto)}) nao pode superar o subtotal (${formatCurrency(subtotal)}). Corrija o valor antes de emitir a ordem.`,
        variant: "destructive"
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const pedido = await createPedido({
        solicitacao_id: solicitacaoId!,
        cotacao_id: selectedCotacao?.id || undefined,
        fornecedor_id: fornecedor.id,
        valor_total: total,
        valor_frete: frete,
        desconto: desconto,
        // QA J4-12: `createPedido` sempre aceitou `condicao_pagamento`
        // (usePedidos.ts:65,104,191) e esta tela nunca passava: a OC nascia com
        // NULL e o modal de previa exibia 'N/A'.
        condicao_pagamento: selectedCotacao?.condicao_pagamento ?? undefined,
        observacoes: observacoes,
        // RB-021: empresa compradora da OC e' a empresa em foco no seletor do
        // topo (mesma que define o endereco de entrega acima) -- sem isso a OC
        // sempre gravava o organizationId (grupo) em pedidos.tenant_id, ignorando
        // a empresa escolhida por quem tem mais de uma no grupo.
        tenant_id: empresaId ?? undefined,
        itens: [{
          descricao: solicitacaoData.titulo || 'Produto',
          quantidade: solicitacao.quantidadeReal || 1,
          unidade: solicitacaoData.unidade || 'un',
          valor_unitario: solicitacao.valorUnitario,
          pim_product_id: pimProductId ?? undefined,
          pim_variant_id: pimVariantId ?? undefined,
          codigo_fornecedor: pimProduto?.supplier_reference ?? undefined,
          ncm: pimProduto?.ncm_code ?? undefined,
          ipi_rate: pimProduto?.ipi_rate ?? undefined,
        }]
      });

      if (pedido) {
        // Se houver solicitação, atualiza status
        if (solicitacaoId) {
          const { error: statusError } = await supabase
            .from('solicitacoes')
            .update({ status: 'em_andamento' })
            .eq('id', solicitacaoId);
          // A OC ja esta gravada: se a promocao da solicitacao falhar, o operador precisa
          // saber disso em vez de ver "Ordem Gerada!" com a solicitacao parada no status anterior.
          if (statusError) {
            toast({
              title: "Ordem salva, mas a solicitação não foi atualizada",
              description: statusError.message,
              variant: "destructive"
            });
          }
        }

        toast({
          title: "Ordem Gerada!",
          description: `A ordem ${pedido.numero} foi gerada e persistida no banco de dados.`,
        });
        setOrdemNumero(String(pedido.numero));
        navigate("/acompanhamento");
      }
    } catch (error) {
      logger.error('Unexpected error', { error });
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewPDF = () => {
    const doc = generateOrderPDF({
      numero: numeroParaMensagem,
      data: new Date().toLocaleDateString('pt-BR'),
      fornecedor: fornecedor as Partial<LegacyFornecedor>,
      solicitante: { email: user?.email },
      itens: [{
        descricao: solicitacao.produto,
        quantidade: solicitacao.quantidadeReal,
        valor_unitario: solicitacao.valorUnitario,
      }],
      subtotal,
      frete,
      desconto,
      total,
      observacoes
    });
    window.open(doc.output('bloburl'), '_blank');
  };

  return (
    
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <FileText className="w-6 h-6 text-primary" />
              Gerar Ordem de Compra
            </h1>
            <p className="text-sm text-muted-foreground">
              Solicitação #{solicitacao.id} • {solicitacao.produto}
            </p>
          </div>
          <Badge className="text-lg px-4 py-1 bg-primary/10 text-primary border-primary/20">
            {ordemNumero ?? "Ordem ainda n\u00e3o emitida"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Coluna Principal */}
          <div className="lg:col-span-2 space-y-6">
            {/* Dados do Pedido */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Package className="w-5 h-5 text-primary" />
                Dados do Pedido
              </h2>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Produto</p>
                  <p className="font-medium text-foreground">{solicitacao.produto}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Quantidade</p>
                  <p className="font-medium text-foreground">
                    {solicitacao.quantidade} un
                    <span className="text-xs text-muted-foreground ml-1">(comprar {solicitacao.quantidadeReal} un)</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Tipo</p>
                  <Badge variant="outline">{getTipoLabel(solicitacao.tipo)}</Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Empresa Cliente</p>
                  <p className="font-medium text-foreground">{solicitacao.empresa}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Vendedor</p>
                  <p className="font-medium text-foreground">{solicitacao.vendedor}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Prazo de Entrega</p>
                  <p className="font-medium text-foreground">
                    {formatDateBR(solicitacao.prazoEntrega)}
                  </p>
                </div>
              </div>
            </Card>

            {/* Fornecedor */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-primary" />
                Fornecedor Selecionado
              </h2>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Razão Social</p>
                  <p className="font-medium text-foreground">{fornecedor.razao_social}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Nome Fantasia</p>
                  <p className="font-medium text-foreground">{fornecedor.nome_fantasia}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">CNPJ</p>
                  <p className="font-medium text-foreground">{fornecedor.cnpj}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium text-foreground">{fornecedor.email}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">WhatsApp</p>
                  <p className="font-medium text-foreground">{fornecedor.telefone}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Tipo</p>
                  <Badge variant="outline">{fornecedor.tipo}</Badge>
                </div>
              </div>
            </Card>

            {/* Observações */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <StickyNote className="w-5 h-5 text-primary" />
                Observações
              </h2>
              <Textarea
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Adicione observações ou instruções especiais para o pedido..."
                className="min-h-[100px]"
              />
            </Card>

            {/* Mensagens */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                Mensagem para Fornecedor
              </h2>

              <Tabs defaultValue="whatsapp" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="whatsapp" className="gap-2">
                    <MessageSquare className="w-4 h-4" />
                    WhatsApp
                  </TabsTrigger>
                  <TabsTrigger value="email" className="gap-2">
                    <Mail className="w-4 h-4" />
                    E-mail
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="whatsapp" className="space-y-4 mt-4">
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      onClick={gerarMensagemWhatsApp}
                      className="flex-1"
                    >
                      Gerar Mensagem Automática
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => copiarMensagem("whatsapp", mensagemWhatsApp)}
                      disabled={!mensagemWhatsApp}
                    >
                      {copiado === "whatsapp" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                  <Textarea
                    value={mensagemWhatsApp}
                    onChange={(e) => setMensagemWhatsApp(e.target.value)}
                    placeholder="Clique em 'Gerar Mensagem Automática' ou digite sua mensagem..."
                    className="min-h-[200px] font-mono text-sm"
                  />
                  <Button 
                    onClick={abrirWhatsApp} 
                    disabled={!mensagemWhatsApp}
                    className="w-full gap-2 bg-success hover:bg-green-700"
                  >
                    <Send className="w-4 h-4" />
                    Enviar via WhatsApp
                  </Button>
                </TabsContent>

                <TabsContent value="email" className="space-y-4 mt-4">
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      onClick={gerarMensagemEmail}
                      className="flex-1"
                    >
                      Gerar Mensagem Automática
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => copiarMensagem("email", mensagemEmail)}
                      disabled={!mensagemEmail}
                    >
                      {copiado === "email" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                  <div>
                    <Label htmlFor="campo-gerarordem-assunto" className="text-xs text-muted-foreground">Assunto</Label>
                    <Input id="campo-gerarordem-assunto"
                      value={assuntoEmail}
                      onChange={(e) => setAssuntoEmail(e.target.value)}
                      placeholder="Assunto do e-mail..."
                    />
                  </div>
                  <Textarea
                    value={mensagemEmail}
                    onChange={(e) => setMensagemEmail(e.target.value)}
                    placeholder="Clique em 'Gerar Mensagem Automática' ou digite sua mensagem..."
                    className="min-h-[200px] font-mono text-sm"
                  />
                  <Button 
                    onClick={abrirEmail} 
                    disabled={!mensagemEmail}
                    className="w-full gap-2"
                  >
                    <Mail className="w-4 h-4" />
                    Abrir no Cliente de E-mail
                  </Button>
                </TabsContent>
              </Tabs>
            </Card>
          </div>

          {/* Sidebar - Resumo Financeiro */}
          <div className="space-y-6">
            <Card className="p-6 sticky top-6">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Calculator className="w-5 h-5 text-primary" />
                Resumo Financeiro
              </h2>

              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Valor Unitário</span>
                  <span className="font-medium">{formatCurrency(solicitacao.valorUnitario)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Quantidade</span>
                  <span className="font-medium">× {solicitacao.quantidadeReal}</span>
                </div>
                <Separator />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">{formatCurrency(subtotal)}</span>
                </div>
                
                {/* Frete Editável */}
                <div className="space-y-1">
                  <Label htmlFor="campo-gerarordem-item" className="text-xs text-muted-foreground flex items-center gap-1">
                    <Truck className="w-3 h-3" />
                    Frete
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                    <Input id="campo-gerarordem-item"
                      type="number"
                      value={frete}
                      onChange={(e) => setFrete(Number(e.target.value) || 0)}
                      className="pl-10 h-9 text-sm"
                      min={0}
                      step={0.01}
                    />
                  </div>
                </div>

                {/* Desconto Editável */}
                <div className="space-y-1">
                  <Label htmlFor="campo-gerarordem-item" className="text-xs text-muted-foreground flex items-center gap-1">
                    <Percent className="w-3 h-3" />
                    Desconto
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                    <Input id="campo-gerarordem-item"
                      type="number"
                      value={desconto}
                      onChange={(e) => setDesconto(Number(e.target.value) || 0)}
                      className="pl-10 h-9 text-sm"
                      min={0}
                      max={subtotal}
                      step={0.01}
                      aria-invalid={descontoInvalido}
                      aria-describedby={descontoInvalido ? "desconto-erro" : undefined}
                    />
                  </div>
                  {descontoInvalido && (
                    <p id="desconto-erro" role="alert" className="text-xs text-destructive">
                      O desconto nao pode superar o subtotal ({formatCurrency(subtotal)}).
                    </p>
                  )}
                </div>

                <Separator />
                <div className="flex justify-between">
                  <span className="font-semibold text-foreground">TOTAL</span>
                  <span className="text-xl font-bold text-primary">
                    {formatCurrency(total)}
                  </span>
                </div>
              </div>

              <Separator className="my-4" />

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Condição</span>
                  <span className="font-medium">{condicaoPagamentoDaCotacao || "Sem condicao na cotacao"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Prazo Entrega</span>
                  <span className="font-medium">{formatDateBR(solicitacao.prazoEntrega)}</span>
                </div>
              </div>

              <Separator className="my-4" />

              <div className="space-y-3">
                {cotacaoUrlDivergente && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    O link aberto aponta para outra cotacao (?cotacao=) e ela foi ignorada: a ordem de
                    compra sai com o fornecedor e o preco da cotacao marcada como vencedora.
                  </div>
                )}
                {jaTemOC && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    {ocsExistentes.length > 1
                      ? `Esta solicitação já tem ${ocsExistentes.length} ordens de compra: `
                      : 'Esta solicitação já tem ordem de compra: '}
                    <span className="font-mono font-medium">
                      {ocsExistentes.map((p) => p.numero).join(', ')}
                    </span>
                    . Emitir outra consumiria o orçamento de novo. Para comprar o saldo de um
                    recebimento parcial, use o pedido complementar na tela de Recebimento.
                  </div>
                )}
                {avisoHomologacao && (
                  <div
                    role="status"
                    data-testid="gerar-ordem-aviso-homologacao"
                    className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-foreground"
                  >
                    {avisoHomologacao}
                  </div>
                )}
                {avisoCatalogo && (
                  <div
                    role={pimBloqueia ? "alert" : "status"}
                    className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    {avisoCatalogo}
                  </div>
                )}
                <Button 
                  onClick={finalizarOrdem} 
                  className="w-full gap-2 gradient-primary h-12 text-lg"
                  disabled={isSubmitting || !fornecedor.id || !selectedCotacao || !(solicitacao.valorUnitario > 0) || solicitacaoData?.status !== 'aprovada' || pimBloqueia || descontoInvalido || jaTemOC}
                                    title={pimBloqueia
                                      ? 'Catalogo PIM indisponivel ou produto sem vinculo: sem NCM, IPI e codigo do fornecedor a OC nao e emitida'
                                      : solicitacaoData && solicitacaoData.status !== 'aprovada'
                                      ? 'A solicitacao precisa estar aprovada para gerar a ordem de compra'
                                      : pedidoSemSolicitacao(solicitacaoId)
                                        ? 'Abra a ordem a partir de uma solicitacao aprovada (solicitacao de origem): todo pedido precisa dela'
                                      : !fornecedor.id || !selectedCotacao || !(solicitacao.valorUnitario > 0)
                                        ? 'Selecione uma cotacao com fornecedor e preco definidos para gerar a OC'
                                        : undefined}
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> Gerando Ordem...</>
                  ) : (
                    <><Check className="w-5 h-5" /> Finalizar e Salvar OC</>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={previewPDF}
                  className="w-full gap-2 text-muted-foreground"
                >
                  <Printer className="w-4 h-4" />
                  Visualizar PDF
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    
  );
};

export default GerarOrdem;
