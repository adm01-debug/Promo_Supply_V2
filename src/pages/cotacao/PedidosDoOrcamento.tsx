import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Loader2 } from "lucide-react";
import { EliteButton } from "@/components/atoms/EliteButton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { enderecoDaFoto, usePedidosDeCotacao, type PedidoDeCotacao, type RespostaDeCotacao } from "@/features/cotacoes";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useFornecedores } from "@/hooks/useFornecedores";
import { toast } from "@/lib/feedbackToast";

const PERGUNTAS = [
  { campo: "frete_incluso", texto: "O custo já inclui o frete?" },
  { campo: "ipi_incluso", texto: "O custo já inclui o IPI?" },
  { campo: "gravacao_inclusa", texto: "O custo já inclui a gravação?" },
] as const;

const VAZIO = {
  fornecedor_id: "", custo_unitario: "", quantidade_cotada: "", prazo_entrega_dias_uteis: "", validade_ate: "",
  frete_incluso: "", ipi_incluso: "", gravacao_inclusa: "",
};
export type FormularioDeResposta = typeof VAZIO;

const numero = (v: string) => Number(v.trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));

/** Confere o preenchimento e monta a resposta; em falta, devolve a frase para a pessoa. */
export function montarResposta(f: FormularioDeResposta): RespostaDeCotacao | string {
  if (!f.fornecedor_id) return "Escolha quem passou o preço.";
  const custo = numero(f.custo_unitario);
  if (!(custo > 0)) return "Diga o custo por peça.";
  const quantidade = numero(f.quantidade_cotada);
  if (!(quantidade > 0)) return "Diga a quantidade cotada.";
  const prazo = Number(f.prazo_entrega_dias_uteis);
  if (!Number.isInteger(prazo) || prazo <= 0) return "Diga o prazo de entrega, em dias úteis.";
  if (!f.validade_ate) return "Diga até quando o preço vale.";
  const semResposta = PERGUNTAS.find(p => !f[p.campo]);
  if (semResposta) return `Falta responder: ${semResposta.texto}`;
  return {
    resultado: "cotado",
    fornecedor_id: f.fornecedor_id,
    custo_unitario: custo,
    quantidade_cotada: quantidade,
    prazo_entrega_dias_uteis: prazo,
    validade_ate: f.validade_ate,
    frete_incluso: f.frete_incluso === "sim",
    ipi_incluso: f.ipi_incluso === "sim",
    gravacao_inclusa: f.gravacao_inclusa === "sim",
  };
}

export function comoVem(g: PedidoDeCotacao["gravacao"]): string {
  if (!g) return "Peça lisa";
  const partes = [g.tecnica, g.local, g.cores ? `${g.cores} ${g.cores === 1 ? "cor" : "cores"}` : null].filter(Boolean);
  return partes.length ? `Gravada: ${partes.join(", ")}` : "Gravada: ver o orçamento";
}

/**
 * Busca no servidor: são quase 2 mil fornecedores, e a lista inteira passa do teto de linhas
 * por consulta (o fim do alfabeto não apareceria).
 */
