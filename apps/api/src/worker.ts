import cron from "node-cron";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "./db";
import { convertCurrency } from "./currency";
import { getBudgetWindow } from "./routes/budgets";

export function computeNextRun(pattern: string, fromDate: Date): Date {
  const next = new Date(fromDate);
  const p = pattern.toLowerCase();
  if (p.startsWith("daily")) {
    next.setDate(next.getDate() + 1);
  } else if (p.startsWith("weekly")) {
    next.setDate(next.getDate() + 7);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

export async function checkBudgetAlertsForUser(
  db: Pick<PrismaClient, "user" | "budget" | "transaction" | "notification">,
  userId: string
): Promise<number> {
  const [user, budgets] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { currency: true } }),
    db.budget.findMany({ where: { userId }, include: { category: true } }),
  ]);
  if (!budgets.length) return 0;

  const baseCurrency = user?.currency || "INR";
  const now = new Date();
  const monthWindow = getBudgetWindow("monthly", now);
  const weekWindow = getBudgetWindow("weekly", now);
  const minStart = monthWindow.start < weekWindow.start ? monthWindow.start : weekWindow.start;

  const txns = await db.transaction.findMany({
    where: { userId, amountBase: { lt: 0 }, date: { gte: minStart } },
    select: { amountBase: true, categoryId: true, date: true },
  });

  let created = 0;
  for (const b of budgets) {
    const win = b.period === "weekly" ? weekWindow : monthWindow;
    const spentBase = txns
      .filter((t) => t.date >= win.start && t.date < win.end && (!b.categoryId || t.categoryId === b.categoryId))
      .reduce((sum, t) => sum + Math.abs(Number(t.amountBase)), 0);

    const spentInBudget = convertCurrency(spentBase, baseCurrency, b.currency);
    const limit = Number(b.amount);
    if (limit <= 0) continue;

    const pct = (spentInBudget / limit) * 100;
    if (pct >= 80) {
      const label = b.category?.name || "Overall";
      const title =
        pct >= 100
          ? `Budget exceeded: ${label}`
          : `Budget alert (${Math.round(pct)}%): ${label}`;

      const recentExisting = await db.notification.findFirst({
        where: {
          userId,
          title,
          createdAt: { gte: win.start },
        },
      });
      if (!recentExisting) {
        await db.notification.create({
          data: {
            userId,
            title,
            message: `You have spent ${spentInBudget.toFixed(2)} ${b.currency} of your ${limit.toFixed(2)} ${b.currency} ${b.period} budget.`,
            type: "budget_alert",
          },
        });
        created += 1;
      }
    }
  }
  return created;
}

export async function processRecurringRules(
  db: PrismaClient = prisma,
  now = new Date()
): Promise<{ processed: number; alerts: number }> {
  const rules = await db.recurringRule.findMany({
    where: { active: true, nextRun: { lte: now } },
    include: { user: { select: { currency: true } } },
  });

  const affectedUsers = new Set<string>();
  for (const r of rules) {
    const rawAmount = Number(r.amount) * -1; // recurring rules represent scheduled expenses
    const baseCurrency = r.user?.currency || "INR";
    const amountBase = convertCurrency(rawAmount, r.currency, baseCurrency);

    await db.transaction.create({
      data: {
        userId: r.userId,
        amount: rawAmount,
        currency: r.currency,
        amountBase,
        description: r.description || "Recurring Expense",
        categoryId: r.categoryId,
        date: now,
        source: "recurring",
        recurringId: r.id,
      },
    });

    const next = computeNextRun(r.pattern, r.nextRun > now ? r.nextRun : now);
    await db.recurringRule.update({
      where: { id: r.id },
      data: { nextRun: next },
    });

    affectedUsers.add(r.userId);
  }

  let alerts = 0;
  for (const uid of affectedUsers) {
    alerts += await checkBudgetAlertsForUser(db, uid);
  }

  return { processed: rules.length, alerts };
}

export function startWorker(): cron.ScheduledTask {
  return cron.schedule("0 6 * * *", async () => {
    try {
      const result = await processRecurringRules(prisma, new Date());
      console.log(`[worker] Processed ${result.processed} recurring rules, ${result.alerts} budget alerts`);
    } catch (err) {
      console.error("[worker] Cron job failed:", err);
    }
  });
}
