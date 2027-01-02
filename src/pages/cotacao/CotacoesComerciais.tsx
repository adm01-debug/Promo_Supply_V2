import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, Plus, Search, Trash2, Trophy, Zap } from "lucide-react";
import { ElitePageWrapper } from "@/components/organisms/ElitePageWrapper";
import { EliteButton } from "@/components/atoms/EliteButton";
import { IllustratedEmptyState } from "@/components/ui/illustrated-empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useFornecedores } from "@/hooks/useFornecedores";
import { useCotacoesComerciais, type CotacaoComercial } from "@/features/cotacoes";
import { toast } from "@/lib/feedbackToast";
import { formatCurrency } from "@/lib/utils";
import {
  TECNICAS_DE_GRAVACAO, agruparPropostas, resumoDoGrupo, totalDaProposta, validarNovaProposta,
  type NovaProposta, type PropostaParaRanking, type TipoDeCotacaoComercial,
} from "./cotacaoComercial";
import { PedidosDoOrcamento } from "./PedidosDoOrcamento";

const FORMULARIO_VAZIO = {
  tipo: "comercial" as TipoDeCotacaoComercial,
  descricao_item: "",
  tecnica: "",
  fornecedor_id: "",
  quantidade: "1",
  valor_unitario: "",
  valor_frete: "",
  prazo_entrega: "",
  condicao_pagamento: "",
  validade_proposta: "",
  observacoes: "",
};

function nomeDoFornecedor(c: CotacaoComercial): string {
  return c.fornecedor?.nome_fantasia || c.fornecedor?.razao_social || "Fornecedor não informado";
}

function paraRanking(c: CotacaoComercial): PropostaParaRanking {
  return {
    id: c.id,
    fornecedor: nomeDoFornecedor(c),
    tipo: c.tipo,
    descricao_item: c.descricao_item,
    tecnica: c.tecnica_gravacao,
    valor_total: Number(c.valor_total) || 0,
    prazo_entrega: Number(c.prazo_entrega) || 0,
    condicao_pagamento: c.condicao_pagamento,
    selecionada: c.selecionada,
    created_at: c.created_at,
  };
}

const ROTULO_TIPO: Record<string, string> = {
  comercial: "Comercial",
  servico_gravacao: "Gravação",
};

/**
 * RB-040: cotacao comercial (produto fora do catalogo) e de gravacao, sem
 * solicitacao de material. E o equivalente das SPAs "Cotacoes Comercial"
 * (2018) e "Cotacao Gravacao" (2034) do Bitrix.
 */
