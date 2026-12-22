import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/lib/feedbackToast';
import { TIPOS_DE_FORNECEDOR, type TipoDeFornecedor } from '@/pages/qualificacao/documentoQualificacao';
import {
  CATEGORIA_MAXIMA, DESCRICAO_MAXIMA, NOME_MAXIMO, PESO_MAXIMO, PESO_MINIMO,
  REQUISITO_NOVO, TIPOS_VALIDOS, VALIDADE_MAXIMA_DIAS,
  erroDoRequisito, paraOBanco, paraOFormulario, pesoPorTipo,
  type FormularioRequisito, type RequisitoDoBanco,
} from '@/pages/qualificacao/requisitoQualificacao';

interface Props {
  /** Aberto em edição quando vem um requisito; em cadastro quando vem `null`. */
  emEdicao: RequisitoDoBanco | null;
  aberto: boolean;
  onFechar: () => void;
  /** Catálogo inteiro (ativos e inativos): nome repetido e peso por tipo saem daqui. */
  requisitos: RequisitoDoBanco[];
  /** Categorias já em uso, oferecidas como sugestão no campo livre. */
  categorias: string[];
  salvando: boolean;
  onSalvar: (dados: { id?: string; campos: ReturnType<typeof paraOBanco> }) => Promise<void>;
}

/**
 * Cadastro e edição do requisito de qualificação.
 *
 * Até aqui `public.qualification_requirements` era mantida só pelo painel do
 * Supabase: a tela listava os requisitos e não tinha nenhum caminho para criar,
 * corrigir peso, mudar a quem o requisito se aplica ou aposentar um requisito.
 * Quem define a política de qualificação não é dev.
 */
