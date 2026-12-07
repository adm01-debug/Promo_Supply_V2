import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Eye, History, RefreshCw } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { mascararSegredoXml, resumirSessoes, rotuloSessao, severidadeSessao } from "./punchoutSessions";

const LIMITE = 200;

type SessaoLinha = {
  id: string;
  status: string;
  created_at: string;
  closed_at: string | null;
  user_id: string;
  created_solicitacao_id: string | null;
  punchout_catalogs: { fornecedores: { razao_social: string } | null } | null;
  solicitacoes: { numero: string | null; titulo: string | null } | null;
};

export const fetchSessoesPunchOut = async () => {
  const { data, error } = await supabase
    .from("punchout_sessions")
    .select(
      "id, status, created_at, closed_at, user_id, created_solicitacao_id, " +
        "punchout_catalogs(fornecedores(razao_social)), solicitacoes(numero, titulo)",
    )
    .order("created_at", { ascending: false })
    .limit(LIMITE);
  if (error) throw new Error(error.message);
  const linhas = (data ?? []) as unknown as SessaoLinha[];

  const ids = [...new Set(linhas.map((l) => l.user_id))];
  const nomes = new Map<string, string>();
  if (ids.length > 0) {
    const { data: perfis } = await supabase
      .from("profiles")
      .select("user_id, full_name, email")
      .in("user_id", ids);
    for (const p of perfis ?? []) nomes.set(p.user_id, p.full_name || p.email || "");
  }
  return { linhas, nomes };
};

const fetchDetalhe = async (id: string) => {
  const { data, error } = await supabase
    .from("punchout_sessions")
    .select("raw_request_xml, raw_response_xml, cart_payload")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
};

const selo = (status: string) => {
  const sev = severidadeSessao(status);
  if (sev === "falha") return <Badge variant="destructive">{rotuloSessao(status)}</Badge>;
  if (sev === "ok") return <Badge variant="secondary">{rotuloSessao(status)}</Badge>;
  return <Badge variant="outline">{rotuloSessao(status)}</Badge>;
};

const BlocoXml = ({ titulo, xml }: { titulo: string; xml: string | null | undefined }) => (
  <div className="space-y-1">
    <p className="text-sm font-medium">{titulo}</p>
    {xml ? (
      <pre className="max-h-60 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap break-all">
        {mascararSegredoXml(xml)}
      </pre>
    ) : (
      <p className="text-xs text-muted-foreground">Não registrado para esta sessão.</p>
    )}
  </div>
);

/**
 * Somente leitura. Lista as sessões PunchOut gravadas por punchout-setup e
 * punchout-receive (status, usuário, solicitação criada) e abre o XML/carrinho
 * de uma sessão para suporte. O XML mascara o segredo compartilhado.
 */
const PunchOutSessionsPanel = () => {
  const [detalheId, setDetalheId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["punchout-sessions-painel"],
    queryFn: fetchSessoesPunchOut,
    staleTime: 60 * 1000,
  });

  const detalhe = useQuery({
    queryKey: ["punchout-sessions-detalhe", detalheId],
    queryFn: () => fetchDetalhe(detalheId as string),
    enabled: !!detalheId,
  });

  const linhas = useMemo(() => data?.linhas ?? [], [data]);
  const resumo = useMemo(() => resumirSessoes(linhas), [linhas]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="h-5 w-5" aria-hidden="true" />
            Sessões PunchOut
          </CardTitle>
          <CardDescription>
            Cada vez que um usuário abre o catálogo do fornecedor nasce uma sessão. Ela fecha
            quando o fornecedor devolve o carrinho. Últimas {LIMITE}, somente leitura.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading || isRefetching}
          aria-label="Recarregar sessões PunchOut"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Recarregar
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler as sessões</AlertTitle>
            <AlertDescription>{error instanceof Error ? error.message : String(error)}</AlertDescription>
          </Alert>
        ) : linhas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma sessão PunchOut registrada ainda.</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground" data-testid="punchout-resumo">
              {resumo.total} sessão(ões): {resumo.abertas} aberta(s), {resumo.concluidas} concluída(s),{" "}
              {resumo.canceladas} cancelada(s), {resumo.erros} com erro; {resumo.comSolicitacao} geraram solicitação.
            </p>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Aberta em</TableHead>
                    <TableHead>Fechada em</TableHead>
                    <TableHead>Solicitação criada</TableHead>
                    <TableHead className="text-right">Detalhe</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linhas.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">
                        {s.punchout_catalogs?.fornecedores?.razao_social ?? "—"}
                      </TableCell>
                      <TableCell>{data?.nomes.get(s.user_id) || "—"}</TableCell>
                      <TableCell>{selo(s.status)}</TableCell>
                      <TableCell>{formatDateTime(s.created_at)}</TableCell>
                      <TableCell>{s.closed_at ? formatDateTime(s.closed_at) : "—"}</TableCell>
                      <TableCell>
                        {s.created_solicitacao_id ? (
                          <Link className="text-primary underline" to={`/cotacao/${s.created_solicitacao_id}`}>
                            {s.solicitacoes?.numero ?? "Abrir solicitação"}
                          </Link>
                        ) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDetalheId(s.id)}
                          aria-label="Ver detalhe da sessão"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>

      <Dialog open={!!detalheId} onOpenChange={(v) => { if (!v) setDetalheId(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhe da sessão PunchOut</DialogTitle>
            <DialogDescription>
              Conteúdo trocado com o fornecedor. O segredo compartilhado é ocultado.
            </DialogDescription>
          </DialogHeader>
          {detalhe.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : detalhe.isError ? (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível ler o detalhe</AlertTitle>
              <AlertDescription>
                {detalhe.error instanceof Error ? detalhe.error.message : String(detalhe.error)}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              <BlocoXml titulo="XML enviado pelo fornecedor" xml={detalhe.data?.raw_request_xml} />
              <BlocoXml titulo="XML devolvido" xml={detalhe.data?.raw_response_xml} />
              <div className="space-y-1">
                <p className="text-sm font-medium">Carrinho recebido</p>
                {detalhe.data?.cart_payload ? (
                  <pre className="max-h-60 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap break-all">
                    {JSON.stringify(detalhe.data.cart_payload, null, 2)}
                  </pre>
                ) : (
                  <p className="text-xs text-muted-foreground">O fornecedor ainda não devolveu carrinho.</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default PunchOutSessionsPanel;
