import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  ArrowLeft, 
  Gavel, 
  TrendingDown, 
  Clock, 
  Users,
  AlertTriangle,
  Trophy
} from "lucide-react";
import { useSourcingEventDetails } from "@/hooks/useLicitacoes";
import { useAuctionBids } from "@/hooks/useSourcingWorkflow";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as ChartTooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from "recharts";
import { format } from "date-fns";
import { formatCurrency, formatCurrencyCompact } from "@/lib/utils";

/** O leilao so esta "AO VIVO" em `in_progress`; nos outros estados a sala e historico. */
const STATUS_SALA: Record<string, string> = {
  draft: 'RASCUNHO',
  published: 'NÃO INICIADO',
  in_progress: 'AO VIVO',
  evaluation: 'ENCERRADO — EM AVALIAÇÃO',
  awarded: 'ADJUDICADO',
  cancelled: 'CANCELADO',
};

const AuctionRoom = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { event, loadingEvent } = useSourcingEventDetails(id || null);
  // J11-12: a sala lia `licitacao_lances` filtrando por `licitacao_id` com um
  // `sourcing_events.id` — FK de outra tabela, logo a lista nunca casava. Os lances
  // do evento moram em `auction_bids.event_id`.
  const { bids, isLoading: loadingBids, error: bidsError, subscribeToBids, registrarLance } = useAuctionBids(id || null);
  const [timeLeft, setTimeLeft] = useState("");
  const [invitationId, setInvitationId] = useState("");
  const [lotId, setLotId] = useState("");
  const [valorLance, setValorLance] = useState("");

  useEffect(() => {
    const cleanup = subscribeToBids();
    return cleanup;
  }, [subscribeToBids]);

  useEffect(() => {
    if (!event?.closes_at) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const end = new Date(event.closes_at).getTime();
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft("ENCERRADO");
        clearInterval(timer);
        return;
      }

      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(`${h}h ${m}m ${s}s`);
    }, 1000);

    return () => clearInterval(timer);
  }, [event?.closes_at]);

  const chartData = useMemo(() => {
    return [...bids].reverse().map(b => ({
      time: format(new Date(b.bid_time), 'HH:mm:ss'),
      value: b.amount,
      supplier: b.fornecedor?.razao_social
    }));
  }, [bids]);

  // Sem lance nao existe "melhor lance": antes o budget do evento aparecia no lugar,
  // como se algum fornecedor tivesse ofertado aquele valor.
  const bestBid = useMemo(() => {
    if (bids.length === 0) return null;
    return bids.reduce((min, b) => (b.amount < min ? b.amount : min), Infinity);
  }, [bids]);

  const aoVivo = event?.status === 'in_progress';
  const encerrado = timeLeft === 'ENCERRADO';

  // So convidados que nao recusaram nem expiraram podem ter lance registrado.
  const convidados = useMemo(
    () =>
      (event?.invitations ?? []).filter(
        (inv) => inv.fornecedor_id && inv.status !== 'declined' && inv.status !== 'expired',
      ),
    [event?.invitations],
  );
  const lotes = event?.lots ?? [];

  const enviarLance = () => {
    const convite = convidados.find((c) => c.id === invitationId);
    if (!convite) return;
    // Aceita "1.234,56" e "1234.56"; vazio/NaN cai na validacao do hook (maior que zero).
    const texto = valorLance.trim();
    const amount = Number(texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto);
    registrarLance.mutate(
      { invitationId: convite.id, fornecedorId: convite.fornecedor_id, amount, lotId: lotId || null },
      { onSuccess: () => setValorLance('') },
    );
  };

  if (loadingEvent) return <Skeleton className="h-96 w-full" />;

  return (
    
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(`/sourcing/${id}`)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                {aoVivo ? (
                  <Badge variant="destructive" className="animate-pulse">AO VIVO</Badge>
                ) : (
                  <Badge variant="secondary">{STATUS_SALA[event?.status ?? ''] ?? 'SEM STATUS'}</Badge>
                )}
                <span className="text-sm font-mono text-muted-foreground">{event?.numero}</span>
              </div>
              <h1 className="text-2xl font-bold">{event?.title}</h1>
            </div>
          </div>
          
          <div className="text-right">
            <div className="flex items-center gap-2 text-muted-foreground mb-1 justify-end">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-medium uppercase tracking-wider">Tempo Restante</span>
            </div>
            <div className="text-3xl font-mono font-bold text-destructive tracking-tighter">
              {timeLeft}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Dashboard */}
          <div className="lg:col-span-3 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="p-4 bg-primary/5 border-primary/20">
                <div className="flex items-center gap-3 mb-2">
                  <TrendingDown className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Melhor Lance</span>
                </div>
                <div className="text-2xl font-bold text-emerald-600">
                  {bestBid === null
                    ? '—'
                    : bestBid.toLocaleString('pt-BR', { style: 'currency', currency: event?.currency || 'BRL' })}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1">
                  {bestBid === null
                    ? 'Nenhum lance registrado'
                    : event?.budget_estimate
                      ? `Saving de ${(((event.budget_estimate - bestBid) / event.budget_estimate) * 100).toFixed(1)}% vs Budget`
                      : 'Evento sem budget estimado'}
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Users className="w-4 h-4 text-info" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Participantes Ativos</span>
                </div>
                <div className="text-2xl font-bold">
                  {new Set(bids.map(b => b.fornecedor_id)).size}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1">
                  De {event?.invitations?.length || 0} convidados
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Gavel className="w-4 h-4 text-purple-600" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Lances Válidos</span>
                </div>
                <div className="text-2xl font-bold">
                  {bids.length}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1">
                  {bids.length > 0
                    ? `Último há ${Math.round((new Date().getTime() - new Date(bids[0].bid_time).getTime()) / 1000)}s`
                    : aoVivo ? 'Aguardando lances' : 'Nenhum lance registrado'}
                </div>
              </Card>
            </div>

            {aoVivo && !encerrado ? (
              <Card className="p-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Gavel className="w-4 h-4" />
                  Registrar lance
                </h3>
                <form
                  className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
                  onSubmit={(e) => {
                    e.preventDefault();
                    enviarLance();
                  }}
                >
                  <div className="space-y-1">
                    <Label htmlFor="lance-fornecedor">Fornecedor</Label>
                    <Select value={invitationId} onValueChange={setInvitationId}>
                      <SelectTrigger id="lance-fornecedor">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {convidados.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.fornecedor?.razao_social ?? c.nome_contato ?? c.email_contato}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {lotes.length > 0 && (
                    <div className="space-y-1">
                      <Label htmlFor="lance-lote">Lote</Label>
                      <Select value={lotId} onValueChange={setLotId}>
                        <SelectTrigger id="lance-lote">
                          <SelectValue placeholder="Todos / sem lote" />
                        </SelectTrigger>
                        <SelectContent>
                          {lotes.map((l) => (
                            <SelectItem key={l.id} value={l.id}>
                              {l.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label htmlFor="lance-valor">Valor do lance</Label>
                    <Input
                      id="lance-valor"
                      inputMode="decimal"
                      placeholder={bestBid === null ? '0,00' : `menor que ${bestBid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                      value={valorLance}
                      onChange={(e) => setValorLance(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={!invitationId || !valorLance.trim() || registrarLance.isPending}>
                    {registrarLance.isPending ? 'Enviando...' : 'Registrar lance'}
                  </Button>
                </form>
                {convidados.length === 0 && (
                  <p className="text-[10px] text-muted-foreground mt-2">
                    Nenhum fornecedor convidado ativo neste evento.
                  </p>
                )}
              </Card>
            ) : (
              <Card className="p-4 text-xs text-muted-foreground">
                Lances só podem ser registrados enquanto o leilão está ao vivo.
              </Card>
            )}

            <Card className="p-6">
              <h3 className="font-semibold mb-6">Curva de Lances (atualiza a cada 5s)</h3>
              <div className="h-[350px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis dataKey="time" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      tickFormatter={(value) => formatCurrencyCompact(Number(value))}
                    />
                    <ChartTooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      formatter={(value) => [formatCurrency(Number(value)), 'Lance']}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="value" 
                      stroke="#10b981" 
                      fillOpacity={1} 
                      fill="url(#colorValue)" 
                      strokeWidth={3}
                      animationDuration={300}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Sidebar - Log of Bids */}
          <div className="space-y-6">
            <Card className="p-4 h-[550px] flex flex-col">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Users className="w-4 h-4" />
                Ranking e Lances
              </h3>
              <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-thin">
                {bidsError ? (
                  <div role="alert" className="h-full flex flex-col items-center justify-center text-center p-6 gap-2">
                    <AlertTriangle className="w-8 h-8 text-destructive" />
                    <p className="text-xs font-semibold text-destructive">Não foi possível ler os lances</p>
                    <p className="text-[10px] text-muted-foreground">{bidsError.message}</p>
                  </div>
                ) : loadingBids ? (
                  <div className="space-y-3">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : bids.length > 0 ? (
                  bids.map((b, i) => (
                    <div key={b.id} className={`p-3 rounded-lg border flex items-center justify-between transition-all ${i === 0 ? 'bg-emerald-50 border-emerald-200 animate-in fade-in slide-in-from-top-2' : 'bg-muted/30'}`}>
                      <div>
                        <div className="flex items-center gap-2">
                          {b.amount === bestBid && <Trophy className="w-3 h-3 text-emerald-600" />}
                          <span className="text-xs font-bold truncate max-w-[100px]">{b.fornecedor?.razao_social}</span>
                        </div>
                        <span className="text-[10px] text-muted-foreground block">{format(new Date(b.bid_time), 'HH:mm:ss')}</span>
                      </div>
                      <div className="text-right">
                        <span className={`text-sm font-bold ${b.amount === bestBid ? 'text-emerald-600' : ''}`}>
                          {formatCurrency(b.amount)}
                        </span>
                        {i < bids.length - 1 && (
                          <span className="text-[9px] text-muted-foreground block">
                            -{(((bids[i+1].amount - b.amount) / bids[i+1].amount) * 100).toFixed(1)}%
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-50 p-6">
                    <Gavel className="w-8 h-8 mb-2" />
                    <p className="text-xs">
                      {aoVivo
                        ? 'Aguardando o primeiro lance dos fornecedores...'
                        : 'Nenhum lance registrado neste evento.'}
                    </p>
                  </div>
                )}
              </div>
            </Card>

            {/* J11-14: o card anterior prometia prorrogacao automatica anti-sniping, que nao
                existe em lugar nenhum do sistema. Aqui fica so o que o sistema faz hoje. */}
            <Card className="p-4 bg-amber-50 border-amber-200">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-amber-800">Encerramento em horário fixo</h4>
                  <p className="text-[10px] text-amber-700 leading-tight mt-1">
                    O leilão encerra no horário marcado. Não há prorrogação automática: lances de
                    última hora não estendem o prazo.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    
  );
};

export default AuctionRoom;