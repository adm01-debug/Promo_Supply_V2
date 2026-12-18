import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";;
import { useFormDirty } from "@/hooks/useFormDirty";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  ArrowLeft, 
  Plus, 
  Trash2, 
  Save, 
  Send,
  Calendar as CalendarIcon,
  Search,
  Check
} from "lucide-react";
import { useSourcingEvents } from "@/hooks/useLicitacoes";
import { useAuth } from "@/features/auth";
import { resolverTenantId } from "@/lib/tenant";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { generateUniqueKey as newId } from "@/lib/utils";
import { toast } from "@/lib/feedbackToast";
import { logger } from "@/lib/logger";

type RFxUiType = "RFI" | "RFP" | "RFQ" | "AUCTION";
type SourcingEventType = "rfp" | "rfq" | "auction";
type CriterionType = "numeric" | "scale_1_5" | "boolean";

interface RFxLotDraft {
  id: string;
  title: string;
  description: string;
  target_price: string;
}

interface RFxCriterionDraft {
  id: string;
  label: string;
  weight: number;
  type: CriterionType;
}

const UI_TYPE_TO_EVENT_TYPE: Record<RFxUiType, SourcingEventType> = {
  RFI: "rfp",
  RFP: "rfp",
  RFQ: "rfq",
  AUCTION: "auction",
};

export interface FornecedorConvidavel {
  id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  email: string | null;
}

export const somaPesos = (criteria: { weight: number }[]) =>
  criteria.reduce((total, c) => total + (Number.isFinite(c.weight) ? c.weight : 0), 0);

export const temEmail = (f: { email: string | null }) => !!f.email && f.email.trim().length > 0;

const nomeFornecedor = (f: FornecedorConvidavel) => f.razao_social || f.nome_fantasia || f.id;

/**
 * Validacao do lancamento. Antes daqui so titulo e data eram checados, e o
 * evento nascia com `status: 'published'`: pesos somando 0 ou 40 iam para
 * `sourcing_event_criteria.peso`, data no passado criava evento publicado ja
 * encerrado, e fornecedor sem e-mail entrava com um endereco inventado em
 * `sourcing_invitations.email_contato`.
 */
export function validarRFx(
  dados: {
    title: string;
    closes_at: string;
    criteria: { weight: number }[];
    invitations: string[];
  },
  fornecedores: FornecedorConvidavel[],
  agora: Date = new Date(),
): string | null {
  if (!dados.title.trim() || !dados.closes_at) {
    return 'Por favor, preencha o título e a data de fechamento.';
  }

  const fechamento = new Date(dados.closes_at);
  if (Number.isNaN(fechamento.getTime())) {
    return 'A data de fechamento não é uma data válida.';
  }
  if (fechamento.getTime() <= agora.getTime()) {
    return 'A data de fechamento precisa ser no futuro: um evento lançado já encerrado não recebe nenhuma proposta.';
  }

  const soma = somaPesos(dados.criteria);
  if (dados.criteria.length > 0 && soma !== 100) {
    return `A soma dos pesos dos critérios precisa ser 100% e está em ${soma}%. Ajuste os pesos no passo 2.`;
  }

  const carregados = new Map(fornecedores.map(f => [f.id, f]));
  const foraDaLista = dados.invitations.filter(id => !carregados.has(id));
  if (foraDaLista.length > 0) {
    return `${foraDaLista.length} fornecedor(es) selecionado(s) não estão mais na lista carregada. Recarregue a página e refaça a seleção para não lançar o evento sem eles.`;
  }

  const semEmail = dados.invitations
    .map(id => carregados.get(id) as FornecedorConvidavel)
    .filter(f => !temEmail(f))
    .map(nomeFornecedor);
  if (semEmail.length > 0) {
    return `Sem e-mail cadastrado não é possível convidar: ${semEmail.join(', ')}. Cadastre o e-mail do fornecedor ou retire-o da seleção.`;
  }

  return null;
}

export interface EtapaRFx {
  nome: string;
  executar: (eventId: string) => Promise<void>;
}

export type ResultadoCriacaoRFx =
  | { ok: true; eventId: string }
  | { ok: false; mensagem: string; orfao?: { id: string; numero: string } };

