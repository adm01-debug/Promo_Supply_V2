import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { ClipboardCheck, ExternalLink, ShieldCheck, ShieldAlert, Clock } from 'lucide-react';
import {
  ITENS_HOMOLOGACAO, RESULTADOS, PROVISORIO_LIMITE, PROVISORIO_DIAS,
  desfechoPermitido, inicioDoProvisorio, motivoBloqueioHomologacao, provisorioVencido,
  type ItemHomologacao, type ResultadoItem,
} from '@/pages/qualificacao/homologacao';
import {
  useHomologacaoFornecedor, type HomologacaoFornecedor as HomologacaoFornecedorLinha,
} from '@/hooks/useHomologacaoFornecedor';

interface HomologacaoProps {
  /** Fornecedor filtrado no topo da tela ('all' = todos). */
  fornecedorId: string;
  fornecedores: { id: string; razao_social: string; nome_fantasia: string | null }[];
  /** Só admin/coordinator homologam (RLS `fornecedor_homologacao_aprovador`). */
  podeHomologar: boolean;
  /** Consulta do Escavador é paga: sem acesso direto, o resultado vem colado aqui. */
  podeConferir: boolean;
}

const desfechoBadge = (h: HomologacaoFornecedorLinha | null) => {
  if (!h) return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />A homologar</Badge>;
  if (provisorioVencido(h)) {
    return <Badge variant="destructive"><Clock className="h-3 w-3 mr-1" />Provisório vencido</Badge>;
  }
  if (h.desfecho === 'homologado') {
    return <Badge className="bg-success/10 text-success border-emerald-500/20" variant="outline">
      <ShieldCheck className="h-3 w-3 mr-1" />Homologado
    </Badge>;
  }
  if (h.desfecho === 'provisorio') {
    return <Badge className="bg-warning/10 text-warning border-amber-500/20" variant="outline">
      <Clock className="h-3 w-3 mr-1" />Provisório até {h.provisorio_expira_em}
    </Badge>;
  }
  return <Badge variant="destructive"><ShieldAlert className="h-3 w-3 mr-1" />Não homologado</Badge>;
};

