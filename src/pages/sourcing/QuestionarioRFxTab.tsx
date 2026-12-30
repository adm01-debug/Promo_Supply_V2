/**
 * Aba "Questionário" do RFx.
 *
 * Até aqui `sourcing_event_questions` era uma tabela sem tela: `useLicitacoes.ts:411`
 * buscava as perguntas, `:437` as devolvia em `questions`, e nenhum `.tsx` lia esse
 * campo — o questionário técnico só podia nascer por SQL direto no banco. A RLS de
 * escrita já existia (admin/coordinator/buyer/finance dentro do grupo).
 */
import { useState } from "react";
import { AlertTriangle, ClipboardList, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/feedbackToast";
import { logger } from "@/lib/logger";
import { useQuestionarioRFx, type PerguntaDoRFx } from "@/hooks/useQuestionarioRFx";
import {
  PERGUNTA_VAZIA, PESO_MAXIMO, TIPOS_DE_PERGUNTA, erroDaPergunta, opcoesDoTexto,
  pesoValido, resumoDoQuestionario, rotuloDoTipo, textoDasOpcoes, tipoTemOpcoes,
  type PerguntaEmEdicao, type TipoDePergunta,
} from "@/features/sourcing/questionario";

interface QuestionarioRFxTabProps {
  eventId: string | null;
}

const doBanco = (q: PerguntaDoRFx): PerguntaEmEdicao => ({
  pergunta: q.pergunta,
  type: (q.type as TipoDePergunta) ?? "text",
  ajuda: q.ajuda ?? "",
  obrigatoria: !!q.obrigatoria,
  peso: pesoValido(q.peso),
  opcoes: textoDasOpcoes(q.opcoes),
});

export const QuestionarioRFxTab = ({ eventId }: QuestionarioRFxTabProps) => {
  const { perguntas, carregando, erro, criar, atualizar, remover } = useQuestionarioRFx(eventId);
  const [editando, setEditando] = useState<PerguntaDoRFx | null>(null);
  const [formAberto, setFormAberto] = useState(false);
  const [form, setForm] = useState<PerguntaEmEdicao>(PERGUNTA_VAZIA);
  const [aRemover, setARemover] = useState<PerguntaDoRFx | null>(null);

  const abrirNova = () => { setEditando(null); setForm(PERGUNTA_VAZIA); setFormAberto(true); };
  const abrirEdicao = (q: PerguntaDoRFx) => { setEditando(q); setForm(doBanco(q)); setFormAberto(true); };

  const salvar = async () => {
    const problema = erroDaPergunta(form);
    if (problema) { toast.error(problema); return; }
    try {
      if (editando) await atualizar.mutateAsync({ id: editando.id, pergunta: form });
      else await criar.mutateAsync(form);
      toast.success(editando ? "Pergunta atualizada." : "Pergunta adicionada ao questionário.");
      setFormAberto(false);
    } catch (err) {
      logger.error("Erro ao gravar pergunta do RFx", { err });
      toast.error(err instanceof Error ? err.message : "Não foi possível gravar a pergunta.");
    }
  };

  const confirmarRemocao = async () => {
    if (!aRemover) return;
    try {
      await remover.mutateAsync(aRemover.id);
      toast.success("Pergunta removida.");
    } catch (err) {
      logger.error("Erro ao remover pergunta do RFx", { err });
      toast.error("Não foi possível remover a pergunta.");
    } finally {
      setARemover(null);
    }
  };

  const gravando = criar.isPending || atualizar.isPending;

  return (
    <div className="space-y-4" data-testid="questionario-rfx">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardList className="h-4 w-4" />
            Questionário técnico
          </CardTitle>
          <Button size="sm" onClick={abrirNova} data-testid="nova-pergunta">
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Nova pergunta
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground" data-testid="questionario-resumo">
            {resumoDoQuestionario(perguntas)}
          </p>

          {carregando && (
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Carregando o questionário…
            </p>
          )}

          {/* Falha de leitura nao pode virar "nenhuma pergunta": a tela afirmaria
              que o RFx nao tem questionario quando ele pode ter. */}
          {!carregando && erro && (
            <p className="text-sm text-destructive flex items-center gap-2" data-testid="questionario-erro">
              <AlertTriangle className="h-3.5 w-3.5" />
              Não foi possível ler o questionário deste RFx.
            </p>
          )}

          {!carregando && !erro && perguntas.length === 0 && (
            <p className="text-sm text-muted-foreground" data-testid="questionario-vazio">
              Este RFx ainda não tem perguntas. As respostas do fornecedor são pontuadas pelo peso de cada uma.
            </p>
          )}

          {!carregando && !erro && perguntas.length > 0 && (
            <ul className="space-y-2">
              {perguntas.map((q) => (
                <li key={q.id} className="rounded-md border p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium break-words">
                      <span className="text-muted-foreground mr-1.5">{q.ordem}.</span>
                      {q.pergunta}
                    </p>
                    {q.ajuda && <p className="text-xs text-muted-foreground break-words">{q.ajuda}</p>}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">{rotuloDoTipo(q.type)}</Badge>
                      {q.obrigatoria
                        ? <Badge variant="outline" className="text-[10px]">Obrigatória</Badge>
                        : <Badge variant="outline" className="text-[10px] text-muted-foreground">Opcional</Badge>}
                      {pesoValido(q.peso) > 0 && (
                        <Badge variant="outline" className="text-[10px]">Peso {pesoValido(q.peso)}</Badge>
                      )}
                      {tipoTemOpcoes(q.type) && (
                        <Badge variant="outline" className="text-[10px]">
                          {opcoesDoTexto(textoDasOpcoes(q.opcoes)).length} opções
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`Editar pergunta ${q.ordem}`} onClick={() => abrirEdicao(q)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive" aria-label={`Remover pergunta ${q.ordem}`} onClick={() => setARemover(q)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={formAberto} onOpenChange={setFormAberto}>
        <DialogContent data-testid="form-pergunta">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar pergunta" : "Nova pergunta"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pergunta-texto">Pergunta</Label>
              <Textarea
                id="pergunta-texto"
                value={form.pergunta}
                onChange={(e) => setForm((f) => ({ ...f, pergunta: e.target.value }))}
                placeholder="Qual o prazo de entrega para 1.000 unidades?"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pergunta-tipo">Tipo de resposta</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as TipoDePergunta }))}>
                  <SelectTrigger id="pergunta-tipo"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {/* O portal do fornecedor não recebe arquivo: 'file' só aparece em pergunta antiga. */}
                    {TIPOS_DE_PERGUNTA.filter((t) => t.id !== 'file' || form.type === 'file').map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.rotulo}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pergunta-peso">Peso na pontuação</Label>
                <Input
                  id="pergunta-peso"
                  type="number"
                  min={0}
                  max={PESO_MAXIMO}
                  step="0.01"
                  value={form.peso}
                  onChange={(e) => setForm((f) => ({ ...f, peso: pesoValido(e.target.value) }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pergunta-ajuda">Texto de ajuda (opcional)</Label>
              <Input
                id="pergunta-ajuda"
                value={form.ajuda}
                onChange={(e) => setForm((f) => ({ ...f, ajuda: e.target.value }))}
                placeholder="Aparece abaixo da pergunta para o fornecedor"
              />
            </div>

            {tipoTemOpcoes(form.type) && (
              <div className="space-y-1.5">
                <Label htmlFor="pergunta-opcoes">Opções (uma por linha)</Label>
                <Textarea
                  id="pergunta-opcoes"
                  value={form.opcoes}
                  onChange={(e) => setForm((f) => ({ ...f, opcoes: e.target.value }))}
                  rows={4}
                  placeholder={"Até 10 dias\nDe 11 a 20 dias\nAcima de 20 dias"}
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <Checkbox
                id="pergunta-obrigatoria"
                checked={form.obrigatoria}
                onCheckedChange={(v) => setForm((f) => ({ ...f, obrigatoria: v === true }))}
              />
              <Label htmlFor="pergunta-obrigatoria" className="font-normal">
                Resposta obrigatória
              </Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFormAberto(false)}>Cancelar</Button>
            <Button onClick={() => void salvar()} disabled={gravando} data-testid="salvar-pergunta">
              {gravando && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              {editando ? "Salvar" : "Adicionar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!aRemover} onOpenChange={(aberto) => { if (!aberto) setARemover(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover esta pergunta do questionário?</AlertDialogTitle>
            <AlertDialogDescription>
              {aRemover ? `"${aRemover.pergunta}" sai do questionário deste RFx, sem volta. Confirma?` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmarRemocao()}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default QuestionarioRFxTab;
