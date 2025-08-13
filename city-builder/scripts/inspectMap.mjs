import { chromium } from 'playwright';

const BASE_URL = process.env.APP_URL || 'http://localhost:5173/';

async function ensureServer(page) {
  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 5000 });
    return true;
  } catch (e) {
    return false;
  }
}

function summarizeTiles(tiles) {
  const stats = { empty: 0, occupied: 0, emojis: {} };
  for (const t of tiles) {
    const cls = t.className || '';
    if (cls.includes('occupied')) stats.occupied++;
    else stats.empty++;
    const text = (t.textContent || '').trim();
    if (text) stats.emojis[text] = (stats.emojis[text] || 0) + 1;
  }
  return stats;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const ok = await ensureServer(page);
  if (!ok) {
    console.error('Could not reach app at', BASE_URL);
    process.exitCode = 1;
    await browser.close();
    return;
  }

  // Wait for map grid to render
  await page.waitForSelector('.map .tile', { timeout: 5000 });

  const tileCount = await page.$$eval('.map .tile', (els) => els.length);
  const stats = await page.$$eval('.map .tile', (els) => {
    const s = { empty: 0, occupied: 0, emojis: {} };
    for (const el of els) {
      const cls = el.className || '';
      if (cls.includes('occupied')) s.occupied++;
      else s.empty++;
      const text = (el.textContent || '').trim();
      if (text) s.emojis[text] = (s.emojis[text] || 0) + 1;
    }
    return s;
  });

  const hud = await page.$$eval('.hud div', (els) => els.map((e) => e.textContent));

  console.log('Tiles:', tileCount);
  console.log('Map stats:', stats);
  console.log('HUD:', hud);

  // Screenshot for visual review
  await page.screenshot({ path: 'map-inspect.png', fullPage: true });
  console.log('Saved screenshot to map-inspect.png');

  await browser.close();
})();



