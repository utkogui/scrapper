export interface ProductResult {
  store: string;
  name: string;
  price: number;
  url: string;
  searchedAt: string;
}

export type ScraperFn = (term: string) => Promise<ProductResult[]>;

export interface ScraperDefinition {
  name: string;
  run: ScraperFn;
}
