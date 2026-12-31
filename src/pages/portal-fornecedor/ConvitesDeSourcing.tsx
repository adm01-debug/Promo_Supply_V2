import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/utils";
import { situacaoDoAcesso } from "@/pages/sourcing/AcessoPortalCard";

const SITUACAO_CONVITE: Record<string, string> = {
  pending: "Não visualizado",
  viewed: "Visualizado",
  declined: "Recusado",
  submitted: "Proposta registrada",
  expired: "Expirado",
};

type Vinculo = NonNullable<Parameters<typeof situacaoDoAcesso>[0]>;

/** `fornecedor_usuarios` só entra em `types.ts` depois do merge (types-sync). */
type LeituraDeVinculos = (tabela: string) => {
  select: (colunas: string) => {
    eq: (
      coluna: string,
      valor: string,
    ) => PromiseLike<{ data: Vinculo[] | null; error: { message: string } | null }>;
  };
};

/** E-mails do fornecedor com acesso ao portal (vale para todos os processos dele). */
function AcessosDoFornecedor({ fornecedorId }: { fornecedorId: string }) {
  const { data: acessos, isLoading, isError, refetch } = useQuery({
    queryKey: ["portal-acessos", "fornecedor", fornecedorId],
    queryFn: async () => {
      // Colunas nomeadas: o GRANT não inclui `convite_hash`, então `*` daria 42501.
      const { data, error } = await (supabase.from as unknown as LeituraDeVinculos)("fornecedor_usuarios")
        .select("id, fornecedor_id, email, user_id, ativo, convite_expira_em, aceito_em")
        .eq("fornecedor_id", fornecedorId);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <h3 className="text-sm font-semibold">Acessos ao portal</h3>
        {isLoading ? (
          <Skeleton className="h-10" />
        ) : isError || !acessos ? (
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">Não foi possível carregar os acessos ao portal.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar de novo</Button>
          </div>
        ) : acessos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum e-mail deste fornecedor tem acesso ao portal.</p>
        ) : (
          <ul className="divide-y divide-border">
            {acessos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm">{a.email}</span>
                <Badge variant="outline">{situacaoDoAcesso(a)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Convites de sourcing e acessos do fornecedor escolhido. O link é gerado na tela do processo. */
export function ConvitesDeSourcing({ fornecedorId }: { fornecedorId: string }) {
  const { data: convites, isLoading, isError, refetch } = useQuery({
    queryKey: ["portal-fornecedor-convites", fornecedorId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sourcing_invitations")
        .select("id, status, invited_at, email_contato, evento:sourcing_events(id, numero, title)")
        .eq("fornecedor_id", fornecedorId)
        .order("invited_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="space-y-4">
      <AcessosDoFornecedor fornecedorId={fornecedorId} />
      <Card>
        <CardContent className="p-4 space-y-3">
          {isLoading ? (
            <Skeleton className="h-16" />
          ) : isError || !convites ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-muted-foreground">Não foi possível carregar os convites de sourcing.</p>
              <Button variant="outline" onClick={() => void refetch()}>Tentar de novo</Button>
            </div>
          ) : convites.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">
              Este fornecedor não foi convidado para nenhum processo de sourcing.
            </p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                O acesso ao portal do fornecedor é gerado e revogado na aba Respostas de cada processo.
              </p>
              <ul className="divide-y divide-border">
                {convites.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {c.evento ? `${c.evento.numero} · ${c.evento.title}` : "Processo indisponível"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {c.email_contato} · convidado em {formatDate(c.invited_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{SITUACAO_CONVITE[c.status] ?? c.status}</Badge>
                      {c.evento && (
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/sourcing/${c.evento.id}`}>Abrir processo</Link>
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
