import { expect, test } from '@playwright/test';

const expected = [
  ['doi:10.1007/978-1-4684-4730-9_5', 'https://doi.org/10.1007/978-1-4684-4730-9_5'],
  ['doi:10.1007/3-540-39799-x_5', 'https://doi.org/10.1007/3-540-39799-x_5'],
  ['doi:10.1007/3-540-48285-7_18', 'https://doi.org/10.1007/3-540-48285-7_18'],
  ['doi:10.6028/NIST.FIPS.186-5', 'https://doi.org/10.6028/NIST.FIPS.186-5'],
  ['doi:10.17487/RFC6979', 'https://doi.org/10.17487/RFC6979'],
] as const;

test('Further reading is visible on initial load outside main in pinned order', async ({ page }) => {
  await page.goto('./');
  const section = page.locator('#lecture-reading');
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  await expect(page.locator('main #lecture-reading')).toHaveCount(0);
  const links = section.locator('a');
  await expect(links).toHaveCount(expected.length);
  for (let index = 0; index < expected.length; index += 1) {
    await expect(links.nth(index)).toHaveText(expected[index]![0]);
    await expect(links.nth(index)).toHaveAttribute('href', expected[index]![1]);
  }
});
