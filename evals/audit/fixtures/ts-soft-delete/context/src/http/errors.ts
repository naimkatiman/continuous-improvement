import type { ErrorRequestHandler } from "express";

export class NotFoundError extends Error {
  readonly status = 404;

  constructor(what: string) {
    super(`${what} not found`);
  }
}

// Express 5 hands a rejected promise from an async route handler to this middleware.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof NotFoundError) {
    res.status(404).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "internal error" });
};
