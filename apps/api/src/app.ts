import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config";
import { RATES_PER_USD, SUPPORTED_CURRENCIES } from "./currency";
import { errorHandler } from "./middleware/error";
import authRouter from "./routes/auth";
import categoriesRouter from "./routes/categories";
import transactionsRouter from "./routes/transactions";
import budgetsRouter from "./routes/budgets";
import importRouter from "./routes/import";
import reportsRouter from "./routes/reports";
import recurringRouter from "./routes/recurring";
import notificationsRouter from "./routes/notifications";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigin === "*" ? true : config.corsOrigin.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "smart-expense-api" });
  });

  app.get("/currencies", (_req, res) => {
    res.json({ currencies: SUPPORTED_CURRENCIES, ratesPerUsd: RATES_PER_USD });
  });

  app.use("/auth", authLimiter, authRouter);
  app.use("/categories", categoriesRouter);
  app.use("/transactions", transactionsRouter);
  app.use("/budgets", budgetsRouter);
  app.use("/import", importRouter);
  app.use("/reports", reportsRouter);
  app.use("/recurring", recurringRouter);
  app.use("/notifications", notificationsRouter);

  app.use(errorHandler);
  return app;
}
