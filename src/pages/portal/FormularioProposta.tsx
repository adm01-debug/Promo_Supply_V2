import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useEnviarProposta,
  useRecusarConvite,
  type EnvioDaProposta,
  type ItemDaProposta,
  type PortalConviteDetalhe,
} from "@/hooks/usePortalConvites";

type Pergunta = PortalConviteDetalhe["perguntas"][number];
type CamposDoLote = { preco: string; prazo: string; validade: string };

const VAZIO: CamposDoLote = { preco: "", prazo: "", validade: "" };
/** Chave do campo de preço no processo sem lotes (lote único). */
const TOTAL = "total";

/** Aceita "1234,56", "1.234,56" e "1234.56"; `NaN` quando não é um número. */
function lerNumero(texto: string): number {
  const t = texto.trim();
  const semMilhar = t.includes(",")
    ? t.replace(/\./g, "").replace(",", ".")
    : /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)
      ? t.replace(/\./g, "")
      : t;
  return /^-?\d+(\.\d+)?$/.test(semMilhar) ? Number(semMilhar) : NaN;
}

function lerPreco(texto: string): number {
  const n = lerNumero(texto);
  // Folga acima do erro do ponto flutuante no teto de preço; uma terceira casa difere em pelo menos 0,1.
  const duasCasas = Math.abs(n * 100 - Math.round(n * 100)) < 1e-4;
  return n >= 0 && n <= 999_999_999 && duasCasas ? n : NaN;
}

const lerDias = (texto: string): number =>
  /^\d+$/.test(texto.trim()) && Number(texto) <= 3650 ? Number(texto) : NaN;

/** Em centavos e com o arredondamento do banco: em ponto flutuante, 0,35 x 0,3 daria um centavo a menos. */
const centavosDaLinha = (preco: number, quantidade: number) =>
  Math.round((Math.round(preco * 100) * Math.round(quantidade * 10_000)) / 10_000);

const opcoesDa = (p: Pergunta): string[] =>
  Array.isArray(p.opcoes) ? p.opcoes.filter((o): o is string => typeof o === "string") : [];

interface Props {
  convite: PortalConviteDetalhe;
}