/**
 * Os quatro INSERTs (evento, lotes, criterios, convites) nao tem transacao no
 * cliente: falhar no segundo deixava o evento em `published` sem lote, sem
 * criterio e sem convidado. Compensa como `useDevolucoes.createDevolucao`
 * (src/hooks/useDevolucoes.ts:191) faz com o cabecalho: apaga o evento, que
 * leva os filhos pelo ON DELETE CASCADE das tres FKs `*_event_id_fkey`. Se a
 * limpeza falhar, devolve `orfao` para a tela travar o reenvio e apontar o
 * numero do evento que ficou pela metade.
 */
export async function criarRFxComCompensacao(
  criarEvento: () => Promise<{ id: string; numero: string } | null>,
  etapas: EtapaRFx[],
  apagarEvento: (eventId: string) => Promise<{ apagado: boolean; motivo?: string }>,
): Promise<ResultadoCriacaoRFx> {
  const evento = await criarEvento();
  if (!evento) {
    return { ok: false, mensagem: 'O evento não foi criado. Nada foi gravado.' };
  }

  for (const etapa of etapas) {
    try {
      await etapa.executar(evento.id);
    } catch (err: unknown) {
      const causa = err instanceof Error ? err.message : String(err);
      let limpeza: { apagado: boolean; motivo?: string };
      try {
        limpeza = await apagarEvento(evento.id);
      } catch (erroLimpeza: unknown) {
        limpeza = {
          apagado: false,
          motivo: erroLimpeza instanceof Error ? erroLimpeza.message : String(erroLimpeza),
        };
      }

      if (limpeza.apagado) {
        return {
          ok: false,
          mensagem: `Não foi possível gravar ${etapa.nome} (${causa}). Nada foi criado: o evento foi desfeito.`,
        };
      }

      return {
        ok: false,
        mensagem: `Não foi possível gravar ${etapa.nome} (${causa}) e o evento ${evento.numero} ficou lançado pela metade, sem remoção automática${limpeza.motivo ? ` (${limpeza.motivo})` : ''}. Abra o evento ${evento.numero} e cancele antes de lançar de novo.`,
        orfao: { id: evento.id, numero: evento.numero },
      };
    }
  }

  return { ok: true, eventId: evento.id };
}

