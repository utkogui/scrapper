# scrapper2 — Comparador de Preços (MVP acadêmico)

MVP em **Node.js + TypeScript + Playwright + Express + Vite + React** que recebe o
nome de um produto, consulta **3 e-commerces públicos em paralelo** e retorna os
resultados ordenados do menor para o maior preço.

> Propósito estritamente acadêmico. Usa apenas páginas **públicas de busca** de cada
> loja. Não há login, captcha, proxies, nem contornos de bloqueio.

---

## Stack

- **Backend**: Node.js, TypeScript, Express, Playwright (Chromium headless)
- **Frontend**: Vite + React + TypeScript (CSS puro)
- **Scrapers inclusos**: Mercado Livre, Magazine Luiza, Kabum

---

## Estrutura de pastas

```
scrapper2/
├── package.json
├── tsconfig.json             # config do client
├── tsconfig.server.json      # config do server
├── vite.config.ts
├── README.md
└── src/
    ├── server/
    │   ├── index.ts                    # bootstrap do Express
    │   ├── routes/
    │   │   └── search.routes.ts        # GET /api/search?term=...
    │   ├── services/
    │   │   ├── search.service.ts       # orquestra os scrapers
    │   │   └── price-normalizer.ts     # "R$ 1.299,90" -> 1299.9
    │   ├── scrapers/
    │   │   ├── index.ts                # registro das lojas ativas
    │   │   ├── browser.ts              # wrapper Playwright (reuso de Chromium)
    │   │   ├── loja1.scraper.ts        # Mercado Livre
    │   │   ├── loja2.scraper.ts        # Magazine Luiza
    │   │   └── loja3.scraper.ts        # Kabum
    │   └── types/
    │       └── product-result.ts
    └── client/
        ├── index.html
        ├── main.tsx
        ├── App.tsx
        └── styles.css
```

---

## Como rodar localmente

**Pré-requisitos**: Node.js 18+ (recomendado 20+).

```bash
# 1. Instalar dependências (o postinstall baixa o Chromium do Playwright automaticamente)
npm install

# 2. Rodar backend + frontend juntos em modo dev
npm run dev
```

Depois abra:

- Frontend: http://localhost:5173
- API: http://localhost:3001/api/search?term=iphone

O Vite já está configurado para fazer proxy de `/api/*` para o backend, então no
browser basta chamar `/api/search?term=...`.

### Scripts individuais

| Comando              | O que faz                                      |
| -------------------- | ---------------------------------------------- |
| `npm run dev`        | Sobe backend (`tsx watch`) + frontend (Vite)   |
| `npm run dev:server` | Só o backend em watch mode                     |
| `npm run dev:client` | Só o frontend Vite                             |
| `npm run build`      | Compila server (`tsc`) e client (Vite)         |
| `npm start`          | Roda o build compilado do servidor             |

### Build de produção

```bash
npm run build
npm start               # serve a API em :3001
# Os arquivos estáticos do client ficam em dist/client
```

---

## Contrato da API

### `GET /api/search?term=<produto>`

Resposta `200 OK` — array ordenado pelo menor preço:

```json
[
  {
    "store": "Kabum",
    "name": "Placa de Vídeo RTX 4060",
    "price": 2199.9,
    "url": "https://www.kabum.com.br/produto/...",
    "searchedAt": "2026-04-23T12:34:56.000Z"
  }
]
```

Respostas de erro:

- `400` — `term` ausente.
- `500` — erro interno inesperado.

Lojas individuais que falharem **não derrubam a busca** (uso de `Promise.allSettled`).

---

## Como cadastrar / trocar um e-commerce

Todos os scrapers seguem o mesmo contrato:

```ts
// src/server/types/product-result.ts
export interface ScraperDefinition {
  name: string;
  run: (term: string) => Promise<ProductResult[]>;
}
```

### Passo a passo para adicionar a **Loja X**

