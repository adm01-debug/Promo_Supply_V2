
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, DollarSign, Clock, Star, ArrowRight, Package, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface SupplierEcosystemSectionProps {
  produtoId?: string | null;
  produtoNome: string;
  solicitacaoId?: string | null;
}

const formatarBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Cotacao do mesmo fornecedor em OUTRA solicitacao. */
export type CotacaoAnterior = {
  fornecedor_id: string | null;
  valor_unitario: number | string | null;
  created_at?: string | null;
};

export type HistoricoDoFornecedor = {
  /** Quantas vezes o fornecedor cotou em outras solicitacoes. */
  cotacoesAnteriores: number;
  /** Media do preco unitario dessas cotacoes (ignora valor nulo). */
  precoMedio: number | null;
  /** Variacao do preco atual contra a media historica, em %. */
  variacao: number | null;
};

/**
 * O recorte deste card: o que as outras quatro visoes da tela de cotacao
 * (StrategicQuoteTable, ComparadorCotacoes, VisualComparadorCotacoes e
 * RankingCotacoes) nao mostram -- se o fornecedor ja cotou antes e se o preco
 * desta vez esta acima ou abaixo do que ele costuma cobrar.
 */
export const historicoDoFornecedor = (
  anteriores: CotacaoAnterior[],
  fornecedorId: string | null | undefined,
  precoAtual: number | string | null | undefined,
): HistoricoDoFornecedor => {
  if (!fornecedorId) return { cotacoesAnteriores: 0, precoMedio: null, variacao: null };
  const doFornecedor = anteriores.filter((c) => c.fornecedor_id === fornecedorId);
  const precos = doFornecedor
    .map((c) => Number(c.valor_unitario))
    .filter((v) => Number.isFinite(v) && v > 0);
  const precoMedio = precos.length > 0 ? precos.reduce((a, b) => a + b, 0) / precos.length : null;
  const atual = Number(precoAtual);
  const variacao =
    precoMedio && precoMedio > 0 && Number.isFinite(atual) && atual > 0
      ? ((atual - precoMedio) / precoMedio) * 100
      : null;
  return { cotacoesAnteriores: doFornecedor.length, precoMedio, variacao };
};

export const SupplierEcosystemSection = ({ produtoId, produtoNome, solicitacaoId }: SupplierEcosystemSectionProps) => {
  // Antes lia `produto_fornecedores`, que em produçao tem 0 linhas: o bloco
  // aparecia sempre vazio. As cotações reais da solicitaçao trazem preço, prazo
  // e nota do fornecedor, então e' delas que a lista sai.
  const { data: ecossistema = [], isLoading } = useQuery({
    queryKey: ["fornecedores-da-solicitacao", solicitacaoId, produtoId],
    queryFn: async () => {
      if (!solicitacaoId) return [];
      const { data, error } = await supabase
        .from("cotacoes")
        .select(`
          id,
          valor_unitario,
          prazo_entrega,
          score_total,
          status,
          fornecedor:fornecedores(id, razao_social, avaliacao)
        `)
        .eq("solicitacao_id", solicitacaoId)
        .order("valor_total", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!solicitacaoId,
  });

  // Os fornecedores desta solicitacao, para buscar o historico deles.
  const idsFornecedores = [
    ...new Set(
      (ecossistema as Array<{ fornecedor?: { id?: string } | null }>)
        .map((item) => item.fornecedor?.id)
        .filter((id): id is string => !!id),
    ),
  ].sort();

  const { data: anteriores = [] } = useQuery({
    queryKey: ["historico-cotacoes-fornecedor", solicitacaoId, idsFornecedores],
    enabled: !!solicitacaoId && idsFornecedores.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cotacoes")
        .select("fornecedor_id, valor_unitario, created_at")
        .in("fornecedor_id", idsFornecedores)
        .neq("solicitacao_id", solicitacaoId as string)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as CotacaoAnterior[];
    },
  });

  if (isLoading) return <div className="h-40 w-full animate-pulse bg-white/5 rounded-3xl" />;

  return (
    <Card className="border-white/5 bg-white/[0.02] backdrop-blur-2xl rounded-[2.5rem] overflow-hidden shadow-2xl">
      <CardHeader className="p-8 border-b border-white/5 bg-white/[0.02]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <CardTitle className="text-xl font-black uppercase tracking-tight text-white">Ecosystem Database</CardTitle>
              <p className="text-[10px] text-zinc-500 font-black uppercase tracking-[0.2em] mt-1">{produtoNome}</p>
            </div>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 px-4 py-1.5 rounded-full font-black text-[10px] tracking-widest uppercase">
            {ecossistema.length} fornecedor(es) cotado(s)
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ecossistema.length > 0 ? (
            ecossistema.map((item, idx) => {
              const fornecedor = item.fornecedor as { id: string; razao_social: string; avaliacao?: number | null } | null;
              return (
              <motion.div 
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="p-5 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.05] hover:border-emerald-500/30 transition-all cursor-pointer group"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center font-black text-emerald-400 text-xs border border-emerald-500/20">
                      {fornecedor?.razao_social?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors uppercase tracking-tight">{fornecedor?.razao_social}</h4>
                      <div className="flex items-center gap-1 mt-1">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className={cn("w-2.5 h-2.5", i < Math.round(Number(fornecedor?.avaliacao ?? 0)) ? "text-amber-400 fill-amber-400" : "text-zinc-800")} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-emerald-400 transition-all" />
                </div>
                
                <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-white/5">
                  <div className="space-y-1">
                    <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-1">
                      <DollarSign className="w-3 h-3" /> Preço unit.
                    </span>
                    <p className="text-xs font-black text-zinc-300">
                      {item.valor_unitario != null ? formatarBRL(Number(item.valor_unitario)) : '?'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Prazo
                    </span>
                    <p className="text-xs font-black text-zinc-300">
                      {item.prazo_entrega != null ? `${item.prazo_entrega} dias` : '—'}
                    </p>
                  </div>
                </div>

                {(() => {
                  const h = historicoDoFornecedor(anteriores, fornecedor?.id, item.valor_unitario);
                  if (h.cotacoesAnteriores === 0) {
                    return (
                      <p className="mt-4 pt-4 border-t border-white/5 text-[10px] font-black text-zinc-600 uppercase tracking-widest">
                        Primeira cotação deste fornecedor
                      </p>
                    );
                  }
                  return (
                    <div className="mt-4 pt-4 border-t border-white/5 space-y-1">
                      <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-1">
                        <History className="w-3 h-3" /> Histórico ({h.cotacoesAnteriores} cotação(ões))
                      </span>
                      <p className="text-xs font-black text-zinc-300">
                        {h.precoMedio != null ? `Média ${formatarBRL(h.precoMedio)}` : 'Sem preço anterior'}
                        {h.variacao != null && (
                          <span className={cn('ml-2', h.variacao > 0 ? 'text-rose-400' : 'text-emerald-400')}>
                            {h.variacao > 0 ? '+' : ''}{h.variacao.toFixed(1)}% agora
                          </span>
                        )}
                      </p>
                    </div>
                  );
                })()}
              </motion.div>
              );
            })
          ) : (
            <div className="col-span-full py-12 text-center bg-white/[0.01] border-2 border-dashed border-white/5 rounded-3xl">
              <Package className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
              <p className="text-sm font-black text-zinc-600 uppercase tracking-[0.2em]">Nenhum fornecedor cotou esta solicitação ainda</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
