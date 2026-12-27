import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import { mensagemDeErroDaEdge } from "@/lib/invokeEdge";
import { formatDateTime } from "@/lib/utils";

export interface ConviteDoPortal {
  id: string;
  fornecedor_id: string;
  email_contato: string;
  fornecedor?: { razao_social?: string | null } | null;
}

interface Vinculo {
  id: string;
  fornecedor_id: string;
  email: string;
  user_id: string | null;
  ativo: boolean;
  convite_expira_em: string | null;
  aceito_em: string | null;
}

/** `fornecedor_usuarios` só entra em `types.ts` depois do merge (types-sync). */
type LeituraDeVinculos = (tabela: string) => {
  select: (colunas: string) => {
    in: (
      coluna: string,
      valores: string[],
    ) => PromiseLike<{ data: Vinculo[] | null; error: { message: string } | null }>;
  };
};

/** Colunas nomeadas: o GRANT não inclui `convite_hash`, então `*` daria 42501. */
const COLUNAS = "id, fornecedor_id, email, user_id, ativo, convite_expira_em, aceito_em";

export function situacaoDoAcesso(v: Vinculo | undefined, agora = new Date()): string {
  if (!v) return "Sem acesso";
  if (!v.ativo) return "Acesso revogado";
  if (v.aceito_em) return "Acesso ativo";
  if (v.convite_expira_em) {
    return new Date(v.convite_expira_em) > agora
      ? `Link pendente até ${formatDateTime(v.convite_expira_em)}`
      : "Link vencido";
  }
  return v.user_id ? "Acesso pela conta existente" : "Sem acesso";
}

async function chamarEdge<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("portal-fornecedor-convite", { body });
  if (error) throw new Error(await mensagemDeErroDaEdge(error));
  return data as T;
}

interface Props {
  convites: ConviteDoPortal[];
  status: string;
  tipo: string;
}

/**
 * Acesso dos convidados ao portal do fornecedor. O link é copiado pelo comprador (não há envio de
 * e-mail) e só aparece na hora em que é gerado: o banco guarda apenas o hash.
 */
export const AcessoPortalCard = ({ convites, status, tipo }: Props) => {
  const { hasRole } = useAuth();
  // Só compras gera e revoga; rascunho e leilão ficam fora do portal.
  const visivel = status !== "draft" && tipo !== "auction" && hasRole(["admin", "coordinator", "buyer"]);
  // Processo cancelado só permite revogar.
  const podeGerar = status !== "cancelled";
  const queryClient = useQueryClient();
  const [link, setLink] = useState<{ url: string; expiraEm: string; email: string } | null>(null);
  const [aRevogar, setARevogar] = useState<Vinculo | null>(null);
  const fornecedorIds = [...new Set(convites.map((c) => c.fornecedor_id))].sort();
  const chave = ["portal-acessos", fornecedorIds];

  const { data: vinculos, isLoading, isError, refetch } = useQuery({
    queryKey: chave,
    queryFn: async () => {
      const { data, error } = await (supabase.from as unknown as LeituraDeVinculos)("fornecedor_usuarios")
        .select(COLUNAS)
        .in("fornecedor_id", fornecedorIds);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    enabled: visivel && fornecedorIds.length > 0,
  });

  const atualizar = () => queryClient.invalidateQueries({ queryKey: ["portal-acessos"] });

  const gerar = useMutation({
    mutationFn: (invitationId: string) =>
      chamarEdge<{ status: "link" | "ja_tem_acesso"; email: string; token?: string; expira_em?: string }>({
        acao: "criar",
        invitation_id: invitationId,
      }),
    onSuccess: (r) => {
      if (r.status === "ja_tem_acesso") {
        toast.success(
          `${r.email} já tem conta no portal: o convite já aparece para ele. Sem senha, ele usa “Esqueci minha senha” no login.`,
        );
        return;
      }
      setLink({
        url: `${window.location.origin}/portal/entrar#convite=${r.token}`,
        expiraEm: r.expira_em as string,
        email: r.email,
      });
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: atualizar,
  });

  const revogar = useMutation({
    mutationFn: (vinculoId: string) => chamarEdge({ acao: "revogar", vinculo_id: vinculoId }),
    onSuccess: () => {
      toast.success("Acesso revogado.");
      setARevogar(null);
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: atualizar,
  });

  const copiar = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  };

  const botaoRevogar = (v: Vinculo) =>
    v.ativo && (
      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setARevogar(v)}>
        Revogar
      </Button>
    );

  if (!visivel) return null;

  return (
    <Card className="p-4 space-y-3">
      <h4 className="font-semibold text-sm">Acesso ao portal do fornecedor</h4>
      {convites.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum fornecedor convidado neste processo.</p>
      ) : isLoading ? (
        <Skeleton className="h-12" />
      ) : isError || !vinculos ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Não foi possível ler os acessos.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar de novo</Button>
        </div>
      ) : (
        convites.map((convite) => {
          const email = convite.email_contato.trim().toLowerCase();
          const doFornecedor = vinculos.filter((v) => v.fornecedor_id === convite.fornecedor_id);
          const atual = doFornecedor.find((v) => v.email === email);
          // Outro e-mail do mesmo fornecedor com vínculo ativo também vê este convite.
          const outros = doFornecedor.filter((v) => v.email !== email && v.ativo);
          const pendente = atual?.ativo && (atual.aceito_em || (atual.user_id && !atual.convite_expira_em));
          return (
            <div key={convite.id} className="space-y-1" data-testid={`acesso-${convite.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{convite.fornecedor?.razao_social || "Fornecedor sem cadastro"}</p>
                  <p className="text-xs text-muted-foreground">{email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{situacaoDoAcesso(atual)}</Badge>
                  {podeGerar && !pendente && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1"
                      disabled={gerar.isPending}
                      onClick={() => gerar.mutate(convite.id)}
                    >
                      {gerar.isPending && gerar.variables === convite.id && <Loader2 className="h-3 w-3 animate-spin" />}
                      {atual?.ativo && atual.convite_expira_em ? "Gerar novo link" : "Gerar link de acesso"}
                    </Button>
                  )}
                  {atual && botaoRevogar(atual)}
                </div>
              </div>
              {outros.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 pl-3">
                  <p className="text-xs text-muted-foreground">
                    Outro e-mail deste fornecedor: {v.email} ({situacaoDoAcesso(v)})
                  </p>
                  {botaoRevogar(v)}
                </div>
              ))}
            </div>
          );
        })
      )}

      <Dialog open={link !== null} onOpenChange={(aberto) => !aberto && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link de acesso de {link?.email}</DialogTitle>
            <DialogDescription>
              Envie ao fornecedor por um canal seguro. Vale até {link ? formatDateTime(link.expiraEm) : ""}, serve
              uma vez e não aparece de novo depois de fechar.
            </DialogDescription>
          </DialogHeader>
          <Input readOnly value={link?.url ?? ""} aria-label="Link de acesso" onFocus={(e) => e.target.select()} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setLink(null)}>Fechar</Button>
            <Button className="gap-1" onClick={() => void copiar()}>
              <Copy className="h-4 w-4" />
              Copiar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aRevogar !== null} onOpenChange={(aberto) => !aberto && setARevogar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revogar o acesso de {aRevogar?.email}?</DialogTitle>
            <DialogDescription>
              Este e-mail deixa de ver todos os convites deste fornecedor no portal, não só o deste processo.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setARevogar(null)}>Voltar</Button>
            <Button
              variant="destructive"
              disabled={revogar.isPending}
              onClick={() => aRevogar && revogar.mutate(aRevogar.id)}
            >
              Revogar acesso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
