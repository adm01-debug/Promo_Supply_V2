import { useState } from 'react';
import { logger } from '@/lib/logger';
import { Shield, AlertTriangle, CheckCircle2, XCircle, TrendingUp, TrendingDown, Loader2, RefreshCw, Target, AlertCircle, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { avisosDeBase, montarHistoricoRisco, notaCadastrada } from './supplierRiskInput';

interface RiskFactor {
  category: string;
  score: number;
  status: 'healthy' | 'warning' | 'critical';
  description: string;
  recommendations: string[];
}

interface ActionItem {
  priority: 'high' | 'medium' | 'low';
  action: string;
  deadline: string;
}

interface RiskAnalysisResponse {
  overallScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: RiskFactor[];
  strengths: string[];
  weaknesses: string[];
  actionItems: ActionItem[];
  summary: string;
}

const riskLevelConfig = {
  low: { label: 'Baixo', color: 'bg-success', textColor: 'text-success', bgLight: 'bg-success/10 dark:bg-success/15' },
  medium: { label: 'Médio', color: 'bg-warning', textColor: 'text-warning', bgLight: 'bg-warning/10 dark:bg-warning/15' },
  high: { label: 'Alto', color: 'bg-warning', textColor: 'text-warning', bgLight: 'bg-warning/10 dark:bg-warning/15' },
  critical: { label: 'Crítico', color: 'bg-destructive', textColor: 'text-destructive', bgLight: 'bg-destructive/10 dark:bg-destructive/15' },
};

const statusConfig = {
  healthy: { icon: CheckCircle2, color: 'text-success' },
  warning: { icon: AlertTriangle, color: 'text-warning' },
  critical: { icon: XCircle, color: 'text-destructive' },
};

const priorityConfig = {
  high: { label: 'Alta', color: 'bg-destructive/10 text-destructive dark:bg-destructive/15 dark:text-destructive' },
  medium: { label: 'Média', color: 'bg-warning/10 text-warning dark:bg-warning/15 dark:text-warning' },
  low: { label: 'Baixa', color: 'bg-success/10 text-success dark:bg-success/15 dark:text-success' },
};

export function SupplierRiskAnalysis() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<string>('');
  const [analysis, setAnalysis] = useState<RiskAnalysisResponse | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);

  const { data: fornecedores = [] } = useQuery({
    queryKey: ['supplier-risk-fornecedores'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fornecedores')
        .select('id, razao_social, nome_fantasia, cnpj, tipo, avaliacao, segmento')
        .eq('status', 'ativo');
      if (error) throw error;
      return data || [];
    },
    staleTime: 60_000,
  });

  const handleAnalyze = async () => {
    if (!selectedSupplier) {
      toast({
        title: 'Selecione um fornecedor',
        description: 'Por favor, selecione um fornecedor para analisar.',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    setAnalysis(null);

    try {
      const supplier = fornecedores.find(f => f.id === selectedSupplier);
      if (!supplier) throw new Error('Fornecedor não encontrado');

      // Fetch real purchase history from pedidos
      const { data: pedidos, error: pedidosError } = await supabase
        .from('pedidos')
        .select('data_emissao, valor_total, data_previsao, data_entrega, status')
        .eq('fornecedor_id', selectedSupplier)
        .order('data_emissao', { ascending: false })
        .limit(10);
      if (pedidosError) throw pedidosError;

      const historico = pedidos || [];
      const purchaseHistory = montarHistoricoRisco(historico);

      const { data, error } = await supabase.functions.invoke('ai-supplier-risk', {
        body: {
          supplier: {
            id: supplier.id,
            name: supplier.nome_fantasia || supplier.razao_social,
            cnpj: supplier.cnpj,
            type: supplier.tipo,
            rating: notaCadastrada(supplier.avaliacao),
            ramos: supplier.segmento,
          },
          purchaseHistory,
        },
      });

      if (error) throw error;

      setAvisos(avisosDeBase(historico, supplier.avaliacao));
      setAnalysis(data as RiskAnalysisResponse);
      toast({
        title: 'Análise concluída',
        description: 'A análise de risco foi gerada com sucesso.',
      });
    } catch (error) {
      logger.error('Error analyzing supplier risk', { error });
      toast({
        title: 'Erro na análise',
        description: 'Não foi possível gerar a análise. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const resetAnalysis = () => {
    setSelectedSupplier('');
    setAnalysis(null);
    setAvisos([]);
  };

  const riskConfig = analysis ? riskLevelConfig[analysis.riskLevel] || riskLevelConfig.medium : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <span className="inline-flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Análise de Risco
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby="dialog-desc" className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Análise de Risco de Fornecedor
          </DialogTitle>
          <DialogDescription id="dialog-desc">
            Avaliação completa baseada em IA dos riscos associados ao fornecedor
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {!analysis ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="campo-supplierriskanalysis-selecione-o-fornecedor" className="text-sm font-medium mb-2 block">Selecione o Fornecedor</label>
                <Select value={selectedSupplier} onValueChange={setSelectedSupplier}>
                  <SelectTrigger id="campo-supplierriskanalysis-selecione-o-fornecedor">
                    <SelectValue placeholder="Escolha um fornecedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {fornecedores.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nome_fantasia || f.razao_social} - {f.cnpj || 'N/A'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-2">
                <Button onClick={handleAnalyze} disabled={loading || !selectedSupplier}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analisando...
                    </>
                  ) : (
                    <>
                      <Shield className="h-4 w-4 mr-2" />
                      Analisar Risco
                    </>
                  )}
                </Button>
              </div>

              {loading && (
                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <Shield className="h-8 w-8 text-primary animate-pulse" />
                      <div className="flex-1">
                        <p className="font-medium">Analisando riscos...</p>
                        <p className="text-sm text-muted-foreground">
                          A IA está avaliando o histórico de pedidos e a nota de avaliação cadastrada deste fornecedor.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <ScrollArea className="flex-1">
              <div className="space-y-6 pr-4">
                {avisos.length > 0 && (
                  <Card className="border-warning/40 bg-warning/10" role="alert">
                    <CardContent className="pt-6 flex items-start gap-3">
                      <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                      <div className="text-sm space-y-1">
                        <p className="font-medium">A análise não tem base suficiente</p>
                        {avisos.map((a) => (
                          <p key={a} className="text-muted-foreground">{a}</p>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
                {/* Overall Score */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className={cn("col-span-1", riskConfig?.bgLight)}>
                    <CardContent className="pt-6 text-center">
                      <div className="text-4xl font-bold mb-2">{analysis.overallScore}</div>
                      <p className="text-sm text-muted-foreground">Score de Risco</p>
                      <Badge className={cn("mt-2", riskConfig?.color, "text-primary-foreground")}>
                        Risco {riskConfig?.label}
                      </Badge>
                    </CardContent>
                  </Card>

                  <Card className="col-span-1 md:col-span-2">
                    <CardContent className="pt-6">
                      <h4 className="font-medium mb-2">Resumo Executivo</h4>
                      <p className="text-sm text-muted-foreground">{analysis.summary}</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Risk Factors */}
                {analysis.riskFactors?.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      Fatores de Risco
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {analysis.riskFactors.map((factor, index) => {
                        const status = statusConfig[factor.status] || statusConfig.warning;
                        const StatusIcon = status.icon;
                        return (
                          <Card key={`${factor.category}-${index}`}>
                            <CardContent className="pt-4">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <StatusIcon className={cn("h-4 w-4", status.color)} />
                                  <span className="font-medium text-sm">{factor.category}</span>
                                </div>
                                <div className="text-right">
                                  <span className="text-lg font-bold">{factor.score}</span>
                                  <Progress value={factor.score} className="w-16 h-1.5 mt-1" />
                                </div>
                              </div>
                              <p className="text-xs text-muted-foreground mb-2">
                                {factor.description}
                              </p>
                              {factor.recommendations?.length > 0 && (
                                <div className="text-xs">
                                  <span className="font-medium">Recomendações:</span>
                                  <ul className="mt-1 space-y-0.5">
                                    {factor.recommendations.slice(0, 2).map((rec, i) => (
                                      <li key={i} className="text-muted-foreground">• {rec}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Strengths */}
                  {analysis.strengths?.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-success" />
                          Pontos Fortes
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-1">
                          {analysis.strengths.map((s, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm">
                              <CheckCircle2 className="h-3 w-3 text-success mt-0.5 flex-shrink-0" />
                              {s}
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}

                  {/* Weaknesses */}
                  {analysis.weaknesses?.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2">
                          <TrendingDown className="h-4 w-4 text-destructive" />
                          Pontos de Atenção
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-1">
                          {analysis.weaknesses.map((w, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm">
                              <AlertCircle className="h-3 w-3 text-destructive mt-0.5 flex-shrink-0" />
                              {w}
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Action Items */}
                {analysis.actionItems?.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-3 flex items-center gap-2">
                      <Lightbulb className="h-4 w-4 text-warning" />
                      Plano de Ação
                    </h4>
                    <div className="space-y-2">
                      {analysis.actionItems.map((item, index) => {
                        const priority = priorityConfig[item.priority] || priorityConfig.medium;
                        return (
                          <Card key={`${item.action}-${index}`}>
                            <CardContent className="py-3 flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <Badge variant="secondary" className={priority.color}>
                                  {priority.label}
                                </Badge>
                                <span className="text-sm">{item.action}</span>
                              </div>
                              <span className="text-xs text-muted-foreground">{item.deadline}</span>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pb-4">
                  <Button variant="outline" onClick={resetAnalysis}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Nova Análise
                  </Button>
                </div>
              </div>
            </ScrollArea>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
