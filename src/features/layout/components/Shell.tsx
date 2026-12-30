import { Suspense, useEffect } from "react";
import { Outlet } from "react-router-dom";
import { DialogoPedidoExportacao } from "@/features/exportacao/DialogoPedidoExportacao";
import { MainLayout } from "./MainLayout";
import { PageLoader } from "./PageLoader";
import { warmTopRoutes } from "@/lib/routePrefetch";

export const Shell = () => {
  useEffect(() => {
    // Pre-warm likely-next route chunks during browser idle time.
    warmTopRoutes();
  }, []);

  return (
    <MainLayout>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
      {/* Etapa E181: pedido de exportacao e um so para todas as telas. */}
      <DialogoPedidoExportacao />
    </MainLayout>
  );
};

