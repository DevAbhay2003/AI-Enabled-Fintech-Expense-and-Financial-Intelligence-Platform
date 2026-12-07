import React, { useState } from "react";
import { Trash2, Search } from "lucide-react";
import { Card, Badge, EmptyState, formatMoney } from "@smart-expense/ui";

export function TransactionsView({
  transactions,
  total,
  page,
  totalPages,
  categories,
  baseCurrency,
  filters,
  onFiltersChange,
  onPageChange,
  onDeleteTransaction,
}) {
  const [searchInput, setSearchInput] = useState(filters.search || "");

  function applySearch(e) {
    e.preventDefault();
    onFiltersChange({ ...filters, search: searchInput });
  }

  return (
    <Card
      title="Transactions Ledger"
      subtitle={`${total} matching transactions`}
      action={
        <form onSubmit={applySearch} className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              className="input pl-8 w-48"
              placeholder="Search description..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <select
            className="input w-40"
            value={filters.categoryId || ""}
            onChange={(e) => onFiltersChange({ ...filters, categoryId: e.target.value })}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            className="input w-32"
            value={filters.source || ""}
            onChange={(e) => onFiltersChange({ ...filters, source: e.target.value })}
          >
            <option value="">All Sources</option>
            <option value="manual">Manual</option>
            <option value="csv">CSV</option>
            <option value="ocr">OCR</option>
            <option value="recurring">Recurring</option>
          </select>
          <button type="submit" className="btn-secondary">Filter</button>
        </form>
      }
    >
      {transactions.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="Try clearing filters or adding a new transaction."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 text-slate-500 whitespace-nowrap">
                      {new Date(t.date).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-slate-800">{t.description || "-"}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={t.category ? "indigo" : "slate"}>
                        {t.category?.name || "Uncategorized"}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="slate">{t.source}</Badge>
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-semibold whitespace-nowrap ${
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
                    <td className="py-2.5 text-right">
                      <button
                        onClick={() => onDeleteTransaction(t.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                        title="Delete transaction"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button
                className="btn-secondary py-1 px-2.5 text-xs"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                Previous
              </button>
              <button
                className="btn-secondary py-1 px-2.5 text-xs"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
