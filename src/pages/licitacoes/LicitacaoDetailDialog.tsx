import { useState } from 'react';
import { format } from "date-fns/format";
import { Gavel, Plus, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useLicitacaoPropostas, type Licitacao } from '@/hooks/useLicitacoes';
import { cn, formatCurrency } from '@/lib/utils';
import { calcularScorePreco, calcularScoreTotal, exigeNotaTecnica } from './licitacaoScore';

const modalidadeLabels: Record<string, string> = {
  pregao: 'Pregão', concorrencia: 'Concorrência',
  tomada_precos: 'Tomada de Preços', convite: 'Convite', leilao: 'Leilão',
};

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  rascunho: { label: 'Rascunho', variant: 'secondary' },
  publicada: { label: 'Publicada', variant: 'default' },
  em_andamento: { label: 'Em Andamento', variant: 'default' },
  encerrada: { label: 'Encerrada', variant: 'outline' },
  homologada: { label: 'Homologada', variant: 'default' },
  cancelada: { label: 'Cancelada', variant: 'destructive' },
  deserta: { label: 'Deserta', variant: 'destructive' },
};

export { modalidadeLabels, statusConfig };


interface LicitacaoDetailDialogProps {
  licitacao: Licitacao;
  open: boolean;
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<Licitacao>) => Promise<boolean>;
  fornecedores: { id: string; razao_social: string; status?: string | null }[];
}

