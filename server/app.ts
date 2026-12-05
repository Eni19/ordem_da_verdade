import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import {
  getRepository,
  isDatabaseAvailable,
  getDatabaseError,
  RevisionConflictError,
  InvalidCharacterDataError,
} from "./db.js";

const app = express();

app.set("trust proxy", 1);

// Cache-Control: no-store para todas as respostas de API
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// Parse JSON bodies (limit 2MB para fichas grandes)
app.use(express.json({ limit: "2mb" }));

type Handler = (req: Request, res: Response) => void | Promise<void>;
const route = (handler: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(handler(req, res)).catch(next);
};

/** Revisão esperada: corpo `revision` ou cabeçalho `If-Match`. Opcional. */
const expectedRevision = (req: Request): number | undefined => {
  const raw = req.body?.revision ?? req.header("if-match");
  if (raw === undefined || raw === null || raw === "") return undefined;
  const n = Number(String(raw).replace(/"/g, ""));
  return Number.isInteger(n) ? n : undefined;
};

// ---- Health Check ----
app.get("/api/health", (_req, res) => {
  const ok = isDatabaseAvailable();
  res.status(ok ? 200 : 503).json({ ok, database: ok, error: ok ? undefined : getDatabaseError() });
});

// ---- GET /api/characters — Listar fichas ----
app.get("/api/characters", route((_req, res) => {
  res.json(getRepository().list());
}));

// ---- GET /api/characters/:id — Buscar ficha ----
app.get("/api/characters/:id", route((req, res) => {
  const character = getRepository().get(req.params.id);
  if (!character) {
    res.status(404).json({ error: "Character not found" });
    return;
  }
  res.json(character);
}));

// ---- POST /api/characters — Criar ficha ----
app.post("/api/characters", route((req, res) => {
  const { name, data } = req.body ?? {};
  if (!data) {
    res.status(400).json({ error: "Character data is required" });
    return;
  }
  res.status(201).json(getRepository().create(data, { name }));
}));

// ---- PUT /api/characters/:id — Atualizar ficha ----
app.put("/api/characters/:id", route((req, res) => {
  const { name, data } = req.body ?? {};
  if (!data) {
    res.status(400).json({ error: "Character data is required" });
    return;
  }
  const character = getRepository().update(req.params.id, data, {
    name,
    expectedRevision: expectedRevision(req),
  });
  if (!character) {
    res.status(404).json({ error: "Character not found" });
    return;
  }
  res.json(character);
}));

// ---- DELETE /api/characters/:id — Apagar ficha (lógico, recuperável) ----
app.delete("/api/characters/:id", route((req, res) => {
  if (!getRepository().delete(req.params.id)) {
    res.status(404).json({ error: "Character not found" });
    return;
  }
  res.json({ success: true });
}));

// ---- GET /api/characters/:id/snapshots — Histórico da ficha ----
app.get("/api/characters/:id/snapshots", route((req, res) => {
  const repo = getRepository();
  if (!repo.exists(req.params.id)) {
    res.status(404).json({ error: "Character not found" });
    return;
  }
  res.json(repo.listSnapshots(req.params.id));
}));

// ---- POST /api/characters/:id/snapshots/:snapshotId/restore — Restaurar cópia ----
app.post("/api/characters/:id/snapshots/:snapshotId/restore", route((req, res) => {
  const character = getRepository().restoreSnapshot(req.params.id, Number(req.params.snapshotId));
  if (!character) {
    res.status(404).json({ error: "Snapshot not found" });
    return;
  }
  res.json(character);
}));

// ---- Erros ----
app.use("/api", (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof RevisionConflictError) {
    res.status(409).json({ error: "Revision conflict", message: err.message, current: err.current });
    return;
  }
  if (err instanceof InvalidCharacterDataError) {
    res.status(400).json({ error: "Invalid character data", message: err.message });
    return;
  }
  console.error("[api] erro:", err);
  res.status(500).json({
    error: "Internal error",
    message: err instanceof Error ? err.message : String(err),
  });
});

export default app;
