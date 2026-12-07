import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  ListOrdered,
  PiggyBank,
  FileUp,
  Tags,
  LogOut,
  Bell,
  WifiOff,
  Wallet,
} from "lucide-react";
import { createApiClient, CURRENCIES } from "./api";
import { AuthView } from "./components/AuthView";
import { DashboardView } from "./components/DashboardView";
import { TransactionsView } from "./components/TransactionsView";
import { BudgetsView } from "./components/BudgetsView";
import { ImportView } from "./components/ImportView";
import { CategoriesView } from "./components/CategoriesView";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", icon: ListOrdered },
  { id: "budgets", label: "Budgets & Recurring", icon: PiggyBank },
  { id: "import", label: "Import & OCR", icon: FileUp },
  { id: "categories", label: "Categories", icon: Tags },
];

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("t") || "");
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [period, setPeriod] = useState("month");
  const [online, setOnline] = useState(() => (typeof navigator !== "undefined" ? navigator.onLine : true));

  const [summary, setSummary] = useState(null);
  const [txnsData, setTxnsData] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [txnPage, setTxnPage] = useState(1);
  const [txnFilters, setTxnFilters] = useState({ search: "", categoryId: "", source: "" });
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [recurringRules, setRecurringRules] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [errorBanner, setErrorBanner] = useState("");

  const api = useMemo(() => createApiClient(token), [token]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const loadAll = useCallback(async () => {
    if (!token) return;
    try {
      setErrorBanner("");
      const qs = new URLSearchParams({
        page: String(txnPage),
        size: "15",
        ...(txnFilters.search ? { search: txnFilters.search } : {}),
        ...(txnFilters.categoryId ? { categoryId: txnFilters.categoryId } : {}),
        ...(txnFilters.source ? { source: txnFilters.source } : {}),
      }).toString();

      const [meRes, repRes, txnRes, catRes, budRes, recRes, notifRes] = await Promise.all([
        api("/auth/me"),
        api(`/reports/summary?period=${period}`),
        api(`/transactions?${qs}`),
        api("/categories"),
        api("/budgets"),
        api("/recurring"),
        api("/notifications"),
      ]);

      setUser(meRes);
      setSummary(repRes);
      setTxnsData(txnRes);
      setCategories(catRes.items || []);
      setBudgets(budRes.items || []);
      setRecurringRules(recRes.items || []);
      setNotifications(notifRes.items || []);
    } catch (err) {
      if (err.message.includes("Invalid") || err.message.includes("401")) {
        localStorage.removeItem("t");
        setToken("");
      } else {
        setErrorBanner(err.message);
      }
    }
  }, [api, token, period, txnPage, txnFilters]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function handleLogin(newToken, newUser) {
    localStorage.setItem("t", newToken);
    setToken(newToken);
    setUser(newUser);
  }

  function handleLogout() {
    localStorage.removeItem("t");
    setToken("");
    setUser(null);
  }

  if (!token) {
    return <AuthView onLogin={handleLogin} />;
  }

  const baseCurrency = user?.currency || summary?.currency || "INR";
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 text-base">Smart Expense</span>
              <span className="hidden sm:inline text-xs text-slate-400 ml-2">Personal & SMB Finance</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!online && (
              <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
                <WifiOff className="w-3.5 h-3.5" /> Offline
              </span>
            )}

            <select
              aria-label="Base Currency"
              className="border border-slate-200 rounded-lg px-2 py-1 text-xs font-medium bg-slate-50 text-slate-700"
              value={baseCurrency}
              onChange={async (e) => {
                await api("/auth/me", {
                  method: "PATCH",
                  body: JSON.stringify({ currency: e.target.value }),
                });
                loadAll();
              }}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>Base: {c}</option>
              ))}
            </select>

            <button
              onClick={() => setTab("budgets")}
              className="relative p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center font-bold">
                  {unreadCount}
                </span>
              )}
            </button>

            <span className="hidden md:inline text-xs text-slate-500">{user?.name || user?.email}</span>

            <button onClick={handleLogout} className="btn-secondary text-xs py-1.5 px-2.5">
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto pb-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {errorBanner && (
          <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-2.5 rounded-xl">
            {errorBanner}
          </div>
        )}

        {tab === "dashboard" && (
          <DashboardView
            summary={summary}
            transactions={txnsData.items || []}
            categories={categories}
            budgets={budgets}
            baseCurrency={baseCurrency}
            period={period}
            onPeriodChange={setPeriod}
            onAddTransaction={async (payload) => {
              await api("/transactions", { method: "POST", body: JSON.stringify(payload) });
              await loadAll();
            }}
          />
        )}

        {tab === "transactions" && (
          <TransactionsView
            transactions={txnsData.items || []}
            total={txnsData.total || 0}
            page={txnsData.page || 1}
            totalPages={txnsData.totalPages || 1}
            categories={categories}
            baseCurrency={baseCurrency}
            filters={txnFilters}
            onFiltersChange={(next) => {
              setTxnPage(1);
              setTxnFilters(next);
            }}
            onPageChange={setTxnPage}
            onDeleteTransaction={async (id) => {
              await api(`/transactions/${id}`, { method: "DELETE" });
              await loadAll();
            }}
          />
        )}

        {tab === "budgets" && (
          <BudgetsView
            budgets={budgets}
            categories={categories}
            recurringRules={recurringRules}
            notifications={notifications}
            baseCurrency={baseCurrency}
            onCreateBudget={async (payload) => {
              await api("/budgets", { method: "POST", body: JSON.stringify(payload) });
              await loadAll();
            }}
            onDeleteBudget={async (id) => {
              await api(`/budgets/${id}`, { method: "DELETE" });
              await loadAll();
            }}
            onCreateRecurring={async (payload) => {
              await api("/recurring", { method: "POST", body: JSON.stringify(payload) });
              await loadAll();
            }}
            onToggleRecurring={async (rule) => {
              await api(`/recurring/${rule.id}`, {
                method: "PATCH",
                body: JSON.stringify({ active: !rule.active }),
              });
              await loadAll();
            }}
            onDeleteRecurring={async (id) => {
              await api(`/recurring/${id}`, { method: "DELETE" });
              await loadAll();
            }}
            onMarkAllRead={async () => {
              await api("/notifications/read-all", { method: "POST" });
              await loadAll();
            }}
          />
        )}

        {tab === "import" && (
          <ImportView
            onImportCsv={async (formData) => {
              const res = await api("/import/csv", { method: "POST", body: formData });
              await loadAll();
              return res;
            }}
            onRunOcr={(formData) => api("/import/ocr", { method: "POST", body: formData })}
            onSaveTransaction={async (payload) => {
              await api("/transactions", { method: "POST", body: JSON.stringify(payload) });
              await loadAll();
            }}
          />
        )}

        {tab === "categories" && (
          <CategoriesView
            categories={categories}
            onCreateCategory={async (payload) => {
              await api("/categories", { method: "POST", body: JSON.stringify(payload) });
              await loadAll();
            }}
            onDeleteCategory={async (id) => {
              await api(`/categories/${id}`, { method: "DELETE" });
              await loadAll();
            }}
          />
        )}
      </main>
    </div>
  );
}
