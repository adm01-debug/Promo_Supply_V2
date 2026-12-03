import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Plus, 
  Gavel, 
  FileText, 
  ClipboardCheck, 
  Clock, 
  TrendingUp,
  ArrowRight,
  Search as SearchIcon
} from "lucide-react";
import { useSourcingEvents } from "@/hooks/useLicitacoes";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

const Sourcing = () => {
  const navigate = useNavigate();
  const { events, isLoading, error: erroDeLeitura, refetch } = useSourcingEvents();
  const [activeTab, setActiveTab] = useState("all");
  const [busca, setBusca] = useState("");

  // J11-02: os quatro cards eram literais ("12", "4", "28", "R$ 142k") e mentiam
  // com zero evento em producao. Agora saem dos eventos que o hook devolve.
  const agora = new Date();
  const eventosAtivos = events.filter(e => e.status === 'published' || e.status === 'in_progress').length;
  const aguardandoAvaliacao = events.filter(e => e.status === 'evaluation').length;
  const adjudicadosMes = events.filter(e => {
    if (e.status !== 'awarded' || !e.updated_at) return false;
    const d = new Date(e.updated_at);
    return d.getFullYear() === agora.getFullYear() && d.getMonth() === agora.getMonth();
  }).length;

  // J11-03: busca por titulo/numero e abas por tipo (rfp/rfq/auction).
  const termo = busca.trim().toLowerCase();
  const eventosVisiveis = events.filter(e => {
    if (activeTab !== 'all' && e.type !== activeTab) return false;
    if (!termo) return true;
    return (e.title ?? '').toLowerCase().includes(termo)
      || (e.numero ?? '').toLowerCase().includes(termo);
  });
  const temFiltro = termo.length > 0 || activeTab !== 'all';

  // Com falha de leitura, `events` fica vazio e o indicador mostraria 0 -- que o
  // comprador le como "nao ha evento". Zero so pode aparecer quando a leitura
  // funcionou e o resultado foi zero mesmo.
  const renderKpi = (valor: number) =>
    isLoading ? (
      <Skeleton className="h-6 w-10" />
    ) : erroDeLeitura ? (
      <p className="text-xl font-bold" title="Nao foi possivel ler os eventos de sourcing">–</p>
    ) : (
      <p className="text-xl font-bold">{valor}</p>
    );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'bg-info/10 text-info border-info/30';
      case 'in_progress': return 'bg-warning/10 text-warning border-warning/30';
      case 'evaluation': return 'bg-primary/10 text-primary border-primary/30';
      case 'awarded': return 'bg-success/10 text-success border-success/30';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'draft': return 'Rascunho';
      case 'published': return 'Publicado';
      case 'in_progress': return 'Em Andamento';
      case 'evaluation': return 'Em Avaliação';
      case 'awarded': return 'Adjudicado';
      case 'cancelled': return 'Cancelado';
      default: return status;
    }
  };

  const renderLista = () => (
    isLoading ? (
      <div className="space-y-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full" />)}
      </div>
    ) : erroDeLeitura ? (
      // Falha de leitura (rede, RLS, timeout) tambem deixa a lista vazia. Dizer
      // "Nenhum evento encontrado" nesse caso manda o comprador procurar um evento
      // que pode existir, e esconde que o sistema nao conseguiu ler.
      <Card className="p-12 text-center space-y-4 border-dashed border-destructive/40">
        <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <Gavel className="w-6 h-6 text-destructive" />
        </div>
        <div className="max-w-sm mx-auto">
          <h3 className="font-semibold text-lg">Não foi possível carregar os eventos</h3>
          <p className="text-sm text-muted-foreground">
            A leitura falhou — isso não significa que não há eventos de sourcing. Tente de novo.
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => { void refetch(); }}>
          Tentar de novo
        </Button>
      </Card>
    ) : eventosVisiveis.length > 0 ? (
      <div className="grid grid-cols-1 gap-4">
        {eventosVisiveis.map((event) => (
          <Card key={event.id} className="p-4 hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/sourcing/${event.id}`)}>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">{event.numero}</Badge>
                  <Badge className={getStatusColor(event.status)}>{getStatusLabel(event.status)}</Badge>
                  <Badge variant="secondary" className="capitalize">{event.type}</Badge>
                </div>
                <h3 className="font-semibold text-lg">{event.title}</h3>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span>Categoria: {event.category?.nome || 'Geral'}</span>
                  <span>•</span>
                  <span>Fecha em: {new Date(event.closes_at).toLocaleDateString('pt-BR')}</span>
                </div>
              </div>
              <div className="text-right space-y-2">
                <div className="text-xs text-muted-foreground">Estimativa</div>
                <div className="font-bold text-lg">
                  {event.budget_estimate?.toLocaleString('pt-BR', { style: 'currency', currency: event.currency })}
                </div>
                <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate(`/sourcing/${event.id}`)}>
                  Ver Detalhes
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    ) : temFiltro ? (
      <Card className="p-8 text-center text-sm text-muted-foreground border-dashed">
        Nenhum evento corresponde à busca ou à aba selecionada.
      </Card>
    ) : (
      <Card className="p-12 text-center space-y-4 border-dashed">
        <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
          <Gavel className="w-6 h-6 text-primary" />
        </div>
        <div className="max-w-xs mx-auto">
          <h3 className="font-semibold text-lg">Nenhum evento encontrado</h3>
          <p className="text-sm text-muted-foreground">Comece criando um novo Request for Proposal ou Quote para seus fornecedores.</p>
        </div>
        <Button className="gap-2" onClick={() => navigate("/sourcing/novo")}>
          <Plus className="w-4 h-4" />
          Novo Evento
        </Button>
      </Card>
    )
  );

  return (
    
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Strategic Sourcing (RFx)</h1>
            <p className="text-muted-foreground">Gerencie eventos complexos de RFI, RFP, RFQ e Leilões Reversos.</p>
          </div>
          <Button className="gap-2" onClick={() => navigate("/sourcing/novo")}>
            <Plus className="w-4 h-4" />
            Novo Evento
          </Button>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="p-4 flex items-center gap-4">
            <div className="p-2 bg-info/10 rounded-lg">
              <FileText className="w-5 h-5 text-info" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold">Eventos Ativos</p>
              {renderKpi(eventosAtivos)}
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-4">
            <div className="p-2 bg-amber-500/10 rounded-lg">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold">Aguardando Avaliação</p>
              {renderKpi(aguardandoAvaliacao)}
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-4">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <ClipboardCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold">Adjudicados (Mês)</p>
              {renderKpi(adjudicadosMes)}
            </div>
          </Card>
          <Card className="p-4 flex items-center gap-4">
            <div className="p-2 bg-indigo-500/10 rounded-lg">
              <TrendingUp className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold">Saving Total</p>
              <p className="text-xl font-bold" title="Ainda não há dado: o evento não registra valor adjudicado">-</p>
            </div>
          </Card>
        </div>

        {/* Main Content */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 relative max-w-md">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Buscar por número ou título..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="w-full justify-start border-b rounded-none h-auto p-0 bg-transparent">
              <TabsTrigger value="all" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">Todos</TabsTrigger>
              <TabsTrigger value="rfp" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">RFPs</TabsTrigger>
              <TabsTrigger value="rfq" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">RFQs</TabsTrigger>
              <TabsTrigger value="auction" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-2">Leilões</TabsTrigger>
            </TabsList>
            
            {["all", "rfp", "rfq", "auction"].map((aba) => (
              <TabsContent key={aba} value={aba} className="mt-4">
                {renderLista()}
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </div>
    
  );
};

export default Sourcing;