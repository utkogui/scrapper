import { useState, type FormEvent } from "react";

interface ProductResult {
  store: string;
  name: string;
  price: number;
  url: string;
  searchedAt: string;
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function App() {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<ProductResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cheapestPrice = results && results.length > 0 ? results[0].price : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;

    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const res = await fetch(`/api/search?term=${encodeURIComponent(q)}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Erro ${res.status}`);
      }
      const data: ProductResult[] = await res.json();
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header>
        <h1>Comparador de Preços</h1>
        <p className="subtitle">
          Busca em páginas públicas de 3 e-commerces e ordena do menor para o maior preço.
        </p>
      </header>

      <form className="search-form" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder='Ex.: "iphone 15", "rtx 4060", "cafeteira"'
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          disabled={loading}
          aria-label="Termo de busca"
        />
        <button type="submit" disabled={loading || !term.trim()}>
          {loading ? "Buscando..." : "Buscar preços"}
        </button>
      </form>

      {loading && (
        <div className="status loading">
          <span className="spinner" /> Consultando lojas, pode levar alguns segundos...
        </div>
      )}

      {error && !loading && <div className="status error">Erro: {error}</div>}

      {!loading && results && results.length === 0 && (
        <div className="status empty">
          Nenhum resultado encontrado para &ldquo;{term}&rdquo;. Tente outro termo.
        </div>
      )}

      {!loading && results && results.length > 0 && (
        <table className="results">
          <thead>
            <tr>
              <th>Loja</th>
              <th>Produto</th>
              <th className="price-col">Preço</th>
              <th>Link</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => {
              const isCheapest = r.price === cheapestPrice;
              return (
                <tr key={`${r.store}-${i}`} className={isCheapest ? "cheapest" : ""}>
                  <td>{r.store}</td>
                  <td>
                    {r.name}
                    {isCheapest && <span className="badge">menor preço</span>}
                  </td>
                  <td className="price-col">{currency.format(r.price)}</td>
                  <td>
                    <a href={r.url} target="_blank" rel="noopener noreferrer">
                      abrir
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </main>
  );
}
