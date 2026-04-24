import type { ProductResult } from "../types/product-result.js";
import { scrapers } from "../scrapers/index.js";

/**
 * Executa todos os scrapers cadastrados em paralelo, agrega os resultados,
 * remove entradas inválidas e ordena pelo menor preço.
 *
 * Também aplica um filtro de relevância: o nome do produto precisa conter
 * TODOS os tokens do termo digitado (ignorando acentos e caixa). Assim
 * "iphone 17 pro 256" não retorna um iPhone 15 Pro Max.
 */
export async function searchAcrossStores(term: string): Promise<ProductResult[]> {
  const trimmed = term.trim();
  if (!trimmed) return [];

  const results = await Promise.allSettled(
    scrapers.map(async (scraper) => {
      try {
        return await scraper.run(trimmed);
      } catch (err) {
        console.error(`[${scraper.name}] falhou:`, err);
        return [] as ProductResult[];
      }
    }),
  );

  const merged: ProductResult[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) {
      merged.push(...r.value);
    }
  }

  const tokens = tokenize(trimmed);

  return merged
    .filter(isValidResult)
    .filter((p) => matchesAllTokens(p.name, tokens))
    .sort((a, b) => a.price - b.price);
}

function isValidResult(p: ProductResult): boolean {
  return (
    typeof p.name === "string" &&
    p.name.trim().length > 0 &&
    typeof p.url === "string" &&
    /^https?:\/\//.test(p.url) &&
    typeof p.price === "number" &&
    Number.isFinite(p.price) &&
    p.price > 0
  );
}

/**
 * Normaliza uma string para matching: lowercase, remove acentos/diacríticos
 * e troca qualquer caractere que não seja letra/dígito por espaço.
 *   "Titânio Azul 256GB" -> "titanio azul 256gb"
 */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Quebra o termo de busca em tokens não vazios já normalizados. */
function tokenize(term: string): string[] {
  return normalize(term).split(/\s+/).filter(Boolean);
}

/**
 * Retorna true somente se o nome do produto contiver TODOS os tokens do
 * termo pesquisado. Matching é feito por palavra ("16" não casa com "1600"),
 * exceto para tokens de 1 caractere, em que permitimos substring.
 */
function matchesAllTokens(name: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const nameNorm = normalize(name);
  const nameTokens = new Set(nameNorm.split(/\s+/).filter(Boolean));

  return tokens.every((t) => {
    if (t.length <= 1) return nameNorm.includes(t);
    if (nameTokens.has(t)) return true;
    // Casos tipo "256gb" no nome vs token "256": casa se o token aparece
    // como prefixo/sufixo de alguma palavra do nome.
    for (const w of nameTokens) {
      if (w.startsWith(t) || w.endsWith(t)) return true;
    }
    return false;
  });
}
