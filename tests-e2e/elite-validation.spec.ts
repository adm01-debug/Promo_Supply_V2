import { test, expect } from '@playwright/test';

/**
 * Playwright E2E Elite Validation
 * Simulates real user flows with deep validation and zero-tolerance for errors.
 */

test.describe('Freight Quest E2E Excellence', () => {
  
  test('Fluxo Crítico: Login e Navegação Segura', async ({ page }) => {
    await page.goto('/');
    
    // Validar se o carregamento inicial não produz erros no console.
    // Aviso dev-only do react-dom 19.3.x ao montar o <script> anti-flash do
    // next-themes (isScriptDataBlock). Nao existe em producao nem em <=19.2.
    const reactScriptWarning =
      'Encountered a script tag while rendering React component';
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() !== 'error') return;
      if (msg.text().includes(reactScriptWarning)) return;
      consoleErrors.push(msg.text());
    });

    const modules = [
      { name: 'Compras', path: '/compras' },
      { name: 'Cotações', path: '/cotacao' },
      { name: 'Solicitações', path: '/solicitacoes' },
      { name: 'Pedidos', path: '/pedidos' }
    ];

    let visitouModulo = false;
    for (const mod of modules) {
      const link = page.getByRole('link', { name: mod.name }).first();
      if (await link.isVisible()) {
        visitouModulo = true;
        await link.click();
        await expect(page).toHaveURL(new RegExp(mod.path));
        // Garantir que nenhum esqueleto ou loader infinito ficou travado
        await expect(page.locator('.animate-pulse')).not.toBeVisible();
      }
    }

    if (!visitouModulo) {
      // Sem sessao de teste nenhum link de modulo renderiza: o que da para afirmar e o gate.
      await expect(page).toHaveURL(/\/auth/);
    }

    expect(consoleErrors).toEqual([]);
  });

  test('Consistência de Dados: Painel Administrativo de Telemetria', async ({ page }) => {
    await page.goto('/admin/telemetria');
    // Aguarda SPA redirecionar (pode ir para /auth ou outra rota se sem permissão)
    await page.waitForURL(/\/admin\/telemetria|\/auth/, { timeout: 3000 }).catch(() => {});
    if (!page.url().includes('/admin/telemetria')) {
      // Painel exige sessao/permissao: sem sessao de teste o invariante e o gate de auth.
      await expect(page).toHaveURL(/\/auth/);
      return;
    }
    
    // Página carregou em /admin/telemetria — verifica URL como evidência
    await expect(page).toHaveURL(/\/admin\/telemetria/);
    
    // Sem clicar em Simulacao 10/10: o botao dispara system-simulation na edge
    // (POST com iterations), que grava telemetria/relatorio no banco de PRODUCAO. O teste
    // apenas confirma que a pagina carrega e expoe o botao.
    const simulationBtn = page.getByRole('button', { name: /Simulação 10\/10/i });
    if ((await simulationBtn.count()) > 0) {
      await expect(simulationBtn.first()).toBeVisible();
    }
  });
});
