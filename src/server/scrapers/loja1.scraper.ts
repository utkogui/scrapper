import type { ProductResult, ScraperDefinition } from "../types/product-result.js";
import { normalizePrice } from "../services/price-normalizer.js";
import { withPage } from "./browser.js";

/**
 * Scraper 1: Mercado Livre (lista pública de busca)
 *
 * Página de busca pública:
 *   https://lista.mercadolivre.com.br/<termo>
 *
 * ---------------------------------------------------------------------------
 * SELETORES — altere aqui se o site mudar o HTML. O script roda no browser
 * (dentro de page.evaluate) e é passado como STRING para evitar o bug do
 * esbuild/tsx com __name em funções serializadas.
 * ---------------------------------------------------------------------------
 */
const STORE_NAME = "Mercado Livre";
const SEARCH_URL = (term: string) =>
  `https://lista.mercadolivre.com.br/${encodeURIComponent(term)}`;

const EXTRACT_SCRIPT = `
  (function () {
    var ITEM_SEL = 'li.ui-search-layout__item';
    var TITLE_SEL = 'h2, .poly-component__title';
    var LINK_SEL = 'a.poly-component__title, a.ui-search-link';
    var PRICE_INT_SEL = '.andes-money-amount__fraction';
    var PRICE_CENTS_SEL = '.andes-money-amount__cents';

    var items = Array.prototype.slice.call(document.querySelectorAll(ITEM_SEL), 0, 20);
    return items.map(function (node) {
      var pick = function (q) {
        var el = node.querySelector(q);
        return (el && el.textContent || '').trim();
      };
      var linkEl = node.querySelector(LINK_SEL);
      var inteiro = pick(PRICE_INT_SEL);
      var cents = pick(PRICE_CENTS_SEL);
      return {
        title: pick(TITLE_SEL),
        url: linkEl ? linkEl.href : '',
        priceText: cents ? (inteiro + ',' + cents) : inteiro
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
      .waitForSelector("li.ui-search-layout__item", { timeout: 10_000 })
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

export const loja1: ScraperDefinition = {
  name: STORE_NAME,
  run: scrape,
};
