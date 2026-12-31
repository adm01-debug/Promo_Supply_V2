import { useState } from "react";
import { ModuleErrorBoundary } from "@/features/layout/components/ModuleErrorBoundary";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText, Upload, CheckCircle, XCircle, Clock, Search, AlertTriangle, FileCheck, BrainCircuit, Loader2, ExternalLink, ClipboardCheck, ShieldCheck } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "@/lib/feedbackToast";
import { useAuth } from "@/features/auth";
import { formatCurrency, formatDate } from '@/lib/utils';
import { logger } from "@/lib/logger";
import { conciliarNotaComPedido, resolverFornecedorPorCnpj } from "./conciliacaoFiscal";
import { salvarDocumentoFiscal } from "./persistenciaFiscal";
import { lerNotaFiscalXml } from "./leituraXmlFiscal";
import { montarChaveNotaFiscal } from "@/features/documentos/nomeArquivoFiscal";
import { mensagemArquivoGrande } from "./limiteArquivoFiscal";
import { RevisaoDocumentoFiscalDialog } from "./RevisaoDocumentoFiscalDialog";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import { motivoChaveNaoManifestavel } from "./chaveNfe";
import { mensagemDeErroDaEdge } from "@/lib/invokeEdge";

type FiscalDocumentInsert = Database["public"]["Tables"]["fiscal_documents"]["Insert"];

interface ExtractedInvoiceData {
  numero_nf: string | null;
  chave_acesso?: string | null;
  data_emissao?: string | null;
  valor_total: number | null;
  valor_produtos?: number | null;
  valor_frete?: number | null;
  fonte?: "ia" | "indisponivel" | "simulacao" | null;
  campos_ausentes?: string[];
  requer_revisao?: boolean;
}

const LEGACY_TENANT_ID = "00000000-0000-0000-0000-000000000000";

