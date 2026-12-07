import { Router } from "express";
import { prisma } from "../db";
import { authMiddleware, type AuthenticatedRequest } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

router.get("/summary", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const period = req.query.period === "week" ? "week" : req.query.period === "year" ? "year" : "month";

    const now = new Date();
    const start = new Date(now);
    const end = new Date(now);

    if (period === "week") {
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (period === "year") {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
    } else {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(now.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
    }

    const [user, txns] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),
      prisma.transaction.findMany({
        where: { userId, date: { gte: start, lte: end } },
        include: { category: true },
        orderBy: { date: "asc" },
      }),
    ]);

    let monthIncome = 0;
    let monthSpend = 0;
    const categoryTotals = new Map<string, number>();
    const dailyMap = new Map<string, { date: string; income: number; expense: number; net: number }>();

    for (const t of txns) {
      const val = Number(t.amountBase);
      const dayKey = t.date.toISOString().slice(0, 10);
      const dayEntry = dailyMap.get(dayKey) || { date: dayKey, income: 0, expense: 0, net: 0 };

      if (val > 0) {
        monthIncome += val;
        dayEntry.income += val;
      } else {
        const absVal = Math.abs(val);
        monthSpend += absVal;
        dayEntry.expense += absVal;
        const catName = t.category?.name || "Uncategorized";
        categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + absVal);
      }
      dayEntry.net = Math.round((dayEntry.income - dayEntry.expense) * 100) / 100;
      dailyMap.set(dayKey, dayEntry);
    }

    const byCategory = Array.from(categoryTotals.entries())
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);

    const cashflow = Array.from(dailyMap.values()).map((d) => ({
      ...d,
      income: Math.round(d.income * 100) / 100,
      expense: Math.round(d.expense * 100) / 100,
    }));

    res.json({
      period,
      currency: user?.currency || "INR",
      monthIncome: Math.round(monthIncome * 100) / 100,
      monthSpend: Math.round(monthSpend * 100) / 100,
      net: Math.round((monthIncome - monthSpend) * 100) / 100,
      transactionCount: txns.length,
      byCategory,
      cashflow,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
