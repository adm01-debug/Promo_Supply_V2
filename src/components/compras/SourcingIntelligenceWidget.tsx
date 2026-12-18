import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Brain, Sparkles, Users, ArrowRight, Star, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";

export const SourcingIntelligenceWidget = () => {
  const { tenantId } = useAuth();

  // A tela nasceu com tres fornecedores ficticios ("Matrix Brindes", "AluPromo",
  // "EcoGift Co.") exibidos como recomendacao de IA. Agora a lista sai do unico
  // dado que existe de verdade nesta tela: as cotacoes ja recebidas do tenant.
  // O que o banco nao mede (economia, previsao) deixou de ser inventado.
  const { data: sugeridas = [], isLoading } = useQuery({
    queryKey: ['sourcing-recommendations', tenantId],
    queryFn: async () => {
      if (!tenantId) return [];

      const { data, error } = await supabase
        .from('cotacoes')
        .select(`
          id,
          valor_unitario,
          quantidade,
          prazo_entrega,
          score_total,
          status,
          created_at,
          fornecedor:fornecedores(id, razao_social, avaliacao),
          solicitacao:solicitacoes(numero, titulo, categoria:categorias(nome))
        `)
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      const porFornecedor = new Map<string, {
        fornecedor: string;
        avaliacao: number | null;
        cotacoes: number;
        prazoMedio: number | null;
        ultimaCategoria: string;
        ultimaEm: string;
      }>();

      for (const c of data ?? []) {
        const nome = c.fornecedor?.razao_social;
        if (!nome) continue;
        const atual = porFornecedor.get(nome) ?? {
          fornecedor: nome,
          avaliacao: c.fornecedor?.avaliacao != null ? Number(c.fornecedor.avaliacao) : null,
          cotacoes: 0,
          prazoMedio: null,
          ultimaCategoria: c.solicitacao?.categoria?.nome ?? c.solicitacao?.titulo ?? 'Sem categoria',
          ultimaEm: c.created_at,
        };
        const prazos = atual.prazoMedio == null ? [] : [atual.prazoMedio];
        atual.cotacoes += 1;
        if (c.prazo_entrega != null) {
          prazos.push(Number(c.prazo_entrega));
        }
        atual.prazoMedio = prazos.length
          ? Math.round(prazos.reduce((a, b) => a + b, 0) / prazos.length)
          : null;
        porFornecedor.set(nome, atual);
      }

      return [...porFornecedor.values()]
        .sort((a, b) => b.cotacoes - a.cotacoes)
        .slice(0, 3);
    },
    enabled: !!tenantId,
  });

  return (
    <Card className="p-8 border-border/40 bg-card/50 backdrop-blur-sm overflow-hidden relative group">
      <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:opacity-20 transition-opacity">
        <Brain className="w-24 h-24 text-primary" />
      </div>

      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20 shadow-inner">
          <Sparkles className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-black text-foreground uppercase tracking-tight">Sourcing Predictive Intelligence</h2>
          <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1 opacity-70">Fornecedores com cotacao real nas ultimas solicitacoes</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {isLoading ? (
          [1, 2, 3].map(i => <div key={i} className="h-48 rounded-3xl bg-white/5 animate-pulse" />)
        ) : sugeridas.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white/[0.01] border-2 border-dashed border-white/5 rounded-3xl">
            <Users className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-sm font-black text-muted-foreground uppercase tracking-[0.2em]">Nenhuma cotacao recebida ainda</p>
            <p className="text-[10px] text-muted-foreground/70 font-bold uppercase tracking-widest mt-2">
              A lista monta sozinha quando os fornecedores responderem as solicitacoes
            </p>
          </div>
        ) : (
          sugeridas.map((s, idx) => (
            <motion.div
              key={s.fornecedor}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="p-5 rounded-3xl bg-white/[0.03] border border-white/5 hover:border-primary/30 transition-all group/item relative overflow-hidden"
            >
              <div className="flex justify-between items-start mb-4">
                <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest border-primary/20 text-primary bg-primary/5">
                  {s.ultimaCategoria}
                </Badge>
                {s.avaliacao != null && (
                  <div className="flex items-center gap-1">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                    <span className="text-[10px] font-black text-amber-500">{s.avaliacao.toFixed(1)}</span>
                  </div>
                )}
              </div>

              <h4 className="text-sm font-black text-foreground uppercase tracking-tight group-hover/item:text-primary transition-colors">{s.fornecedor}</h4>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground">
                  <span>Cotacoes enviadas</span>
                  <span className="text-success flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {s.cotacoes}
                  </span>
                </div>
                <p className="text-[9px] text-muted-foreground leading-relaxed">
                  {s.prazoMedio != null
                    ? `Prazo medio de entrega: ${s.prazoMedio} dia(s)`
                    : 'Prazo de entrega nao informado nas cotacoes'}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-white/5 flex items-center justify-between">
                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/70">
                  Ultima em {new Date(s.ultimaEm).toLocaleDateString('pt-BR')}
                </span>
                <ArrowRight className="w-4 h-4 text-primary opacity-0 group-hover/item:opacity-100 group-hover/item:translate-x-1 transition-all" />
              </div>
            </motion.div>
          ))
        )}
      </div>
    </Card>
  );
};
