import express from "express";
import cors from "cors";
import { searchRouter } from "./routes/search.routes.js";
import { closeBrowser } from "./scrapers/browser.js";

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api", searchRouter);

const server = app.listen(PORT, () => {
  console.log(`[server] API rodando em http://localhost:${PORT}`);
});

const shutdown = async (signal: string) => {
  console.log(`[server] ${signal} recebido, encerrando...`);
  await closeBrowser();
  server.close(() => process.exit(0));
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
