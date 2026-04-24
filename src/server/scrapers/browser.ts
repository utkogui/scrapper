import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

/**
 * Helper compartilhado para evitar abrir um navegador por scraper.
 * Um único Chromium é inicializado sob demanda e reutilizado entre buscas.
 */
let browserPromise: Promise<Browser> | null = null;

export const DEFAULT_TIMEOUT_MS = 15_000;

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true });
  }
  return browserPromise;
}

export async function withPage<T>(
  fn: (page: Page) => Promise<T>,
  opts: { timeoutMs?: number } = {},
): Promise<T> {
  const browser = await getBrowser();
  const context: BrowserContext = await browser.newContext({
    userAgent: USER_AGENT,
    viewport: { width: 1366, height: 768 },
    locale: "pt-BR",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    return await fn(page);
  } finally {
    await context.close().catch(() => undefined);
  }
}

export async function closeBrowser(): Promise<void> {
  if (!browserPromise) return;
  const b = await browserPromise;
  browserPromise = null;
  await b.close().catch(() => undefined);
}
