import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, roleColors, roleLabels } from "@/features/auth";
import { toast } from "@/lib/feedbackToast";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { salvarPerfil, validarPerfil, type PerfilForm } from "@/pages/admin/usuariosAdmin";

const CAMPOS = [
  ["full_name", "Nome completo"],
  ["display_name", "Nome de exibição (opcional)"],
  ["department", "Departamento"],
  ["phone", "Telefone"],
] as const;

const MeuPerfil = () => {
  const { user, profile, role, recarregarDadosDaConta } = useAuth();
  const [form, setForm] = useState<PerfilForm>({ full_name: "", display_name: "", department: "", phone: "" });
  const [erros, setErros] = useState<Partial<Record<keyof PerfilForm, string>>>({});

  // `display_name` nao faz parte do UserProfile do contexto: le direto do banco.
  const userId = profile?.user_id;
  const nomeCompleto = profile?.full_name;
  const departamento = profile?.department;
  const telefone = profile?.phone;
  useEffect(() => {
    if (!userId) return;
    setForm((f) => ({
      ...f,
      full_name: nomeCompleto ?? "",
      department: departamento ?? "",
      phone: telefone ?? "",
    }));
    let cancelado = false;
    void supabase
      .from("profiles")
      .select("display_name")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelado && data?.display_name) setForm((f) => ({ ...f, display_name: data.display_name ?? "" }));
      });
    return () => { cancelado = true; };
  }, [userId, nomeCompleto, departamento, telefone]);

  const salvar = useMutation({
    mutationFn: () => {
      const { valores, erros: e } = validarPerfil(form);
      setErros(e);
      if (Object.keys(e).length) return Promise.reject(new Error("Corrija os campos destacados."));
      if (!user) return Promise.reject(new Error("Sessão expirada. Entre de novo."));
      return salvarPerfil(supabase, user.id, valores);
    },
    onSuccess: () => {
      toast.success("Perfil atualizado.");
      recarregarDadosDaConta();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro inesperado."),
  });

  if (!profile) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <p className="text-muted-foreground">Seu perfil ainda não foi carregado.</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl mx-auto animate-fade-in">
      <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
        <UserRound className="h-8 w-8 text-primary" />
        MEU PERFIL
      </h1>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {user?.email}
            {role && <Badge variant="outline" className={cn(roleColors[role])}>{roleLabels[role]}</Badge>}
          </CardTitle>
          <CardDescription>
            E-mail e papel são definidos pelo administrador. Senha, passkey e segundo fator ficam em{" "}
            <Link to="/seguranca" className="underline">Segurança</Link>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {CAMPOS.map(([campo, rotulo]) => (
            <div key={campo} className="space-y-1">
              <Label htmlFor={`meu-perfil-${campo}`}>{rotulo}</Label>
              <Input
                id={`meu-perfil-${campo}`}
                value={form[campo]}
                onChange={(e) => setForm((f) => ({ ...f, [campo]: e.target.value }))}
                aria-invalid={!!erros[campo]}
              />
              {erros[campo] && <p className="text-xs text-destructive">{erros[campo]}</p>}
            </div>
          ))}
          <Button disabled={salvar.isPending} onClick={() => salvar.mutate()}>
            {salvar.isPending ? "Salvando…" : "Salvar"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default MeuPerfil;