function EscolhaDeFornecedor({ escolhido, aoEscolher }: { escolhido: string; aoEscolher: (id: string) => void }) {
  const [busca, setBusca] = useState("");
  const [nome, setNome] = useState("");
  const termo = useDebouncedValue(busca.trim(), 300);
  const { fornecedores, loading } = useFornecedores({ search: termo, page: 1, pageSize: 8 });

  if (escolhido) {
    return (
      <div>
        <p className="text-sm font-medium">Fornecedor que passou o preço</p>
        <div className="flex items-center justify-between gap-2">
          <span>{nome}</span>
          <EliteButton variant="outline" onClick={() => aoEscolher("")}>Trocar</EliteButton>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Label htmlFor="po-fornecedor">Fornecedor que passou o preço</Label>
      <Input id="po-fornecedor" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome ou CNPJ" />
      {termo.length >= 2 && (loading ? (
        <p className="text-sm text-muted-foreground">Procurando...</p>
      ) : fornecedores.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum fornecedor com esse nome ou CNPJ.</p>
      ) : (
        <ul className="max-h-48 overflow-y-auto rounded-md border">
          {fornecedores.map(f => (
            <li key={f.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => { setNome(f.nome_fantasia || f.razao_social); aoEscolher(f.id); }}
              >
                {f.nome_fantasia || f.razao_social}
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/** Itens fora do catálogo que o vendedor precisa de custo. Some quando não há pedido aberto. */
export function PedidosDoOrcamento() {
  const { pedidos, erro, responder, respondendo } = usePedidosDeCotacao();
  const [aberto, setAberto] = useState<{ pedido: PedidoDeCotacao; modo: "cotar" | "sem" } | null>(null);
  const [form, setForm] = useState<FormularioDeResposta>(VAZIO);
  const [motivo, setMotivo] = useState("");
  const [foto, setFoto] = useState<{ pedido: PedidoDeCotacao; url: string | null } | null>(null);
  const mudar = (campo: keyof FormularioDeResposta) => (v: string) => setForm(f => ({ ...f, [campo]: v }));

  function abrir(pedido: PedidoDeCotacao, modo: "cotar" | "sem") {
    setForm({ ...VAZIO, quantidade_cotada: String(pedido.quantidade).replace(".", ",") });
    setMotivo("");
    setAberto({ pedido, modo });
  }

  async function verFoto(pedido: PedidoDeCotacao) {
    setFoto({ pedido, url: null });
    try {
      const url = await enderecoDaFoto(pedido.id);
      setFoto(atual => (atual?.pedido.id === pedido.id ? { pedido, url } : atual));
    } catch (falha) {
      setFoto(null);
      toast.error((falha as Error).message);
    }
  }

  async function enviar() {
    if (!aberto) return;
    const resposta = aberto.modo === "cotar"
      ? montarResposta(form)
      : motivo.trim() ? { resultado: "sem_fornecedor" as const, motivo: motivo.trim() } : "Diga por que não há fornecedor.";
    if (typeof resposta === "string") {
      toast.error(resposta);
      return;
    }
    if (await responder(aberto.pedido.id, resposta)) setAberto(null);
  }

  if (erro) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-4 text-sm" role="alert">Não foi possível carregar os pedidos do orçamento: {erro}</CardContent>
      </Card>
    );
  }
  if (pedidos.length === 0) return null;

  return (
    <section aria-labelledby="pedidos-do-orcamento" className="space-y-3">
      <h2 id="pedidos-do-orcamento" className="text-lg font-semibold">Vendedores esperando custo ({pedidos.length})</h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {pedidos.map(p => (
          <li key={p.id}>
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{p.descricao}</p>
                  <Badge variant="outline">{p.quantidade.toLocaleString("pt-BR")} un</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Orçamento {p.orcamento_numero}{p.revisao > 1 && `, revisão ${p.revisao}`} · {comoVem(p.gravacao)}
                  {p.responder_ate && ` · cliente espera até ${format(parseISO(p.responder_ate), "dd/MM 'às' HH:mm")}`}
                </p>
                {p.observacao && <p className="text-sm">{p.observacao}</p>}
                <div className="flex flex-wrap gap-2">
                  <EliteButton onClick={() => abrir(p, "cotar")}>Responder custo</EliteButton>
                  <EliteButton variant="outline" onClick={() => abrir(p, "sem")}>Não há fornecedor</EliteButton>
                  {p.foto_ref && <EliteButton variant="outline" onClick={() => verFoto(p)}>Ver foto</EliteButton>}
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      <Dialog open={!!foto} onOpenChange={v => { if (!v) setFoto(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Foto do orçamento</DialogTitle>
            <DialogDescription>{foto?.pedido.descricao}</DialogDescription>
          </DialogHeader>
          {foto?.url
            ? <img src={foto.url} alt={`Foto enviada pelo vendedor: ${foto.pedido.descricao}`} className="max-h-[70vh] w-full object-contain" />
            : <Loader2 className="mx-auto h-6 w-6 animate-spin" aria-label="Abrindo a foto" />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!aberto} onOpenChange={v => { if (!v && !respondendo) setAberto(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{aberto?.modo === "sem" ? "Não há fornecedor" : "Responder custo"}</DialogTitle>
            <DialogDescription>
              {aberto && `${aberto.pedido.descricao}, ${aberto.pedido.quantidade.toLocaleString("pt-BR")} un. ${comoVem(aberto.pedido.gravacao)}.`}
            </DialogDescription>
          </DialogHeader>
          {aberto?.modo === "sem" ? (
            <div>
              <Label htmlFor="po-motivo">Motivo</Label>
              <Textarea id="po-motivo" value={motivo} onChange={e => setMotivo(e.target.value)} rows={3} />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <EscolhaDeFornecedor escolhido={form.fornecedor_id} aoEscolher={mudar("fornecedor_id")} />
              </div>
              <div>
                <Label htmlFor="po-custo">Custo por peça (R$)</Label>
                <Input id="po-custo" inputMode="decimal" value={form.custo_unitario} onChange={e => mudar("custo_unitario")(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="po-quantidade">Quantidade cotada</Label>
                <Input id="po-quantidade" inputMode="decimal" value={form.quantidade_cotada} onChange={e => mudar("quantidade_cotada")(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="po-prazo">Prazo de entrega (dias úteis)</Label>
                <Input id="po-prazo" inputMode="numeric" value={form.prazo_entrega_dias_uteis} onChange={e => mudar("prazo_entrega_dias_uteis")(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="po-validade">Preço vale até</Label>
                <Input id="po-validade" type="date" value={form.validade_ate} onChange={e => mudar("validade_ate")(e.target.value)} />
              </div>
              {PERGUNTAS.map(p => (
                <div key={p.campo}>
                  <Label htmlFor={`po-${p.campo}`}>{p.texto}</Label>
                  <Select value={form[p.campo]} onValueChange={mudar(p.campo)}>
                    <SelectTrigger id={`po-${p.campo}`}><SelectValue placeholder="Escolha" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sim">Sim</SelectItem>
                      <SelectItem value="nao">Não</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <EliteButton variant="outline" onClick={() => setAberto(null)} disabled={respondendo}>Voltar</EliteButton>
            <EliteButton onClick={enviar} disabled={respondendo}>
              {respondendo && <Loader2 className="h-4 w-4 mr-2 animate-spin" />} Salvar resposta
            </EliteButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
