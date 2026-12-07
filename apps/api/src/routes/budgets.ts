import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { convertCurrency } from "../currency";
import { authMiddleware, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";

const router = Router();
router.use(authMiddleware);

const budgetSchema = z.object({
  categoryId: z.string().min(1).nullable().optional(),
  period: z.enum(["monthly", "weekly"]).default("monthly"),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).transform((c) => c.toUpperCase()).default("INR"),
  startOn: z.coerce.date().default(() => new Date()),
});

export function getBudgetWindow(period: string, refDate = new Date()): { start: Date; end: Date } {
  const start = new Date(refDate);
  const end = new Date(refDate);
  if (period === "weekly") {
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 7);
  } else {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(start.getMonth() + 1, 1);
    end.setHours(0, 0, 0, 0);
  }
  return { start, end };
}

router.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const [user, budgets] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),
      prisma.budget.findMany({
        where: { userId },
        include: { category: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const baseCurrency = user?.currency || "INR";
    const now = new Date();
    const monthWindow = getBudgetWindow("monthly", now);
    const weekWindow = getBudgetWindow("weekly", now);

    // Fetch expense transactions for the widest window (monthly covers current month; fetch min start)
    const minStart = monthWindow.start < weekWindow.start ? monthWindow.start : weekWindow.start;
    const txns = await prisma.transaction.findMany({
      where: {
        userId,
        amountBase: { lt: 0 },
        date: { gte: minStart },
      },
      select: { amountBase: true, categoryId: true, date: true },
    });

    const enriched = budgets.map((b) => {
      const win = b.period === "weekly" ? weekWindow : monthWindow;
      const spentBase = txns
        .filter((t) => t.date >= win.start && t.date < win.end && (!b.categoryId || t.categoryId === b.categoryId))
        .reduce((sum, t) => sum + Math.abs(Number(t.amountBase)), 0);

      const spentInBudgetCurrency = convertCurrency(spentBase, baseCurrency, b.currency);
      const limit = Number(b.amount);
      const percentUsed = limit > 0 ? Math.round((spentInBudgetCurrency / limit) * 1000) / 10 : 0;

      return {
        ...b,
        amount: limit,
        spent: spentInBudgetCurrency,
        percentUsed,
        status: percentUsed >= 100 ? "exceeded" : percentUsed >= 80 ? "warning" : "ok",
      };
    });

    res.json({ items: enriched });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = budgetSchema.parse(req.body);
    const budget = await prisma.budget.create({
      data: {
        userId: req.user!.id,
        categoryId: body.categoryId || null,
        period: body.period,
        amount: body.amount,
        currency: body.currency,
        startOn: body.startOn,
      },
      include: { category: true },
    });
    res.status(201).json({ ...budget, amount: Number(budget.amount), spent: 0, percentUsed: 0, status: "ok" });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.budget.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) throw new AppError(404, "Budget not found");

    await prisma.budget.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
