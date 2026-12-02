import { test, expect } from '@playwright/test';

test('la marca usa el símbolo y el nombre como imágenes separadas', async ({ page }) => {
  await page.goto('/');

  const brand = page.getByRole('banner').getByRole('link', { name: 'DulcePack, inicio' });
  await expect(brand).toBeVisible();
  await expect(brand.locator('img[data-brand-part="mark"]')).toHaveCount(1);
  await expect(brand.locator('img[data-brand-part="wordmark"]')).toHaveCount(1);
  await expect(brand.locator('img[data-brand-part="mark"]')).toHaveAttribute('alt', '');
  await expect(brand.locator('img[data-brand-part="wordmark"]')).toHaveAttribute('alt', 'DulcePack');
});

test('la identidad visual separada también aparece en los accesos', async ({ page }) => {
  for (const route of ['/iniciar-sesion', '/registro', '/admin']) {
    await page.goto(route);
    const brand = page.getByRole('link', { name: 'DulcePack, inicio' });
    await expect(brand).toBeVisible();
    await expect(brand.locator('img[data-brand-part="mark"]')).toBeVisible();
    await expect(brand.locator('img[data-brand-part="wordmark"]')).toBeVisible();
  }
});

test('la marca conserva proporciones y no desborda en escritorio ni móvil', async ({ page }) => {
  await page.goto('/');

  const brand = page.getByRole('banner').getByRole('link', { name: 'DulcePack, inicio' });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const metrics = await brand.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const mark = element.querySelector<HTMLImageElement>('img[data-brand-part="mark"]');
      const wordmark = element.querySelector<HTMLImageElement>('img[data-brand-part="wordmark"]');
      return {
        left: rect.left,
        right: rect.right,
        viewport: document.documentElement.clientWidth,
        markLoaded: Boolean(mark?.complete && mark.naturalWidth > 0),
        wordmarkLoaded: Boolean(wordmark?.complete && wordmark.naturalWidth > 0),
      };
    });

    expect(metrics.markLoaded).toBe(true);
    expect(metrics.wordmarkLoaded).toBe(true);
    expect(metrics.left).toBeGreaterThanOrEqual(0);
    expect(metrics.right).toBeLessThanOrEqual(metrics.viewport);
  }
});

test('el logo del inicio de sesión queda centrado en su panel', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/iniciar-sesion');
    const panel = page.locator('.brand-panel');
    const brand = panel.getByRole('link', { name: 'DulcePack, inicio' });
    const mark = brand.locator('img[data-brand-part="mark"]');
    const wordmark = brand.locator('img[data-brand-part="wordmark"]');
    const [panelBox, markBox, wordmarkBox] = await Promise.all([
      panel.boundingBox(), mark.boundingBox(), wordmark.boundingBox(),
    ]);
    expect(panelBox).not.toBeNull();
    expect(markBox).not.toBeNull();
    expect(wordmarkBox).not.toBeNull();
    const panelCenter = panelBox!.x + panelBox!.width / 2;
    const markCenter = markBox!.x + markBox!.width / 2;
    const wordmarkCenter = wordmarkBox!.x + wordmarkBox!.width / 2;
    expect(Math.abs(panelCenter - markCenter)).toBeLessThanOrEqual(2);
    expect(Math.abs(panelCenter - wordmarkCenter)).toBeLessThanOrEqual(2);
  }
});