1. **Crie o arquivo** `src/server/scrapers/lojaX.scraper.ts` copiando qualquer um
   dos 3 existentes como template:

   ```ts
   import type { ProductResult, ScraperDefinition } from "../types/product-result.js";
   import { normalizePrice } from "../services/price-normalizer.js";
   import { withPage } from "./browser.js";

   const STORE_NAME = "Loja X";
   const SEARCH_URL = (term: string) =>
     `https://www.lojax.com.br/busca?q=${encodeURIComponent(term)}`;

   // 👇 ALTERE ESTES SELETORES CONFORME O HTML DA LOJA
   const SELECTORS = {
     item: ".product-card",
     title: ".product-card__title",
     link: "a.product-card__link",
     price: ".product-card__price",
   };

   async function scrape(term: string): Promise<ProductResult[]> {
     const searchedAt = new Date().toISOString();
     return withPage(async (page) => {
       await page.goto(SEARCH_URL(term), { waitUntil: "domcontentloaded" });
       await page.waitForSelector(SELECTORS.item, { timeout: 10_000 }).catch(() => undefined);

       const raw = await page.$$eval(SELECTORS.item, (nodes, sel) =>
         nodes.slice(0, 20).map((node) => ({
           title: (node.querySelector(sel.title)?.textContent ?? "").trim(),
           url: (node.querySelector(sel.link) as HTMLAnchorElement | null)?.href ?? "",
           priceText: (node.querySelector(sel.price)?.textContent ?? "").trim(),
         })),
       SELECTORS);

       const out: ProductResult[] = [];
       for (const it of raw) {
         const price = normalizePrice(it.priceText);
         if (!it.title || !it.url || price === null) continue;
         out.push({ store: STORE_NAME, name: it.title, price, url: it.url, searchedAt });
       }
       return out;
     });
   }

   export const lojaX: ScraperDefinition = { name: STORE_NAME, run: scrape };
   ```

2. **Registre a loja** em `src/server/scrapers/index.ts`:

   ```ts
   import { lojaX } from "./lojaX.scraper.js";

   export const scrapers: ScraperDefinition[] = [loja1, loja2, lojaX];
   ```

3. **Encontre os seletores corretos**: abra a página pública de busca da loja no
   navegador, use o DevTools → botão direito → "Inspecionar" em um card de produto
   e copie classes/atributos estáveis. Prefira `data-testid` quando existir.

### Como desativar uma loja temporariamente

Basta removê-la do array `scrapers` em `src/server/scrapers/index.ts`. Nada mais
precisa mudar.

---

## Decisões de projeto

- **Um único `package.json`** na raiz para simplificar o MVP.
- **Chromium compartilhado**: `browser.ts` inicializa o navegador uma vez e cria um
  `context` novo por scraper. Isso evita o overhead de `launch()` em cada requisição.
- **Timeout**: 15s por página por padrão (configurável em `browser.ts`).
- **`Promise.allSettled`** no `search.service.ts` garante que uma loja quebrada não
  afeta as outras.
- **Normalizador de preços** trata formatos pt-BR (`1.299,90`) e en-US (`1,299.90`).
- **Seletores isolados** em cada scraper, bem comentados, para facilitar manutenção
  quando as lojas mudarem o HTML.

---

## Limites conhecidos / avisos

- **Os seletores podem mudar.** Sites de e-commerce reformulam layouts com
  frequência — se um scraper retornar 0 itens, o primeiro passo é revisar os
  seletores no topo do respectivo `loja*.scraper.ts`.
- **Rate limiting**: por ser um MVP acadêmico, não há cache nem throttling. Não
  bombardeie os sites.
- **Sem persistência**: cada busca é executada do zero. Adicionar cache (ex.
  `Map<term, { at, data }>`) é trivial caso necessário.
- Alguns sites podem bloquear IPs de data center. Ao rodar na sua máquina local
  o uso típico funciona.
