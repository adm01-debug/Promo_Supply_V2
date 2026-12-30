import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortalConvite } from "@/hooks/usePortalConvites";
import { formatDateTime } from "@/lib/utils";
import { FormularioProposta } from "./FormularioProposta";
import { prazoEncerrado, SITUACAO_PROCESSO, TIPO_PROCESSO } from "./rotulos";

/** `especificacoes` é jsonb livre: hoje texto, podendo ser um objeto de campos. */
function textoDasEspecificacoes(valor: unknown): string {
  if (typeof valor === "string") return valor;
  if (!valor || typeof valor !== "object") return "";
  return Object.entries(valor)
    .map(([campo, v]) => `${campo}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join("; ");
}

const Voltar = () => (
  <Button asChild variant="ghost" size="sm" className="gap-2">
    <Link to="/portal">
      <ArrowLeft className="h-4 w-4" />
      Voltar aos convites
    </Link>
  </Button>
);

const PortalConvite = () => {
  const { id } = useParams();
  const { data: convite, isLoading, isError, refetch } = usePortalConvite(id);

  if (isLoading) {
    return (
      <div className="space-y-3" data-testid="portal-carregando">
        <Skeleton className="h-32" />
        <Skeleton className="h-48" />
      </div>
    );
  }
  // Releitura que falha em segundo plano nao derruba a tela: o formulario perderia o que foi digitado.
  if (isError && convite === undefined) {
    return (
      <Card className="p-6 text-center space-y-3">
        <p>Não foi possível carregar o convite.</p>
        <Button variant="outline" onClick={() => void refetch()}>Tentar de novo</Button>
      </Card>
    );
  }
  if (!convite) {
    return (
      <div className="space-y-4">
        <Voltar />
        <Card className="p-6 text-center">Convite não encontrado ou não está mais disponível.</Card>
      </div>
    );
  }

  const { evento, lotes, perguntas, proposta } = convite;
  const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: evento.moeda });
  const nomeDoLote = new Map(lotes.map((l) => [l.id, l.nome]));
  const aberto =
    (evento.status === "published" || evento.status === "in_progress") && !prazoEncerrado(evento.encerra_em);
  // So orienta a tela: quem decide se aceita e' `portal_enviar_proposta`.
  const podeResponder = !proposta && aberto && convite.status !== "declined" && convite.status !== "expired";

  return (
    <div className="space-y-4">
      <Voltar />
      <Card className="p-4 space-y-2">
        <h1 className="text-xl font-semibold">{evento.titulo}</h1>
        <p className="text-sm text-muted-foreground">
          {evento.numero} · {TIPO_PROCESSO[evento.tipo]} · {convite.empresa} · para {convite.fornecedor}
        </p>
        <div className="flex gap-2 flex-wrap items-center">
          <Badge variant="outline">{SITUACAO_PROCESSO[evento.status]}</Badge>
          <span className="text-sm">Prazo: {formatDateTime(evento.encerra_em)}</span>
          {prazoEncerrado(evento.encerra_em) && <Badge variant="secondary">Prazo encerrado</Badge>}
        </div>
        {evento.descricao && <p className="text-sm whitespace-pre-line">{evento.descricao}</p>}
      </Card>

      <Card className="p-4 space-y-3">
        <h2 className="font-semibold">Itens</h2>
        {lotes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Este processo não tem itens cadastrados.</p>
        ) : (
          <ul className="space-y-3">
            {lotes.map((lote) => (
              <li key={lote.id} className="border-t border-border pt-3 first:border-0 first:pt-0">
                <p className="font-medium">
                  {lote.codigo ? `${lote.codigo} · ` : ""}
                  {lote.nome}
                </p>
                <p className="text-sm">
                  Quantidade: {lote.quantidade ?? "não informada"} {lote.unidade ?? ""}
                </p>
                {lote.descricao && <p className="text-sm text-muted-foreground">{lote.descricao}</p>}
                {textoDasEspecificacoes(lote.especificacoes) && (
                  <p className="text-sm text-muted-foreground">{textoDasEspecificacoes(lote.especificacoes)}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {podeResponder ? (
        <FormularioProposta key={convite.id} convite={convite} />
      ) : (
        <>
          {perguntas.length > 0 && (
            <Card className="p-4 space-y-3">
              <h2 className="font-semibold">Perguntas do comprador</h2>
              <ol className="list-decimal pl-5 space-y-2">
                {perguntas.map((p) => (
                  <li key={p.id}>
                    <p className="text-sm">
                      {p.pergunta}
                      {p.obrigatoria && <span className="text-muted-foreground"> (obrigatória)</span>}
                    </p>
                    {p.ajuda && <p className="text-sm text-muted-foreground">{p.ajuda}</p>}
                    {Array.isArray(p.opcoes) && p.opcoes.length > 0 && (
                      <p className="text-sm text-muted-foreground">Opções: {p.opcoes.map(String).join(", ")}</p>
                    )}
                  </li>
                ))}
              </ol>
            </Card>
          )}

          <Card className="p-4 space-y-3">
            <h2 className="font-semibold">Sua proposta</h2>
            {!proposta ? (
              <p className="text-sm text-muted-foreground">
                {convite.status === "declined"
                  ? "Você recusou este convite. Se mudou de ideia, fale com o comprador."
                  : "Este processo não está mais recebendo propostas."}
              </p>
            ) : (
              <>
                <p className="text-sm">
                  Registrada em {formatDateTime(proposta.enviada_em)}
                  {proposta.total != null && ` · total ${moeda.format(proposta.total)}`}
                </p>
                <ul className="space-y-2">
                  {proposta.itens.map((item) => (
                    <li key={item.lot_id} className="text-sm">
                      <span className="font-medium">{nomeDoLote.get(item.lot_id) ?? "Item"}</span>:{" "}
                      {moeda.format(item.preco_unitario)} por unidade, total {moeda.format(item.preco_total)}
                      {item.prazo_dias != null && `, prazo ${item.prazo_dias} dias`}
                      {item.validade_dias != null && `, validade ${item.validade_dias} dias`}
                      {(item.marca || item.modelo) && `, ${[item.marca, item.modelo].filter(Boolean).join(" ")}`}
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-muted-foreground">
                  Para corrigir algo, fale com o comprador que fez o convite.
                </p>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
};

export default PortalConvite;
