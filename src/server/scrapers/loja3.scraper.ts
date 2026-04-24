import type { ProductResult, ScraperDefinition } from "../types/product-result.js";
import { normalizePrice } from "../services/price-normalizer.js";
import { withPage } from "./browser.js";

/**
 * Scraper 3: Kabum (busca pública)
 *
 * Página de busca pública:
 *   https://www.kabum.com.br/busca/<termo>
 *
 * HTML atual (2026): os cards da listagem são âncoras <a href="/produto/...">
 * com o nome completo do produto e o preço embutidos no atributo `aria-label`.
 *
 * ---------------------------------------------------------------------------
 * SELETORES — altere aqui se o site mudar o HTML. O script roda no browser
 * (dentro de page.evaluate) e é passado como STRING para evitar o bug do
 * esbuild/tsx com __name em funções serializadas.
 * ---------------------------------------------------------------------------
 */
const STORE_NAME = "Kabum";
const BASE_URL = "https://www.kabum.com.br";
const SEARCH_URL = (term: string) =>
  `https://www.kabum.com.br/busca/${encodeURIComponent(term)}`;

const EXTRACT_SCRIPT = `
  (function () {
    var ITEM_SEL = 'a[href^="/produto/"]';
    var anchors = Array.prototype.slice.call(document.querySelectorAll(ITEM_SEL));

    // Mantém só âncoras que possuem aria-label (= cards reais de produto)
    var cards = anchors.filter(function (a) {
      return !!a.getAttribute('aria-label');
    });

    return cards.slice(0, 20).map(function (a) {
      var label = a.getAttribute('aria-label') || '';
      // Nome: tudo antes de ", avaliação" ou ", R$" (o que vier primeiro)
      var name = label.split(/,\\s*(?:avalia[çc][aã]o|R\\$)/i)[0].trim();
      // Preço: primeira ocorrência de "R$ ..."
      var priceMatch = label.match(/R\\$\\s*([\\d.,]+)/);
      var priceText = priceMatch ? priceMatch[1] : '';
      return {
        title: name,
        url: a.getAttribute('href') || '',
        priceText: priceText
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
      .waitForSelector('a[href^="/produto/"]', { timeout: 10_000 })
      .catch(() => undefined);

    const raw = await page.evaluate<RawItem[]>(EXTRACT_SCRIPT);

    const results: ProductResult[] = [];
    for (const item of raw) {
      const price = normalizePrice(item.priceText);
      if (!item.title || !item.url || price === null) continue;
      const url = item.url.startsWith("http") ? item.url : `${BASE_URL}${item.url}`;
      results.push({
        store: STORE_NAME,
        name: item.title,
        price,
        url,
        searchedAt,
      });
      if (results.length >= MAX_ITEMS) break;
    }
    return results;
  });
}

export const loja3: ScraperDefinition = {
  name: STORE_NAME,
  run: scrape,
};
