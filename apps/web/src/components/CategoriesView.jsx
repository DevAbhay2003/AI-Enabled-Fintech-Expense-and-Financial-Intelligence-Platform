import React, { useState } from "react";
import { Trash2, Tag } from "lucide-react";
import { Card, Badge } from "@smart-expense/ui";

export function CategoriesView({ categories, onCreateCategory, onDeleteCategory }) {
  const [name, setName] = useState("");
  const [type, setType] = useState("EXPENSE");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      await onCreateCategory({ name, type });
      setName("");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <Card title="New Category" subtitle="Used by auto-categorization and budgets">
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            className="input"
            placeholder="Category name (e.g. Travel, SaaS)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <button type="submit" className="btn w-full">
            <Tag className="w-4 h-4" /> Add Category
          </button>
        </form>
      </Card>

      <Card title="Your Categories" subtitle={`${categories.length} configured`} className="lg:col-span-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between border border-slate-200 rounded-xl px-4 py-3 bg-white"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-medium text-sm text-slate-800">{c.name}</span>
                <Badge variant={c.type === "INCOME" ? "green" : "indigo"}>{c.type}</Badge>
              </div>
              <button
                onClick={() => onDeleteCategory(c.id)}
                className="text-slate-400 hover:text-rose-600 p-1"
                title="Delete category"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