/** RB-020: checklist de homologação do fornecedor dentro da qualificação. */
export const HomologacaoFornecedor = ({
  fornecedorId, fornecedores, podeHomologar, podeConferir,
}: HomologacaoProps) => {
  const {
    linhasDoFornecedor, homologacaoDoFornecedor, salvarItem, homologar, loading,
  } = useHomologacaoFornecedor();
  const [alvoHomolog, setAlvoHomolog] = useState<string | null>(null);
  const [observacao, setObservacao] = useState('');
  const [evidencias, setEvidencias] = useState<Record<string, string>>({});
  const [processosTexto, setProcessosTexto] = useState('');

  const visiveis = fornecedorId === 'all' ? fornecedores : fornecedores.filter((f) => f.id === fornecedorId);

  if (loading) return <Card><CardContent className="py-8 text-center text-muted-foreground">Carregando homologação…</CardContent></Card>;

  if (visiveis.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          Nenhum fornecedor ativo para homologar.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" />
            Checklist de homologação
          </CardTitle>
          <CardDescription>
            Receita, Escavador, consulta financeira, Street View, Google, Reclame Aqui e visita.
            Sem checklist completo — ou com item reprovado — o fornecedor não é homologado.
          </CardDescription>
        </CardHeader>
      </Card>

      {visiveis.map((fornecedor) => {
        const linhas = linhasDoFornecedor(fornecedor.id);
        const homologacao = homologacaoDoFornecedor(fornecedor.id);
        const total = ITENS_HOMOLOGACAO.length;
        const conferidos = ITENS_HOMOLOGACAO.filter(
          (i) => linhas.find((l) => l.item === i.chave && l.resultado !== 'pendente'),
        ).length;
        const bloqueio = motivoBloqueioHomologacao(linhas);
        const permitido = desfechoPermitido(linhas);
        const nome = fornecedor.nome_fantasia || fornecedor.razao_social;

        return (
          <Card key={fornecedor.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <CardTitle className="text-base">{nome}</CardTitle>
                  <CardDescription className="text-xs">{fornecedor.razao_social}</CardDescription>
                </div>
                {desfechoBadge(homologacao)}
              </div>
              <div className="pt-2 space-y-1">
                <Progress value={(conferidos / total) * 100} />
                <p className="text-xs text-muted-foreground">
                  {conferidos} de {total} itens conferidos
                </p>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {ITENS_HOMOLOGACAO.map((item) => {
                const linha = linhas.find((l) => l.item === item.chave);
                const resultado = (linha?.resultado ?? 'pendente') as ResultadoItem;
                return (
                  <div key={item.chave} className="grid gap-2 md:grid-cols-[1fr_auto] items-start border-b last:border-0 pb-3">
                    <div className="space-y-1">
                      <Label className="text-sm">{item.rotulo}</Label>
                      <p className="text-xs text-muted-foreground">{item.ajuda}</p>
                      {item.chave === 'escavador' && (
                        <Input
                          placeholder="Colar processos (1 por linha, até 3)"
                          className="mt-1 text-xs"
                          disabled={!podeConferir}
                          value={processosTexto}
                          onChange={(e) => setProcessosTexto(e.target.value)}
                        />
                      )}
                      {linha?.processos && Array.isArray(linha.processos) && linha.processos.length > 0 && (
                        <p className="text-xs text-info">
                          {linha.processos.length} processo(s) registrado(s)
                        </p>
                      )}
                      {podeConferir && (
                        <div className="flex gap-2 items-center">
                          <Input
                            placeholder="Evidência (link ou resumo do que foi visto)"
                            className="text-xs"
                            defaultValue={linha?.evidencia ?? ''}
                            onChange={(e) =>
                              setEvidencias((prev) => ({ ...prev, [`${fornecedor.id}:${item.chave}`]: e.target.value }))
                            }
                          />
                          {linha?.evidencia?.startsWith('http') && (
                            <a href={linha.evidencia} target="_blank" rel="noopener noreferrer"
                               className="text-primary shrink-0" aria-label="Abrir evidência">
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    <Select
                      value={resultado}
                      disabled={!podeConferir}
                      onValueChange={(valor) => {
                        const processos = item.chave === 'escavador' && processosTexto.trim()
                          ? processosTexto.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3)
                          : null;
                        salvarItem.mutate({
                          fornecedor_id: fornecedor.id,
                          item: item.chave as ItemHomologacao,
                          resultado: valor as ResultadoItem,
                          evidencia: evidencias[`${fornecedor.id}:${item.chave}`] ?? linha?.evidencia ?? null,
                          processos,
                        });
                      }}
                    >
                      <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {RESULTADOS.map((r) => (
                          <SelectItem key={r.valor} value={r.valor}>{r.rotulo}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}

              {bloqueio && (
                <p className="text-xs text-warning flex items-center gap-1">
                  <ShieldAlert className="h-3 w-3" />{bloqueio}
                </p>
              )}

              <div className="flex gap-2 flex-wrap pt-2">
                <Button
                  size="sm"
                  disabled={!podeHomologar || permitido !== 'homologado'}
                  title={!podeHomologar ? 'Só coordenador de compras ou direção homologa' : bloqueio ?? ''}
                  onClick={() => {
                    setAlvoHomolog(fornecedor.id);
                    setObservacao('');
                    homologar.mutate({ fornecedor_id: fornecedor.id, desfecho: 'homologado' });
                  }}
                >
                  <ShieldCheck className="h-4 w-4 mr-1" />Homologar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!podeHomologar}
                  onClick={() => {
                    const limite = window.prompt(
                      `Limite do provisório (RN-22, até R$ ${PROVISORIO_LIMITE}):`,
                      String(PROVISORIO_LIMITE),
                    );
                    if (limite === null) return;
                    const valor = Number(limite.replace(',', '.'));
                    homologar.mutate({
                      fornecedor_id: fornecedor.id,
                      desfecho: 'provisorio',
                      provisorio_limite: valor,
                      provisorio_expira_em: inicioDoProvisorio(PROVISORIO_DIAS),
                    });
                  }}
                >
                  <Clock className="h-4 w-4 mr-1" />Provisório {PROVISORIO_DIAS} dias
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={!podeHomologar}
                  onClick={() => {
                    setAlvoHomolog(fornecedor.id);
                    setObservacao('');
                  }}
                >
                  <ShieldAlert className="h-4 w-4 mr-1" />Não homologar
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={!!alvoHomolog} onOpenChange={(aberto) => { if (!aberto) setAlvoHomolog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar não homologação</DialogTitle>
            <DialogDescription>
              O motivo fica gravado com quem aprovou. Este fornecedor não recebe cotação, ordem nem pagamento.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Motivo (item reprovado, risco de fraude, endereço inexistente…)"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAlvoHomolog(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              disabled={observacao.trim().length < 10}
              onClick={() => {
                if (!alvoHomolog) return;
                homologar.mutate({
                  fornecedor_id: alvoHomolog,
                  desfecho: 'nao_homologado',
                  observacao,
                });
                setAlvoHomolog(null);
              }}
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HomologacaoFornecedor;