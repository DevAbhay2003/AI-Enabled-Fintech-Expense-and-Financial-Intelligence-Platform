import request from "supertest";
import bcrypt from "bcryptjs";
import { signToken } from "../src/middleware/auth";

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  category: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  transaction: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  budget: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  recurringRule: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  notification: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
};

jest.mock("../src/db", () => ({ prisma: mockPrisma }));

import { createApp } from "../src/app";

const app = createApp();
const token = signToken({ id: "user-1", email: "demo@example.com" });

describe("Smart Expense API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("GET /health returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("GET /currencies returns supported currencies", async () => {
    const res = await request(app).get("/currencies");
    expect(res.status).toBe(200);
    expect(res.body.currencies).toContain("INR");
    expect(res.body.currencies).toContain("USD");
  });

  it("rejects protected endpoints without JWT", async () => {
    const res = await request(app).get("/transactions");
    expect(res.status).toBe(401);
  });

  it("POST /auth/register creates user with default categories", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.create.mockResolvedValueOnce({
      id: "user-1",
      email: "new@example.com",
      name: "Alex",
      currency: "INR",
      createdAt: new Date().toISOString(),
    });

    const res = await request(app).post("/auth/register").send({
      email: "new@example.com",
      password: "password123",
      name: "Alex",
      currency: "INR",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("new@example.com");
  });

  it("POST /auth/login validates password and returns token", async () => {
    const hash = await bcrypt.hash("secret123", 10);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user-1",
      email: "demo@example.com",
      password: hash,
      name: "Demo",
      currency: "INR",
      createdAt: new Date(),
    });

    const res = await request(app)
      .post("/auth/login")
      .send({ email: "demo@example.com", password: "secret123" });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it("POST /transactions converts currency and auto-categorizes", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({ currency: "INR" });
    mockPrisma.category.findFirst.mockResolvedValueOnce({ id: "cat-food" });
    mockPrisma.transaction.create.mockImplementationOnce(async ({ data }) => ({
      id: "txn-1",
      ...data,
      category: { id: "cat-food", name: "Food", type: "EXPENSE" },
    }));
    mockPrisma.user.findUnique.mockResolvedValueOnce({ currency: "INR" });
    mockPrisma.budget.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: -10,
        currency: "USD",
        description: "Zomato Dinner",
        date: "2026-12-01",
      });

    expect(res.status).toBe(201);
    expect(res.body.amountBase).toBe(-845);
    expect(res.body.categoryId).toBe("cat-food");
  });

  it("POST /transactions returns 400 on invalid Zod payload", async () => {
    const res = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ amount: 0, currency: "INVALID" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
  });

  it("GET /transactions returns paginated results", async () => {
    mockPrisma.transaction.findMany.mockResolvedValueOnce([
      {
        id: "txn-1",
        amount: -180,
        currency: "INR",
        amountBase: -180,
        description: "Cafe Latte",
        date: new Date("2026-12-01"),
        source: "manual",
        category: { id: "cat-food", name: "Food" },
      },
    ]);
    mockPrisma.transaction.count.mockResolvedValueOnce(1);

    const res = await request(app)
      .get("/transactions?page=1&size=10")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.total).toBe(1);
  });

  it("GET /budgets computes burn percentage", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({ currency: "INR" });
    mockPrisma.budget.findMany.mockResolvedValueOnce([
      {
        id: "b-1",
        categoryId: "cat-food",
        category: { id: "cat-food", name: "Food" },
        period: "monthly",
        amount: 1000,
        currency: "INR",
        startOn: new Date("2026-12-01"),
      },
    ]);
    mockPrisma.transaction.findMany.mockResolvedValueOnce([
      { amountBase: -850, categoryId: "cat-food", date: new Date() },
    ]);

    const res = await request(app)
      .get("/budgets")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.items[0].spent).toBe(850);
    expect(res.body.items[0].percentUsed).toBe(85);
    expect(res.body.items[0].status).toBe("warning");
  });

  it("POST /import/csv parses CSV buffer and imports rows", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({ currency: "INR" });
    mockPrisma.category.findFirst.mockResolvedValue({ id: "cat-transport" });
    mockPrisma.transaction.create.mockResolvedValue({ id: "txn-csv-1" });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ currency: "INR" });
    mockPrisma.budget.findMany.mockResolvedValueOnce([]);

    const csvData = "date,description,amount,currency,type\n2026-12-01,Uber Ride,250,INR,debit\n";
    const res = await request(app)
      .post("/import/csv")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", Buffer.from(csvData), "statement.csv");

    expect(res.status).toBe(200);
    expect(res.body.imported).toBe(1);
  });

  it("POST /import/ocr returns parsed receipt lines", async () => {
    const res = await request(app)
      .post("/import/ocr")
      .set("Authorization", `Bearer ${token}`)
      .attach("image", Buffer.from("fake-image-bytes"), "cafe_receipt.png");

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.lines)).toBe(true);
    expect(res.body.parsed.amount).toBe(-189);
  });

  it("GET /reports/summary returns monthly income, spend, net, and breakdown", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({ currency: "INR" });
    mockPrisma.transaction.findMany.mockResolvedValueOnce([
      { amountBase: 50000, date: new Date("2026-12-01"), category: { name: "Salary" } },
      { amountBase: -1200, date: new Date("2026-12-01"), category: { name: "Food" } },
    ]);

    const res = await request(app)
      .get("/reports/summary?period=month")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.monthIncome).toBe(50000);
    expect(res.body.monthSpend).toBe(1200);
    expect(res.body.net).toBe(48800);
    expect(res.body.byCategory[0]).toEqual({ name: "Food", value: 1200 });
  });
});
