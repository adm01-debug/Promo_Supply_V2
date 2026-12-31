import { AlertTriangle, CheckCircle2, ClipboardCheck, Loader2 } from "lucide-react";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { ptBR } from "date-fns/locale/pt-BR";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { MOTIVO_DO_SALDO_RETIDO } from "@/hooks/usePedidoOcorrencias";
import { cn } from "@/lib/utils";

/**
 * RN-21 / DD-48: o que o conferente do fabricante devolveu pela triagem (`triagem.ok` do Estoki).
 *
 * O evento chega sem ninguem olhando (edge `eventos-inbox` -> RPC `registrar_triagem_ok`), entao a
 * recusa nao pode existir apenas no log do Postgres: Compras precisa ver, na propria OC, se o saldo
 * do fabricado foi liberado, se ficou retido por entrega parcial ou se ha divergencia a resolver.
 * A RPC grava `triagem_ok_em` + `triagem_resumo` em `pedidos`; este cartao so le esses dois campos.
 */
export interface TriagemResumo {
  resultado?: string | null;
  liberacao?: string | null;
  quantidade_aprovada?: number | string | null;
  quantidade_recebida?: number | string | null;
  quantidade_reprovada?: number | string | null;
  quantidade_liberada?: number | string | null;
  lote?: string | null;
  estoki_triagem_id?: string | null;
  estoki_lote_id?: string | null;
  recebido_em?: string | null;
}

function numero(valor: number | string | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : null;
}

function lerResumo(resumo: unknown): TriagemResumo {
  if (!resumo || typeof resumo !== "object" || Array.isArray(resumo)) return {};
  return resumo as TriagemResumo;
}

type Situacao = "liberado" | "retido" | "divergente";

function situacaoDe(resumo: TriagemResumo, retidoPor?: string | null): Situacao {
  if (retidoPor === null) return "liberado";
  if (retidoPor) return retidoPor === "peca_reprovada" || retidoPor === "triagem_repetida" ? "divergente" : "retido";
  const reprovada = numero(resumo.quantidade_reprovada) ?? 0;
  const resultado = (resumo.resultado ?? "").toLowerCase();
  if (reprovada > 0 || resultado.includes("reprov") || resultado.includes("diverg")) return "divergente";
  if (resumo.liberacao === "parcial") return "retido";
  return "liberado";
}

const APARENCIA: Record<Situacao, { titulo: string; explicacao: string; cor: string; icone: typeof CheckCircle2 }> = {
  liberado: {
    titulo: "Triagem aprovada — saldo liberado",
    explicacao: "O fabricante confirmou a entrega e a parcela do saldo seguiu para o Financeiro.",
    cor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    icone: CheckCircle2,
  },
  retido: {
    titulo: "Triagem parcial — saldo retido",
    explicacao: "Veio menos do que a OC aprovou. A parcela do saldo continua retida ate uma nova triagem total ou a conferencia de Compras.",
    cor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    icone: AlertTriangle,
  },
  divergente: {
    titulo: "Divergencia na triagem — resolver antes de pagar",
    explicacao: "Ha peca reprovada ou resultado divergente. Confira o lote com o conferente; enquanto isso o saldo nao e liberado.",
    cor: "bg-rose-500/10 text-rose-400 border-rose-500/20",
    icone: AlertTriangle,
  },
};

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <>
      <dt className="text-zinc-600">{rotulo}</dt>
      <dd className="text-zinc-300 font-black">{valor}</dd>
    </>
  );
}

export function TriagemRecebimentoCard({
  triagemOkEm,
  resumo,
  carregando = false,
  retidoPor,
}: {
  triagemOkEm: string | null | undefined;
  resumo: unknown;
  carregando?: boolean;
  /** `saldo_retido_por` do banco, que soma todas as triagens. Sem ele, vale so o ultimo aviso. */
  retidoPor?: string | null;
}) {
  if (carregando) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Carregando triagem do fabricante" />;
  }
  if (!triagemOkEm) return null;

  const dados = lerResumo(resumo);
  const situacao = situacaoDe(dados, retidoPor);
  const motivo = retidoPor ? MOTIVO_DO_SALDO_RETIDO[retidoPor] : undefined;
  const aparencia = APARENCIA[situacao];
  const Icone = aparencia.icone;

  const quando = (() => {
    const bruto = dados.recebido_em || triagemOkEm;
    const data = parseISO(bruto);
    return Number.isNaN(data.getTime()) ? bruto : format(data, "dd/MM/yyyy HH:mm", { locale: ptBR });
  })();

  const quantidades = [
    numero(dados.quantidade_aprovada) !== null ? `aprovado ${numero(dados.quantidade_aprovada)}` : null,
    numero(dados.quantidade_recebida) !== null ? `recebido ${numero(dados.quantidade_recebida)}` : null,
    (numero(dados.quantidade_reprovada) ?? 0) > 0 ? `reprovado ${numero(dados.quantidade_reprovada)}` : null,
  ].filter(Boolean) as string[];

  return (
    <Card className="p-8 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl space-y-6" data-testid="triagem-recebimento">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-sky-400" />
          Triagem do fabricante
        </h3>
        <Badge variant="outline" className={cn("text-[10px] font-black uppercase tracking-widest px-4 py-1.5", aparencia.cor)}>
          {situacao === "liberado" ? "LIBERADO" : situacao === "retido" ? "SALDO RETIDO" : "DIVERGENTE"}
        </Badge>
      </div>

      <div className={cn("flex items-start gap-3 rounded-2xl border p-4", aparencia.cor)}>
        <Icone className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-[11px] font-black uppercase tracking-widest">{aparencia.titulo}</p>
          <p className="text-xs text-zinc-400 leading-relaxed">{motivo ? `O saldo não sai porque ${motivo}.` : aparencia.explicacao}</p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[10px] uppercase tracking-widest font-black">
        <Linha rotulo="Recebido em" valor={quando} />
        {quantidades.length > 0 && <Linha rotulo="Quantidades" valor={quantidades.join(" · ")} />}
        {dados.lote && <Linha rotulo="Lote" valor={dados.lote} />}
        {dados.estoki_triagem_id && <Linha rotulo="Triagem Estoki" valor={dados.estoki_triagem_id} />}
        {dados.resultado && <Linha rotulo="Resultado" valor={dados.resultado} />}
      </dl>
    </Card>
  );
}