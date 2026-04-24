/**
 * Script de debug: abre o Chromium em cada loja, tira screenshot e conta
 * quantos itens cada seletor principal está encontrando.
 *
 *   npx tsx scripts/debug-scraper.ts iphone
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const term = process.argv[2] ?? "iphone";

const targets = [
  {
    name: "mercadolivre",
    url: `https://lista.mercadolivre.com.br/${encodeURIComponent(term)}`,
    selectors: {
      item: "li.ui-search-layout__item",
      title: "h2, .poly-component__title",
      link: "a.poly-component__title, a.ui-search-link",
      priceFraction: ".andes-money-amount__fraction",
    },
  },
  {
    name: "magalu",
    url: `https://www.magazineluiza.com.br/busca/${encodeURIComponent(term)}/`,
    selectors: {
      item: 'a[data-testid="product-card-container"]',
      title: '[data-testid="product-title"]',
      price: '[data-testid="price-value"]',
    },
  },
  {
    name: "kabum",
    url: `https://www.kabum.com.br/busca/${encodeURIComponent(term)}`,
    selectors: {
      item: 'article.productCard, [class*="productCard"]',
      link: 'a[href^="/produto/"]',
      price: 'span.priceCard, [class*="priceCard"]',
    },
  },
];

const outDir = resolve("scripts/out");
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  viewport: { width: 1366, height: 768 },
  locale: "pt-BR",
});

for (const t of targets) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  console.log(`\n=== ${t.name.toUpperCase()} ===`);
  console.log("URL:", t.url);
  try {
    await page.goto(t.url, { waitUntil: "domcontentloaded" });
    // espera de rede um pouco mais longa
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
    const title = await page.title();
    console.log("<title>:", title);
    for (const [key, sel] of Object.entries(t.selectors)) {
      const count = await page.locator(sel).count();
      console.log(`  ${key} (${sel}) -> ${count} matches`);
    }
    const shot = resolve(outDir, `${t.name}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    console.log("screenshot:", shot);
  } catch (err) {
    console.error("erro:", err);
  } finally {
    await page.close();
  }
}

await ctx.close();
await browser.close();