export function LicitacaoDetailDialog({
  licitacao, open, onClose, onUpdate, fornecedores,
}: LicitacaoDetailDialogProps) {
  const { propostas, isLoading: loadingPropostas, addProposta, avaliarProposta, selectWinner } = useLicitacaoPropostas(licitacao.id);
  const [addingProposta, setAddingProposta] = useState(false);
  const formVazio = { fornecedor_id: '', valor_proposta: '', prazo_entrega: '', observacoes: '', score_tecnico: '' };
  const [propostaForm, setPropostaForm] = useState(formVazio);
  const [notasTecnicas, setNotasTecnicas] = useState<Record<string, string>>({});
  const comNotaTecnica = exigeNotaTecnica(licitacao.tipo);

  const handleAddProposta = async () => {
    const scorePreco = calcularScorePreco(parseFloat(propostaForm.valor_proposta) || 0, licitacao.valor_estimado);
    const scoreTecnico = parseFloat(propostaForm.score_tecnico) || 0;
    const result = await addProposta({
      fornecedor_id: propostaForm.fornecedor_id,
      valor_proposta: parseFloat(propostaForm.valor_proposta) || 0,
      prazo_entrega: parseInt(propostaForm.prazo_entrega, 10) || 0,
      observacoes: propostaForm.observacoes || null,
      score_preco: scorePreco,
      score_tecnico: scoreTecnico,
      score_total: calcularScoreTotal(licitacao.tipo, scorePreco, scoreTecnico),
    });
    if (result) {
      setAddingProposta(false);
      setPropostaForm(formVazio);
    }
  };

  const handleAvaliar = async (p: (typeof propostas)[number]) => {
    const nota = Math.min(100, Math.max(0, parseFloat(notasTecnicas[p.id]) || 0));
    const ok = await avaliarProposta(p.id, nota, calcularScoreTotal(licitacao.tipo, p.score_preco, nota));
    if (ok) setNotasTecnicas(n => { const { [p.id]: _, ...resto } = n; return resto; });
  };

  const canManage = ['rascunho', 'publicada', 'em_andamento'].includes(licitacao.status);

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent aria-describedby="dialog-desc" className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <p id="dialog-desc" className="sr-only">Detalhes da licitação selecionada.</p>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gavel className="w-5 h-5 text-primary" />
            {licitacao.numero} — {licitacao.titulo}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Info */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground">Status</p>
              <Badge variant={statusConfig[licitacao.status]?.variant || 'secondary'}>
                {statusConfig[licitacao.status]?.label || licitacao.status}
              </Badge>
            </div>
            <div>
              <p className="text-muted-foreground">Modalidade</p>
              <p className="font-medium">{modalidadeLabels[licitacao.modalidade] || licitacao.modalidade}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Valor Estimado</p>
              <p className="font-medium">{formatCurrency(licitacao.valor_estimado || 0)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Abertura</p>
              <p className="font-medium">
                {licitacao.data_abertura ? format(new Date(licitacao.data_abertura), 'dd/MM/yyyy HH:mm') : '—'}
              </p>
            </div>
          </div>

          {licitacao.objeto && (
            <div>
              <p className="text-sm text-muted-foreground mb-1">Objeto</p>
              <p className="text-sm">{licitacao.objeto}</p>
            </div>
          )}

          {/* Status Actions */}
          {canManage && (
            <div className="flex gap-2 flex-wrap">
              {licitacao.status === 'rascunho' && (
                <Button size="sm" onClick={() => onUpdate(licitacao.id, { status: 'publicada', data_publicacao: new Date().toISOString() })}>
                  Publicar
                </Button>
              )}
              {licitacao.status === 'publicada' && (
                <Button size="sm" onClick={() => onUpdate(licitacao.id, { status: 'em_andamento' })}>
                  Iniciar Processo
                </Button>
              )}
              {licitacao.status === 'em_andamento' && (
                <Button size="sm" onClick={() => onUpdate(licitacao.id, { status: 'encerrada' })}>
                  Encerrar Recebimento
                </Button>
              )}
              <Button size="sm" variant="destructive" onClick={() => onUpdate(licitacao.id, { status: 'cancelada' })}>
                Cancelar
              </Button>
            </div>
          )}

          <Separator />

          {/* Proposals */}
          <div className="flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-2">
              <Trophy className="w-4 h-4" /> Propostas ({propostas.length})
            </h3>
            {canManage && (
              <Button size="sm" variant="outline" onClick={() => setAddingProposta(true)}>
                <Plus className="w-4 h-4 mr-1" /> Adicionar Proposta
              </Button>
            )}
          </div>

          {loadingPropostas ? (
            <Skeleton className="h-20 w-full" />
          ) : propostas.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Nenhuma proposta registrada</p>
          ) : (
            <Table aria-label="Tabela de dados">
              <TableHeader>
                <TableRow>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="hidden md:table-cell text-right">Prazo (dias)</TableHead>
                  <TableHead className="text-right">Nota</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {propostas.map(p => (
                  <TableRow key={p.id} className={cn(p.vencedora && 'bg-primary/5')}>
                    <TableCell className="font-medium">
                      {p.fornecedor?.razao_social || 'Fornecedor'}
                      {p.vencedora && <Trophy className="w-4 h-4 text-primary inline ml-2" />}
                    </TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(p.valor_proposta)}</TableCell>
                    <TableCell className="hidden md:table-cell text-right">{p.prazo_entrega}</TableCell>
                    <TableCell className="text-right font-mono" title={`Preço ${p.score_preco ?? 0} · Técnica ${p.score_tecnico ?? 0}`}>
                      {(p.score_total ?? 0).toFixed(1)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.vencedora ? 'default' : p.desclassificada ? 'destructive' : 'secondary'}>
                        {p.vencedora ? 'Vencedora' : p.desclassificada ? 'Desclassificada' : p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {comNotaTecnica && !p.vencedora && !p.desclassificada && licitacao.status !== 'homologada' && licitacao.status !== 'cancelada' && (
                        <span className="inline-flex items-center gap-1 mr-2">
                          <Input
                            type="number" min={0} max={100} className="h-8 w-20"
                            aria-label={`Nota técnica de ${p.fornecedor?.razao_social || 'fornecedor'}`}
                            placeholder={String(p.score_tecnico ?? 0)}
                            value={notasTecnicas[p.id] ?? ''}
                            onChange={e => setNotasTecnicas(n => ({ ...n, [p.id]: e.target.value }))}
                          />
                          <Button size="sm" variant="outline" disabled={(notasTecnicas[p.id] ?? '') === ''} onClick={() => handleAvaliar(p)}>
                            Avaliar
                          </Button>
                        </span>
                      )}
                      {!p.vencedora && !p.desclassificada && licitacao.status === 'encerrada' && (
                        <Button size="sm" variant="outline" onClick={() => selectWinner(p.id, p.fornecedor_id, p.valor_proposta)}>
                          <Trophy className="w-3 h-3 mr-1" /> Homologar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* Add Proposal Form */}
          {addingProposta && (
            <Card>
              <CardContent className="p-4 space-y-3">
                <h4 className="font-medium text-sm">Nova Proposta</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="campo-licitacaodetaildialog-fornecedor" className="text-xs">Fornecedor *</Label>
                    <Select value={propostaForm.fornecedor_id} onValueChange={v => setPropostaForm(f => ({ ...f, fornecedor_id: v }))}>
                      <SelectTrigger id="campo-licitacaodetaildialog-fornecedor"><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {fornecedores.filter((f) => f.status === 'ativo').map((f) => (
                          <SelectItem key={f.id} value={f.id}>{f.razao_social}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="campo-licitacaodetaildialog-valor-r" className="text-xs">Valor (R$) *</Label>
                    <Input id="campo-licitacaodetaildialog-valor-r" type="number" value={propostaForm.valor_proposta} onChange={e => setPropostaForm(f => ({ ...f, valor_proposta: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="campo-licitacaodetaildialog-prazo-entrega-dias" className="text-xs">Prazo Entrega (dias)</Label>
                    <Input id="campo-licitacaodetaildialog-prazo-entrega-dias" type="number" value={propostaForm.prazo_entrega} onChange={e => setPropostaForm(f => ({ ...f, prazo_entrega: e.target.value }))} />
                  </div>
                  {comNotaTecnica && (
                    <div className="space-y-1">
                      <Label htmlFor="campo-licitacaodetaildialog-nota-tecnica-0-100" className="text-xs">Nota técnica (0–100)</Label>
                      <Input id="campo-licitacaodetaildialog-nota-tecnica-0-100" type="number" min={0} max={100} value={propostaForm.score_tecnico} onChange={e => setPropostaForm(f => ({ ...f, score_tecnico: e.target.value }))} />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label htmlFor="campo-licitacaodetaildialog-observacoes" className="text-xs">Observações</Label>
                    <Input id="campo-licitacaodetaildialog-observacoes" value={propostaForm.observacoes} onChange={e => setPropostaForm(f => ({ ...f, observacoes: e.target.value }))} />
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button size="sm" variant="outline" onClick={() => setAddingProposta(false)}>Cancelar</Button>
                  <Button size="sm" onClick={handleAddProposta} disabled={!propostaForm.fornecedor_id || !propostaForm.valor_proposta}>Salvar</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {licitacao.valor_vencedor && (
            <>
              <Separator />
              <div className="bg-primary/5 rounded-lg p-4 flex items-center gap-3">
                <Trophy className="w-6 h-6 text-primary" />
                <div>
                  <p className="font-semibold">Vencedor Homologado</p>
                  <p className="text-sm text-muted-foreground">
                    {licitacao.fornecedor_vencedor?.razao_social || 'Fornecedor'} — {formatCurrency(licitacao.valor_vencedor || 0)}
                    {(licitacao.valor_estimado || 0) > 0 && (
                      <span className="ml-2 text-primary font-medium">
                        (Economia: {((1 - (licitacao.valor_vencedor || 0) / (licitacao.valor_estimado || 1)) * 100).toFixed(1)}%)
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
