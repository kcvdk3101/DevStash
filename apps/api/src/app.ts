import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { errorHandler } from "./lib/errors.js";
import { authRouter } from "./routes/auth.js";
import { healthRouter } from "./routes/health.js";
import { publicSnippetsRouter, snippetsRouter } from "./routes/snippets.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || "http://localhost:3000",
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/snippets", snippetsRouter);
  app.use("/api/public", publicSnippetsRouter);

  app.use(errorHandler);
  return app;
}