/** Proposta (preço, prazo e validade por lote, mais o questionário) ou recusa do convite. */
export function FormularioProposta({ convite }: Props) {
  const { lotes, perguntas, evento } = convite;
  const enviar = useEnviarProposta(convite.id);
  const recusar = useRecusarConvite(convite.id);
  const [campos, setCampos] = useState<Record<string, CamposDoLote>>({});
  const [respostas, setRespostas] = useState<Record<string, string | string[]>>({});
  const [observacoes, setObservacoes] = useState("");
  const [termos, setTermos] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aEnviar, setAEnviar] = useState<{ envio: EnvioDaProposta; total: number } | null>(null);
  const [recusaAberta, setRecusaAberta] = useState(false);
  const [motivo, setMotivo] = useState("");

  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: evento.moeda });
  const campo = (chave: string) => campos[chave] ?? VAZIO;
  const mudar = (chave: string, parte: Partial<CamposDoLote>) =>
    setCampos((atual) => ({ ...atual, [chave]: { ...(atual[chave] ?? VAZIO), ...parte } }));
  const responder = (id: string, valor: string | string[]) =>
    setRespostas((atual) => ({ ...atual, [id]: valor }));

  const total =
    lotes.length === 0
      ? lerPreco(campo(TOTAL).preco) || 0
      : lotes.reduce((soma, l) => soma + centavosDaLinha(lerPreco(campo(l.id).preco) || 0, l.quantidade ?? 1), 0) /
        100;

  /** O envio pronto, ou a frase do primeiro problema. O banco confere tudo de novo. */
  const montar = (): EnvioDaProposta | string => {
    const itens: ItemDaProposta[] = [];
    if (lotes.length === 0) {
      const preco = lerPreco(campo(TOTAL).preco);
      if (Number.isNaN(preco)) return "Informe o valor total (até duas casas decimais).";
      itens.push({ preco_unitario: preco });
    }
    for (const lote of lotes) {
      const c = campo(lote.id);
      const preco = lerPreco(c.preco);
      if (Number.isNaN(preco)) return `Informe o preço unitário de "${lote.nome}" (até duas casas decimais).`;
      const prazo = lerDias(c.prazo);
      if (Number.isNaN(prazo)) return `Informe o prazo de "${lote.nome}" em dias inteiros.`;
      const validade = c.validade.trim() ? lerDias(c.validade) : null;
      if (Number.isNaN(validade)) return `Informe a validade de "${lote.nome}" em dias inteiros, ou deixe em branco.`;
      itens.push({ lot_id: lote.id, preco_unitario: preco, prazo_dias: prazo, validade_dias: validade });
    }
    if (!(total > 0)) return "O total da proposta precisa ser maior que zero.";

    const respondidas: EnvioDaProposta["respostas"] = {};
    for (const p of perguntas.filter((q) => q.tipo !== "file")) {
      const valor = respostas[p.id] ?? "";
      if (Array.isArray(valor) ? valor.length === 0 : !valor.trim()) {
        if (p.obrigatoria) return `Responda à pergunta obrigatória: ${p.pergunta}`;
        continue;
      }
      if (p.tipo === "number") {
        const numero = lerNumero(valor as string);
        if (!Number.isFinite(numero)) return `Informe um número na pergunta: ${p.pergunta}`;
        respondidas[p.id] = numero;
      } else {
        respondidas[p.id] = valor;
      }
    }
    if (!termos) return "Marque a confirmação antes de enviar.";
    return { itens, respostas: respondidas, observacoes };
  };

  const revisar = (e: FormEvent) => {
    e.preventDefault();
    const resultado = montar();
    if (typeof resultado === "string") {
      setErro(resultado);
      return;
    }
    setErro(null);
    setAEnviar({ envio: resultado, total });
  };

  const entrada = (p: Pergunta) => {
    const id = `pergunta-${p.id}`;
    const valor = respostas[p.id] ?? "";
    const titulo = (
      <>
        {p.pergunta}
        {p.obrigatoria && p.tipo !== "file" && <span className="text-muted-foreground"> (obrigatória)</span>}
      </>
    );
    const ajuda = p.ajuda && <p className="text-sm text-muted-foreground">{p.ajuda}</p>;

    if (p.tipo === "single_choice" || p.tipo === "multi_choice") {
      const marcadas = Array.isArray(valor) ? valor : [];
      return (
        <fieldset key={p.id} className="space-y-2">
          <legend className="text-sm font-medium">{titulo}</legend>
          {ajuda}
          {opcoesDa(p).map((opcao, i) => (
            <div key={opcao} className="flex items-center gap-2">
              {p.tipo === "single_choice" ? (
                <input
                  type="radio"
                  id={`${id}-${i}`}
                  name={id}
                  aria-label={opcao}
                  className="accent-primary"
                  checked={valor === opcao}
                  onChange={() => responder(p.id, opcao)}
                />
              ) : (
                <Checkbox
                  id={`${id}-${i}`}
                  checked={marcadas.includes(opcao)}
                  onCheckedChange={(marcou) =>
                    responder(p.id, marcou === true ? [...marcadas, opcao] : marcadas.filter((o) => o !== opcao))
                  }
                />
              )}
              <Label htmlFor={`${id}-${i}`} className="font-normal">{opcao}</Label>
            </div>
          ))}
          {p.tipo === "single_choice" && !p.obrigatoria && valor !== "" && (
            <Button type="button" variant="ghost" size="sm" onClick={() => responder(p.id, "")}>
              Limpar resposta
            </Button>
          )}
        </fieldset>
      );
    }

    if (p.tipo === "file") {
      return (
        <div key={p.id} className="space-y-1">
          <p className="text-sm font-medium">{titulo}</p>
          {ajuda}
          <p className="text-sm text-muted-foreground">
            O portal não recebe arquivos: envie este documento ao comprador.
          </p>
        </div>
      );
    }

    return (
      <div key={p.id} className="space-y-1">
        <Label htmlFor={id}>{titulo}</Label>
        {ajuda}
        {p.tipo === "text" ? (
          <Textarea id={id} maxLength={4000} value={valor as string} onChange={(e) => responder(p.id, e.target.value)} />
        ) : (
          <Input
            id={id}
            type={p.tipo === "date" ? "date" : "text"}
            inputMode={p.tipo === "number" ? "decimal" : undefined}
            value={valor as string}
            onChange={(e) => responder(p.id, e.target.value)}
          />
        )}
      </div>
    );
  };

  const pendente = enviar.isPending || recusar.isPending;

  return (
    <form className="space-y-4" onSubmit={revisar} noValidate>
      {perguntas.length > 0 && (
        <Card className="p-4 space-y-4">
          <h2 className="font-semibold">Perguntas do comprador</h2>
          {perguntas.map(entrada)}
        </Card>
      )}

      <Card className="p-4 space-y-4">
        <h2 className="font-semibold">Sua proposta</h2>
        <p className="text-sm text-muted-foreground">
          O envio é único: depois de enviada, a proposta não pode ser alterada pelo portal.
        </p>

        {lotes.length === 0 ? (
          <div className="space-y-1">
            <Label htmlFor="valor-total">Valor total da proposta</Label>
            <Input
              id="valor-total"
              inputMode="decimal"
              placeholder="0,00"
              value={campo(TOTAL).preco}
              onChange={(e) => mudar(TOTAL, { preco: e.target.value })}
            />
          </div>
        ) : (
          lotes.map((lote) => (
            <fieldset key={lote.id} className="space-y-2 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-medium">
                {lote.nome} ({(lote.quantidade ?? 1).toLocaleString("pt-BR")} {lote.unidade ?? ""})
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor={`preco-${lote.id}`}>Preço unitário</Label>
                  <Input
                    id={`preco-${lote.id}`}
                    inputMode="decimal"
                    placeholder="0,00"
                    value={campo(lote.id).preco}
                    onChange={(e) => mudar(lote.id, { preco: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`prazo-${lote.id}`}>Prazo de entrega (dias)</Label>
                  <Input
                    id={`prazo-${lote.id}`}
                    inputMode="numeric"
                    value={campo(lote.id).prazo}
                    onChange={(e) => mudar(lote.id, { prazo: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`validade-${lote.id}`}>Validade (dias, opcional)</Label>
                  <Input
                    id={`validade-${lote.id}`}
                    inputMode="numeric"
                    value={campo(lote.id).validade}
                    onChange={(e) => mudar(lote.id, { validade: e.target.value })}
                  />
                </div>
              </div>
            </fieldset>
          ))
        )}

        <p className="text-sm font-semibold">Total: {moeda.format(total)}</p>

        <div className="space-y-1">
          <Label htmlFor="observacoes">Observações (opcional)</Label>
          <Textarea
            id="observacoes"
            maxLength={4000}
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
          />
        </div>

        <div className="flex items-start gap-2">
          <Checkbox id="termos" checked={termos} onCheckedChange={(v) => setTermos(v === true)} />
          <Label htmlFor="termos" className="font-normal leading-snug">
            Confirmo que os valores informados são a proposta da minha empresa.
          </Label>
        </div>

        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}

        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="outline" disabled={pendente} onClick={() => setRecusaAberta(true)}>
            Recusar convite
          </Button>
          <Button type="submit" disabled={pendente} className="gap-2">
            {enviar.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Revisar e enviar
          </Button>
        </div>
      </Card>

      <Dialog open={aEnviar !== null} onOpenChange={(aberto) => !aberto && !enviar.isPending && setAEnviar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar a proposta?</DialogTitle>
            <DialogDescription>
              Total de {moeda.format(aEnviar?.total ?? 0)}. Depois de enviada, ela não pode ser alterada pelo
              portal.
            </DialogDescription>
          </DialogHeader>
          {lotes.length > 0 && (
            <ul className="max-h-60 overflow-y-auto space-y-1 text-sm">
              {aEnviar?.envio.itens.map((item) => (
                <li key={item.lot_id}>
                  <span className="font-medium">{lotes.find((l) => l.id === item.lot_id)?.nome}</span>:{" "}
                  {moeda.format(item.preco_unitario)} por unidade, prazo {item.prazo_dias} dias
                  {item.validade_dias != null && `, validade ${item.validade_dias} dias`}
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={enviar.isPending} onClick={() => setAEnviar(null)}>
              Voltar
            </Button>
            <Button
              type="button"
              disabled={enviar.isPending}
              onClick={() => aEnviar && enviar.mutate(aEnviar.envio, { onSettled: () => setAEnviar(null) })}
            >
              {enviar.isPending ? "Enviando..." : "Confirmar envio"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={recusaAberta} onOpenChange={(aberto) => !recusar.isPending && setRecusaAberta(aberto)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recusar este convite?</DialogTitle>
            <DialogDescription>
              O comprador verá que a sua empresa não vai enviar proposta neste processo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="motivo-recusa">Motivo (opcional)</Label>
            <Textarea id="motivo-recusa" maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={recusar.isPending} onClick={() => setRecusaAberta(false)}>
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={recusar.isPending}
              onClick={() => recusar.mutate(motivo, { onSettled: () => setRecusaAberta(false) })}
            >
              {recusar.isPending ? "Recusando..." : "Confirmar recusa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
