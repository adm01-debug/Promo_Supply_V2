/**
 * Fornecedores de um produto: SOMENTE LEITURA.
 *
 * O dialogo "Vincular Fornecedor" gravava `preco_custo` e `codigo_no_fornecedor`
 * em `produto_fornecedores`, e a lixeira da linha apagava o vinculo -- as duas
 * coisas contra `docs/agentes/catalogo-e-fornecedores.md:19` ("compras escreve
 * **nada** de produto") e os itens 4 e 5 da lista "pare" (:82-84). Foram
 * removidos; a tabela de leitura, a tela e a rota continuam.
 */
import { useProdutoFornecedores } from "@/hooks/useProdutoFornecedores";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Star, Building2, DollarSign, Clock } from "lucide-react";
const formatCurrency = (v: number | null) =>
  v != null ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "—";

interface ProductSupplierManagerProps {
  produtoId: string;
  produtoNome: string;
}

export const ProductSupplierManager = ({ produtoId, produtoNome }: ProductSupplierManagerProps) => {
  const { fornecedores, isLoading } = useProdutoFornecedores(produtoId);

  return (
    <Card className="border-white/10 bg-black/40 backdrop-blur-xl rounded-3xl overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between border-b border-white/5 py-6">
        <div>
          <CardTitle className="text-xl font-bold text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-400" />
            Ecossistema de Fornecedores
          </CardTitle>
          <p className="text-sm text-zinc-500 mt-1 uppercase tracking-widest font-bold">
            {produtoNome}
          </p>
          <p className="text-xs text-zinc-500 mt-2 normal-case tracking-normal font-normal max-w-prose">
            Produto, custo e código no fornecedor são cadastrados no Promo Gifts (PIM). Compras lê e
            usa esses dados, e congela no documento o que foi comprado — mas não cadastra nem altera
            dado de produto.
          </p>
        </div>
        
        <Badge variant="outline" className="text-[10px] uppercase tracking-widest font-black">
          Somente leitura
        </Badge>
      </CardHeader>
      
      <CardContent className="p-0">
        <Table>
          <TableHeader className="bg-white/[0.02]">
            <TableRow className="border-white/5 hover:bg-transparent">
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-zinc-500 pl-8">Parceiro</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-zinc-500 text-center">Custo Base</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-zinc-500 text-center">Lead Time</TableHead>
              <TableHead className="text-[10px] font-black uppercase tracking-widest text-zinc-500 text-center">Avaliação</TableHead>
              <TableHead className="w-20 pr-8"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-zinc-500">Carregando rede...</TableCell></TableRow>
            ) : fornecedores.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-zinc-500 italic">Nenhum fornecedor vinculado a este produto.</TableCell></TableRow>
            ) : (
              fornecedores.map((pf) => (
                <TableRow key={pf.id} className="border-white/5 group hover:bg-white/[0.02] transition-colors">
                  <TableCell className="pl-8 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center font-black text-emerald-400 text-xs border border-white/10">
                        {pf.fornecedor_nome?.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-white uppercase tracking-tight">{pf.fornecedor_nome}</p>
                        <p className="text-[9px] text-zinc-500 uppercase tracking-widest font-black mt-1">Ref: {pf.codigo_no_fornecedor || 'N/A'}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 rounded-lg border border-white/5">
                      <DollarSign className="w-3 h-3 text-emerald-400" />
                      <span className="text-xs font-bold text-white">{formatCurrency(pf.preco_custo || 0)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 rounded-lg border border-white/5">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span className="text-xs font-bold text-white">{pf.lead_time_estimado || 0} dias</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star 
                          key={i} 
                          className={`w-3 h-3 ${i < (pf.fornecedor_rating || 0) ? "text-amber-400 fill-amber-400" : "text-zinc-800"}`} 
                        />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="pr-8" />
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
