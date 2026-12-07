import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { PlusCircle } from "lucide-react";
import { Card, KpiCard, Badge, EmptyState, formatMoney } from "@smart-expense/ui";
import { CURRENCIES } from "../api";

const PIE_COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6", "#ec4899"];

export function DashboardView({
  summary,
  transactions,
  categories,
  budgets,
  baseCurrency,
  period,
  onPeriodChange,
  onAddTransaction,
}) {
  const [kind, setKind] = useState("expense");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(baseCurrency || "INR");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    const num = Number(amount);
    if (!num || num <= 0) {
      setError("Enter a positive amount");
      return;
    }
    setSubmitting(true);
    try {
      await onAddTransaction({
        amount: kind === "expense" ? -Math.abs(num) : Math.abs(num),
        currency,
        description,
        categoryId: categoryId || null,
        date,
      });
      setAmount("");
      setDescription("");
      setCategoryId("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const cashflowData = summary?.cashflow || [];
  const categoryData = summary?.byCategory || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Financial Overview</h2>
          <p className="text-xs text-slate-500">All totals normalized to your base currency ({baseCurrency})</p>
        </div>
        <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1">
          {["week", "month", "year"].map((p) => (
            <button
              key={p}
              onClick={() => onPeriodChange(p)}
              className={`px-3 py-1 text-xs font-medium rounded-lg capitalize ${
                period === p ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Income"
          value={formatMoney(summary?.monthIncome || 0, baseCurrency)}
          tone="positive"
          hint={`This ${period}`}
        />
        <KpiCard
          label="Spending"
          value={formatMoney(summary?.monthSpend || 0, baseCurrency)}
          tone="negative"
          hint={`This ${period}`}
        />
        <KpiCard
          label="Net Cashflow"
          value={formatMoney(summary?.net || 0, baseCurrency)}
          tone={(summary?.net || 0) >= 0 ? "accent" : "negative"}
          hint={(summary?.net || 0) >= 0 ? "Surplus" : "Deficit"}
        />
        <KpiCard
          label="Active Budgets"
          value={`${budgets.length}`}
          hint={`${budgets.filter((b) => b.percentUsed >= 80).length} near or over limit`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card
          title="Cashflow Trend"
          subtitle="Income vs. Expense over time"
          className="lg:col-span-2"
        >
          {cashflowData.length === 0 ? (
            <EmptyState
              title="No cashflow data yet"
              description="Add a transaction or import a CSV statement to visualize daily cashflow."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cashflowData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="income" stroke="#10b981" fill="#d1fae5" name="Income" />
                  <Area type="monotone" dataKey="expense" stroke="#ef4444" fill="#fee2e2" name="Expense" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="Spending by Category" subtitle="Auto-categorized expense share">
          {categoryData.length === 0 ? (
            <EmptyState
              title="No expenses recorded"
              description="Expenses will appear grouped by category here."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatMoney(val, baseCurrency)} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card
          title="Quick Add Transaction"
          subtitle="Leave category blank to auto-categorize"
        >
          <form onSubmit={handleAdd} className="space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setKind("expense")}
                className={`py-1 text-xs font-medium rounded-md ${
                  kind === "expense" ? "bg-white text-rose-600 shadow-sm" : "text-slate-600"
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setKind("income")}
                className={`py-1 text-xs font-medium rounded-md ${
                  kind === "income" ? "bg-white text-emerald-600 shadow-sm" : "text-slate-600"
                }`}
              >
                Income
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input
                className="input col-span-2"
                type="number"
                step="0.01"
                placeholder="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <select
                className="input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <input
              className="input"
              placeholder="Description (e.g. Uber Ride, Swiggy)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <select
              className="input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Auto-categorize</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>

            <input
              className="input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <button type="submit" disabled={submitting} className="btn w-full">
              <PlusCircle className="w-4 h-4" />
              {submitting ? "Saving..." : "Save Transaction"}
            </button>
          </form>
        </Card>

        <Card title="Recent Transactions" subtitle="Latest activity across currencies" className="lg:col-span-2">
          {transactions.length === 0 ? (
            <EmptyState
              title="No transactions yet"
              description="Use the form on the left or import a bank CSV to get started."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.slice(0, 8).map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">
                        {new Date(t.date).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {t.description || "-"}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={t.category ? "indigo" : "slate"}>
                          {t.category?.name || "Uncategorized"}
                        </Badge>
                      </td>
                      <td
                        className={`py-2.5 text-right font-semibold whitespace-nowrap ${
                          t.amountBase >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {formatMoney(t.amount, t.currency)}
                        {t.currency !== baseCurrency && (
                          <span className="block text-[11px] font-normal text-slate-400">
                            ≈ {formatMoney(t.amountBase, baseCurrency)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
