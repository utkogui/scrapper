import type { ProductResult, ScraperDefinition } from "../types/product-result.js";
import { normalizePrice } from "../services/price-normalizer.js";
import { withPage } from "./browser.js";

/**
 * Scraper 2: Magazine Luiza (busca pública)
 *
 * Página de busca pública:
 *   https://www.magazineluiza.com.br/busca/<termo>/
 *
 * ---------------------------------------------------------------------------
 * SELETORES — altere aqui se o site mudar o HTML. O script roda no browser
 * (dentro de page.evaluate) e é passado como STRING para evitar o bug do
 * esbuild/tsx com __name em funções serializadas.
 * ---------------------------------------------------------------------------
 */
const STORE_NAME = "Magazine Luiza";
const SEARCH_URL = (term: string) =>
  `https://www.magazineluiza.com.br/busca/${encodeURIComponent(term)}/`;

const EXTRACT_SCRIPT = `
  (function () {
    var ITEM_SEL = 'a[data-testid="product-card-container"]';
    var TITLE_SEL = '[data-testid="product-title"]';
    var PRICE_SEL = '[data-testid="price-value"]';

    var items = Array.prototype.slice.call(document.querySelectorAll(ITEM_SEL), 0, 20);
    return items.map(function (node) {
      var titleEl = node.querySelector(TITLE_SEL);
      var priceEl = node.querySelector(PRICE_SEL);
      return {
        title: (titleEl && titleEl.textContent || '').trim(),
        url: node.href || '',
        priceText: (priceEl && priceEl.textContent || '').trim()
      };
    });
  })()
`;

const MAX_ITEMS = 10;

interface RawItem {
  title: string;
  url: string;
  priceText: string;
}

async function scrape(term: string): Promise<ProductResult[]> {
  const searchedAt = new Date().toISOString();

  return withPage(async (page) => {
    await page.goto(SEARCH_URL(term), { waitUntil: "domcontentloaded" });
    await page
      .waitForSelector('a[data-testid="product-card-container"]', { timeout: 10_000 })
      .catch(() => undefined);

    const raw = await page.evaluate<RawItem[]>(EXTRACT_SCRIPT);

    const results: ProductResult[] = [];
    for (const item of raw) {
      const price = normalizePrice(item.priceText);
      if (!item.title || !item.url || price === null) continue;
      results.push({
        store: STORE_NAME,
        name: item.title,
        price,
        url: item.url,
        searchedAt,
      });
      if (results.length >= MAX_ITEMS) break;
    }
    return results;
  });
}

export const loja2: ScraperDefinition = {
  name: STORE_NAME,
  run: scrape,
};
