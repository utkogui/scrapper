import { Router, type Request, type Response } from "express";
import { searchAcrossStores } from "../services/search.service.js";

export const searchRouter = Router();

searchRouter.get("/search", async (req: Request, res: Response) => {
  const term = typeof req.query.term === "string" ? req.query.term : "";
  if (!term.trim()) {
    return res.status(400).json({ error: "Parâmetro 'term' é obrigatório." });
  }

  try {
    const results = await searchAcrossStores(term);
    return res.json(results);
  } catch (err) {
    console.error("[/api/search] erro inesperado:", err);
    return res.status(500).json({ error: "Falha interna ao buscar produtos." });
  }
});
