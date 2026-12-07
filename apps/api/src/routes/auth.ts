import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../db";
import { SUPPORTED_CURRENCIES } from "../currency";
import { authMiddleware, signToken, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";

const router = Router();

const DEFAULT_CATEGORIES = [
  { name: "Food", type: "EXPENSE" as const, icon: "utensils" },
  { name: "Transport", type: "EXPENSE" as const, icon: "car" },
  { name: "Shopping", type: "EXPENSE" as const, icon: "shopping-bag" },
  { name: "Housing", type: "EXPENSE" as const, icon: "home" },
  { name: "Utilities", type: "EXPENSE" as const, icon: "zap" },
  { name: "Health", type: "EXPENSE" as const, icon: "heart-pulse" },
  { name: "Entertainment", type: "EXPENSE" as const, icon: "film" },
  { name: "Salary", type: "INCOME" as const, icon: "wallet" },
];

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().trim().min(1).max(80).optional(),
  currency: z
    .string()
    .length(3)
    .transform((c) => c.toUpperCase())
    .refine((c) => SUPPORTED_CURRENCIES.includes(c), "Unsupported currency")
    .optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/register", async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (existing) {
      throw new AppError(409, "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase(),
        password: passwordHash,
        name: body.name || null,
        currency: body.currency || "INR",
        categories: {
          create: DEFAULT_CATEGORIES,
        },
      },
      select: { id: true, email: true, name: true, currency: true, createdAt: true },
    });

    const token = signToken({ id: user.id, email: user.email });
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase() },
    });
    if (!user) {
      throw new AppError(401, "Invalid email or password");
    }

    const valid = await bcrypt.compare(body.password, user.password);
    if (!valid) {
      throw new AppError(401, "Invalid email or password");
    }

    const token = signToken({ id: user.id, email: user.email });
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        currency: user.currency,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authMiddleware, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, currency: true, createdAt: true },
    });
    if (!user) throw new AppError(404, "User not found");
    res.json(user);
  } catch (err) {
    next(err);
  }
});

router.patch("/me", authMiddleware, async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().trim().min(1).max(80).optional(),
        currency: z
          .string()
          .length(3)
          .transform((c) => c.toUpperCase())
          .refine((c) => SUPPORTED_CURRENCIES.includes(c), "Unsupported currency")
          .optional(),
      })
      .parse(req.body);

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: body,
      select: { id: true, email: true, name: true, currency: true, createdAt: true },
    });
    res.json(user);
  } catch (err) {
    next(err);
  }
});

export default router;
