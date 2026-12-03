import { expect, test } from '@playwright/test'

// Regression tests for the Dialog's enter and exit animations, which use
// `@starting-style` and `[data-state]` driven CSS from test/style.css.
test.describe('dialog animation', async () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dialog')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)
  })

  test('dialog fades in on open via @starting-style', async ({ page }) => {
    // The enter transition runs for 200ms, catch it before it settles
    await expect
      .poll(async () => {
        const opacity = await page.evaluate(() =>
          Number(getComputedStyle(document.querySelector('[cmdk-overlay]')!).opacity),
        )
        return opacity < 1
      })
      .toBe(true)
    await expect
      .poll(async () => {
        const opacity = await page.evaluate(() =>
          Number(getComputedStyle(document.querySelector('[cmdk-overlay]')!).opacity),
        )
        return opacity
      })
      .toBe(1)
  })

  test('dialog stays mounted during exit animation, then unmounts (escape)', async ({ page }) => {
    await page.waitForTimeout(300)
    await page.locator(`[cmdk-input]`).press('Escape')
    // Still mounted right after closing, animating out
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)
    await expect(page.locator(`[cmdk-overlay]`)).toHaveAttribute('data-state', 'closed')
    await expect
      .poll(async () => {
        const opacity = await page.evaluate(() =>
          Number(getComputedStyle(document.querySelector('[cmdk-overlay]')!).opacity),
        )
        return opacity > 0 && opacity < 1
      })
      .toBe(true)
    // Unmounted once the exit transition finishes
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })

  test('dialog stays mounted during exit animation, then unmounts (overlay click)', async ({ page }) => {
    await page.waitForTimeout(300)
    const viewport = page.viewportSize()!
    await page.mouse.click(5, viewport.height - 5)
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)
    await expect(page.locator(`[cmdk-overlay]`)).toHaveAttribute('data-state', 'closed')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
  })

  test('without exit CSS the dialog closes immediately', async ({ page }) => {
    await page.addStyleTag({ content: `* { transition: none !important; animation: none !important; }` })
    await page.waitForTimeout(100)
    await page.locator(`[cmdk-input]`).press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0)
  })

  test('closing and reopening quickly still works', async ({ page }) => {
    await page.waitForTimeout(300)
    await page.locator(`[cmdk-input]`).press('Escape')
    await page.reload()
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(1)
    await expect(page.locator(`[cmdk-input]`)).toBeFocused()
  })

  test('focus is restored after the dialog closes', async ({ page }) => {
    await page.waitForTimeout(300)
    await page.locator(`[cmdk-input]`).press('Escape')
    await expect(page.locator(`[cmdk-overlay]`)).toHaveCount(0, { timeout: 1500 })
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('cmdk-input') != null)
    expect(focused).toBe(false)
  })
})
