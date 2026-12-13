import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Pencil, RefreshCw, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, roleLabels } from "@/features/auth";
import { toast } from "@/lib/feedbackToast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoginLockoutsPanel } from "./LoginLockoutsPanel";
import {
  PAPEIS_ATRIBUIVEIS, aplicarPapel, carregarPerfisEPapeis, carregarStatus, definirAtivo,
  ehPapelAtribuivel, filtrarUsuarios, montarUsuarios, salvarPerfil, validarAlteracaoDePapel,
  validarPerfil, type PapelAtribuivel, type PerfilForm, type UsuarioAdmin,
} from "./usuariosAdmin";

const SEM_PAPEL = "__sem_papel__";
const CHAVE = ["admin-usuarios"] as const;

const mensagem = (e: unknown) => (e instanceof Error ? e.message : "Erro inesperado.");

const Usuarios = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState("");
  const [filtroPapel, setFiltroPapel] = useState<PapelAtribuivel | "todos" | "sem_papel">("todos");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "ativos" | "inativos">("todos");
  const [aDesativar, setADesativar] = useState<UsuarioAdmin | null>(null);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [form, setForm] = useState<PerfilForm>({ full_name: "", display_name: "", department: "", phone: "" });
  const [errosForm, setErrosForm] = useState<Partial<Record<keyof PerfilForm, string>>>({});

  const base = useQuery({ queryKey: [...CHAVE, "base"], queryFn: () => carregarPerfisEPapeis(supabase) });
  // O estado de ativacao vem de outra fonte (GoTrue). Se falhar, a lista continua
  // util e o estado aparece como "indisponivel" em vez de inventar "ativo".
  const status = useQuery({ queryKey: [...CHAVE, "status"], queryFn: () => carregarStatus(supabase), retry: false });

  const usuarios = useMemo(
    () => (base.data ? montarUsuarios(base.data.perfis, base.data.papeis, status.data ?? null) : []),
    [base.data, status.data],
  );
  const visiveis = useMemo(
    () => filtrarUsuarios(usuarios, { texto, papel: filtroPapel, estado: filtroEstado }),
    [usuarios, texto, filtroPapel, filtroEstado],
  );
  const totalAdmins = usuarios.filter((u) => u.papel === "admin").length;

  const recarregar = () => queryClient.invalidateQueries({ queryKey: CHAVE });

  const trocarPapel = useMutation({
    mutationFn: ({ alvo, papel }: { alvo: UsuarioAdmin; papel: PapelAtribuivel | null }) =>
      aplicarPapel(supabase, alvo.userId, papel),
    onSuccess: (_d, { alvo, papel }) => {
      toast.success(papel ? `${alvo.nome} agora é ${roleLabels[papel]}.` : `Papel de ${alvo.nome} removido.`);
      void recarregar();
    },
    onError: (e) => toast.error(mensagem(e)),
  });

  const alternarAtivo = useMutation({
    mutationFn: ({ alvo, ativo }: { alvo: UsuarioAdmin; ativo: boolean }) => definirAtivo(supabase, alvo.userId, ativo),
    onSuccess: (_d, { alvo, ativo }) => {
      toast.success(ativo ? `${alvo.nome} reativado.` : `${alvo.nome} desativado: não consegue mais entrar.`);
      void recarregar();
    },
    onError: (e) => toast.error(mensagem(e)),
  });

  const gravarPerfil = useMutation({
    mutationFn: ({ alvo, f }: { alvo: UsuarioAdmin; f: PerfilForm }) => {
      const { valores, erros } = validarPerfil(f);
      if (Object.keys(erros).length) {
        setErrosForm(erros);
        return Promise.reject(new Error("Corrija os campos destacados."));
      }
      return salvarPerfil(supabase, alvo.userId, valores);
    },
    onSuccess: () => {
      toast.success("Perfil atualizado.");
      setEditando(null);
      void recarregar();
    },
    onError: (e) => toast.error(mensagem(e)),
  });

  const aoEscolherPapel = (alvo: UsuarioAdmin, valor: string) => {
    const novo = valor === SEM_PAPEL ? null : ehPapelAtribuivel(valor) ? valor : undefined;
    if (novo === undefined) return;
    const recusa = validarAlteracaoDePapel({
      atorId: user?.id ?? "", alvoId: alvo.userId, papelAtual: alvo.papel, novoPapel: novo, totalAdmins,
    });
    if (recusa) {
      toast.error(recusa);
      return;
    }
    trocarPapel.mutate({ alvo, papel: novo });
  };

  const aoMudarAtivo = (alvo: UsuarioAdmin, ativo: boolean) => {
    if (ativo) alternarAtivo.mutate({ alvo, ativo: true });
    else setADesativar(alvo);
  };

  const abrirEdicao = (alvo: UsuarioAdmin) => {
    setErrosForm({});
    setForm({
      full_name: alvo.nomeCompleto ?? "",
      display_name: alvo.nomeExibicao ?? "",
      department: alvo.departamento ?? "",
      phone: alvo.telefone ?? "",
    });
    setEditando(alvo);
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto animate-fade-in">
      <div className="flex justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            USUÁRIOS E PAPÉIS
          </h1>
          <p className="text-muted-foreground mt-1">
            Todo cadastro novo entra como Visualizador. Aqui o administrador define o papel de cada pessoa,
            desativa quem saiu e corrige dados de perfil.
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={() => void recarregar()} disabled={base.isFetching}>
          <RefreshCw className={base.isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Atualizar
        </Button>
      </div>

      {status.isError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Estado de ativação indisponível</AlertTitle>
          <AlertDescription>
            {mensagem(status.error)} Os papéis e perfis abaixo estão corretos; ativar ou desativar fica
            bloqueado até a leitura voltar.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="border-b border-border/50 bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl">Pessoas com acesso</CardTitle>
              <CardDescription>
                {base.data ? `${visiveis.length} de ${usuarios.length} usuários · ${totalAdmins} administrador(es)` : "Carregando…"}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Input
                aria-label="Buscar usuário"
                placeholder="Buscar por nome, e-mail ou departamento"
                className="w-72"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
              <Select value={filtroPapel} onValueChange={(v) => setFiltroPapel(v as typeof filtroPapel)}>
                <SelectTrigger aria-label="Filtrar por papel" className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os papéis</SelectItem>
                  {PAPEIS_ATRIBUIVEIS.map((p) => <SelectItem key={p} value={p}>{roleLabels[p]}</SelectItem>)}
                  <SelectItem value="sem_papel">Sem papel</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filtroEstado} onValueChange={(v) => setFiltroEstado(v as typeof filtroEstado)}>
                <SelectTrigger aria-label="Filtrar por estado" className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="ativos">Ativos</SelectItem>
                  <SelectItem value="inativos">Inativos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {base.isLoading ? (
            <div className="p-6 space-y-3" role="status" aria-label="Carregando usuários">
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
            </div>
          ) : base.isError ? (
            <div className="p-6">
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Não foi possível carregar os usuários</AlertTitle>
                <AlertDescription className="flex items-center justify-between gap-4">
                  <span>{mensagem(base.error)}</span>
                  <Button size="sm" variant="outline" onClick={() => void base.refetch()}>Tentar de novo</Button>
                </AlertDescription>
              </Alert>
            </div>
          ) : visiveis.length === 0 ? (
            <p className="p-10 text-center text-muted-foreground">
              {usuarios.length === 0 ? "Nenhum usuário cadastrado." : "Nenhum usuário com esses filtros."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Departamento</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Ativo</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead className="text-right">Perfil</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((u) => {
                  const euMesmo = u.userId === user?.id;
                  return (
                    <TableRow key={u.userId}>
                      <TableCell>
                        <div className="font-medium">{u.nome}{euMesmo && <Badge variant="outline" className="ml-2">você</Badge>}</div>
                        <div className="text-xs text-muted-foreground">{u.email ?? "sem e-mail"}</div>
                      </TableCell>
                      <TableCell>{u.departamento ?? "—"}</TableCell>
                      <TableCell>
                        <Select
                          value={u.papel ?? SEM_PAPEL}
                          onValueChange={(v) => aoEscolherPapel(u, v)}
                          disabled={euMesmo || trocarPapel.isPending}
                        >
                          <SelectTrigger aria-label={`Papel de ${u.nome}`} className="w-44"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {PAPEIS_ATRIBUIVEIS.map((p) => <SelectItem key={p} value={p}>{roleLabels[p]}</SelectItem>)}
                            <SelectItem value={SEM_PAPEL}>Sem papel</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        {u.ativo === null ? (
                          <span className="text-xs text-muted-foreground">indisponível</span>
                        ) : (
                          <Switch
                            aria-label={`${u.ativo ? "Desativar" : "Ativar"} ${u.nome}`}
                            checked={u.ativo}
                            disabled={euMesmo || alternarAtivo.isPending}
                            onCheckedChange={(v) => aoMudarAtivo(u, v)}
                          />
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {u.ultimoLogin ? new Date(u.ultimoLogin).toLocaleString("pt-BR") : "nunca"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="ghost" className="gap-1" onClick={() => abrirEdicao(u)}>
                          <Pencil className="h-4 w-4" /> Editar
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <LoginLockoutsPanel />

      <AlertDialog open={!!aDesativar} onOpenChange={(o) => !o && setADesativar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar {aDesativar?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa perde o acesso na hora e não consegue entrar de novo. Papel e histórico são
              mantidos; dá para reativar depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (aDesativar) alternarAtivo.mutate({ alvo: aDesativar, ativo: false });
                setADesativar(null);
              }}
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!editando} onOpenChange={(o) => !o && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar perfil</DialogTitle>
            <DialogDescription>{editando?.email ?? "Usuário sem e-mail"}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {([
              ["full_name", "Nome completo"],
              ["display_name", "Nome de exibição (opcional)"],
              ["department", "Departamento"],
              ["phone", "Telefone"],
            ] as const).map(([campo, rotulo]) => (
              <div key={campo} className="space-y-1">
                <Label htmlFor={`perfil-${campo}`}>{rotulo}</Label>
                <Input
                  id={`perfil-${campo}`}
                  value={form[campo]}
                  onChange={(e) => setForm((f) => ({ ...f, [campo]: e.target.value }))}
                  aria-invalid={!!errosForm[campo]}
                />
                {errosForm[campo] && <p className="text-xs text-destructive">{errosForm[campo]}</p>}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
            <Button
              disabled={gravarPerfil.isPending}
              onClick={() => editando && gravarPerfil.mutate({ alvo: editando, f: form })}
            >
              {gravarPerfil.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Usuarios;
