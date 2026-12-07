import { Readable } from "stream";
import { Router } from "express";
import multer from "multer";
import csv from "csv-parser";
import { prisma } from "../db";
import { convertCurrency } from "../currency";
import { autoAssignCategoryId } from "../categorize";
import { authMiddleware, type AuthenticatedRequest } from "../middleware/auth";
import { AppError } from "../middleware/error";
import { checkBudgetAlertsForUser } from "../worker";

const router = Router();
router.use(authMiddleware);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function parseCsvBuffer(buffer: Buffer): Promise<Record<string, string>[]> {
  return new Promise((resolve, reject) => {
    const rows: Record<string, string>[] = [];
    Readable.from(buffer)
      .pipe(csv())
      .on("data", (row) => rows.push(row))
      .on("end", () => resolve(rows))
      .on("error", reject);
  });
}

function pickField(
  row: Record<string, string>,
  preferredKey: string | undefined,
  fallbacks: string[]
): string {
  if (preferredKey && row[preferredKey] !== undefined) {
    return String(row[preferredKey]).trim();
  }
  const lowerMap = new Map(
    Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), String(v ?? "").trim()])
  );
  for (const key of fallbacks) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== "") return val;
  }
  return "";
}

router.post("/csv", upload.single("file"), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.file) {
      throw new AppError(400, "CSV file is required (field name: file)");
    }

    const userId = req.user!.id;
    const rows = await parseCsvBuffer(req.file.buffer);
    if (!rows.length) {
      throw new AppError(400, "CSV file is empty");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currency: true },
    });
    const baseCurrency = user?.currency || "INR";

    const dateCol = typeof req.body?.dateCol === "string" ? req.body.dateCol : undefined;
    const descCol = typeof req.body?.descCol === "string" ? req.body.descCol : undefined;
    const amountCol = typeof req.body?.amountCol === "string" ? req.body.amountCol : undefined;
    const currencyCol = typeof req.body?.currencyCol === "string" ? req.body.currencyCol : undefined;
    const typeCol = typeof req.body?.typeCol === "string" ? req.body.typeCol : undefined;

    let imported = 0;
    let skipped = 0;

    for (const row of rows) {
      const rawAmountStr = pickField(row, amountCol, ["amount", "value", "debit/credit", "amt"]);
      const cleanedAmount = Number(rawAmountStr.replace(/[^0-9.-]/g, ""));
      if (!rawAmountStr || Number.isNaN(cleanedAmount) || cleanedAmount === 0) {
        skipped += 1;
        continue;
      }

      const typeStr = pickField(row, typeCol, ["type", "dr/cr", "direction"]).toLowerCase();
      let amount = cleanedAmount;
      if (typeStr.includes("debit") || typeStr === "dr" || typeStr === "expense") {
        amount = -Math.abs(cleanedAmount);
      } else if (typeStr.includes("credit") || typeStr === "cr" || typeStr === "income") {
        amount = Math.abs(cleanedAmount);
      }

      const dateStr = pickField(row, dateCol, ["date", "txn_date", "posted", "timestamp"]);
      const parsedDate = dateStr ? new Date(dateStr) : new Date();
      const date = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

      const currency = (
        pickField(row, currencyCol, ["currency", "curr", "ccy"]) || baseCurrency
      )
        .slice(0, 3)
        .toUpperCase();
      const description =
        pickField(row, descCol, ["description", "memo", "narration", "merchant", "details"]) ||
        "CSV Import";

      const amountBase = convertCurrency(amount, currency, baseCurrency);
      const categoryId = await autoAssignCategoryId(prisma, userId, description);

      await prisma.transaction.create({
        data: {
          userId,
          amount,
          currency,
          amountBase,
          description,
          categoryId,
          date,
          source: "csv",
        },
      });
      imported += 1;
    }

    if (imported > 0) {
      await checkBudgetAlertsForUser(prisma, userId).catch(() => {});
    }

    res.json({ imported, skipped, totalRows: rows.length });
  } catch (err) {
    next(err);
  }
});

router.post("/ocr", upload.single("image"), async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.file) {
      throw new AppError(400, "Receipt image is required (field name: image)");
    }

    const filename = req.file.originalname.toLowerCase();
    // Deterministic receipt OCR stub based on uploaded image metadata
    const isUber = filename.includes("uber") || filename.includes("cab");
    const isGrocery = filename.includes("grocery") || filename.includes("mart");

    const lines = isUber
      ? ["Uber Trip - Airport Express", "Fare - 420.00 INR", "Taxes - 21.00 INR", "Total - 441.00 INR"]
      : isGrocery
        ? ["FreshMart Superstore", "Produce & Dairy - 650.00 INR", "GST - 32.50 INR", "Total - 682.50 INR"]
        : ["Cafe Latte - 180.00 INR", "GST - 9.00 INR", "Total - 189.00 INR"];

    const parsed = isUber
      ? { description: "Uber Trip - Airport Express", amount: -441, currency: "INR", date: new Date().toISOString().slice(0, 10) }
      : isGrocery
        ? { description: "FreshMart Superstore Grocery", amount: -682.5, currency: "INR", date: new Date().toISOString().slice(0, 10) }
        : { description: "Cafe Latte Receipt", amount: -189, currency: "INR", date: new Date().toISOString().slice(0, 10) };

    res.json({
      filename: req.file.originalname,
      lines,
      parsed,
      note: "OCR stub output. Ready to save as a transaction or plug in Tesseract/Vision API.",
    });
  } catch (err) {
    next(err);
  }
});

export default router;
