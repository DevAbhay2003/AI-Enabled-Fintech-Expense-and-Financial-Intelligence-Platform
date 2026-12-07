import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { convertCurrency } from "../currency";
import { autoAssignCategoryId } from "../categorize";
import { authMiddleware, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { checkBudgetAlertsForUser } from "../worker";

const router = Router();
router.use(authMiddleware);

const createTxnSchema = z.object({
  amount: z.coerce.number().refine((n) => n !== 0, "Amount cannot be zero"),
  currency: z.string().length(3).transform((c) => c.toUpperCase()).default("INR"),
  description: z.string().trim().max(250).optional(),
  categoryId: z.string().min(1).nullable().optional(),
  date: z.coerce.date().default(() => new Date()),
  source: z.enum(["manual", "csv", "ocr", "recurring"]).default("manual"),
});

router.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const page = Math.max(1, Number(req.query.page || 1));
    const size = Math.min(100, Math.max(1, Number(req.query.size || 20)));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId.trim() : "";
    const source = typeof req.query.source === "string" ? req.query.source.trim() : "";
    const from = typeof req.query.from === "string" && req.query.from ? new Date(req.query.from) : null;
    const to = typeof req.query.to === "string" && req.query.to ? new Date(req.query.to) : null;

    const where: Record<string, unknown> = { userId };
    if (search) {
      where.description = { contains: search, mode: "insensitive" };
    }
    if (categoryId) {
      where.categoryId = categoryId;
    }
    if (source) {
      where.source = source;
    }
    if (from || to) {
      where.date = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }

    const [items, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { category: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * size,
        take: size,
      }),
      prisma.transaction.count({ where }),
    ]);

    res.json({
      items: items.map((t) => ({
        ...t,
        amount: Number(t.amount),
        amountBase: Number(t.amountBase),
      })),
      total,
      page,
      size,
      totalPages: Math.max(1, Math.ceil(total / size)),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const body = createTxnSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currency: true },
    });
    const baseCurrency = user?.currency || "INR";
    const amountBase = convertCurrency(body.amount, body.currency, baseCurrency);
    const categoryId = await autoAssignCategoryId(
      prisma,
      userId,
      body.description,
      body.categoryId
    );

    const txn = await prisma.transaction.create({
      data: {
        userId,
        amount: body.amount,
        currency: body.currency,
        amountBase,
        description: body.description || null,
        categoryId,
        date: body.date,
        source: body.source,
      },
      include: { category: true },
    });

    if (amountBase < 0) {
      await checkBudgetAlertsForUser(prisma, userId).catch(() => {});
    }

    res.status(201).json({
      ...txn,
      amount: Number(txn.amount),
      amountBase: Number(txn.amountBase),
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const id = String(req.params.id);
    const existing = await prisma.transaction.findFirst({
      where: { id, userId },
    });
    if (!existing) throw new AppError(404, "Transaction not found");

    const body = createTxnSchema.partial().parse(req.body);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currency: true },
    });
    const baseCurrency = user?.currency || "INR";
    const nextAmount = body.amount ?? Number(existing.amount);
    const nextCurrency = body.currency ?? existing.currency;
    const amountBase = convertCurrency(nextAmount, nextCurrency, baseCurrency);

    const updated = await prisma.transaction.update({
      where: { id: existing.id },
      data: {
        ...body,
        amountBase,
      },
      include: { category: true },
    });

    res.json({
      ...updated,
      amount: Number(updated.amount),
      amountBase: Number(updated.amountBase),
    });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.transaction.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) throw new AppError(404, "Transaction not found");

    await prisma.transaction.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
