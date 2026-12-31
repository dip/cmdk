import { expect, test } from '@playwright/test'

const originalOrder = [
  'Settings Account',
  'SMS campaigns Marketing',
  'Apple',
  'Banana',
  'Orange',
  'Dragon Fruit',
  'Pear',
  'Trailing Disabled',
  'System messages',
  'Pinned',
]

test.describe('disabled item sorting', async () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/disabled-sort')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Settings Account')
  })

  test('empty search keeps the original order', async ({ page }) => {
    await expect(page.locator(`[cmdk-item]`)).toHaveText(originalOrder)
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Settings Account')
  })

  test('disabled items are sorted by score with the other items', async ({ page }) => {
    await page.locator(`[cmdk-input]`).type('a')

    await expect(page.locator(`[cmdk-group][data-value="Fruit"] [cmdk-item]`)).toHaveText([
      'Apple',
      'Banana',
      'Orange',
      'Dragon Fruit',
      'Pear',
    ])
    await expect(page.locator(`[cmdk-list] > div > [cmdk-item]`)).toHaveText([
      'Settings Account',
      'SMS campaigns Marketing',
      'Trailing Disabled',
      'System messages',
      'Pinned',
    ])
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Apple')
  })

  test('a weak disabled match sorts below a stronger enabled match', async ({ page }) => {
    await page.locator(`[cmdk-input]`).fill('se')

    await expect(page.locator(`[cmdk-item]`)).toHaveText([
      'Settings Account',
      'System messages',
      'SMS campaigns Marketing',
      'Trailing Disabled',
      'Pinned',
    ])
    await expect(page.locator(`[cmdk-item][data-value="SMS campaigns Marketing"]`)).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Settings Account')
  })

  test('a stronger disabled match sorts above a weaker enabled match', async ({ page }) => {
    await page.locator(`[cmdk-input]`).fill('sms')

    await expect(page.locator(`[cmdk-item]`)).toHaveText(['SMS campaigns Marketing', 'System messages', 'Pinned'])
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('System messages')
  })

  test('a trailing disabled match does not jump above better matches', async ({ page }) => {
    await page.locator(`[cmdk-input]`).fill('a')

    const labels = await page.locator(`[cmdk-item]`).allTextContents()
    expect(labels.indexOf('Trailing Disabled')).toBeGreaterThan(labels.indexOf('Settings Account'))
    expect(labels.indexOf('Dragon Fruit')).toBeGreaterThan(labels.indexOf('Apple'))
    expect(labels.indexOf('Pinned')).toBe(labels.length - 1)
  })

  test('a disabled-only result stays visible and is not selected', async ({ page }) => {
    await page.locator(`[cmdk-input]`).fill('dragon')

    await expect(page.locator(`[cmdk-item]`)).toHaveText(['Dragon Fruit', 'Pinned'])
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveCount(0)
  })

  test('arrow keys skip disabled items after sorting', async ({ page }) => {
    await page.locator(`[cmdk-input]`).type('a')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Apple')

    await page.locator(`[cmdk-input]`).press('ArrowDown')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Banana')
    await page.locator(`[cmdk-input]`).press('ArrowDown')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Orange')
    await page.locator(`[cmdk-input]`).press('ArrowDown')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Pear')
    await page.locator(`[cmdk-input]`).press('ArrowDown')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Settings Account')
    await page.locator(`[cmdk-input]`).press('ArrowDown')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('System messages')
  })

  test('clicking a disabled item does not select it', async ({ page }) => {
    await page.locator(`[cmdk-input]`).fill('se')
    await page.locator(`[cmdk-item][data-value="SMS campaigns Marketing"]`).click({ force: true })
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Settings Account')
  })

  test('clearing search restores the original order', async ({ page }) => {
    await page.locator(`[cmdk-input]`).fill('dragon')
    await expect(page.locator(`[cmdk-item]`)).toHaveText(['Dragon Fruit', 'Pinned'])

    await page.locator(`[cmdk-input]`).fill('')
    await expect(page.locator(`[cmdk-item]`)).toHaveText(originalOrder)
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveText('Settings Account')
  })
})

test.describe('disabled item sorting on keybinds fixture', async () => {
  test('fruit items keep score order when a disabled match is present', async ({ page }) => {
    await page.goto('/keybinds')
    await expect(page.locator(`[cmdk-item][aria-selected="true"]`)).toHaveAttribute('data-value', 'first')
    await page.locator(`[cmdk-input]`).type('a')

    await expect(page.locator(`[cmdk-group][data-value="Fruits"] [cmdk-item]`)).toHaveText([
      'Apple',
      'Banana',
      'Orange',
      'Dragon Fruit',
      'Pear',
    ])
  })
})
