import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { authMiddleware, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";

const router = Router();
router.use(authMiddleware);

const recurringSchema = z.object({
  pattern: z.string().trim().min(1).default("monthly:1"),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).transform((c) => c.toUpperCase()).default("INR"),
  categoryId: z.string().min(1).nullable().optional(),
  description: z.string().trim().max(200).optional(),
  nextRun: z.coerce.date(),
  active: z.boolean().default(true),
});

router.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.recurringRule.findMany({
      where: { userId: req.user!.id },
      include: { category: true },
      orderBy: { nextRun: "asc" },
    });
    res.json({
      items: items.map((r) => ({ ...r, amount: Number(r.amount) })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = recurringSchema.parse(req.body);
    const rule = await prisma.recurringRule.create({
      data: {
        userId: req.user!.id,
        pattern: body.pattern,
        amount: body.amount,
        currency: body.currency,
        categoryId: body.categoryId || null,
        description: body.description || "Recurring Expense",
        nextRun: body.nextRun,
        active: body.active,
      },
      include: { category: true },
    });
    res.status(201).json({ ...rule, amount: Number(rule.amount) });
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.recurringRule.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) throw new AppError(404, "Recurring rule not found");

    const body = recurringSchema.partial().parse(req.body);
    const updated = await prisma.recurringRule.update({
      where: { id: existing.id },
      data: body,
      include: { category: true },
    });
    res.json({ ...updated, amount: Number(updated.amount) });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.recurringRule.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) throw new AppError(404, "Recurring rule not found");

    await prisma.recurringRule.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
