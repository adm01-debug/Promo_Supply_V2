import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Pencil, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import type { Database } from "@/integrations/supabase/types";
import {
  FONTE_MANUAL,
  formatarData,
  formatarTaxa,
  hojeISO,
  mensagemErroCotacao,
  parseTaxa,
  validarCotacao,
  type CotacaoForm,
} from "./cambio";

type Cotacao = Database["public"]["Tables"]["exchange_rates"]["Row"];
type Moeda = Database["public"]["Tables"]["currencies"]["Row"];

const LIMITE_LISTA = 200;
const TODOS = "todos";

const formVazio = (): CotacaoForm => ({ base: "", quote: "", taxa: "", data: hojeISO() });

const CambioCotacoes = () => {
  const queryClient = useQueryClient();

  const moedasQ = useQuery({
    queryKey: ["cambio-moedas"],
    queryFn: async (): Promise<Moeda[]> => {
      const { data, error } = await supabase.from("currencies").select("*").order("code");
      if (error) throw error;
      return data ?? [];
    },
  });

  const [filtroBase, setFiltroBase] = useState(TODOS);
  const [filtroQuote, setFiltroQuote] = useState(TODOS);

  const cotacoesQ = useQuery({
    queryKey: ["cambio-cotacoes", filtroBase, filtroQuote],
    queryFn: async (): Promise<Cotacao[]> => {
      let q = supabase.from("exchange_rates").select("*");
      if (filtroBase !== TODOS) q = q.eq("base_currency", filtroBase);
      if (filtroQuote !== TODOS) q = q.eq("quote_currency", filtroQuote);
      const { data, error } = await q
        .order("rate_date", { ascending: false })
        .order("base_currency")
        .limit(LIMITE_LISTA);
      if (error) throw error;
      return data ?? [];
    },
  });

  const moedas = moedasQ.data ?? [];
  const cotacoes = cotacoesQ.data ?? [];

  // --- cadastro / edicao ---
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Cotacao | null>(null);
  const [form, setForm] = useState<CotacaoForm>(formVazio);
  const [salvando, setSalvando] = useState(false);

  const abrirNova = () => {
    setEditando(null);
    setForm(formVazio());
    setAberto(true);
  };

  const abrirEdicao = (c: Cotacao) => {
    setEditando(c);
    setForm({ base: c.base_currency, quote: c.quote_currency, taxa: String(c.rate), data: c.rate_date });
    setAberto(true);
  };

  const salvar = async () => {
    const erro = validarCotacao(form);
    if (erro) {
      toast.error(erro);
      return;
    }
    const taxa = parseTaxa(form.taxa);
    setSalvando(true);
    try {
      if (editando) {
        const { data, error } = await supabase
          .from("exchange_rates")
          .update({ base_currency: form.base, quote_currency: form.quote, rate: taxa, rate_date: form.data })
          .eq("id", editando.id)
          .select("id");
        if (error) throw error;
        // RLS que nega o UPDATE devolve 0 linhas, sem erro.
        if (!data || data.length === 0) throw { code: "42501" };
        toast.success("Cotação atualizada");
      } else {
        const { error } = await supabase.from("exchange_rates").insert({
          base_currency: form.base,
          quote_currency: form.quote,
          rate: taxa,
          rate_date: form.data,
          source: FONTE_MANUAL,
        });
        if (error) throw error;
        toast.success("Cotação cadastrada");
      }
      setAberto(false);
      await queryClient.invalidateQueries({ queryKey: ["cambio-cotacoes"] });
    } catch (err) {
      toast.error("Não foi possível salvar: " + mensagemErroCotacao(err as { code?: string; message?: string }));
    } finally {
      setSalvando(false);
    }
  };

  // --- conversao de teste (public.fx_convert) ---
  const [teste, setTeste] = useState({ valor: "100", de: "", para: "", data: hojeISO() });
  const [convertendo, setConvertendo] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);

  const converter = async () => {
    const valor = parseTaxa(teste.valor);
    if (!teste.de || !teste.para || !Number.isFinite(valor) || valor < 0) {
      toast.error("Informe valor, moeda de origem e moeda de destino.");
      return;
    }
    setConvertendo(true);
    setResultado(null);
    try {
      const { data, error } = await supabase.rpc("fx_convert", {
        _amount: valor,
        _from: teste.de,
        _to: teste.para,
        _date: teste.data,
      });
      if (error) throw error;
      if (data === null || data === undefined) {
        setResultado(`Sem cotação ${teste.de} → ${teste.para} até ${formatarData(teste.data)}.`);
      } else {
        setResultado(`${formatarTaxa(valor)} ${teste.de} = ${formatarTaxa(Number(data))} ${teste.para}`);
      }
    } catch (err) {
      toast.error("Falha na conversão: " + ((err as { message?: string }).message ?? "erro desconhecido"));
    } finally {
      setConvertendo(false);
    }
  };

  const semMoedas = !moedasQ.isLoading && !moedasQ.isError && moedas.length === 0;

  const seletorMoeda = (id: string, valor: string, aoMudar: (v: string) => void, rotulo: string) => (
    <Select value={valor} onValueChange={aoMudar}>
      <SelectTrigger id={id} aria-label={rotulo}>
        <SelectValue placeholder="Moeda" />
      </SelectTrigger>
      <SelectContent>
        {moedas.map((m) => (
          <SelectItem key={m.code} value={m.code}>
            {m.code} - {m.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Câmbio</h1>
          <p className="text-muted-foreground text-sm">
            Cotações por par de moedas e data. A conversão usa a última cotação até a data pedida.
          </p>
        </div>
        <Button className="gap-2" onClick={abrirNova} disabled={moedasQ.isLoading || moedas.length < 2}>
          <Plus className="h-4 w-4" /> Nova cotação
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Moedas</CardTitle>
        </CardHeader>
        <CardContent>
          {moedasQ.isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : moedasQ.isError ? (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível carregar as moedas: {(moedasQ.error as Error).message}
            </p>
          ) : semMoedas ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma moeda cadastrada em currencies. Sem moedas não é possível cadastrar cotação.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Símbolo</TableHead>
                  <TableHead>Casas decimais</TableHead>
                  <TableHead>Ativa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {moedas.map((m) => (
                  <TableRow key={m.code}>
                    <TableCell className="font-mono">{m.code}</TableCell>
                    <TableCell>{m.name}</TableCell>
                    <TableCell>{m.symbol}</TableCell>
                    <TableCell>{m.decimal_places}</TableCell>
                    <TableCell>{m.is_active ? "Sim" : "Não"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Cotações</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <div className="w-48 space-y-1">
              <Label htmlFor="cambio-filtro-base">Moeda base</Label>
              <Select value={filtroBase} onValueChange={setFiltroBase}>
                <SelectTrigger id="cambio-filtro-base" aria-label="Filtrar moeda base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas</SelectItem>
                  {moedas.map((m) => (
                    <SelectItem key={m.code} value={m.code}>
                      {m.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-48 space-y-1">
              <Label htmlFor="cambio-filtro-quote">Moeda cotada</Label>
              <Select value={filtroQuote} onValueChange={setFiltroQuote}>
                <SelectTrigger id="cambio-filtro-quote" aria-label="Filtrar moeda cotada">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas</SelectItem>
                  {moedas.map((m) => (
                    <SelectItem key={m.code} value={m.code}>
                      {m.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {cotacoesQ.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : cotacoesQ.isError ? (
            <div role="alert" className="text-sm text-destructive space-y-2">
              <p>Não foi possível carregar as cotações: {(cotacoesQ.error as Error).message}</p>
              <Button variant="outline" size="sm" onClick={() => cotacoesQ.refetch()}>
                Tentar de novo
              </Button>
            </div>
          ) : cotacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma cotação cadastrada{filtroBase !== TODOS || filtroQuote !== TODOS ? " para esse filtro" : ""}.
              Totais de cotações e pedidos em moedas diferentes não são convertidos enquanto não houver cotação.
            </p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Par</TableHead>
                    <TableHead className="text-right">Taxa</TableHead>
                    <TableHead>Fonte</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cotacoes.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>{formatarData(c.rate_date)}</TableCell>
                      <TableCell className="font-mono">
                        {c.base_currency} → {c.quote_currency}
                      </TableCell>
                      <TableCell className="text-right font-mono">{formatarTaxa(Number(c.rate))}</TableCell>
                      <TableCell>{c.source}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar cotação ${c.base_currency} para ${c.quote_currency} de ${formatarData(c.rate_date)}`}
                          onClick={() => abrirEdicao(c)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {cotacoes.length >= LIMITE_LISTA && (
                <p className="text-xs text-muted-foreground">
                  Mostrando as {LIMITE_LISTA} cotações mais recentes; use os filtros para restringir.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5" /> Conversão de teste
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="cambio-teste-valor">Valor</Label>
              <Input
                id="cambio-teste-valor"
                inputMode="decimal"
                value={teste.valor}
                onChange={(e) => setTeste({ ...teste, valor: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cambio-teste-de">De</Label>
              {seletorMoeda("cambio-teste-de", teste.de, (v) => setTeste({ ...teste, de: v }), "Moeda de origem")}
            </div>
            <div className="space-y-1">
              <Label htmlFor="cambio-teste-para">Para</Label>
              {seletorMoeda("cambio-teste-para", teste.para, (v) => setTeste({ ...teste, para: v }), "Moeda de destino")}
            </div>
            <div className="space-y-1">
              <Label htmlFor="cambio-teste-data">Data</Label>
              <Input
                id="cambio-teste-data"
                type="date"
                value={teste.data}
                onChange={(e) => setTeste({ ...teste, data: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Button onClick={converter} disabled={convertendo || moedas.length === 0}>
              {convertendo ? "Convertendo..." : "Converter"}
            </Button>
            {resultado && (
              <p role="status" className="text-sm font-medium">
                {resultado}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar cotação" : "Nova cotação"}</DialogTitle>
            <DialogDescription>
              1 unidade da moeda base vale a taxa informada na moeda cotada (ex.: 1 USD = 5,40 BRL).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="cambio-base">Moeda base</Label>
                {seletorMoeda("cambio-base", form.base, (v) => setForm({ ...form, base: v }), "Moeda base")}
              </div>
              <div className="space-y-1">
                <Label htmlFor="cambio-quote">Moeda cotada</Label>
                {seletorMoeda("cambio-quote", form.quote, (v) => setForm({ ...form, quote: v }), "Moeda cotada")}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="cambio-taxa">Taxa</Label>
                <Input
                  id="cambio-taxa"
                  inputMode="decimal"
                  placeholder="5,40"
                  value={form.taxa}
                  onChange={(e) => setForm({ ...form, taxa: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cambio-data">Data</Label>
                <Input
                  id="cambio-data"
                  type="date"
                  value={form.data}
                  onChange={(e) => setForm({ ...form, data: e.target.value })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)} disabled={salvando}>
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CambioCotacoes;
