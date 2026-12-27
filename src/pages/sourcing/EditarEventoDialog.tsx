import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from '@/lib/feedbackToast';
import { generateUniqueKey } from '@/lib/utils';
import {
  AVISO_COM_PROPOSTA,
  GravacaoParcial,
  useEditarEventoSourcing,
  type EdicaoInput,
  type EventoEdicao,
} from '@/hooks/useEditarEventoSourcing';
import { somaPesos } from './RFxCreate';

type Props = { eventId: string; onClose: () => void };

/** Valor de `<input type="datetime-local">` no fuso do navegador. */
const paraCampoDataHora = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/** Linhas antigas guardam o jsonb como texto: sem o parse, o spread quebraria o valor em letras. */
const lerConfig = (config: unknown): Record<string, string> => {
  if (typeof config !== 'string') return (config as Record<string, string> | null) ?? {};
  try {
    return JSON.parse(config) ?? {};
  } catch {
    return {};
  }
};

/** Edicao do RFx enquanto ninguem mandou proposta. O pai monta so quando aberto. */
export function EditarEventoDialog({ eventId, onClose }: Props) {
  const { consulta, salvar } = useEditarEventoSourcing(eventId);
  const { data, error, isLoading, refetch } = consulta;

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar evento</DialogTitle>
          <DialogDescription>
            A edição só vale enquanto nenhum fornecedor enviou proposta.
          </DialogDescription>
        </DialogHeader>

        {isLoading && <Skeleton className="h-48 w-full" />}

        {error && (
          <div className="space-y-2">
            <p className="text-sm text-destructive">
              Não foi possível carregar o evento: {error.message}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}

        {data?.temProposta && <p className="text-sm text-destructive">{AVISO_COM_PROPOSTA}</p>}

        {data && !data.temProposta && (
          <Formulario
            original={data}
            pending={salvar.isPending}
            onCancel={onClose}
            onSubmit={(input) =>
              salvar.mutate(
                { input, original: data },
                {
                  onSuccess: onClose,
                  // Parte ja foi gravada: fecha para nao reinserir o que entrou.
                  onError: (e) => e instanceof GravacaoParcial && onClose(),
                },
              )
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

type FormularioProps = {
  original: EventoEdicao;
  pending: boolean;
  onCancel: () => void;
  onSubmit: (input: EdicaoInput) => void;
};

function Formulario({ original, pending, onCancel, onSubmit }: FormularioProps) {
  const prazoOriginal = paraCampoDataHora(original.evento.closes_at);
  const [titulo, setTitulo] = useState(original.evento.title);
  const [descricao, setDescricao] = useState(original.evento.description ?? '');
  const [prazo, setPrazo] = useState(prazoOriginal);
  const [lotes, setLotes] = useState(() =>
    original.lotes.map((l) => ({
      chave: l.id,
      id: l.id as string | null,
      nome: l.nome,
      descricao: l.descricao ?? '',
      quantidade: String(l.quantidade),
      preco: l.preco_referencia == null ? '' : String(l.preco_referencia),
    })),
  );
  const [criterios, setCriterios] = useState(() =>
    original.criterios.map((c) => ({
      chave: c.id,
      id: c.id as string | null,
      nome: c.nome,
      peso: String(c.peso),
      config: c.config,
    })),
  );

  const mudarLote = (chave: string, campos: Partial<(typeof lotes)[number]>) =>
    setLotes((atual) => atual.map((l) => (l.chave === chave ? { ...l, ...campos } : l)));
  const mudarCriterio = (chave: string, campos: Partial<(typeof criterios)[number]>) =>
    setCriterios((atual) => atual.map((c) => (c.chave === chave ? { ...c, ...campos } : c)));

  const soma = somaPesos(criterios.map((c) => ({ weight: Number(c.peso) })));

  const validar = (): string | null => {
    if (!titulo.trim() || !prazo) return 'Preencha o título e a data de fechamento.';
    if (prazo !== prazoOriginal && !(new Date(prazo).getTime() > Date.now())) {
      return 'A nova data de fechamento precisa ser no futuro.';
    }
    // CHECK `sourcing_events_dates_order`: o fechamento nao passa do prazo de avaliacao.
    const limite = original.evento.evaluation_deadline;
    if (prazo !== prazoOriginal && limite && new Date(prazo) > new Date(limite)) {
      return `A data de fechamento não pode passar do prazo de avaliação (${new Date(limite).toLocaleString('pt-BR')}).`;
    }
    if (lotes.some((l) => !l.nome.trim())) return 'Todo lote precisa de nome.';
    if (lotes.some((l) => !(Number(l.quantidade) > 0))) {
      return 'A quantidade de cada lote precisa ser maior que zero.';
    }
    if (lotes.some((l) => l.preco !== '' && !(Number(l.preco) >= 0))) {
      return 'O preço de referência não pode ser negativo.';
    }
    if (criterios.some((c) => !c.nome.trim())) return 'Todo critério precisa de nome.';
    if (criterios.some((c) => !(Number(c.peso) >= 0))) return 'O peso não pode ser negativo.';
    // Ha eventos com peso em fracao (0,4): so cobra 100% de quem mexeu nos pesos.
    const pesosMudaram =
      criterios.length !== original.criterios.length ||
      criterios.some((c) => original.criterios.find((o) => o.id === c.id)?.peso !== Number(c.peso));
    if (pesosMudaram && criterios.length > 0 && soma !== 100) {
      return `A soma dos pesos precisa ser 100% e está em ${soma}%.`;
    }
    return null;
  };

  const enviar = () => {
    const erro = validar();
    if (erro) {
      toast.error(erro);
      return;
    }
    onSubmit({
      title: titulo.trim(),
      description: descricao.trim() ? descricao : null,
      closes_at: prazo !== prazoOriginal ? new Date(prazo).toISOString() : undefined,
      lotes: lotes.map((l) => ({
        id: l.id,
        nome: l.nome,
        descricao: l.descricao || null,
        quantidade: Number(l.quantidade),
        preco_referencia: l.preco === '' ? null : Number(l.preco),
      })),
      criterios: criterios.map((c) => ({
        id: c.id,
        nome: c.nome,
        peso: Number(c.peso),
        config: c.config,
      })),
    });
  };

  return (
    <>
      <div className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="editar-rfx-titulo">Título do Evento</Label>
          <Input id="editar-rfx-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="editar-rfx-prazo">Data de Fechamento</Label>
          <Input
            id="editar-rfx-prazo"
            type="datetime-local"
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="editar-rfx-descricao">Descrição / Instruções</Label>
          <Textarea
            id="editar-rfx-descricao"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Lotes / Itens</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setLotes((atual) => [
                  ...atual,
                  { chave: generateUniqueKey(), id: null, nome: '', descricao: '', quantidade: '1', preco: '' },
                ])
              }
            >
              <Plus className="w-4 h-4 mr-2" /> Adicionar Lote
            </Button>
          </div>
          {lotes.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum lote: o evento é cotado como lote único.</p>
          )}
          {lotes.map((l, i) => (
            <div key={l.chave} className="grid grid-cols-2 gap-2 rounded-lg border p-3">
              <Input
                className="col-span-2"
                aria-label={`Nome do lote ${i + 1}`}
                value={l.nome}
                onChange={(e) => mudarLote(l.chave, { nome: e.target.value })}
              />
              <div className="space-y-1">
                <Label htmlFor={`editar-rfx-quantidade-${i}`}>Quantidade</Label>
                <Input
                  id={`editar-rfx-quantidade-${i}`}
                  type="number"
                  min="0"
                  value={l.quantidade}
                  onChange={(e) => mudarLote(l.chave, { quantidade: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`editar-rfx-preco-${i}`}>Preço Alvo (Opcional)</Label>
                <Input
                  id={`editar-rfx-preco-${i}`}
                  type="number"
                  min="0"
                  value={l.preco}
                  onChange={(e) => mudarLote(l.chave, { preco: e.target.value })}
                />
              </div>
              <Textarea
                className="col-span-2"
                aria-label={`Especificações do lote ${i + 1}`}
                placeholder="Especificações Técnicas"
                value={l.descricao}
                onChange={(e) => mudarLote(l.chave, { descricao: e.target.value })}
              />
              <Button
                variant="ghost"
                size="sm"
                className="col-span-2 justify-self-start text-destructive"
                aria-label={`Remover lote ${i + 1}`}
                onClick={() => setLotes((atual) => atual.filter((x) => x.chave !== l.chave))}
              >
                Remover Lote
              </Button>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Critérios (soma: {soma}%)</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCriterios((atual) => [
                  ...atual,
                  { chave: generateUniqueKey(), id: null, nome: '', peso: '0', config: { type: 'numeric' } },
                ])
              }
            >
              <Plus className="w-4 h-4 mr-2" /> Adicionar Critério
            </Button>
          </div>
          {criterios.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum critério cadastrado.</p>
          )}
          {criterios.map((c, i) => (
            <div key={c.chave} className="flex items-center gap-2">
              <Input
                className="flex-1"
                aria-label={`Nome do critério ${i + 1}`}
                value={c.nome}
                onChange={(e) => mudarCriterio(c.chave, { nome: e.target.value })}
              />
              <Input
                className="w-20"
                type="number"
                min="0"
                aria-label={`Peso do critério ${i + 1}`}
                value={c.peso}
                onChange={(e) => mudarCriterio(c.chave, { peso: e.target.value })}
              />
              <Select
                value={lerConfig(c.config).type ?? 'numeric'}
                onValueChange={(type) =>
                  mudarCriterio(c.chave, {
                    config: { ...lerConfig(c.config), type },
                  })
                }
              >
                <SelectTrigger className="w-32" aria-label={`Tipo de resposta do critério ${i + 1}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="numeric">Numérico</SelectItem>
                  <SelectItem value="scale_1_5">Escala 1-5</SelectItem>
                  <SelectItem value="boolean">Sim/Não</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                aria-label={`Remover critério ${i + 1}`}
                onClick={() => setCriterios((atual) => atual.filter((x) => x.chave !== c.chave))}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Voltar
        </Button>
        <Button disabled={pending} onClick={enviar}>
          {pending ? 'Salvando...' : 'Salvar alterações'}
        </Button>
      </DialogFooter>
    </>
  );
}