const DocumentosFiscais = () => {
  const [search, setSearch] = useState("");
  const [emRevisao, setEmRevisao] = useState<Database["public"]["Tables"]["fiscal_documents"]["Row"] | null>(null);
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const podeManifestar = hasRole(["admin", "finance", "buyer"]);

  const { data: documents, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["fiscal-documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fiscal_documents")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const { data: pedidos } = useQuery({
    queryKey: ["pedidos-for-reconciliation"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pedidos")
        .select("id, numero, valor_total, fornecedor_id, status")
        .in("status", ["aprovado", "enviado", "em_transito", "entregue"])
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  const { data: fornecedores } = useQuery({
    queryKey: ["fornecedores-for-reconciliation"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fornecedores")
        .select("id, cnpj")
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

  const handleXmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".xml")) {
      toast.error("Apenas arquivos XML são aceitos");
      return;
    }

    const xmlGrande = mensagemArquivoGrande(file.size);
    if (xmlGrande) {
      toast.error(xmlGrande);
      e.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      // Sem numero, chave de 44 digitos e valor total nao existe NF-e: recusar e
      // melhor do que gravar um documento inventado como "validada" (QA J7-26).
      const leitura = lerNotaFiscalXml(text);
      if (!leitura.ok) {
        toast.error(leitura.motivo);
        e.target.value = "";
        return;
      }

      const nota = leitura.nota;
      const fornecedorId = resolverFornecedorPorCnpj(fornecedores, nota.cnpj_emitente);

      const { data: { user } } = await supabase.auth.getUser();
      const payload: FiscalDocumentInsert = {
        numero_nf: nota.numero_nf,
        serie: nota.serie,
        chave_acesso: nota.chave_acesso,
        data_emissao: nota.data_emissao,
        valor_total: nota.valor_total,
        valor_produtos: nota.valor_produtos,
        valor_frete: nota.valor_frete,
        valor_desconto: nota.valor_desconto,
        source_type: "xml",
        // QA J7-26: ate aqui o XML entrava como "validada" so por ter sido lido.
        // A leitura confere numero, chave de 44 digitos e valor total, mas nao o
        // emissor (CNPJ) nem o confronto com o pedido -- entao a nota entra
        // "pendente" e so vira "validada" na revisao, como a nota lida pela IA.
        status: "pendente",
        fornecedor_id: fornecedorId,
        uploaded_by: user?.id ?? null,
        tenant_id: LEGACY_TENANT_ID,
      };
      const { situacao } = await salvarDocumentoFiscal(payload, "atualizar");

      queryClient.invalidateQueries({ queryKey: ["fiscal-documents"] });
      toast.success(
        situacao === "atualizado"
          ? `NF-e ${nota.numero_nf} já estava cadastrada: os dados foram atualizados.`
          : `NF-e ${nota.numero_nf} importada. Confira os campos na revisão para validar.`,
      );
    } catch (err) {
      logger.error("fiscal_documents.xml_upload_failed", { error: err });
      toast.error("Erro ao processar XML. Verifique o formato do arquivo.");
    }

    e.target.value = "";
  };

  const [isProcessingPdf, setIsProcessingPdf] = useState(false);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.includes("pdf") && !file.type.includes("image")) {
      toast.error("Apenas arquivos PDF ou Imagem são aceitos");
      return;
    }

    const pdfGrande = mensagemArquivoGrande(file.size);
    if (pdfGrande) {
      toast.error(pdfGrande);
      e.target.value = "";
      return;
    }

    setIsProcessingPdf(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) throw new Error("Sessao expirada: entre novamente para enviar a nota.");
      // A chave precisa casar com a allowlist da edge `process-invoice-idp`
      // (uploads/<user>/<arquivo>, sem acento, espaco ou percent).
      const filePath = montarChaveNotaFiscal(user.id, file.name);

      const { error: uploadError } = await supabase.storage
        .from("fiscal-documents")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Call AI extraction function
      const { data: extractedData, error: extractionError } = await supabase.functions.invoke<ExtractedInvoiceData>('process-invoice-idp', {
        body: { filePath }
      });

      if (extractionError) throw extractionError;
      if (!extractedData) throw new Error("IA não retornou dados extraídos");

      if (extractedData.fonte === "indisponivel" || !extractedData.numero_nf || extractedData.valor_total === null) {
        throw new Error(
          "Não foi possível ler os campos obrigatórios (número e valor total) da nota. " +
          "Tente um arquivo mais legível ou importe o XML.",
        );
      }

      const camposAusentes = extractedData.campos_ausentes ?? [];

      const payload: FiscalDocumentInsert = {
        numero_nf: extractedData.numero_nf,
        chave_acesso: extractedData.chave_acesso ?? null,
        data_emissao: extractedData.data_emissao ?? null,
        valor_total: extractedData.valor_total,
        valor_produtos: extractedData.valor_produtos ?? null,
        valor_frete: extractedData.valor_frete ?? null,
        source_type: 'pdf',
        file_path: filePath,
        // Extração por IA não valida nada: fica pendente até alguém revisar.
        status: "pendente",
        uploaded_by: user?.id ?? null,
        tenant_id: LEGACY_TENANT_ID,
      };
      // Reimportar o mesmo PDF nao pode duplicar a nota nem rebaixar um documento
      // que alguem ja revisou: quando a nota existe, nada e gravado.
      const { situacao } = await salvarDocumentoFiscal(payload, "ignorar");

      queryClient.invalidateQueries({ queryKey: ["fiscal-documents"] });
      if (situacao === "ignorado") {
        toast.info(`A nota ${extractedData.numero_nf} já está cadastrada: nada foi duplicado.`);
      } else {
        toast.success(
          camposAusentes.length > 0
            ? `Nota ${extractedData.numero_nf} importada como pendente. Campos não lidos: ${camposAusentes.join(", ")}.`
            : `Nota ${extractedData.numero_nf} importada como pendente de revisão.`,
        );
      }
    } catch (err: unknown) {
      logger.error("fiscal_documents.pdf_upload_failed", { error: err });
      const message = err instanceof Error ? err.message : "Erro desconhecido";
      toast.error("Erro ao processar com IA: " + message);
    } finally {
      setIsProcessingPdf(false);
    }

    e.target.value = "";
  };

  const reconcileMutation = useMutation({
    mutationFn: async (docId: string) => {
      const doc = documents?.find(d => d.id === docId);
      if (!doc) throw new Error("Documento não encontrado");

      const resultado = conciliarNotaComPedido(doc, pedidos);

      const { error } = await supabase
        .from("fiscal_documents")
        .update({
          pedido_id: resultado.pedido?.id ?? null,
          reconciliation_status: resultado.status,
          reconciliation_notes: resultado.motivo,
        })
        .eq("id", docId);

      if (error) throw error;
      return resultado;
    },
    onSuccess: (resultado) => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-documents"] });
      if (resultado.status === "matched") {
        toast.success(`NF conciliada com o pedido ${resultado.pedido?.numero}!`);
        return;
      }
      if (resultado.motivoCodigo === "ambiguo") {
        toast.warning("Mais de um pedido do mesmo fornecedor com este valor: escolha manual necessaria.");
        return;
      }
      if (resultado.motivoCodigo === "fornecedor-desconhecido") {
        toast.warning("Fornecedor da nota nao identificado: importe o XML ou vincule manualmente.");
        return;
      }
      toast.error(resultado.motivo);
    },
    onError: () => toast.error("Erro na conciliação"),
  });

  // Manifestacao nao tem coluna em fiscal_documents: vale o que a edge gravou em
  // fiscal_events. `ultimaFalha` muda a chave de idempotencia so depois de falha.
  const idsDocumentos = documents?.map((d) => d.id) ?? [];
  const { data: manifestacoes } = useQuery({
    queryKey: ["fiscal-manifestacoes", idsDocumentos],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("fiscal_events")
        .select("id, document_id, status")
        .eq("action", "manifest")
        .in("document_id", idsDocumentos)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      const porDocumento = new Map<string, { enviada: boolean; ultimaFalha?: string }>();
      for (const evento of data) {
        if (!evento.document_id) continue;
        const atual = porDocumento.get(evento.document_id) ?? { enviada: false };
        if (evento.status === "sent") atual.enviada = true;
        if (evento.status === "failed") atual.ultimaFalha ??= evento.id;
        porDocumento.set(evento.document_id, atual);
      }
      return porDocumento;
    },
    enabled: podeManifestar && idsDocumentos.length > 0,
  });

  const manifestarMutation = useMutation({
    mutationFn: async (doc: Database["public"]["Tables"]["fiscal_documents"]["Row"]) => {
      if (!doc.chave_acesso) throw new Error("Nota sem chave de acesso: não dá para manifestar.");
      const { data, error } = await supabase.functions.invoke("fiscal-orchestrator", {
        // A edge guarda tambem a resposta de um envio que falhou: a chave muda
        // depois de cada falha (reenvia) e se repete apos sucesso (nao duplica).
        headers: { "x-idempotency-key": `manifest-${doc.id}-${manifestacoes?.get(doc.id)?.ultimaFalha ?? "0"}` },
        body: {
          action: "manifest",
          type: "NFE",
          document_id: doc.id,
          payload: { chave_acesso: doc.chave_acesso, evento: "ciencia" },
        },
      });
      // Em recusa (422/403) o motivo so existe no corpo da resposta, nao em `error.message`.
      if (error) throw new Error(await mensagemDeErroDaEdge(error));
      return data as { success?: boolean; message?: string };
    },
    onSuccess: async (data) => {
      if (data?.success) {
        toast.success("Ciência da operação enviada à SEFAZ.");
      } else {
        toast.warning(data?.message || "Manifestação registrada como pendente: sem confirmação da SEFAZ.");
      }
      // Aguardado: o botao so reabre com o historico ja atualizado.
      await queryClient.invalidateQueries({ queryKey: ["fiscal-manifestacoes"] });
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : "Erro desconhecido";
      toast.error("Erro ao manifestar: " + message);
    },
  });

  const abrirArquivo = async (caminho: string) => {
    try {
      const href = await resolveStoredFileUrl("fiscal-documents", caminho);
      if (!href) {
        toast.error("Arquivo não encontrado no armazenamento.");
        return;
      }
      window.open(href, "_blank", "noopener,noreferrer");
    } catch (err) {
      logger.error("fiscal_documents.abrir_arquivo_falhou", { error: err });
      toast.error("Não foi possível abrir o arquivo da nota.");
    }
  };

  const filtered = documents?.filter(d =>
    !search || d.numero_nf.toLowerCase().includes(search.toLowerCase()) ||
    d.chave_acesso?.toLowerCase().includes(search.toLowerCase())
  );

  const semDadosConfiaveis = isLoading || isError;
  // O erro do PostgREST e um objeto simples ({ message, details, hint }), nao um
  // Error: `String(error)` imprimiria "[object Object]" na tela (QA 251).
  const mensagemErro = error instanceof Error
    ? error.message
    : ((error as { message?: string } | null)?.message ?? String(error));

  const stats = {
    total: documents?.length || 0,
    matched: documents?.filter(d => d.reconciliation_status === "matched").length || 0,
    unmatched: documents?.filter(d => d.reconciliation_status === "unmatched").length || 0,
    pending: documents?.filter(d => d.reconciliation_status === "pending").length || 0,
  };

  return (
    <ModuleErrorBoundary module="relatorios">
      
      <div className="space-y-6 p-4 md:p-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <FileCheck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Documentos Fiscais</h1>
            <p className="text-sm text-muted-foreground">Upload de NF-e XML, conciliação e validação</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {[
            { label: "Total NF-e", value: stats.total, icon: FileText, color: "text-info" },
            { label: "Conciliadas", value: stats.matched, icon: CheckCircle, color: "text-success" },
            { label: "Divergentes", value: stats.unmatched, icon: XCircle, color: "text-destructive" },
            { label: "Pendentes", value: stats.pending, icon: Clock, color: "text-warning" },
          ].map(s => (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <s.icon className={`h-8 w-8 ${s.color}`} />
                <div>
                  <p className="text-2xl font-bold">{semDadosConfiaveis ? "—" : s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Upload NF-e</CardTitle>
                <CardDescription>Importe arquivos XML de Notas Fiscais Eletrônicas</CardDescription>
              </div>
              <div className="flex gap-2">
                <label>
                  <input type="file" accept=".xml" className="sr-only" aria-label="Importar XML" onChange={handleXmlUpload} />
                  <Button variant="outline" asChild>
                    <span className="inline-flex items-center gap-2"><Upload className="h-4 w-4" /> Importar XML</span>
                  </Button>
                </label>
                <label>
                  <input type="file" accept=".pdf,image/*" className="sr-only" aria-label="Importar PDF (IA)" onChange={handlePdfUpload} disabled={isProcessingPdf} />
                  <Button asChild className={`bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700${isProcessingPdf ? " pointer-events-none opacity-50" : ""}`}>
                    <span className="inline-flex items-center gap-2">
                      {isProcessingPdf ? (
                        <><Loader2 className="h-4 w-4 animate-spin" /> Processando...</>
                      ) : (
                        <><BrainCircuit className="h-4 w-4" /> Importar PDF (IA)</>
                      )}
                    </span>
                  </Button>
                </label>
              </div>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Documentos Importados</CardTitle>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar NF..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table aria-label="Tabela de dados">
              <TableHeader>
                <TableRow>
                  <TableHead>NF-e</TableHead>
                  <TableHead>Chave</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Conciliação</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered?.map(doc => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-mono text-sm">{doc.numero_nf}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[150px] truncate">{doc.chave_acesso || "-"}</TableCell>
                    <TableCell className="text-sm">
                      {doc.data_emissao ? formatDate(doc.data_emissao) : "-"}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(Number(doc.valor_total))}
                    </TableCell>
                    <TableCell>
                      <Badge variant={
                        doc.status === "validada" ? "default" :
                        doc.status === "rejeitada" ? "destructive" : "secondary"
                      }>{doc.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={
                        doc.reconciliation_status === "matched" ? "default" :
                        doc.reconciliation_status === "unmatched" ? "destructive" : "secondary"
                      }>
                        {doc.reconciliation_status === "matched" ? "Conciliada" :
                         doc.reconciliation_status === "unmatched" ? "Divergente" : "Pendente"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        {doc.file_path && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void abrirArquivo(doc.file_path as string)}
                          >
                            <ExternalLink className="h-4 w-4 mr-1" aria-hidden="true" />
                            Arquivo
                          </Button>
                        )}
                        {doc.status === "pendente" && (
                          <Button size="sm" onClick={() => setEmRevisao(doc)}>
                            <ClipboardCheck className="h-4 w-4 mr-1" aria-hidden="true" />
                            Revisar
                          </Button>
                        )}
                        {doc.status !== "pendente" && doc.reconciliation_status === "pending" && (
                          <Button size="sm" variant="outline" onClick={() => reconcileMutation.mutate(doc.id)}>
                            Conciliar
                          </Button>
                        )}
                        {podeManifestar && doc.chave_acesso && doc.status !== "rejeitada" && !manifestacoes?.get(doc.id)?.enviada && (
                          motivoChaveNaoManifestavel(doc.chave_acesso) ? (
                            <Badge variant="outline" title={motivoChaveNaoManifestavel(doc.chave_acesso) ?? undefined}>
                              Chave inválida
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!manifestacoes || manifestarMutation.isPending}
                              onClick={() => manifestarMutation.mutate(doc)}
                            >
                              {manifestarMutation.isPending && manifestarMutation.variables?.id === doc.id ? (
                                <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" />
                              ) : (
                                <ShieldCheck className="h-4 w-4 mr-1" aria-hidden="true" />
                              )}
                              Manifestar
                            </Button>
                          )
                        )}
                        {podeManifestar && doc.chave_acesso && manifestacoes?.get(doc.id)?.enviada && (
                          <Badge variant="secondary">Manifestada</Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      <Loader2 className="h-4 w-4 mr-2 animate-spin inline" aria-hidden="true" />
                      Carregando documentos fiscais...
                    </TableCell>
                  </TableRow>
                )}
                {isError && !isLoading && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8">
                      <div role="alert" className="flex flex-col items-center gap-2 text-center">
                        <AlertTriangle className="h-6 w-6 text-destructive" aria-hidden="true" />
                        <p className="font-medium text-destructive">Não foi possível carregar os documentos fiscais</p>
                        <p className="text-xs text-muted-foreground max-w-lg break-words">
                          {mensagemErro}
                        </p>
                        <Button size="sm" variant="outline" onClick={() => { void refetch(); }}>
                          Tentar de novo
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && !isError && (!filtered || filtered.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      Nenhum documento fiscal importado
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <RevisaoDocumentoFiscalDialog
        documento={emRevisao}
        open={!!emRevisao}
        onOpenChange={(aberto) => { if (!aberto) setEmRevisao(null); }}
      />

    </ModuleErrorBoundary>
  );
};

export default DocumentosFiscais;
