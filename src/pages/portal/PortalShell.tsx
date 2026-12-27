import { Suspense } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/features/layout/components/PageLoader";
import { useAuth } from "@/features/auth";

/**
 * Moldura do portal do fornecedor. Fica fora do `Shell` da empresa de propósito: menu, busca e
 * notificações leem tabelas que a conta `supplier` não alcança.
 */
const PortalShell = () => {
  const { user, loading, mfaPendente, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Carregando" />
      </div>
    );
  }
  if (!user || mfaPendente) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }
  if (user.role !== "supplier") return <Navigate to="/compras" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <p className="font-semibold">Portal do Fornecedor</p>
            <p className="text-sm text-muted-foreground truncate">{user.email}</p>
          </div>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        </div>
      </header>
      <main className="max-w-4xl mx-auto p-4 [&_input]:border-input">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
};

export default PortalShell;
