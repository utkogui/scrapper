/**
 * Converte strings de preço em formato brasileiro (ex: "R$ 1.299,90")
 * ou internacional (ex: "$1,299.90") em number.
 * Retorna null quando não consegue extrair um valor válido.
 */
export function normalizePrice(raw: string | null | undefined): number | null {
  if (!raw) return null;

  const cleaned = raw
    .replace(/\s+/g, " ")
    .replace(/[^\d.,]/g, "")
    .trim();

  if (!cleaned) return null;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  let normalized = cleaned;

  if (hasComma && hasDot) {
    // pt-BR: "1.299,90" -> "1299.90"
    // en-US: "1,299.90" -> já ok
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    // Só vírgula -> decimal pt-BR: "249,90" -> "249.90"
    normalized = cleaned.replace(",", ".");
  } else if (hasDot) {
    // Só ponto: pode ser milhar ("1.299") ou decimal ("249.90").
    // Se há mais de um ponto, ou o grupo após o ponto tem 3 dígitos, tratamos como milhar.
    const parts = cleaned.split(".");
    const lastPart = parts[parts.length - 1];
    if (parts.length > 2 || lastPart.length === 3) {
      normalized = cleaned.replace(/\./g, "");
    }
  }

  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;

  return Math.round(value * 100) / 100;
}
