import React, { useState } from "react";
import { Trash2, Bell, Pause, Play, Plus } from "lucide-react";
import { Card, Badge, EmptyState, formatMoney } from "@smart-expense/ui";
import { CURRENCIES } from "../api";

export function BudgetsView({
  budgets,
  categories,
  recurringRules,
  notifications,
  baseCurrency,
  onCreateBudget,
  onDeleteBudget,
  onCreateRecurring,
  onToggleRecurring,
  onDeleteRecurring,
  onMarkAllRead,
}) {
  const [bCat, setBCat] = useState("");
  const [bPeriod, setBPeriod] = useState("monthly");
  const [bAmount, setBAmount] = useState("");
  const [bCurrency, setBCurrency] = useState(baseCurrency || "INR");

  const [rDesc, setRDesc] = useState("");
  const [rAmount, setRAmount] = useState("");
  const [rCurrency, setRCurrency] = useState(baseCurrency || "INR");
  const [rPattern, setRPattern] = useState("monthly:1");
  const [rCat, setRCat] = useState("");
  const [rNextRun, setRNextRun] = useState(new Date().toISOString().slice(0, 10));

  async function handleBudgetSubmit(e) {
    e.preventDefault();
    if (!Number(bAmount)) return;
    await onCreateBudget({
      categoryId: bCat || null,
      period: bPeriod,
      amount: Number(bAmount),
      currency: bCurrency,
      startOn: new Date().toISOString().slice(0, 10),
    });
    setBAmount("");
  }

  async function handleRecurringSubmit(e) {
    e.preventDefault();
    if (!Number(rAmount)) return;
    await onCreateRecurring({
      description: rDesc || "Recurring Subscription",
      amount: Number(rAmount),
      currency: rCurrency,
      pattern: rPattern,
      categoryId: rCat || null,
      nextRun: rNextRun,
    });
    setRDesc("");
    setRAmount("");
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card title="Create Budget" subtitle="Track spending limits & trigger alerts at 80%">
          <form onSubmit={handleBudgetSubmit} className="space-y-3">
            <select className="input" value={bCat} onChange={(e) => setBCat(e.target.value)}>
              <option value="">Overall Budget (All Categories)</option>
              {categories.filter((c) => c.type === "EXPENSE").map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select className="input" value={bPeriod} onChange={(e) => setBPeriod(e.target.value)}>
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                className="input col-span-2"
                type="number"
                step="0.01"
                placeholder="Limit amount"
                value={bAmount}
                onChange={(e) => setBAmount(e.target.value)}
                required
              />
              <select className="input" value={bCurrency} onChange={(e) => setBCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn w-full">
              <Plus className="w-4 h-4" /> Add Budget
            </button>
          </form>
        </Card>

        <Card title="Budget Burn" subtitle="Live progress across active budgets" className="lg:col-span-2">
          {budgets.length === 0 ? (
            <EmptyState
              title="No budgets configured"
              description="Create a monthly or weekly budget to monitor spending burn."
            />
          ) : (
            <div className="space-y-4">
              {budgets.map((b) => {
                const pct = Math.min(100, Math.max(0, b.percentUsed || 0));
                const barColor =
                  b.status === "exceeded"
                    ? "bg-rose-600"
                    : b.status === "warning"
                      ? "bg-amber-500"
                      : "bg-emerald-500";
                return (
                  <div key={b.id} className="border border-slate-200 rounded-xl p-4">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {b.category?.name || "Overall Spending"}
                        </span>
                        <Badge variant="slate">{b.period}</Badge>
                        {b.status === "exceeded" && <Badge variant="red">Exceeded</Badge>}
                        {b.status === "warning" && <Badge variant="amber">Near Limit</Badge>}
                      </div>
                      <button
                        onClick={() => onDeleteBudget(b.id)}
                        className="text-slate-400 hover:text-rose-600"
                        title="Delete budget"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-slate-500 mt-2">
                      <span>Spent: {formatMoney(b.spent, b.currency)} ({b.percentUsed}%)</span>
                      <span>Limit: {formatMoney(b.amount, b.currency)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card title="Add Recurring Rule" subtitle="Automated subscriptions, rent & bills">
          <form onSubmit={handleRecurringSubmit} className="space-y-3">
            <input
              className="input"
              placeholder="Description (e.g. Apartment Rent, Netflix)"
              value={rDesc}
              onChange={(e) => setRDesc(e.target.value)}
              required
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                className="input col-span-2"
                type="number"
                step="0.01"
                placeholder="Amount"
                value={rAmount}
                onChange={(e) => setRAmount(e.target.value)}
                required
              />
              <select className="input" value={rCurrency} onChange={(e) => setRCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <select className="input" value={rPattern} onChange={(e) => setRPattern(e.target.value)}>
              <option value="monthly:1">Monthly</option>
              <option value="weekly:1">Weekly</option>
              <option value="daily">Daily</option>
            </select>
            <select className="input" value={rCat} onChange={(e) => setRCat(e.target.value)}>
              <option value="">Select Category (Optional)</option>
              {categories.filter((c) => c.type === "EXPENSE").map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Next Run Date</label>
              <input className="input" type="date" value={rNextRun} onChange={(e) => setRNextRun(e.target.value)} />
            </div>
            <button type="submit" className="btn w-full">Save Recurring Rule</button>
          </form>
        </Card>

        <Card title="Recurring Rules" subtitle="Processed daily at 06:00 by cron worker">
          {recurringRules.length === 0 ? (
            <EmptyState title="No recurring rules" description="Schedule rent, EMIs, or subscriptions." />
          ) : (
            <div className="space-y-3">
              {recurringRules.map((r) => (
                <div key={r.id} className="border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{r.description}</p>
                    <p className="text-xs text-slate-500">
                      {formatMoney(r.amount, r.currency)} • {r.pattern} • Next: {new Date(r.nextRun).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onToggleRecurring(r)}
                      className="btn-secondary p-1.5"
                      title={r.active ? "Pause" : "Resume"}
                    >
                      {r.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => onDeleteRecurring(r.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                      title="Delete rule"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Budget Alerts"
          subtitle="Nudges triggered when burn exceeds 80%"
          action={
            notifications.some((n) => !n.read) && (
              <button onClick={onMarkAllRead} className="text-xs text-indigo-600 font-medium hover:underline">
                Mark all read
              </button>
            )
          }
        >
          {notifications.length === 0 ? (
            <EmptyState title="All clear!" description="No budget warnings triggered yet." />
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-xl border text-xs ${
                    n.read ? "border-slate-200 bg-white" : "border-amber-200 bg-amber-50/70"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <Bell className="w-3.5 h-3.5 text-amber-600" />
                    <span>{n.title}</span>
                  </div>
                  <p className="text-slate-600 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
