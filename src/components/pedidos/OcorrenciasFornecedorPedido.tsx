import { useState } from "react";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth";
import {
  DESFECHOS, usePedidoOcorrencias, type DesfechoDaOcorrencia, type OcorrenciaFornecedor, type ResolucaoDaOcorrencia,
} from "@/hooks/usePedidoOcorrencias";
import { useSituacaoDaCompra } from "@/hooks/useSituacaoDaCompra";
import { camposDaOcorrencia, referenciasDaOcorrencia } from "./detalhesDaOcorrencia";

function LinhaOcorrencia({
  ocorrencia,
  podeEncerrar,
  podeDescontar,
  perguntaReprovadas,
  encerrando,
  onEncerrar,
  onTirarDesconto,
}: {
  ocorrencia: OcorrenciaFornecedor;
  podeEncerrar: boolean;
  /** Desconto é de Compras; o Financeiro encerra sem desconto. */
  podeDescontar: boolean;
  /** Há peça não aprovada na ordem: ao devolver, alguém diz se são essas. */
  perguntaReprovadas: boolean;
  encerrando: boolean;
  onEncerrar: (id: string, resolucao: ResolucaoDaOcorrencia) => void;
  onTirarDesconto: (id: string, motivo: string) => void;
}) {
  const [resolucao, setResolucao] = useState("");
  const [desfecho, setDesfecho] = useState<DesfechoDaOcorrencia | null>(null);
  const [valor, setValor] = useState("");
  const [jaReprovadas, setJaReprovadas] = useState<boolean | null>(null);
  const rotuloDo = (d: string) => DESFECHOS.find((x) => x.valor === d)?.rotulo ?? d;
  const pedeValor = DESFECHOS.some((d) => d.valor === desfecho && "desconta" in d);
  const devolucao = desfecho === "devolucao" && perguntaReprovadas;
  const pronto = desfecho !== null && (!pedeValor || Number(valor) > 0) && (!devolucao || jaReprovadas !== null);
  const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const aberta = ocorrencia.resolvida_em === null;
  const desconto = ocorrencia.desconto_combinado ?? ocorrencia.valor_abatimento;
  // Peça que faltou já não é paga: não há o que descontar.
  const soFaltou = ocorrencia.detalhes?.quantidade_em_falta != null && ocorrencia.detalhes?.quantidade_recusada == null;
  // Resolvida pelo aviso do Estoque: Compras ainda pode combinar um desconto.
  const podeDecidir = aberta || (ocorrencia.resolucao_automatica === true && podeDescontar && !soFaltou);
  const opcoes = DESFECHOS.filter((d) => {
    if ("desconta" in d) return podeDescontar && !soFaltou;
    return aberta && !(d.valor === "devolucao" && !podeDescontar && desconto);
  });
  const referencias = referenciasDaOcorrencia(ocorrencia);
  const campos = camposDaOcorrencia(ocorrencia.detalhes);

  return (
    <li className="space-y-3 rounded-2xl border border-white/5 bg-white/[0.02] p-4" data-testid="ocorrencia-linha">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-white">{ocorrencia.motivo}</p>
          <p className="text-xs text-muted-foreground">
            Aberta em {format(parseISO(ocorrencia.aberta_em), "dd/MM/yyyy HH:mm")}
            {ocorrencia.quantidade_divergente === null ? " · quantidade desconhecida" : ` · ${ocorrencia.quantidade_divergente} un. divergentes`}
            {` · Estoki ${ocorrencia.ocorrencia_id}`}
          </p>
          {!aberta && ocorrencia.resolvida_em && (
            <p className="text-xs text-muted-foreground">
              Encerrada em {format(parseISO(ocorrencia.resolvida_em), "dd/MM/yyyy HH:mm")}
              {ocorrencia.desfecho && ` · ${rotuloDo(ocorrencia.desfecho)}`}
              {ocorrencia.valor_abatimento != null &&
                ` · desconto de ${reais(ocorrencia.valor_abatimento)}`}
              {desconto != null && desconto !== (ocorrencia.valor_abatimento ?? 0) &&
                ` · combinado ${reais(desconto)}, vale só nas peças pagas`}
              {ocorrencia.resolucao && ` · ${ocorrencia.resolucao}`}
            </p>
          )}
        </div>
        <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
          {aberta ? "Aberta · saldo retido" : "Encerrada"}
        </Badge>
      </div>

      {referencias.length > 0 && (
        <dl className="flex flex-wrap gap-x-6 gap-y-1" data-testid={`ocorrencia-referencias-${ocorrencia.id}`}>
          {referencias.map((r) => (
            <div key={r.chave} className="text-xs">
              <dt className="inline text-muted-foreground">{r.rotulo}: </dt>
              <dd className="inline font-mono text-zinc-300">{r.valor}</dd>
            </div>
          ))}
        </dl>
      )}

      {campos.length > 0 && (
        <div className="space-y-1" data-testid={`ocorrencia-detalhes-${ocorrencia.id}`}>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">O que o Estoki apontou</p>
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {campos.map((c) => (
              <div key={c.chave} className="text-xs">
                <dt className="inline text-muted-foreground">{c.rotulo}: </dt>
                <dd className="inline text-zinc-200">{c.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {podeDecidir && podeEncerrar && (
        <div className="space-y-2">
          {soFaltou && podeDescontar && (
            <p className="text-xs text-zinc-300">As peças que faltaram já não são pagas. Por isso não há desconto sobre elas.</p>
          )}
          {!aberta && <p className="text-xs text-zinc-300">Resolvida pelo Estoque. Se houve desconto combinado com o fornecedor, registre aqui.</p>}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Como foi resolvido">
            {opcoes.map((d) => (
              <Button
                key={d.valor}
                type="button"
                size="sm"
                variant={desfecho === d.valor ? "default" : "outline"}
                aria-pressed={desfecho === d.valor}
                onClick={() => setDesfecho(d.valor)}
              >
                {d.rotulo}
              </Button>
            ))}
          </div>
          {desconto != null && (
            <p className="text-xs text-amber-300">
              Desconto atual: {reais(desconto)}. Se você digitar outro valor, ele substitui este.
            </p>
          )}
          {devolucao && (
            <div className="space-y-1">
              <p className="text-xs text-zinc-300">Essas peças já tinham sido reprovadas na triagem?</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="As peças já tinham sido reprovadas">
                {[true, false].map((r) => (
                  <Button key={String(r)} type="button" size="sm" variant={jaReprovadas === r ? "default" : "outline"}
                    aria-pressed={jaReprovadas === r} onClick={() => setJaReprovadas(r)}>
                    {r ? "Sim, estavam reprovadas" : "Não, o defeito apareceu depois"}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {pedeValor && (
            <Input
              type="number"
              min="0.01"
              step="0.01"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              aria-label="Valor do desconto em reais"
              placeholder="Valor do desconto em reais"
              className="max-w-xs"
            />
          )}
          <Textarea
            value={resolucao}
            onChange={(e) => setResolucao(e.target.value)}
            placeholder="Observação, se precisar (ex.: chega na sexta-feira)"
            className="min-h-[60px] text-sm"
            data-testid="ocorrencia-resolucao"
          />
          <Button
            size="sm"
            className="gap-2"
            disabled={encerrando || !pronto}
            onClick={() =>
              desfecho && onEncerrar(ocorrencia.id, {
                desfecho, resolucao, valorAbatimento: pedeValor ? Number(valor) : undefined, jaReprovadas: devolucao ? jaReprovadas ?? undefined : undefined,
              })}
            data-testid="ocorrencia-encerrar"
          >
            {encerrando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {aberta ? "Encerrar ocorrência" : "Registrar desconto"}
          </Button>
        </div>
      )}
      {!aberta && podeDescontar && desconto != null && ocorrencia.desfecho !== "devolucao" && (
        <div className="space-y-2">
          <Textarea
            value={resolucao}
            onChange={(e) => setResolucao(e.target.value)}
            aria-label="Motivo para tirar o desconto"
            placeholder={`Para tirar o desconto atual de ${reais(desconto)}, escreva o motivo`}
            className="min-h-[60px] text-sm"
          />
          <Button size="sm" variant="outline" disabled={encerrando || resolucao.trim().length < 5} onClick={() => onTirarDesconto(ocorrencia.id, resolucao)}>
            Tirar o desconto
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * RN-34: ocorrências de fornecedor desta OC. O Estoki abre a ocorrência quando o material chega
 * com divergência; enquanto ela estiver aberta o saldo do fabricado (parcela "Após triagem
 * aprovada") fica retido. O comprador encerra aqui depois de resolver com o fornecedor, e a
 * última ocorrência encerrada libera a parcela quando a triagem foi total.
 */
export function OcorrenciasFornecedorPedido({ pedidoId }: { pedidoId: string }) {
  const { hasRole } = useAuth();
  const { data, isLoading, isError, encerrar, encerrando, tirarDesconto } = usePedidoOcorrencias(pedidoId);
  const situacao = useSituacaoDaCompra(pedidoId);
  const podeEncerrar = hasRole(["buyer", "coordinator", "finance", "admin"]);
  const lista = data ?? [];
  const abertas = lista.filter((o) => o.resolvida_em === null).length;

  return (
    <Card className="p-8 bg-white/[0.02] border-white/5 rounded-3xl backdrop-blur-2xl" data-testid="ocorrencias-fornecedor">
      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-6 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-400" />
        Ocorrências do fornecedor
        {abertas > 0 && (
          <Badge variant="outline" className="ml-2 border-amber-400/40 text-[10px] uppercase tracking-widest text-amber-300">
            {abertas} aberta{abertas > 1 ? "s" : ""} · saldo retido
          </Badge>
        )}
      </h3>
      {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Carregando ocorrências" />}
      {isError && <p className="text-sm text-destructive">Não foi possível carregar as ocorrências desta OC.</p>}
      {!isLoading && !isError && lista.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma divergência registrada pelo Estoki nesta OC.</p>
      )}
      <ul className="space-y-3">
        {lista.map((o) => (
          <LinhaOcorrencia
            key={o.id}
            ocorrencia={o}
            podeEncerrar={podeEncerrar}
            podeDescontar={hasRole(["buyer", "coordinator", "admin"])}
            perguntaReprovadas={situacao.data?.ha_pecas_nao_aprovadas ?? false}
            encerrando={encerrando === o.id}
            onEncerrar={encerrar}
            onTirarDesconto={tirarDesconto}
          />
        ))}
      </ul>
    </Card>
  );
}