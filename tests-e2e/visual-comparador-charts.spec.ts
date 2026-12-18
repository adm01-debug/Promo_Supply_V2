import { test, expect, type Locator } from '@playwright/test';

/**
 * Rota /__dev/visual-comparador monta o comparador de cotacoes real
 * (recharts 3: Radar, Bar, Pie e tooltips) sem sessao autenticada.
 */
const selectTwoQuotes = async (dialog: Locator) => {
  const alpha = dialog.getByRole('button', { name: /Fornecedor Alpha/i }).first();
  const beta = dialog.getByRole('button', { name: /Fornecedor Beta/i }).first();
  await alpha.click();
  await beta.click();
};

test.describe('Comparador visual de cotacoes (recharts 3)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/__dev/visual-comparador');
    await expect(page.getByTestId('comparador-harness')).toBeVisible();
  });

  test('abre o dialogo e renderiza o radar com os fornecedores', async ({ page }) => {
    await page.getByRole('button', { name: /Comparador Visual/i }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await selectTwoQuotes(dialog);

    // Radar chart monta o SVG com os eixos e a serie dos fornecedores
    await expect(dialog.locator('.recharts-surface').first()).toBeVisible({ timeout: 15_000 });
    await expect(dialog.locator('.recharts-radar').first()).toBeVisible();
    await expect(dialog.getByText('Fornecedor Alpha').first()).toBeVisible();
  });

  test('navega por todas as abas de grafico sem erro', async ({ page }) => {
    await page.getByRole('button', { name: /Comparador Visual/i }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await selectTwoQuotes(dialog);

    for (const tab of ['Barras', 'Prazo', 'Score']) {
      const trigger = dialog.getByRole('tab', { name: new RegExp(tab, 'i') });
      if (await trigger.count()) {
        await trigger.first().click();
        await expect(dialog.locator('.recharts-surface').first()).toBeVisible({ timeout: 15_000 });
      }
    }

    // Erro de runtime de recharts quebraria a arvore React e derrubaria o dialogo
    await expect(dialog.getByText('Fornecedor Alpha').first()).toBeVisible();
  });
});
