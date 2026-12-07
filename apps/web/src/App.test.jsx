import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import App from "./App";

// Mock ResizeObserver for Recharts ResponsiveContainer in jsdom
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe("Smart Expense Tracker Web App", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders the sign-in screen when no JWT token is stored", () => {
    render(<App />);
    expect(screen.getByText("Smart Expense Tracker")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("you@example.com")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Sign In" })).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));
    expect(screen.getByText("Base Currency")).toBeInTheDocument();
  });

  it("renders dashboard KPIs and transactions when authenticated", async () => {
    localStorage.setItem("t", "test-jwt");

    global.fetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes("/auth/me")) {
        return { ok: true, status: 200, json: async () => ({ id: "u1", email: "demo@test.com", name: "Alex", currency: "INR" }) };
      }
      if (u.includes("/reports/summary")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            currency: "INR",
            monthIncome: 50000,
            monthSpend: 1200,
            net: 48800,
            byCategory: [{ name: "Food", value: 1200 }],
            cashflow: [{ date: "2026-12-01", income: 50000, expense: 1200, net: 48800 }],
          }),
        };
      }
      if (u.includes("/transactions")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: "t1",
                amount: -1200,
                currency: "INR",
                amountBase: -1200,
                description: "Zomato Dinner",
                date: "2026-12-01T00:00:00.000Z",
                source: "manual",
                category: { id: "c1", name: "Food" },
              },
            ],
            total: 1,
            page: 1,
            totalPages: 1,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ items: [] }) };
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Financial Overview")).toBeInTheDocument();
      expect(screen.getByText("Zomato Dinner")).toBeInTheDocument();
      expect(screen.getByText("Quick Add Transaction")).toBeInTheDocument();
    });
  });
});
