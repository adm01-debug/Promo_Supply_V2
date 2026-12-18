import { useState, useRef, useEffect, useCallback, MouseEvent } from 'react';
import { Pen, FileSignature, Check, X, Download, Send, Loader2, User, Calendar, Shield, RefreshCw, Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { getStorageTenantId } from '@/lib/storageFiles';
import { logger } from '@/lib/logger';

import {
  type SignatureRequest,
  statusConfig,
  documentTypeConfig,
} from './digital-signature/signatureHelpers';

export interface ContratoParaAssinatura {
  id: string;
  label: string;
}

const SEM_CONTRATO = '__sem_contrato__';
const PRAZO_DIAS = 7;

export function DigitalSignature({ contratos = [] }: { contratos?: ContratoParaAssinatura[] } = {}) {
  const { toast } = useToast();
  const { user, tenantId } = useAuth();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('requests');
  // Persistido em public.signature_requests (migration 20261205210000). A lista
  // comeca vazia e e carregada do banco: nada aqui e inventado.
  const [requests, setRequests] = useState<SignatureRequest[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  
  // New request form
  const [newRequest, setNewRequest] = useState({
    documentName: '',
    documentType: 'contract' as SignatureRequest['documentType'],
    signerEmail: '',
    signerName: '',
    message: '',
    contractId: '',
  });

  // Canvas drawing functions
  const startDrawing = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const draw = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = 'hsl(var(--foreground))';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      setSignatureData(canvas.toDataURL());
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureData(null);
  };

  const loadRequests = useCallback(async () => {
    if (!user) { setRequests([]); return; }
    const orgId = await getStorageTenantId(user.id, tenantId);
    if (!orgId) return;
    const { data, error } = await supabase
      .from('signature_requests')
      .select('*')
      .eq('tenant_id', orgId)
      .order('created_at', { ascending: false });
    if (error) {
      logger.error('Erro ao carregar solicitações de assinatura', { error });
      return;
    }
    setRequests((data ?? []).map((r) => ({
      id: r.id,
      documentName: r.document_name,
      documentType: r.document_type as SignatureRequest['documentType'],
      status: r.status as SignatureRequest['status'],
      requestedBy: r.signer_name ?? r.signer_email,
      requestedAt: r.created_at,
      signedAt: r.signed_at ?? undefined,
      signerName: r.signer_name ?? undefined,
      signerEmail: r.signer_email,
      expiresAt: r.expires_at,
      contractId: r.contract_id ?? undefined,
    })));
  }, [user, tenantId]);

  useEffect(() => {
    if (open) loadRequests();
  }, [open, loadRequests]);

  useEffect(() => {
    const firstPending = requests.find((r) => r.status === 'pending');
    if (firstPending && !requests.some((r) => r.id === selectedRequestId && r.status === 'pending')) {
      setSelectedRequestId(firstPending.id);
    }
  }, [requests, selectedRequestId]);

  async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const handleSendRequest = async () => {
    if (!newRequest.documentName || !newRequest.signerEmail) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Preencha o nome do documento e email do assinante.',
        variant: 'destructive',
      });
      return;
    }
    if (!user) {
      toast({ title: 'Sessão expirada', description: 'Faça login novamente.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const orgId = await getStorageTenantId(user.id, tenantId);
      if (!orgId) {
        toast({ title: 'Organização não identificada', description: 'Faça login novamente.', variant: 'destructive' });
        return;
      }
      const { error } = await supabase.from('signature_requests').insert({
        tenant_id: orgId,
        document_name: newRequest.documentName,
        document_type: newRequest.documentType,
        signer_email: newRequest.signerEmail,
        signer_name: newRequest.signerName || null,
        message: newRequest.message || null,
        requested_by: user.id,
        contract_id: newRequest.documentType === 'contract' && newRequest.contractId ? newRequest.contractId : null,
      });
      if (error) throw error;
      toast({
        title: 'Solicitação registrada',
        description: `${newRequest.documentName} aguardando assinatura de ${newRequest.signerEmail}.`,
      });
      setNewRequest({ documentName: '', documentType: 'contract', signerEmail: '', signerName: '', message: '', contractId: '' });
      await loadRequests();
      setActiveTab('requests');
    } catch (err) {
      logger.error('Erro ao criar solicitação de assinatura', { error: err });
      toast({ title: 'Erro ao registrar solicitação', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSignDocument = async (id: string) => {
    if (!id) return;
    if (!signatureData) {
      toast({
        title: 'Assinatura necessária',
        description: 'Por favor, desenhe sua assinatura no campo acima.',
        variant: 'destructive',
      });
      return;
    }
    if (!user) {
      toast({ title: 'Sessão expirada', description: 'Faça login novamente.', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      // Hash do documento (arquivo enviado ou o proprio nome quando nao houver
      // arquivo), gravado junto do desenho para provar o que foi assinado.
      const buffer = uploadedFile
        ? await uploadedFile.arrayBuffer()
        : new TextEncoder().encode(`${requests.find((r) => r.id === id)?.documentName ?? ''}`).buffer;
      const contentSha256 = await sha256Hex(buffer as ArrayBuffer);

      const { error } = await supabase.rpc('assinar_documento', {
        p_request_id: id,
        p_signature_png: signatureData,
        p_content_sha256: contentSha256,
        p_signer_name: requests.find((r) => r.id === id)?.signerName ?? undefined,
        p_ip: undefined,
        p_user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 512) : undefined,
      });
      if (error) throw error;

      toast({
        title: 'Assinatura registrada',
        description: 'O desenho e o hash do documento foram gravados no sistema.',
      });
      clearSignature();
      setUploadedFile(null);
      await loadRequests();
      setActiveTab('requests');
    } catch (err) {
      logger.error('Erro ao registrar assinatura', { error: err });
      const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
      toast({ title: 'Erro ao registrar assinatura', description: msg, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Cancelar: a tabela so aceita pending/signed/rejected/expired (CHECK) e nao ha
  // DELETE por policy (trilha de auditoria), entao cancelar = status 'rejected'.
  // O filtro status='pending' impede cancelar o que ja foi assinado.
  const handleCancelRequest = async (request: SignatureRequest) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('signature_requests')
        .update({ status: 'rejected' })
        .eq('id', request.id)
        .eq('status', 'pending')
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        toast({ title: 'Solicitação não está mais pendente', description: 'Atualizamos a lista.', variant: 'destructive' });
      } else {
        toast({ title: 'Solicitação cancelada', description: `${request.documentName} não pode mais ser assinado.` });
      }
      await loadRequests();
    } catch (err) {
      logger.error('Erro ao cancelar solicitação de assinatura', { error: err });
      toast({ title: 'Erro ao cancelar solicitação', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Reenviar: nao ha envio de e-mail no sistema; reenviar renova o prazo (e reabre
  // a que expirou) para o assinante poder assinar, e avisa isso com honestidade.
  const handleResendRequest = async (request: SignatureRequest) => {
    setLoading(true);
    try {
      const novoPrazo = new Date(Date.now() + PRAZO_DIAS * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('signature_requests')
        .update({ status: 'pending', expires_at: novoPrazo })
        .eq('id', request.id)
        .in('status', ['pending', 'expired'])
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) {
        toast({ title: 'Solicitação não pode ser reenviada', description: 'Ela já foi assinada ou cancelada.', variant: 'destructive' });
      } else {
        toast({
          title: 'Prazo renovado',
          description: `${request.documentName} segue pendente por mais ${PRAZO_DIAS} dias. O sistema não envia e-mail: avise ${request.signerEmail ?? 'o assinante'}.`,
        });
      }
      await loadRequests();
    } catch (err) {
      logger.error('Erro ao reenviar solicitação de assinatura', { error: err });
      toast({ title: 'Erro ao reenviar solicitação', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReceipt = async (request: SignatureRequest) => {
    const { data, error } = await supabase
      .from('signature_records')
      .select('signer_name, signer_email, content_sha256, signature_png, created_at')
      .eq('request_id', request.id)
      .maybeSingle();
    if (error || !data) {
      toast({ title: 'Comprovante nao encontrado', variant: 'destructive' });
      return;
    }
    const receipt = {
      solicitacao: request.id,
      documento: request.documentName,
      assinado_em: data.created_at,
      assinante: { nome: data.signer_name, email: data.signer_email },
      hash_sha256_documento: data.content_sha256,
      assinatura_png_base64: data.signature_png,
    };
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comprovante-${request.documentName.replace(/[^A-Za-z0-9._-]+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingCount = requests.filter(r => r.status === 'pending').length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <span className="inline-flex items-center gap-2">
            <FileSignature className="h-4 w-4" />
            Assinatura Digital
            {pendingCount > 0 && (
              <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">
                {pendingCount}
              </Badge>
            )}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby="dialog-desc" className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5 text-primary" />
            Assinatura Digital de Documentos
          </DialogTitle>
          <DialogDescription id="dialog-desc">
            Solicite e gerencie assinaturas digitais de contratos e documentos
          </DialogDescription>
        </DialogHeader>

        {/* flex-shrink-0: o aviso fica fixo no topo e nao e comprimido pelas abas. */}
        <Alert className="flex-shrink-0">
          <AlertTitle>Assinatura eletrônica interna</AlertTitle>
          <AlertDescription>
            A solicitação, o desenho da assinatura, o hash do documento e a data ficam gravados no
            sistema. Não há envio de e-mail nem certificado ICP-Brasil: a validade jurídica depende
            de provedor certificado. Para contratos, use também a tela de Contratos.
          </AlertDescription>
        </Alert>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="requests">
              Solicitações
              {pendingCount > 0 && (
                <Badge variant="secondary" className="ml-2 h-5 px-1.5 text-[10px]">
                  {pendingCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="sign">Assinar</TabsTrigger>
            <TabsTrigger value="new">Nova Solicitação</TabsTrigger>
          </TabsList>

          <TabsContent value="requests" className="flex-1 overflow-hidden mt-4">
            <ScrollArea className="h-full">
              <div className="space-y-3 pr-4">
                {requests.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileSignature className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>Nenhuma solicitação de assinatura.</p>
                    <p className="text-xs mt-1">
                      Crie uma na aba "Nova Solicitação" para começar.
                    </p>
                  </div>
                )}
                {requests.map((request) => {
                  const status = statusConfig[request.status];
                  const docType = documentTypeConfig[request.documentType];
                  const StatusIcon = status.icon;

                  return (
                    <Card key={request.id}>
                      <CardContent className="pt-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="secondary" className={docType.color}>
                                {docType.label}
                              </Badge>
                              <Badge variant="secondary" className={status.color}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {status.label}
                              </Badge>
                            </div>
                            <h4 className="font-medium">{request.documentName}</h4>
                            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {request.requestedBy}
                              </span>
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {new Date(request.requestedAt).toLocaleDateString('pt-BR')}
                              </span>
                            </div>
                            {request.contractId && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Contrato: {contratos.find((c) => c.id === request.contractId)?.label ?? 'vinculado'}
                              </p>
                            )}
                            {(request.status === 'pending' || request.status === 'expired') && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Prazo até {new Date(request.expiresAt).toLocaleDateString('pt-BR')}
                              </p>
                            )}
                            {request.signedAt && (
                              <p className="text-xs text-success mt-1">
                                Assinado em {new Date(request.signedAt).toLocaleDateString('pt-BR')} às{' '}
                                {new Date(request.signedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap justify-end gap-2">
                            {request.status === 'pending' && (
                              <Button 
                                size="sm" 
                                onClick={() => setActiveTab('sign')}
                              >
                                <Pen className="h-4 w-4 mr-1" />
                                Assinar
                              </Button>
                            )}
                            {(request.status === 'pending' || request.status === 'expired') && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={loading}
                                onClick={() => handleResendRequest(request)}
                              >
                                <RefreshCw className="h-4 w-4 mr-1" />
                                Reenviar
                              </Button>
                            )}
                            {request.status === 'pending' && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="outline" size="sm" disabled={loading}>
                                    <Ban className="h-4 w-4 mr-1" />
                                    Cancelar solicitação
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Cancelar a solicitação?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {request.documentName} deixa de aceitar assinatura. O registro
                                      continua no histórico.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleCancelRequest(request)}>
                                      Confirmar cancelamento
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                            {/* Comprovante so existe depois de assinado (signature_records). */}
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={request.status !== 'signed'}
                              aria-label="Baixar comprovante da assinatura"
                              title={request.status === 'signed'
                                ? 'Baixar comprovante da assinatura'
                                : 'Disponivel apos a assinatura'}
                              onClick={() => handleDownloadReceipt(request)}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="sign" className="flex-1 overflow-hidden mt-4">
            <ScrollArea className="h-full">
            <div className="space-y-4 pr-4">
              {/* Document to sign */}
              {requests.filter(r => r.status === 'pending').length > 0 ? (
                <>
                  <div>
                    <Label htmlFor="campo-digitalsignature-documento-a-assinar">Documento a Assinar</Label>
                    <Select value={selectedRequestId}
                    onValueChange={setSelectedRequestId}>
                      <SelectTrigger id="campo-digitalsignature-documento-a-assinar" className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {requests.filter(r => r.status === 'pending').map(r => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.documentName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="signature-doc">Arquivo a assinar (opcional)</Label>
                    <Input
                      id="signature-doc"
                      type="file"
                      className="mt-1"
                      onChange={(e) => setUploadedFile(e.target.files?.[0] ?? null)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Sem arquivo, o hash e calculado sobre o nome do documento.
                    </p>
                  </div>

                  {/* Signature Canvas */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span>Desenhe sua Assinatura</span>
                      <Button variant="ghost" size="sm" onClick={clearSignature}>
                        <RefreshCw className="h-4 w-4 mr-1" />
                        Limpar
                      </Button>
                    </div>
                    <div className="border-2 border-dashed rounded-lg p-2 bg-muted/30">
                      <canvas
                        ref={canvasRef}
                        aria-label="Área para desenhar a assinatura"
                        width={600}
                        height={150}
                        className="w-full bg-background rounded cursor-crosshair"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Use o mouse para desenhar sua assinatura
                    </p>
                  </div>

                  {/* Security Info */}
                  <Card className="bg-muted/50">
                    <CardContent className="pt-4">
                      <div className="flex items-start gap-3">
                        <Shield className="h-5 w-5 text-primary flex-shrink-0" />
                        <div className="text-sm">
                          <p className="font-medium">O que fica gravado</p>
                          <p className="text-muted-foreground">
                            O desenho, o hash SHA-256 do documento, a data/hora e o usuario que assinou
                            sao gravados em signature_records. Nao ha carimbo de tempo de autoridade
                            certificadora nem certificado ICP-Brasil.
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setActiveTab('requests')}>
                      Cancelar
                    </Button>
                    <Button 
                      onClick={() => handleSignDocument(selectedRequestId)}
                      disabled={loading || !signatureData}
                    >
                      {loading ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4 mr-2" />
                      )}
                      Confirmar Assinatura
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <FileSignature className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Nenhum documento pendente de assinatura</p>
                </div>
              )}
            </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="new" className="flex-1 overflow-hidden mt-4">
            <ScrollArea className="h-full">
              <div className="space-y-4 pr-4">
                <div>
                  <Label htmlFor="docName">Nome do Documento *</Label>
                  <Input
                    id="docName"
                    placeholder="Ex: Contrato de Fornecimento 2024"
                    value={newRequest.documentName}
                    onChange={(e) => setNewRequest({ ...newRequest, documentName: e.target.value })}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="campo-digitalsignature-tipo-de-documento">Tipo de Documento</Label>
                  <Select 
                    value={newRequest.documentType} 
                    onValueChange={(v) => setNewRequest({ ...newRequest, documentType: v as SignatureRequest['documentType'], contractId: v === 'contract' ? newRequest.contractId : '' })}
                  >
                    <SelectTrigger id="campo-digitalsignature-tipo-de-documento" className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contract">Contrato</SelectItem>
                      <SelectItem value="order">Pedido de Compra</SelectItem>
                      <SelectItem value="quote">Cotação</SelectItem>
                      <SelectItem value="other">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {newRequest.documentType === 'contract' && contratos.length > 0 && (
                  <div>
                    <Label htmlFor="campo-digitalsignature-contrato-vinculado-opcional">Contrato vinculado (opcional)</Label>
                    <Select
                      value={newRequest.contractId || SEM_CONTRATO}
                      onValueChange={(v) => {
                        const contractId = v === SEM_CONTRATO ? '' : v;
                        const label = contratos.find((c) => c.id === contractId)?.label ?? '';
                        setNewRequest({
                          ...newRequest,
                          contractId,
                          documentName: newRequest.documentName || label,
                        });
                      }}
                    >
                      <SelectTrigger id="campo-digitalsignature-contrato-vinculado-opcional" className="mt-1" aria-label="Contrato vinculado">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SEM_CONTRATO}>Sem contrato</SelectItem>
                        {contratos.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="signerName">Nome do Assinante</Label>
                    <Input
                      id="signerName"
                      placeholder="Nome completo"
                      value={newRequest.signerName}
                      onChange={(e) => setNewRequest({ ...newRequest, signerName: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="signerEmail">Email do Assinante *</Label>
                    <Input
                      id="signerEmail"
                      type="email"
                      placeholder="email@empresa.com"
                      value={newRequest.signerEmail}
                      onChange={(e) => setNewRequest({ ...newRequest, signerEmail: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="message">Mensagem (opcional)</Label>
                  <Textarea
                    id="message"
                    placeholder="Adicione uma mensagem personalizada para o assinante..."
                    value={newRequest.message}
                    onChange={(e) => setNewRequest({ ...newRequest, message: e.target.value })}
                    className="mt-1"
                    rows={3}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setActiveTab('requests')}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSendRequest} disabled={loading}>
                    {loading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    Enviar Solicitação
                  </Button>
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
