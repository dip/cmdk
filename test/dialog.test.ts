import { expect, test } from '@playwright/test'

test.describe('dialog', async () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dialog')
    // Wait for hydration: the first item is only selected after the store mounts
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveCount(1)
  })

  test('dialog renders in portal', async ({ page }) => {
    await expect(page.locator(`[cmdk-dialog]`)).toHaveCount(1)
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)
  })

  test('escape dismisses the dialog at the top level', async ({ page }) => {
    await page.locator(`[cmdk-input]`).press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })
})

test.describe('dialog with nested popovers', async () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dialog-nested')
    // Wait for hydration: the first item is only selected after the store mounts
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveCount(1)
  })

  test('escape closes the nested popover first, then the dialog', async ({ page }) => {
    await page.locator(`[data-testid="nested-trigger"]`).click()
    const popover = page.locator(`[data-testid="nested-popover"]`)
    await expect(popover).toHaveCount(1)

    // First escape steps back one level, the dialog must stay open
    await page.keyboard.press('Escape')
    await expect(popover).toHaveCount(0)
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)

    // Second escape dismisses the dialog itself
    await page.keyboard.press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })

  test('a quick second escape during the submenu exit still dismisses the dialog', async ({ page }) => {
    await page.locator(`[data-testid="nested-trigger"]`).click()
    await expect(page.locator(`[data-testid="nested-popover"]`)).toBeVisible()

    // Both escapes land while the submenu is still animating out
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })

  test('popovers elsewhere on the page do not block dismissing the dialog', async ({ page }) => {
    await page.goto('/dialog-nested?unrelated=true')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)
    const unrelated = page.locator(`[data-testid="unrelated-popover"]`)
    await expect(unrelated).toBeVisible()

    // Escape dismisses the Dialog, the unrelated popover stays open
    await page.keyboard.press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
    await expect(unrelated).toBeVisible()
  })
})

test.describe('dialog with consumer page-stepping', async () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dialog-pages')
    // Wait for hydration: the first item is only selected after the store mounts
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveCount(1)
  })

  test('escape steps back pages before dismissing the dialog', async ({ page }) => {
    const input = page.locator(`[cmdk-input]`)

    // Top level: escape dismisses the dialog itself
    await input.press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })

  test('escape on a subpage steps back a page and keeps the dialog open', async ({ page }) => {
    const input = page.locator(`[cmdk-input]`)

    // Enter the subpage
    await page.locator(`[cmdk-item]`).first().click()
    await expect(page.locator(`[cmdk-item]`, { hasText: 'Apple' })).toHaveCount(1)

    // Escape steps back to the top level, the dialog must stay open
    await input.press('Escape')
    await expect(page.locator(`[cmdk-item]`, { hasText: 'Load app' })).toHaveCount(1)
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)

    // Escape at the top level now dismisses
    await input.press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })
})
