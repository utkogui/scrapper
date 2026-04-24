import type { ScraperDefinition } from "../types/product-result.js";
import { loja1 } from "./loja1.scraper.js";
import { loja2 } from "./loja2.scraper.js";
import { loja3 } from "./loja3.scraper.js";

/**
 * Registro de scrapers ativos.
 *
 * Para adicionar, trocar ou desativar uma loja:
 *   1. Crie/edite o arquivo `lojaN.scraper.ts` exportando um `ScraperDefinition`.
 *   2. Importe-o acima.
 *   3. Inclua-o na lista abaixo.
 */
export const scrapers: ScraperDefinition[] = [loja1, loja2, loja3];
