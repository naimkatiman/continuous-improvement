import type { RequestParamHandler } from "express";

// Registered with router.param("id", idParam). Express runs it before every
// route on that router whose path has an :id segment.
export const idParam: RequestParamHandler = (_req, res, next, value) => {
  if (!/^[1-9]\d{0,8}$/.test(value)) {
    res.status(400).json({ error: "id must be a positive integer" });
    return;
  }
  next();
};
