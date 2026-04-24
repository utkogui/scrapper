import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  viewport: { width: 1366, height: 768 },
  locale: "pt-BR",
});
const page = await ctx.newPage();
page.setDefaultTimeout(20_000);

await page.goto("https://www.kabum.com.br/busca/iphone", { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);

// Olha a estrutura do primeiro produto
const firstLink = page.locator('a[href^="/produto/"]').first();
const html = await firstLink.evaluate((el) => el.outerHTML).catch(() => "(falhou)");
console.log("--- Primeiro card (outerHTML) ---");
console.log(html.slice(0, 3000));

// Pega o card pai até achar algo com classe de produto
const parent = await firstLink.evaluate((el) => {
  let cur: Element | null = el;
  const out: string[] = [];
  for (let i = 0; i < 6 && cur; i++) {
    out.push(`<${cur.tagName.toLowerCase()} class="${cur.className}">`);
    cur = cur.parentElement;
  }
  return out.join("\n");
});
console.log("\n--- Ancestrais ---");
console.log(parent);

await browser.close();
