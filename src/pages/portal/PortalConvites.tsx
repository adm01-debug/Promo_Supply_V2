import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortalConvites } from "@/hooks/usePortalConvites";
import { formatDateTime } from "@/lib/utils";
import { prazoEncerrado, SITUACAO_PROCESSO, TIPO_PROCESSO } from "./rotulos";

const PortalConvites = () => {
  const { data: convites, isLoading, isError, refetch } = usePortalConvites();

  if (isLoading) {
    return (
      <div className="space-y-3" data-testid="portal-carregando">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (isError || !convites) {
    return (
      <Card className="p-6 text-center space-y-3">
        <p>Não foi possível carregar os seus convites.</p>
        <Button variant="outline" onClick={() => void refetch()}>Tentar de novo</Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Seus convites</h1>
      {convites.length === 0 ? (
        <Card className="p-6 text-center text-muted-foreground">Nenhum convite disponível no momento.</Card>
      ) : (
        <ul className="space-y-3">
          {convites.map((c) => (
            <li key={c.id}>
              <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{c.titulo}</p>
                  <p className="text-sm text-muted-foreground">
                    {c.numero} · {TIPO_PROCESSO[c.tipo]} · {c.empresa}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Para {c.fornecedor} · prazo {formatDateTime(c.encerra_em)}
                  </p>
                  <div className="flex gap-2 flex-wrap">
                    <Badge variant="outline">{SITUACAO_PROCESSO[c.evento_status]}</Badge>
                    {prazoEncerrado(c.encerra_em) && <Badge variant="secondary">Prazo encerrado</Badge>}
                    {c.status === "submitted" && <Badge>Proposta registrada</Badge>}
                    {c.status === "declined" && <Badge variant="secondary">Recusado</Badge>}
                  </div>
                </div>
                <Button asChild variant="outline">
                  <Link to={`/portal/convites/${c.id}`}>Ver convite</Link>
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default PortalConvites;
