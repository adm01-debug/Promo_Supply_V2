import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth";
import { supabase } from "@/integrations/supabase/client";
import { mensagemDeErroDaEdge } from "@/lib/invokeEdge";

const Moldura = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div className="min-h-screen flex items-center justify-center bg-background p-4">
    <Card className="w-full max-w-md p-6 space-y-4 [&_input]:border-input">
      <p className="text-sm text-muted-foreground">Portal do Fornecedor</p>
      <h1 className="text-xl font-semibold">{titulo}</h1>
      {children}
    </Card>
  </div>
);

/**
 * Destino do link que o comprador copia (`/portal/entrar#convite=<token>`): o fornecedor cria a
 * senha. O login das outras vezes é o de `/auth`, que já tem o bloqueio por tentativas.
 */
const PortalEntrar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading, signIn, signOut } = useAuth();
  // O token vem no fragmento (não vai ao servidor) e sai da barra de endereço na hora.
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get("convite"));
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [jaTemSenha, setJaTemSenha] = useState<string | null>(null);

  useEffect(() => {
    if (location.hash) navigate("/portal/entrar", { replace: true });
  }, [location.hash, navigate]);

  const irParaLogin = () => navigate("/auth", { replace: true, state: { from: "/portal" } });

  const criarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (senha.length < 8 || senha.length > 72) return setErro("A senha deve ter de 8 a 72 caracteres.");
    if (senha !== confirmacao) return setErro("As senhas não coincidem.");

    setEnviando(true);
    const { data, error } = await supabase.functions.invoke("portal-fornecedor-convite", {
      body: { acao: "aceitar", token, senha },
    });
    if (error) {
      setErro(await mensagemDeErroDaEdge(error, "Não foi possível criar a senha. Tente novamente."));
      setEnviando(false);
      return;
    }
    const resposta = data as { status: "ok" | "ja_tem_senha"; email: string };
    if (resposta.status === "ja_tem_senha") {
      setJaTemSenha(resposta.email);
      setEnviando(false);
      return;
    }
    const entrada = await signIn(resposta.email, senha);
    if (entrada.error) return irParaLogin();
    navigate("/portal", { replace: true });
  };

  if (jaTemSenha) {
    return (
      <Moldura titulo="Você já tem senha">
        <p className="text-sm">
          O acesso foi liberado. Entre com <strong>{jaTemSenha}</strong> e a senha que você já usa. Se ainda
          não criou uma, use “Esqueci minha senha” na tela de login.
        </p>
        <Button className="w-full" onClick={user?.role === "supplier" ? () => navigate("/portal") : irParaLogin}>
          Continuar
        </Button>
      </Moldura>
    );
  }

  if (loading && !enviando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Carregando" />
      </div>
    );
  }

  if (!token) {
    if (user?.role === "supplier") return <Navigate to="/portal" replace />;
    return <Navigate to="/auth" replace state={{ from: "/portal" }} />;
  }

  if (user && user.role !== "supplier") {
    return (
      <Moldura titulo="Você está conectado como usuário da empresa">
        <p className="text-sm">
          Este link é do fornecedor. Para usá-lo aqui, saia da sua conta; para enviá-lo, copie o endereço
          antes de abrir.
        </p>
        <Button className="w-full" onClick={() => void signOut()}>Sair e continuar</Button>
      </Moldura>
    );
  }

  return (
    <Moldura titulo="Crie a sua senha">
      <form className="space-y-3" onSubmit={criarSenha} noValidate>
        <div className="space-y-1">
          <Label htmlFor="portal-senha">Senha (mínimo 8 caracteres)</Label>
          <Input
            id="portal-senha"
            type="password"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="portal-confirmacao">Repita a senha</Label>
          <Input
            id="portal-confirmacao"
            type="password"
            autoComplete="new-password"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
          />
        </div>
        {erro && (
          <Alert variant="destructive">
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className="w-full gap-2" disabled={enviando}>
          {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
          Criar senha e entrar
        </Button>
      </form>
    </Moldura>
  );
};

export default PortalEntrar;
