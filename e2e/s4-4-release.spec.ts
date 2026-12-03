import { expect, test } from '@playwright/test';

test.skip(!process.env.S4_RELEASE_URL, 'Set S4_RELEASE_URL to check the accepted release');

test('S4-4 serves the admitted catalog and Sawai itinerary', async ({ page }, testInfo) => {
  const catalogResponse = await page.goto('/mogu', { waitUntil: 'domcontentloaded' });
  expect(catalogResponse?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');

  const catalog = page.locator('[data-screen="mogu"][data-screen-active="true"]');
  const cards = catalog.locator('[data-journey-id]');
  await expect(cards).toHaveCount(251); // First release admission report, 251 of 254 records.
  await expect(catalog.locator('[data-journey-id="demo-okutama-wasabi"]')).toHaveCount(0);
  await expect(catalog.locator('[data-journey-id="demo-okutama-yamame"]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('s4-4-mogu-ja.png') });

  const routeResponse = await page.goto('/route?candidateId=demo-ome-sake', { waitUntil: 'domcontentloaded' });
  expect(routeResponse?.status()).toBe(200);
  const route = page.locator('[data-screen="route"][data-screen-active="true"]');
  const arrival = route.locator('.route-info').getByText('沢井駅', { exact: true });
  await expect(route.locator('[data-spot-id="sawai-ozawa-shuzo"]')).toBeVisible();
  await expect(arrival).toBeVisible();
  await arrival.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('s4-4-route-ja.png') });
});
