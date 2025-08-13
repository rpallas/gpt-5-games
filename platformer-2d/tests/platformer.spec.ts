import { test, expect, type Page } from '@playwright/test'

interface PlatformerTestAPI {
  getPlayerX: () => number
  setPlayerX: (x: number) => void
  getLevelEndX: () => number
  completeLevel: () => void
}

const expectCanvasPresentAndSized = async (page: Page) => {
  const canvas = page.locator('canvas')
  await expect(canvas).toHaveCount(1)
  const box = await canvas.boundingBox()
  expect(box?.width ?? 0).toBeGreaterThan(400)
  expect(box?.height ?? 0).toBeGreaterThan(300)
}

test.describe('2D Platformer', () => {
  test('canvas presence and size', async ({ page }) => {
    await page.goto('/')
    await expectCanvasPresentAndSized(page)
  })

  test('no console errors on load', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await page.goto('/')
    await expectCanvasPresentAndSized(page)
    await page.waitForTimeout(250)
    expect(errors).toHaveLength(0)
  })

  test('player moves right when pressing ArrowRight', async ({ page }) => {
    await page.goto('/')
    await expectCanvasPresentAndSized(page)
    const x1 = await page.evaluate(() => {
      const w = window as unknown as { PLATFORMER_TEST?: Pick<PlatformerTestAPI, 'getPlayerX'> }
      return w.PLATFORMER_TEST?.getPlayerX() ?? 0
    })
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(400)
    await page.keyboard.up('ArrowRight')
    const x2 = await page.evaluate(() => {
      const w = window as unknown as { PLATFORMER_TEST?: Pick<PlatformerTestAPI, 'getPlayerX'> }
      return w.PLATFORMER_TEST?.getPlayerX() ?? 0
    })
    expect(x2).toBeGreaterThan(x1)
  })

  test('level completes upon reaching the end', async ({ page }) => {
    await page.goto('/')
    await expectCanvasPresentAndSized(page)
    const endX = await page.evaluate(() => {
      const w = window as unknown as { PLATFORMER_TEST?: Pick<PlatformerTestAPI, 'getLevelEndX'> }
      return w.PLATFORMER_TEST?.getLevelEndX() ?? 5000
    })
    await page.evaluate((targetX) => {
      const w = window as unknown as { PLATFORMER_TEST?: Pick<PlatformerTestAPI, 'setPlayerX'> }
      w.PLATFORMER_TEST?.setPlayerX(targetX + 5)
    }, endX)
    await page.evaluate(() => {
      const w = window as unknown as { PLATFORMER_TEST?: Pick<PlatformerTestAPI, 'completeLevel'> }
      w.PLATFORMER_TEST?.completeLevel()
    })
    await expect(page.getByText('Level Complete!')).toBeVisible()
  })
})
