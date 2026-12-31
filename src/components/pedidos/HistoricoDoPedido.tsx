import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export interface PedidoDoHistorico {
  id: string;
  numero?: string | null;
  status: string;
  created_at?: string | null;
  solicitacao_id?: string | null;
}

interface ItemGravado { id: string; descricao: string | null; quantidade: number; created_at: string | null }
interface AprovacaoGravada { id: string; created_at: string; acao: string; usuario_nome: string | null; detalhes: Json | null }

export interface EventoDoPedido {
  id: string;
  quando: string;
  titulo: string;
  detalhe?: string;
  autor?: string | null;
}

const comentarioDe = (detalhes: Json | null): string | undefined => {
  if (typeof detalhes === "string") return detalhes || undefined;
  if (!detalhes || typeof detalhes !== "object" || Array.isArray(detalhes)) return undefined;
  return typeof detalhes.comentario === "string" ? detalhes.comentario || undefined : undefined;
};

/** Só o que está gravado: abertura, itens e as decisões da solicitação de origem. */
export function montarHistoricoDoPedido(
  pedido: PedidoDoHistorico,
  itens: ReadonlyArray<ItemGravado>,
  aprovacoes: ReadonlyArray<AprovacaoGravada>,
): EventoDoPedido[] {
  const eventos: EventoDoPedido[] = aprovacoes.map((a) => ({
    id: `aprovacao-${a.id}`,
    quando: a.created_at,
    titulo: `Aprovação: ${a.acao.replace(/_/g, " ")}`,
    detalhe: comentarioDe(a.detalhes),
    autor: a.usuario_nome,
  }));
  if (pedido.created_at) {
    eventos.push({ id: "abertura", quando: pedido.created_at, titulo: `Pedido ${pedido.numero ?? ""} criado`.replace("  ", " ") });
  }
  for (const i of itens) {
    const quando = i.created_at ?? pedido.created_at;
    if (quando) eventos.push({ id: `item-${i.id}`, quando, titulo: "Item incluído", detalhe: `${i.quantidade}x ${i.descricao || "sem descrição"}` });
  }
  return eventos.sort((a, b) => Date.parse(a.quando) - Date.parse(b.quando));
}

export function HistoricoDoPedido({ pedido }: { pedido: PedidoDoHistorico }) {
  const { data: eventos = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["pedido-historico", pedido.id, pedido.solicitacao_id, pedido.status],
    queryFn: async () => {
      const [itens, aprovacoes] = await Promise.all([
        supabase.from("pedido_itens").select("id, descricao, quantidade, created_at").eq("pedido_id", pedido.id),
        pedido.solicitacao_id
          ? supabase.from("approval_history").select("id, created_at, acao, usuario_nome, detalhes")
              .eq("solicitacao_id", pedido.solicitacao_id)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (itens.error) throw itens.error;
      if (aprovacoes.error) throw aprovacoes.error;
      return montarHistoricoDoPedido(pedido, itens.data ?? [], aprovacoes.data ?? []);
    },
  });

  return (
    <Card className="p-6 mb-6 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl">
      <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.3em] mb-4">Histórico do pedido</h4>
      {isLoading ? (
        <p className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">Carregando histórico...</p>
      ) : isError ? (
        <div className="text-center space-y-3">
          <p role="alert" className="text-xs text-destructive">Não foi possível ler o histórico do pedido.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar de novo</Button>
        </div>
      ) : eventos.length === 0 ? (
        <p className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">Nenhum evento registrado para este pedido.</p>
      ) : (
        <ol className="relative border-l border-white/10 ml-2 space-y-4">
          {eventos.map((ev) => (
            <li key={ev.id} className="ml-5">
              <span aria-hidden className="absolute -left-[5px] mt-1.5 h-[9px] w-[9px] rounded-full bg-violet-500" />
              <p className="text-[11px] font-bold text-white uppercase tracking-tight">{ev.titulo}</p>
              {ev.detalhe && <p className="text-[11px] text-zinc-400">{ev.detalhe}</p>}
              <p className="text-[9px] text-zinc-600 uppercase tracking-widest mt-1">
                {format(new Date(ev.quando), "dd/MM/yyyy HH:mm")}
                {ev.autor ? ` - ${ev.autor}` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