export const EditarRequisitoQualificacao = ({
  emEdicao, aberto, onFechar, requisitos, categorias, salvando, onSalvar,
}: Props) => {
  // A tela monta este componente só enquanto o diálogo está aberto, então o
  // estado inicial já é o do requisito clicado: reabrir não traz o que sobrou
  // da vez anterior, e não é preciso efeito para sincronizar.
  const [form, setForm] = useState<FormularioRequisito>(
    () => (emEdicao ? paraOFormulario(emEdicao) : REQUISITO_NOVO),
  );

  const campo = <K extends keyof FormularioRequisito>(chave: K, valor: FormularioRequisito[K]) =>
    setForm((atual) => ({ ...atual, [chave]: valor }));

  const alternarTipo = (tipo: TipoDeFornecedor, marcado: boolean) =>
    setForm((atual) => ({
      ...atual,
      applies_to_types: marcado
        ? [...new Set([...atual.applies_to_types, tipo])]
        : atual.applies_to_types.filter((t) => t !== tipo),
    }));

  // O que a nota de cada tipo passa a cobrar se este formulário for salvo:
  // mesmo denominador de calculate_supplier_qualification_score.
  const pesoDepois = useMemo(() => {
    const semEste = requisitos.filter((r) => r.id !== emEdicao?.id);
    const peso = Number(form.weight);
    const simulado: RequisitoDoBanco = {
      id: emEdicao?.id ?? 'novo',
      name: form.name,
      description: null,
      category: form.category,
      is_mandatory: form.is_mandatory,
      is_active: form.is_active,
      weight: Number.isFinite(peso) ? peso : 0,
      validity_days: null,
      applies_to_types: form.applies_to_types,
    };
    return pesoPorTipo([...semEste, simulado]);
  }, [requisitos, emEdicao, form]);

  const handleSalvar = async () => {
    const erro = erroDoRequisito(form, requisitos, emEdicao?.id);
    if (erro) {
      toast.error(erro);
      return;
    }
    try {
      await onSalvar({ id: emEdicao?.id, campos: paraOBanco(form) });
    } catch {
      // A mensagem sai pelo onError da mutation; o diálogo fica aberto com o
      // que a pessoa preencheu.
      return;
    }
    onFechar();
  };

  return (
    <Dialog open={aberto} onOpenChange={(estado) => { if (!estado) onFechar(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" data-testid="editar-requisito">
        <DialogHeader>
          <DialogTitle>{emEdicao ? 'Editar requisito' : 'Novo requisito de qualificação'}</DialogTitle>
          <DialogDescription>
            O peso só conta na nota quando o requisito está <strong>ativo</strong>, marcado como{' '}
            <strong>obrigatório</strong> e aplicado ao tipo do fornecedor.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="requisito-nome">Nome</Label>
            <Input
              id="requisito-nome"
              value={form.name}
              maxLength={NOME_MAXIMO}
              placeholder="Certidão negativa de débitos federais"
              onChange={(e) => campo('name', e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="requisito-descricao">Descrição (opcional)</Label>
            <Textarea
              id="requisito-descricao"
              value={form.description}
              maxLength={DESCRICAO_MAXIMA}
              rows={2}
              placeholder="O que o fornecedor precisa enviar e por quê"
              onChange={(e) => campo('description', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="requisito-categoria">Categoria</Label>
              <Input
                id="requisito-categoria"
                value={form.category}
                maxLength={CATEGORIA_MAXIMA}
                list="requisito-categorias"
                onChange={(e) => campo('category', e.target.value)}
              />
              <datalist id="requisito-categorias">
                {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="requisito-peso">Peso ({PESO_MINIMO} a {PESO_MAXIMO})</Label>
              <Input
                id="requisito-peso"
                type="number"
                min={PESO_MINIMO}
                max={PESO_MAXIMO}
                value={form.weight}
                onChange={(e) => campo('weight', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="requisito-validade">Validade em dias (vazio = sem validade)</Label>
            <Input
              id="requisito-validade"
              type="number"
              min={1}
              max={VALIDADE_MAXIMA_DIAS}
              value={form.validity_days}
              placeholder="Ex.: 90"
              onChange={(e) => campo('validity_days', e.target.value)}
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Aplica-se a</legend>
            <div className="flex flex-wrap gap-4" data-testid="requisito-tipos">
              {TIPOS_VALIDOS.map((tipo) => (
                <label key={tipo} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.applies_to_types.includes(tipo)}
                    aria-label={TIPOS_DE_FORNECEDOR[tipo]}
                    onCheckedChange={(marcado) => alternarTipo(tipo, marcado === true)}
                  />
                  {TIPOS_DE_FORNECEDOR[tipo]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <Label htmlFor="requisito-obrigatorio" className="text-sm">Obrigatório</Label>
              <p className="text-xs text-muted-foreground">Requisito não obrigatório não pesa na nota.</p>
            </div>
            <Switch
              id="requisito-obrigatorio"
              checked={form.is_mandatory}
              onCheckedChange={(v) => campo('is_mandatory', v)}
            />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <Label htmlFor="requisito-ativo" className="text-sm">Ativo</Label>
              <p className="text-xs text-muted-foreground">Inativo não é cobrado de ninguém.</p>
            </div>
            <Switch
              id="requisito-ativo"
              checked={form.is_active}
              onCheckedChange={(v) => campo('is_active', v)}
            />
          </div>

          {/* O dono precisa ver o efeito antes de salvar: mudar peso ou tipo
              muda o denominador da nota de todos os fornecedores daquele tipo. */}
          <div className="rounded-md bg-muted/50 p-3" data-testid="requisito-peso-por-tipo">
            <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
              Pontos cobrados por tipo depois de salvar
            </p>
            <div className="flex flex-wrap gap-2">
              {TIPOS_VALIDOS.map((tipo) => (
                <Badge key={tipo} variant="outline" className="text-[11px]">
                  {TIPOS_DE_FORNECEDOR[tipo]}: {pesoDepois[tipo]}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button onClick={handleSalvar} disabled={salvando} data-testid="salvar-requisito">
            {salvando ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
