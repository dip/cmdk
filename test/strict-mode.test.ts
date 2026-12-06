import { expect, test } from '@playwright/test'

test.describe('strict mode', async () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/strict-mode')
  })

  test('input aria-activedescendant points to the selected item', async ({ page }) => {
    const input = page.locator(`[cmdk-input]`)
    const selected = page.locator(`[cmdk-item][aria-selected="true"]`)
    await expect(selected).toHaveText('Item')
    await expect(input).toHaveAttribute('aria-activedescendant', (await selected.getAttribute('id')) as string)
  })

  test('input aria-activedescendant follows the selected item when search changes', async ({ page }) => {
    const input = page.locator(`[cmdk-input]`)
    await input.type('x')
    const selected = page.locator(`[cmdk-item][aria-selected="true"]`)
    await expect(selected).toHaveText('Value')
    await expect(input).toHaveAttribute('aria-activedescendant', (await selected.getAttribute('id')) as string)
  })
})
