import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { ApiServiceError, handleAiAction, isGeminiConfigured } from "./server/geminiService.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      geminiConfigured: isGeminiConfigured(),
      runtime: "express",
    });
  });

  app.post("/api/ai/:action", async (req, res) => {
    const action = req.params.action;
    try {
      const result = await handleAiAction(action, req.body);
      res.status(200).json({ ok: true, data: result });
    } catch (err) {
      if (err instanceof ApiServiceError) {
        res.status(err.statusCode).json({
          ok: false,
          error: err.message,
          code: err.code,
        });
        return;
      }
      res.status(500).json({
        ok: false,
        error: "An unexpected server error occurred while processing the AI request.",
        code: "INTERNAL_ERROR",
      });
    }
  });

  const distDir = path.resolve(__dirname, "dist");
  const isProd = process.env.NODE_ENV === "production" || (process.env.DISABLE_HMR !== "true" && fs.existsSync(path.join(distDir, "index.html")) && process.argv.includes("--prod"));

  if (!isProd && process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`PitchPilot AI server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
