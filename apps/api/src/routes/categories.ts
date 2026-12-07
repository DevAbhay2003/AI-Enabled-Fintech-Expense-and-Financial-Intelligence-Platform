import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { authMiddleware, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";

const router = Router();
router.use(authMiddleware);

const categorySchema = z.object({
  name: z.string().trim().min(1).max(50),
  type: z.enum(["EXPENSE", "INCOME"]).default("EXPENSE"),
  icon: z.string().trim().max(30).optional(),
});

router.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.category.findMany({
      where: { userId: req.user!.id },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = categorySchema.parse(req.body);
    const existing = await prisma.category.findFirst({
      where: { userId: req.user!.id, name: { equals: body.name, mode: "insensitive" } },
    });
    if (existing) {
      throw new AppError(409, "Category already exists");
    }

    const category = await prisma.category.create({
      data: { ...body, userId: req.user!.id },
    });
    res.status(201).json(category);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.category.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) throw new AppError(404, "Category not found");

    await prisma.category.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