export default function CotacoesComerciais() {
  const navigate = useNavigate();
  const { fornecedores } = useFornecedores();
  const { cotacoes, loading, faltaMigration, refetch, createCotacaoComercial, excluirCotacaoComercial } =
    useCotacoesComerciais();

  const [busca, setBusca] = useState("");
  const [mostrarForm, setMostrarForm] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(FORMULARIO_VAZIO);
  const [aExcluir, setAExcluir] = useState<CotacaoComercial | null>(null);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    if (!termo) return cotacoes;
    return cotacoes.filter(c =>
      [c.numero, c.descricao_item, c.tecnica_gravacao, nomeDoFornecedor(c)]
        .filter(Boolean)
        .some(v => String(v).toLocaleLowerCase("pt-BR").includes(termo)),
    );
  }, [cotacoes, busca]);

  const grupos = useMemo(() => agruparPropostas(filtradas.map(paraRanking)), [filtradas]);

  const propostasParaSalvar: Partial<NovaProposta> = {
    tipo: form.tipo,
    descricao_item: form.tipo === "comercial" ? form.descricao_item : form.tecnica,
    tecnica: form.tecnica,
    fornecedor_id: form.fornecedor_id,
    quantidade: Number(form.quantidade),
    valor_unitario: Number(form.valor_unitario.replace(",", ".")),
    valor_frete: form.valor_frete ? Number(form.valor_frete.replace(",", ".")) : 0,
    prazo_entrega: Number(form.prazo_entrega),
  };
  const totalPrevisto = Number.isFinite(propostasParaSalvar.valor_unitario)
    && Number.isFinite(propostasParaSalvar.quantidade)
    ? totalDaProposta({
        quantidade: propostasParaSalvar.quantidade ?? 0,
        valor_unitario: propostasParaSalvar.valor_unitario ?? 0,
        valor_frete: propostasParaSalvar.valor_frete ?? 0,
      })
    : 0;

  async function salvar() {
    const validacao = validarNovaProposta(propostasParaSalvar);
    if (!validacao.ok) {
      toast.error(validacao.erro);
      return;
    }
    setSalvando(true);
    const criada = await createCotacaoComercial({
      tipo: form.tipo === "comercial" ? "comercial" : "servico_gravacao",
      fornecedor_id: form.fornecedor_id,
      descricao_item: form.descricao_item,
      tecnica_gravacao: form.tecnica,
      quantidade: propostasParaSalvar.quantidade ?? 1,
      valor_unitario: propostasParaSalvar.valor_unitario ?? 0,
      valor_frete: propostasParaSalvar.valor_frete ?? 0,
      prazo_entrega: propostasParaSalvar.prazo_entrega ?? 0,
      condicao_pagamento: form.condicao_pagamento || undefined,
      validade_proposta: form.validade_proposta || undefined,
      observacoes: form.observacoes || undefined,
    });
    setSalvando(false);
    if (criada) {
      setForm(FORMULARIO_VAZIO);
      setMostrarForm(false);
    }
  }

  return (
    <ElitePageWrapper>
      <div className="container mx-auto p-4 md:p-6 space-y-6">
        <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Cotações comerciais e de gravação</h1>
            <p className="text-sm text-muted-foreground">
              Produto fora do catálogo e preço de gravadora, sem solicitação de material: dois rankings por item
              (mais barato e mais rápido) e o histórico de preço por produto e por gravadora.
            </p>
          </div>
          <div className="flex gap-2">
            <EliteButton variant="outline" onClick={() => refetch()}>
              <Search className="h-4 w-4 mr-2" /> Atualizar
            </EliteButton>
            <EliteButton onClick={() => setMostrarForm(v => !v)}>
              <Plus className="h-4 w-4 mr-2" /> Nova cotação
            </EliteButton>
          </div>
        </header>

        {faltaMigration && (
          <Card className="border-amber-500/40">
            <CardContent className="p-4 text-sm">
              O banco ainda não tem as colunas de cotações comerciais (migration RB-040 pendente de aplicação).
              A tela lista e salva assim que ela estiver em produção.
            </CardContent>
          </Card>
        )}

        <PedidosDoOrcamento />

        {mostrarForm && (
          <Card>
            <CardContent className="p-4 grid gap-3 md:grid-cols-2">
              <div className="md:col-span-2 flex flex-wrap gap-2">
                {(["comercial", "servico_gravacao"] as const).map(tipo => (
                  <EliteButton
                    key={tipo}
                    variant={form.tipo === tipo ? "default" : "outline"}
                    onClick={() => setForm(f => ({ ...f, tipo }))}
                  >
                    {ROTULO_TIPO[tipo]}
                  </EliteButton>
                ))}
              </div>

              {form.tipo === "comercial" ? (
                <div className="md:col-span-2">
                  <Label htmlFor="cc-descricao">Produto cotado (fora do catálogo)</Label>
                  <Input
                    id="cc-descricao" value={form.descricao_item}
                    onChange={e => setForm(f => ({ ...f, descricao_item: e.target.value }))}
                    placeholder="Ex.: Caneca térmica 500ml inox"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <Label htmlFor="cc-tecnica">Técnica de gravação</Label>
                    <Select
                      value={form.tecnica}
                      onValueChange={v => setForm(f => ({ ...f, tecnica: v }))}
                    >
                      <SelectTrigger><SelectValue placeholder="Escolha a técnica" /></SelectTrigger>
                      <SelectContent>
                        {TECNICAS_DE_GRAVACAO.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="cc-peca">Peça gravada (opcional)</Label>
                    <Input
                      id="cc-peca"
                      value={form.descricao_item}
                      onChange={e => setForm(f => ({ ...f, descricao_item: e.target.value }))}
                      placeholder="Ex.: Caneta de metal"
                    />
                  </div>
                </>
              )}

              <div className="md:col-span-2">
                <Label htmlFor="cc-fornecedor">Fornecedor que passou o preço</Label>
                <Select value={form.fornecedor_id} onValueChange={v => setForm(f => ({ ...f, fornecedor_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Escolha o fornecedor" /></SelectTrigger>
                  <SelectContent>
                    {(fornecedores ?? []).map(f => (
                      <SelectItem key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="cc-quantidade">Quantidade</Label>
                <Input
                  id="cc-quantidade"
                  inputMode="numeric"
                  value={form.quantidade}
                  onChange={e => setForm(f => ({ ...f, quantidade: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="cc-unitario">Valor unitário (R$)</Label>
                <Input
                  id="cc-unitario" inputMode="decimal"
                  value={form.valor_unitario}
                  onChange={e => setForm(f => ({ ...f, valor_unitario: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="cc-frete">Frete (R$)</Label>
                <Input
                  id="cc-frete" inputMode="decimal"
                  value={form.valor_frete}
                  onChange={e => setForm(f => ({ ...f, valor_frete: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="cc-prazo">Prazo de entrega (dias úteis)</Label>
                <Input
                  id="cc-prazo" inputMode="numeric"
                  value={form.prazo_entrega}
                  onChange={e => setForm(f => ({ ...f, prazo_entrega: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="cc-pagamento">Condição de pagamento</Label>
                <Input
                  id="cc-pagamento" value={form.condicao_pagamento}
                  onChange={e => setForm(f => ({ ...f, condicao_pagamento: e.target.value }))}
                  placeholder="Ex.: 30/60 dias"
                />
              </div>
              <div>
                <Label htmlFor="cc-validade">Validade da proposta</Label>
                <Input
                  id="cc-validade" type="date"
                  value={form.validade_proposta}
                  onChange={e => setForm(f => ({ ...f, validade_proposta: e.target.value }))}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="cc-obs">Observações</Label>
                <Textarea
                  id="cc-obs" value={form.observacoes}
                  onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))}
                  rows={2}
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  Total desta proposta: <strong>{formatCurrency(totalPrevisto)}</strong>
                </span>
                <div className="flex gap-2">
                  <EliteButton variant="outline" onClick={() => setMostrarForm(false)}>Cancelar</EliteButton>
                  <EliteButton onClick={salvar} disabled={salvando}>
                    {salvando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Salvar cotação
                  </EliteButton>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por produto, técnica, fornecedor ou número"
            value={busca}
            onChange={e => setBusca(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : grupos.length === 0 ? (
          <IllustratedEmptyState
            title="Nenhuma cotação comercial ou de gravação"
            description="Registre o preço que o fornecedor passou no WhatsApp para entrar no ranking e no histórico."
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {grupos.map(grupo => {
              const resumo = resumoDoGrupo(grupo);
              return (
                <Card key={grupo.chave}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold">{grupo.rotulo}</h2>
                        <p className="text-xs text-muted-foreground">
                          {resumo.propostas} proposta(s) · menor {formatCurrency(resumo.menor)} · média{" "}
                          {formatCurrency(resumo.medio)}
                        </p>
                      </div>
                      <Badge variant="secondary">{ROTULO_TIPO[grupo.tipo]}</Badge>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border p-2">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Trophy className="h-3 w-3" /> Mais barato
                        </div>
                        {grupo.maisBarato ? (
                          <p className="text-sm">
                            <strong>{grupo.maisBarato.fornecedor}</strong> ·{" "}
                            {formatCurrency(grupo.maisBarato.valor_total)} · {grupo.maisBarato.prazo_entrega}d
                          </p>
                        ) : <p className="text-sm text-muted-foreground">—</p>}
                      </div>
                      <div className="rounded-lg border p-2">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Zap className="h-3 w-3" /> Mais rápido
                        </div>
                        {grupo.maisRapido ? (
                          <p className="text-sm">
                            <strong>{grupo.maisRapido.fornecedor}</strong> · {grupo.maisRapido.prazo_entrega}d ·{" "}
                            {formatCurrency(grupo.maisRapido.valor_total)}
                          </p>
                        ) : <p className="text-sm text-muted-foreground">—</p>}
                      </div>
                    </div>

                    <ul className="divide-y text-sm">
                      {grupo.propostas.map(p => (
                        <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
                          <span className="truncate">
                            {p.fornecedor}
                            {p.condicao_pagamento ? ` · ${p.condicao_pagamento}` : ""}
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span>{formatCurrency(p.valor_total)}</span>
                            <span className="text-muted-foreground">{p.prazo_entrega}d</span>
                            <button
                              type="button"
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => setAExcluir(cotacoes.find(c => c.id === p.id) ?? null)}
                              aria-label="Excluir cotação"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <EliteButton variant="ghost" onClick={() => navigate("/cotacao")}>
          Ir para cotações de solicitação <ArrowRight className="h-4 w-4 ml-2" />
        </EliteButton>
      </div>

      <AlertDialog open={!!aExcluir} onOpenChange={aberto => { if (!aberto) setAExcluir(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cotação {aExcluir?.numero}?</AlertDialogTitle>
            <AlertDialogDescription>
              A proposta sai do ranking e do histórico. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={async () => {
              if (aExcluir) await excluirCotacaoComercial(aExcluir.id);
              setAExcluir(null);
            }}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ElitePageWrapper>
  );
}
