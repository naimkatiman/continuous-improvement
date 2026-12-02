import express from "express";
import type { Pool } from "pg";
import { requireUser } from "./http/auth.ts";
import { errorHandler } from "./http/errors.ts";
import { projectRoutes } from "./projects/routes.ts";

export function createApp(db: Pool) {
  const app = express();
  app.use(express.json());
  // requireUser answers 401 unless the session holds a signed-in user, and sets req.user.
  app.use("/projects", requireUser, projectRoutes(db));
  app.use(errorHandler);
  return app;
}
