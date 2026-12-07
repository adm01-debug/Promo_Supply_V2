import { useState, useEffect, useMemo } from 'react';
import { formatCurrency, cn } from '@/lib/utils';
import { Gavel, Clock, Trophy, TrendingDown, Users, AlertCircle, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLicitacaoLances, Licitacao } from '@/hooks/useLicitacoes';
import { useFlashHighlight } from '@/hooks/useFlashHighlight';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

export interface FornecedorHabilitado {
  id: string;
  razao_social: string;
}

interface ReverseAuctionRoomProps {
  licitacao: Licitacao;
  // J11-16: nao existe vinculo usuario->fornecedor no schema (nem em `profiles`,
  // nem em `user_tenants`, nem em `fornecedores`), entao a sala nao tem como
  // deduzir "o fornecedor do usuario logado". Quem lanca e' escolhido na tela,
  // de forma explicita e sem valor padrao.
  fornecedores: FornecedorHabilitado[];
  fornecedoresLoading?: boolean;
  fornecedoresErro?: boolean;
}

export interface ResultadoValidacaoLance {
  ok: boolean;
  motivo?: string;
}

type LanceOrdenavel = {
  id?: string | null;
  fornecedor_id?: string | null;
  valor_lance: number;
  created_at?: string | null;
};

/**
 * J11-16/J11-19/J11-27: regra unica de aceite do lance, usada tanto pelo
 * handler quanto pelo estado do botao, para a tela nunca habilitar envio que
 * o handler vai recusar (e vice-versa).
 */
export function validarLance(entrada: {
  valor: number;
  melhorLance: number;
  fornecedorId?: string | null;
  dataEncerramento?: string | null;
  agora?: Date;
}): ResultadoValidacaoLance {
  const { valor, melhorLance, fornecedorId, dataEncerramento } = entrada;
  const agora = entrada.agora ?? new Date();

  if (!fornecedorId) {
    return { ok: false, motivo: 'Selecione o fornecedor que esta lancando.' };
  }
  if (dataEncerramento) {
    const fim = new Date(dataEncerramento);
    if (!Number.isNaN(fim.getTime()) && agora > fim) {
      return { ok: false, motivo: 'Leilao encerrado: nao e mais possivel enviar lances.' };
    }
  }
  if (!Number.isFinite(valor) || valor <= 0) {
    return { ok: false, motivo: 'Informe um valor maior que zero.' };
  }
  // Com `melhorLance` ausente (sem valor estimado e sem lance anterior) nao ha
  // referencia para comparar: o primeiro lance positivo abre a disputa.
  if (melhorLance > 0 && valor >= melhorLance) {
    return { ok: false, motivo: 'Seu lance deve ser inferior ao melhor lance atual.' };
  }
  return { ok: true };
}

/** J11-21: valor, depois `created_at`, depois `id` — sem empate sem desempate. */
function compararLances(a: LanceOrdenavel, b: LanceOrdenavel): number {
  if (a.valor_lance !== b.valor_lance) return a.valor_lance - b.valor_lance;
  const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
  const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
  if (ta !== tb) return ta - tb;
  return String(a.id ?? '').localeCompare(String(b.id ?? ''));
}

/** J11-21: melhor lance de cada fornecedor, escolhido pelo mesmo desempate. */
export function melhorLancePorFornecedor<T extends LanceOrdenavel>(lances: T[]): T[] {
  const map = new Map<string, T>();
  lances.forEach(l => {
    const chave = String(l.fornecedor_id ?? l.id ?? '');
    const atual = map.get(chave);
    if (!atual || compararLances(l, atual) < 0) map.set(chave, l);
  });
  return ordenarLancesRanking(Array.from(map.values()));
}

/** J11-21: ordenacao estavel do ranking, independente da ordem de chegada. */
export function ordenarLancesRanking<T extends LanceOrdenavel>(lances: T[]): T[] {
  return [...lances].sort(compararLances);
}

