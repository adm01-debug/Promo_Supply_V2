import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Upload } from 'lucide-react';
import { toast } from '@/lib/feedbackToast';
import {
  EXTENSOES_ACEITAS, erroDoEnvio, jaTemDocumento, requisitosPendentes,
} from '@/pages/qualificacao/documentoQualificacao';

interface RequisitoOpcao {
  id: string;
  name: string;
  category?: string | null;
  is_mandatory?: boolean | null;
}

interface FornecedorOpcao {
  id: string;
  razao_social: string;
  nome_fantasia?: string | null;
}

interface DocumentoExistente {
  fornecedor_id: string;
  requirement_id: string;
  status: string;
}

interface Props {
  requisitos: RequisitoOpcao[];
  fornecedores: FornecedorOpcao[];
  documentos: DocumentoExistente[];
  /** Fornecedor já escolhido no filtro da tela; vira o valor inicial. */
  fornecedorInicial?: string;
  enviando: boolean;
  onEnviar: (envio: {
    fornecedorId: string;
    requirementId: string;
    arquivo: File;
    emissao: string;
    validade: string;
  }) => Promise<void>;
}

/**
 * Cadastro do documento que prova um requisito de qualificação.
 *
 * Antes desta tela `public.supplier_documents` só recebia `update` de status: não
 * havia nenhum caminho no sistema para cadastrar o documento que o score cobra.
 */
export const EnviarDocumentoQualificacao = ({
  requisitos, fornecedores, documentos, fornecedorInicial, enviando, onEnviar,
}: Props) => {
  const [aberto, setAberto] = useState(false);
  const [fornecedorId, setFornecedorId] = useState(fornecedorInicial ?? '');
  const [requirementId, setRequirementId] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [emissao, setEmissao] = useState('');
  const [validade, setValidade] = useState('');

  const pendentes = useMemo(
    () => requisitosPendentes(requisitos, documentos, fornecedorId),
    [requisitos, documentos, fornecedorId],
  );

  const duplicado = Boolean(
    fornecedorId && requirementId && jaTemDocumento(documentos, fornecedorId, requirementId),
  );

  const limpar = () => {
    setRequirementId('');
    setArquivo(null);
    setEmissao('');
    setValidade('');
  };

  const handleEnviar = async () => {
    const erro = erroDoEnvio({ fornecedorId, requirementId, arquivo, emissao, validade });
    if (erro) {
      toast.error(erro);
      return;
    }
    if (duplicado) {
      toast.error('Este fornecedor já tem documento para este requisito. Dê o parecer no que existe ou peça a substituição.');
      return;
    }
    try {
      await onEnviar({ fornecedorId, requirementId, arquivo: arquivo as File, emissao, validade });
    } catch {
      // A mensagem ja sai pelo onError da mutation. O dialogo fica aberto com o
      // que a pessoa preencheu: fechar aqui faria perder o formulario inteiro.
      return;
    }
    limpar();
    setAberto(false);
  };

  return (
    <Dialog
      open={aberto}
      onOpenChange={(estado) => {
        setAberto(estado);
        if (!estado) limpar();
        if (estado && fornecedorInicial) setFornecedorId(fornecedorInicial);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2" data-testid="abrir-envio-documento">
          <Upload className="w-4 h-4" /> Enviar documento
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg" data-testid="envio-documento">
        <DialogHeader>
          <DialogTitle>Enviar documento de qualificação</DialogTitle>
          <DialogDescription>
            O documento entra como <strong>Pendente</strong> e passa a valer no score depois do parecer.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="doc-qualificacao-fornecedor">Fornecedor</Label>
            <Select value={fornecedorId} onValueChange={setFornecedorId}>
              <SelectTrigger id="doc-qualificacao-fornecedor">
                <SelectValue placeholder="Escolha o fornecedor" />
              </SelectTrigger>
              <SelectContent>
                {fornecedores.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.nome_fantasia || f.razao_social}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-qualificacao-requisito">Requisito que este documento comprova</Label>
            <Select value={requirementId} onValueChange={setRequirementId}>
              <SelectTrigger id="doc-qualificacao-requisito">
                <SelectValue placeholder="Escolha o requisito" />
              </SelectTrigger>
              <SelectContent>
                {requisitos.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}{r.is_mandatory ? ' (obrigatório)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {duplicado && (
              <p className="text-xs text-destructive" data-testid="aviso-duplicado">
                Já existe documento deste fornecedor para este requisito.
              </p>
            )}
            {!duplicado && pendentes.length > 0 && (
              <p className="text-xs text-muted-foreground" data-testid="requisitos-pendentes">
                Falta documento obrigatório em: {pendentes.map((r) => r.name).join(', ')}.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-qualificacao-arquivo">Arquivo (PDF ou imagem, até 10 MB)</Label>
            <Input
              id="doc-qualificacao-arquivo"
              type="file"
              accept={EXTENSOES_ACEITAS}
              onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="doc-qualificacao-emissao">Emissão</Label>
              <Input
                id="doc-qualificacao-emissao"
                type="date"
                value={emissao}
                onChange={(e) => setEmissao(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-qualificacao-validade">Validade</Label>
              <Input
                id="doc-qualificacao-validade"
                type="date"
                value={validade}
                onChange={(e) => setValidade(e.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
          <Button onClick={handleEnviar} disabled={enviando}>
            {enviando ? 'Enviando...' : 'Enviar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