const RFxCreate = () => {
  const navigate = useNavigate();
  // O comparador de precos dispara o RFQ por query string (`/sourcing/novo?...`),
  // para o wizard abrir com produto e fornecedores ja escolhidos em vez de vazio.
  const [parametros] = useSearchParams();
  const fornecedoresDaUrl = (parametros.get('fornecedores') ?? '').split(',').filter(Boolean);
  const produtoDaUrl = parametros.get('produto') ?? '';
  const { createEvent } = useSourcingEvents();
  const { tenantId, organizationId } = useAuth();
  const [step, setStep] = useState(1);
  const [supplierSearch, setSupplierSearch] = useState("");
  // `createEvent.isPending` cobre so o primeiro INSERT: durante os filhos o
  // botao reabilitava e um segundo clique criava outro evento.
  const [enviando, setEnviando] = useState(false);
  const [orfao, setOrfao] = useState<{ id: string; numero: string } | null>(null);
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    type: RFxUiType;
    category_id: string;
    budget_estimate: string;
    currency: string;
    closes_at: string;
    sealed_bid: boolean;
    lots: RFxLotDraft[];
    criteria: RFxCriterionDraft[];
    invitations: string[];
  }>({
    title: produtoDaUrl ? `Cotação — ${produtoDaUrl}` : "",
    description: "",
    type: "RFQ",
    category_id: "",
    budget_estimate: "",
    currency: "BRL",
    closes_at: "",
    sealed_bid: false,
    lots: (() => {
      const quantidade = Number(parametros.get('quantidade') ?? '');
      if (!Number.isFinite(quantidade) || quantidade <= 0) return [];
      return [{
        id: newId(),
        title: produtoDaUrl || 'Item cotado',
        description: `Quantidade solicitada: ${quantidade}`,
        target_price: '',
      }];
    })(),
    criteria: [
      { id: newId(), label: "Preço Comercial", weight: 60, type: "numeric" },
      { id: newId(), label: "Prazo de Entrega", weight: 20, type: "numeric" },
      { id: newId(), label: "Qualidade Técnica", weight: 20, type: "scale_1_5" }
    ],
    invitations: fornecedoresDaUrl,
  });

  // Wizard longo e sem rascunho: fechar a aba no meio perdia tudo o que ja tinha
  // sido digitado. O snapshot e' o estado inicial (que ja vem da query string),
  // entao o aviso do navegador so aparece depois de uma edicao de verdade.
  const [formInicial] = useState(() => JSON.stringify(formData));
  useFormDirty(JSON.stringify(formData) !== formInicial && !orfao);

  const { data: categories = [] } = useQuery({
    queryKey: ['categorias'],
    queryFn: async () => {
      const { data } = await supabase.from('categorias').select('*').eq('ativo', true);
      return data || [];
    }
  });

  const {
    data: suppliers = [],
    isLoading: carregandoFornecedores,
    error: erroFornecedores,
  } = useQuery<FornecedorConvidavel[]>({
    queryKey: ['fornecedores-by-category', formData.category_id],
    queryFn: async () => {
      let query = supabase
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, email')
        // Fornecedor fora de 'ativo' nao pode ser convidado: o gatilho do banco grava
        // 'bloqueado' sozinho (compliance/desempenho) e 'inativo' equivale a excluido
        // (migration 20261207330000). Mesma regra dos demais seletores do app.
        .eq('status', 'ativo');
      
      if (formData.category_id) {
        // Buscar fornecedores que atendem esta categoria
        const { data: catSuppliers } = await supabase
          .from('fornecedor_categorias')
          .select('fornecedor_id')
          .eq('categoria_id', formData.category_id);
        
        if (catSuppliers && catSuppliers.length > 0) {
          const ids = catSuppliers.map(cs => cs.fornecedor_id);
          query = query.in('id', ids);
        }
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as FornecedorConvidavel[];
    }
  });

  const handleCreate = async () => {
    if (enviando || createEvent.isPending) return;

    if (orfao) {
      toast.error(
        `O evento ${orfao.numero} ficou lançado pela metade e não foi removido. Abra e cancele esse evento antes de lançar outro, senão fica duplicado.`
      );
      return;
    }

    const erroValidacao = validarRFx(formData, suppliers, new Date());
    if (erroValidacao) {
      toast.error(erroValidacao);
      return;
    }

    const tenantIdEvento = resolverTenantId(tenantId, organizationId);
    // Monta so quem tem e-mail de verdade: `email_contato` e' NOT NULL e
    // validarRFx ja barrou os sem e-mail, entao nada e' descartado aqui.
    const convidados = suppliers.flatMap(s => {
      if (!formData.invitations.includes(s.id)) return [];
      const email = s.email?.trim();
      return email ? [{ id: s.id, email }] : [];
    });

    const etapas: EtapaRFx[] = [];

    if (formData.lots.length > 0) {
      etapas.push({
        nome: 'os lotes',
        executar: async (eventId: string) => {
          const { error } = await supabase.from('sourcing_event_lots').insert(
            formData.lots.map(lot => ({
              event_id: eventId,
              tenant_id: tenantIdEvento,
              nome: lot.title,
              descricao: lot.description,
              preco_referencia: parseFloat(lot.target_price) || null
            }))
          );
          if (error) throw new Error(error.message);
        },
      });
    }

    if (formData.criteria.length > 0) {
      etapas.push({
        nome: 'os critérios',
        executar: async (eventId: string) => {
          const { error } = await supabase.from('sourcing_event_criteria').insert(
            formData.criteria.map(c => ({
              event_id: eventId,
              tenant_id: tenantIdEvento,
              nome: c.label,
              peso: c.weight,
              config: { type: c.type }
            }))
          );
          if (error) throw new Error(error.message);
        },
      });
    }

    if (convidados.length > 0) {
      etapas.push({
        nome: 'os convites',
        executar: async (eventId: string) => {
          const { error } = await supabase.from('sourcing_invitations').insert(
            convidados.map(s => ({
              event_id: eventId,
              tenant_id: tenantIdEvento,
              fornecedor_id: s.id,
              email_contato: s.email,
              token: crypto.randomUUID()
            }))
          );
          if (error) throw new Error(error.message);
        },
      });
    }

    setEnviando(true);
    try {
      const resultado = await criarRFxComCompensacao(
        async () => {
          const event = await createEvent.mutateAsync({
            title: formData.title,
            description: formData.description,
            type: UI_TYPE_TO_EVENT_TYPE[formData.type],
            category_id: formData.category_id || null,
            budget_estimate: parseFloat(formData.budget_estimate) || 0,
            currency: formData.currency,
            closes_at: new Date(formData.closes_at).toISOString(),
            sealed_bid: formData.sealed_bid,
            status: 'published'
          });
          return event ? { id: event.id, numero: event.numero } : null;
        },
        etapas,
        async (eventId: string) => {
          const { data, error } = await supabase
            .from('sourcing_events')
            .delete()
            .eq('id', eventId)
            .select('id');
          if (error) return { apagado: false, motivo: error.message };
          // DELETE barrado por policy de RLS devolve 0 linhas e nenhum erro.
          if (!data || data.length === 0) {
            return { apagado: false, motivo: 'sem permissão para remover o evento' };
          }
          return { apagado: true };
        },
      );

      if (!resultado.ok) {
        logger.error('RFxCreate.handleCreate', { error: resultado.mensagem });
        if (resultado.orfao) setOrfao(resultado.orfao);
        toast.error(resultado.mensagem);
        return;
      }

      navigate(`/sourcing/${resultado.eventId}`);
    } catch (err: unknown) {
      logger.error('RFxCreate.handleCreate', { error: err instanceof Error ? err.message : String(err) });
      toast.error('Não foi possível criar o evento. Nada foi gravado. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    
      <div className="max-w-4xl mx-auto space-y-6 pb-20">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/sourcing")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Novo Evento de Sourcing</h1>
            <p className="text-muted-foreground text-sm">Passo {step} de 4: {
              step === 1 ? "Informações Básicas" :
              step === 2 ? "Critérios e Pesos" :
              step === 3 ? "Lotes e Itens" :
              "Fornecedores Convidados"
            }</p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-8">
          {[1, 2, 3, 4].map(i => (
            <div 
              key={i} 
              className={`h-2 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </div>

        {step === 1 && (
          <Card className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="title">Título do Evento</Label>
                <Input 
                  id="title" 
                  placeholder="Ex: Aquisição de Laptops 2026" 
                  value={formData.title}
                  onChange={e => setFormData({...formData, title: e.target.value})}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="campo-rfxcreate-tipo-de-evento">Tipo de Evento</Label>
                <Select value={formData.type} onValueChange={v => setFormData({...formData, type: v as RFxUiType})}>
                  <SelectTrigger id="campo-rfxcreate-tipo-de-evento">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RFI">RFI (Informação)</SelectItem>
                    <SelectItem value="RFP">RFP (Proposta)</SelectItem>
                    <SelectItem value="RFQ">RFQ (Cotação)</SelectItem>
                    <SelectItem value="AUCTION">Leilão Reverso</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="campo-rfxcreate-categoria">Categoria</Label>
                <Select value={formData.category_id} onValueChange={v => setFormData({...formData, category_id: v})}>
                  <SelectTrigger id="campo-rfxcreate-categoria">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="campo-rfxcreate-estimativa-de-budget">Estimativa de Budget</Label>
                <Input id="campo-rfxcreate-estimativa-de-budget" 
                  type="number" 
                  placeholder="0,00" 
                  value={formData.budget_estimate}
                  onChange={e => setFormData({...formData, budget_estimate: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="campo-rfxcreate-data-de-fechamento">Data de Fechamento</Label>
                <Input id="campo-rfxcreate-data-de-fechamento" 
                  type="datetime-local" 
                  value={formData.closes_at}
                  onChange={e => setFormData({...formData, closes_at: e.target.value})}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="campo-rfxcreate-descricao-instrucoes">Descrição / Instruções</Label>
                <Textarea id="campo-rfxcreate-descricao-instrucoes" 
                  placeholder="Detalhes sobre o que está sendo comprado e regras do evento..." 
                  className="min-h-[100px]"
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>
            </div>
          </Card>
        )}

        {step === 2 && (
          <Card className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold">Rubrica de Avaliação</span>
              <Button variant="outline" size="sm" onClick={() => setFormData({
                ...formData,
                criteria: [...formData.criteria, { id: newId(), label: "", weight: 0, type: "numeric" }]
              })}>
                <Plus className="w-4 h-4 mr-2" /> Adicionar Critério
              </Button>
            </div>
            
            <div className="space-y-4">
              {formData.criteria.map((c, i) => (
                <div key={c.id ?? i} className="flex items-end gap-4 p-4 border rounded-lg bg-muted/30">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor={`campo-rfxcreate-nome-do-criterio-${i}`}>Nome do Critério</Label>
                    <Input id={`campo-rfxcreate-nome-do-criterio-${i}`}
                      value={c.label}
                      onChange={e => {
                        const newCriteria = [...formData.criteria];
                        newCriteria[i] = { ...newCriteria[i], label: e.target.value };
                        setFormData({...formData, criteria: newCriteria});
                      }}
                    />
                  </div>
                  <div className="w-24 space-y-2">
                    <Label htmlFor={`campo-rfxcreate-peso-${i}`}>Peso (%)</Label>
                    <Input id={`campo-rfxcreate-peso-${i}`}
                      type="number"
                      value={c.weight}
                      onChange={e => {
                        const newCriteria = [...formData.criteria];
                        newCriteria[i] = { ...newCriteria[i], weight: parseInt(e.target.value, 10) || 0 };
                        setFormData({...formData, criteria: newCriteria});
                      }}
                    />
                  </div>
                  <div className="w-40 space-y-2">
                    <Label htmlFor={`campo-rfxcreate-tipo-de-resposta-${i}`}>Tipo de Resposta</Label>
                    <Select
                      value={c.type}
                      onValueChange={v => {
                        const newCriteria = [...formData.criteria];
                        newCriteria[i] = { ...newCriteria[i], type: v as CriterionType };
                        setFormData({...formData, criteria: newCriteria});
                      }}
                    >
                      <SelectTrigger id={`campo-rfxcreate-tipo-de-resposta-${i}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="numeric">Numérico</SelectItem>
                        <SelectItem value="scale_1_5">Escala 1-5</SelectItem>
                        <SelectItem value="boolean">Sim/Não</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button variant="ghost" size="icon" className="text-destructive" onClick={() => {
                    setFormData({...formData, criteria: formData.criteria.filter((_, idx) => idx !== i)});
                  }}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-lg">
              <span className="font-semibold">Soma dos Pesos:</span>
              <Badge variant={formData.criteria.reduce((a, b) => a + b.weight, 0) === 100 ? "default" : "destructive"}>
                {formData.criteria.reduce((a, b) => a + b.weight, 0)}%
              </Badge>
            </div>
          </Card>
        )}

        {step === 3 && (
          <Card className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold">Lotes / Itens da Cotação</span>
              <Button variant="outline" size="sm" onClick={() => setFormData({
                ...formData,
                lots: [...formData.lots, { id: newId(), title: "", description: "", target_price: "" }]
              })}>
                <Plus className="w-4 h-4 mr-2" /> Adicionar Lote
              </Button>
            </div>

            <div className="space-y-4">
              {formData.lots.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-lg">
                  <p className="text-muted-foreground">Nenhum lote adicionado. O evento será considerado como lote único do budget total.</p>
                </div>
              ) : formData.lots.map((lot, i) => (
                <div key={lot.id ?? i} className="p-4 border rounded-lg space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor={`campo-rfxcreate-nome-do-lote-item-${i}`}>Nome do Lote/Item</Label>
                      <Input id={`campo-rfxcreate-nome-do-lote-item-${i}`}
                        value={lot.title}
                        onChange={e => {
                          const newLots = [...formData.lots];
                          newLots[i] = { ...newLots[i], title: e.target.value };
                          setFormData({...formData, lots: newLots});
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`campo-rfxcreate-preco-alvo-opcional-${i}`}>Preço Alvo (Opcional)</Label>
                      <Input id={`campo-rfxcreate-preco-alvo-opcional-${i}`}
                        type="number"
                        value={lot.target_price}
                        onChange={e => {
                          const newLots = [...formData.lots];
                          newLots[i] = { ...newLots[i], target_price: e.target.value };
                          setFormData({...formData, lots: newLots});
                        }}
                      />
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <Label htmlFor={`campo-rfxcreate-especificacoes-tecnicas-${i}`}>Especificações Técnicas</Label>
                      <Textarea id={`campo-rfxcreate-especificacoes-tecnicas-${i}`}
                        value={lot.description}
                        onChange={e => {
                          const newLots = [...formData.lots];
                          newLots[i] = { ...newLots[i], description: e.target.value };
                          setFormData({...formData, lots: newLots});
                        }}
                      />
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => {
                    setFormData({...formData, lots: formData.lots.filter((_, idx) => idx !== i)});
                  }}>
                    Remover Lote
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}

        {step === 4 && (
          <Card className="p-6 space-y-6">
            <div className="space-y-4">
              <Label htmlFor="campo-rfxcreate-convidar-fornecedores" className="text-lg font-semibold">Convidar Fornecedores</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input id="campo-rfxcreate-convidar-fornecedores"
                  className="pl-9"
                  placeholder="Buscar fornecedores na base..."
                  value={supplierSearch}
                  onChange={e => setSupplierSearch(e.target.value)}
                />
              </div>

              {carregandoFornecedores && (
                <div className="text-center py-12 border-2 border-dashed rounded-lg">
                  <p className="text-muted-foreground">Carregando fornecedores...</p>
                </div>
              )}

              {!carregandoFornecedores && erroFornecedores && (
                <div className="text-center py-12 border-2 border-dashed border-destructive/40 rounded-lg">
                  <p className="text-destructive text-sm">
                    Não foi possível carregar os fornecedores. Recarregue a página antes de lançar o evento.
                  </p>
                </div>
              )}

              {!carregandoFornecedores && !erroFornecedores && suppliers.length === 0 && (
                <div className="text-center py-12 border-2 border-dashed rounded-lg">
                  <p className="text-muted-foreground">
                    Nenhum fornecedor encontrado{formData.category_id ? ' para esta categoria' : ''}. O evento pode ser lançado sem convidados.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[400px] overflow-y-auto pr-2">
                {suppliers.filter(s => {
                  if (!supplierSearch.trim()) return true;
                  const q = supplierSearch.toLowerCase();
                  return (
                    s.razao_social?.toLowerCase().includes(q) ||
                    s.nome_fantasia?.toLowerCase().includes(q) ||
                    s.email?.toLowerCase().includes(q)
                  );
                }).map(s => {
                  const isSelected = formData.invitations.includes(s.id);
                  // `sourcing_invitations.email_contato` e' NOT NULL e nao ha
                  // envio automatico: sem e-mail o convite nao chega a ninguem.
                  const convidavel = temEmail(s);
                  const alternarConvidado = (fornecedor: typeof s) => {
                    if (!temEmail(fornecedor)) {
                      toast.error(`${fornecedor.razao_social || fornecedor.nome_fantasia || 'Fornecedor'} não tem e-mail cadastrado e não pode ser convidado.`);
                      return;
                    }
                    if (isSelected) {
                      setFormData({...formData, invitations: formData.invitations.filter(id => id !== fornecedor.id)});
                    } else {
                      setFormData({...formData, invitations: [...formData.invitations, fornecedor.id]});
                    }
                  };
                  return (
                    <div 
                      key={s.id} 
                      role="button"
                      tabIndex={convidavel ? 0 : -1}
                      aria-disabled={!convidavel}
                      aria-pressed={isSelected}
                      title={convidavel ? undefined : 'Fornecedor sem e-mail cadastrado: cadastre o e-mail para poder convidar'}
                      className={`p-3 border rounded-lg flex items-center justify-between transition-colors ${convidavel ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'} ${isSelected ? 'bg-primary/5 border-primary' : convidavel ? 'hover:bg-muted' : ''}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          alternarConvidado(s);
                        }
                      }}
                      onClick={() => alternarConvidado(s)}
                    >
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{s.razao_social}</span>
                        <span className="text-[10px] text-muted-foreground">{s.nome_fantasia || 'Sem nome fantasia'}</span>
                        {!convidavel && (
                          <span className="text-[10px] text-destructive">Sem e-mail cadastrado</span>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-primary" />}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 bg-muted rounded-lg flex items-center justify-between">
              <span className="text-sm font-medium">{formData.invitations.length} fornecedores selecionados</span>
              <Badge variant="secondary">O convite fica registrado com o e-mail do fornecedor; o envio não é automático</Badge>
            </div>
          </Card>
        )}

        {orfao && (
          <Card className="p-4 border-destructive bg-destructive/5 space-y-3">
            <p className="text-sm font-medium text-destructive">
              O evento {orfao.numero} foi lançado pela metade e a remoção automática falhou. Para não criar um evento duplicado, o lançamento está bloqueado: abra o evento {orfao.numero} e cancele.
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate(`/sourcing/${orfao.id}`)}>
              Abrir evento {orfao.numero}
            </Button>
          </Card>
        )}

        {/* Footer Actions */}
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-4xl px-4 flex justify-between">
          <Button 
            variant="outline" 
            disabled={step === 1}
            onClick={() => setStep(step - 1)}
          >
            Anterior
          </Button>
          
          <div className="flex gap-2">
            <Button variant="ghost" className="gap-2" onClick={() => navigate("/sourcing")}>
              Cancelar
            </Button>
            
            {step < 4 ? (
              <Button onClick={() => setStep(step + 1)}>
                Próximo Passo
              </Button>
            ) : (
              <Button className="gap-2" onClick={handleCreate} disabled={enviando || createEvent.isPending || !!orfao}>
                <Send className="w-4 h-4" />
                {enviando || createEvent.isPending ? 'Lançando...' : 'Lançar Evento'}
              </Button>
            )}
          </div>
        </div>
      </div>
    
  );
};

export default RFxCreate;