export function ReverseAuctionRoom({ licitacao, fornecedores, fornecedoresLoading, fornecedoresErro }: ReverseAuctionRoomProps) {
  const { lances, placeBid, subscribeToBids } = useLicitacaoLances(licitacao.id);
  const [bidValue, setBidValue] = useState<string>('');
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [encerrado, setEncerrado] = useState(false);
  const [fornecedorId, setFornecedorId] = useState<string>('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToBids();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [subscribeToBids]);

  useEffect(() => {
    if (!licitacao.data_encerramento) {
      setTimeLeft('Sem prazo definido');
      setEncerrado(false);
      return;
    }
    const end = new Date(licitacao.data_encerramento);
    if (Number.isNaN(end.getTime())) {
      setTimeLeft('Sem prazo definido');
      setEncerrado(false);
      return;
    }

    // J11-19: o estado de encerramento e' avaliado ja na montagem (nao so no
    // primeiro tick) porque e' ele que bloqueia o envio, nao apenas o texto.
    const tick = () => {
      if (new Date() > end) {
        setTimeLeft('Encerrado');
        setEncerrado(true);
        return true;
      }
      setTimeLeft(formatDistanceToNow(end, { locale: ptBR, addSuffix: true }));
      setEncerrado(false);
      return false;
    };

    if (tick()) return;
    const interval = setInterval(() => {
      if (tick()) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
  }, [licitacao.data_encerramento]);

  const bestBid = licitacao.current_best_bid || licitacao.valor_estimado || 0;
  // O melhor lance muda por Realtime enquanto a sala esta aberta: sem o
  // destaque o fornecedor so percebe o novo preco se estiver olhando o numero.
  const bestBidFlash = useFlashHighlight(bestBid);
  const nextMinBid = bestBid - (licitacao.lance_minimo_decremento || 0.01);

  // `encerrado` (atualizado pelo cronometro) e' o gatilho do recalculo: so com
  // ele o prazo entra na validacao, senao a tela so reavaliaria em novo input.
  const validacao = useMemo(() => validarLance({
    valor: parseFloat(bidValue),
    melhorLance: bestBid,
    fornecedorId,
    dataEncerramento: encerrado ? licitacao.data_encerramento : null,
  }), [bidValue, bestBid, fornecedorId, encerrado, licitacao.data_encerramento]);

  const handlePlaceBid = async () => {
    const resultado = validarLance({
      valor: parseFloat(bidValue),
      melhorLance: bestBid,
      fornecedorId,
      dataEncerramento: licitacao.data_encerramento,
    });
    if (!resultado.ok) return;
    setEnviando(true);
    try {
      const enviado = await placeBid(parseFloat(bidValue), fornecedorId);
      if (enviado) setBidValue('');
    } finally {
      setEnviando(false);
    }
  };

  const lancesAgrupados = useMemo(() => melhorLancePorFornecedor(lances as LanceOrdenavel[]), [lances]);
  const idMelhorLance = lancesAgrupados[0]?.id ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
      {/* Principal: Info e Lance */}
      <div className="lg:col-span-2 space-y-6">
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="font-mono">{licitacao.numero}</Badge>
              <Badge className="bg-destructive animate-pulse flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-white mr-1" /> AO VIVO
              </Badge>
            </div>
            <CardTitle className="text-2xl mt-2">{licitacao.titulo}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-semibold">Valor Estimado</p>
                <p className="text-lg font-bold">{formatCurrency(licitacao.valor_estimado || 0)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-semibold">Melhor Lance Atual</p>
                <p className={cn("text-2xl font-black text-primary rounded px-1 -mx-1", bestBidFlash)}>{formatCurrency(bestBid)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-semibold">Tempo Restante</p>
                <div className="flex items-center gap-1 text-lg font-bold text-destructive">
                  <Clock className="w-4 h-4" />
                  {timeLeft}
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase font-semibold">Participantes</p>
                <div className="flex items-center gap-1 text-lg font-bold">
                  <Users className="w-4 h-4" />
                  {lancesAgrupados.length}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-primary/10">
              <div className="bg-card p-6 rounded-xl border-2 border-primary/20 shadow-lg">
                <div className="space-y-2 mb-4">
                  <label htmlFor="lance-fornecedor" className="text-sm font-medium flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    Fornecedor que esta lancando *
                  </label>
                  {fornecedoresLoading ? (
                    <p className="text-xs text-muted-foreground">Carregando fornecedores habilitados...</p>
                  ) : fornecedoresErro ? (
                    <p className="text-xs text-destructive flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      Nao foi possivel carregar os fornecedores. Recarregue a pagina para tentar de novo.
                    </p>
                  ) : fornecedores.length === 0 ? (
                    <p className="text-xs text-warning flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      Nenhum fornecedor cadastrado: cadastre em Fornecedores antes de registrar lances.
                    </p>
                  ) : (
                    <Select value={fornecedorId} onValueChange={setFornecedorId} disabled={encerrado}>
                      <SelectTrigger id="lance-fornecedor" className="h-11">
                        <SelectValue placeholder="Selecione o fornecedor" />
                      </SelectTrigger>
                      <SelectContent>
                        {fornecedores.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.razao_social}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="flex flex-col md:flex-row items-center gap-4">
                  <div className="flex-1 w-full space-y-2">
                    <label htmlFor="lance-valor" className="text-sm font-medium flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-primary" />
                      {bestBid > 0
                        ? `Seu novo lance (Deve ser menor que ${formatCurrency(bestBid)})`
                        : 'Seu novo lance (maior que zero)'}
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-muted-foreground">R$</span>
                      <Input
                        id="lance-valor"
                        type="number"
                        value={bidValue}
                        onChange={(e) => setBidValue(e.target.value)}
                        placeholder={nextMinBid > 0 ? nextMinBid.toFixed(2) : '0,01'}
                        className="pl-10 h-12 text-lg font-bold"
                        step="0.01"
                        min="0.01"
                        disabled={encerrado}
                      />
                    </div>
                  </div>
                  <Button
                    size="lg"
                    className="w-full md:w-auto h-12 px-8 bg-primary hover:bg-primary/90"
                    onClick={handlePlaceBid}
                    disabled={!validacao.ok || enviando}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {enviando ? 'Enviando...' : 'Enviar Lance'}
                  </Button>
                </div>
                {bidValue && !validacao.ok && validacao.motivo && (
                  <p className="text-xs text-destructive mt-2 font-semibold">{validacao.motivo}</p>
                )}
                {!bidValue && encerrado && (
                  <p className="text-xs text-destructive mt-3 flex items-center gap-1 font-semibold">
                    <AlertCircle className="w-3 h-3" />
                    Leilao encerrado: nao e mais possivel enviar lances.
                  </p>
                )}
                {!bidValue && !encerrado && !fornecedorId && fornecedores.length > 0 && !fornecedoresLoading && (
                  <p className="text-xs text-warning mt-3 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    Selecione o fornecedor antes de enviar o lance.
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Histórico de Lances Real-time */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-muted-foreground" />
              Feed de Lances em Tempo Real
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px] pr-4">
              <div className="space-y-3">
                {lances.map((lance, idx) => (
                  <div 
                    key={lance.id} 
                    className={`flex items-center justify-between p-3 rounded-lg border-l-4 transition-all ${
                      idx === 0 ? 'bg-primary/5 border-primary animate-in slide-in-from-top-2 duration-300' : 'border-muted bg-muted/20'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-full ${idx === 0 ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                        <Gavel className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">
                          {lance.id === idMelhorLance ? 'MELHOR LANCE ATUAL' : 'Lance Recebido'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Fornecedor: {(lance as { fornecedor?: { razao_social?: string } | null }).fornecedor?.razao_social || 'Anônimo'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-black ${idx === 0 ? 'text-primary text-lg' : 'text-foreground'}`}>
                        {formatCurrency(lance.valor_lance)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {lance.created_at ? new Date(lance.created_at).toLocaleTimeString() : '--:--'}
                      </p>
                    </div>
                  </div>
                ))}
                {lances.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    <TrendingDown className="w-12 h-12 mx-auto mb-2 opacity-20" />
                    <p>Aguardando o primeiro lance...</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Sidebar: Ranking e Regras */}
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Trophy className="w-5 h-5 text-warning" />
              Ranking de Menores Preços
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {lancesAgrupados.map((l, i) => (
                <div key={l.id} className="flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      i === 0 ? 'bg-warning text-warning-foreground' : 'bg-muted text-muted-foreground'
                    }`}>
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium">{(l as { fornecedor?: { razao_social?: string } | null }).fornecedor?.razao_social || 'Participante'}</span>
                  </div>
                  <span className={`text-sm font-bold ${i === 0 ? 'text-primary' : ''}`}>
                    {formatCurrency(l.valor_lance)}
                  </span>
                </div>
              ))}
              {lancesAgrupados.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4 italic">Sem ofertas até o momento.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle className="text-sm uppercase tracking-wider text-muted-foreground">
              Regras do Leilão
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-3">
            <div className="flex justify-between">
              <span>Tipo:</span>
              <span className="font-bold">Leilão Reverso (Pregão)</span>
            </div>
            <div className="flex justify-between">
              <span>Decremento Mínimo:</span>
              <span className="font-bold">{formatCurrency(licitacao.lance_minimo_decremento || 0)}</span>
            </div>
            <div className="flex justify-between">
              <span>Início:</span>
              <span className="font-bold">{new Date(licitacao.data_abertura!).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Término:</span>
              <span className="font-bold">{new Date(licitacao.data_encerramento!).toLocaleString()}</span>
            </div>
            <div className="pt-2">
              <p className="text-[10px] leading-relaxed italic text-muted-foreground">
                * O vencedor será aquele que apresentar o menor valor unitário até o encerramento do cronômetro.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}