import React, { useState } from "react";
import { Upload, FileSpreadsheet, ScanLine, CheckCircle2 } from "lucide-react";
import { Card } from "@smart-expense/ui";

export function ImportView({ onImportCsv, onRunOcr, onSaveTransaction }) {
  const [csvFile, setCsvFile] = useState(null);
  const [mapping, setMapping] = useState({
    dateCol: "date",
    descCol: "description",
    amountCol: "amount",
    currencyCol: "currency",
    typeCol: "type",
  });
  const [csvResult, setCsvResult] = useState(null);
  const [csvLoading, setCsvLoading] = useState(false);

  const [imageFile, setImageFile] = useState(null);
  const [ocrResult, setOcrResult] = useState(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrSaved, setOcrSaved] = useState(false);
  const [error, setError] = useState("");

  async function handleCsvSubmit(e) {
    e.preventDefault();
    if (!csvFile) return;
    setError("");
    setCsvLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", csvFile);
      Object.entries(mapping).forEach(([k, v]) => {
        if (v.trim()) formData.append(k, v.trim());
      });
      const res = await onImportCsv(formData);
      setCsvResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setCsvLoading(false);
    }
  }

  async function handleOcrSubmit(e) {
    e.preventDefault();
    if (!imageFile) return;
    setError("");
    setOcrSaved(false);
    setOcrLoading(true);
    try {
      const formData = new FormData();
      formData.append("image", imageFile);
      const res = await onRunOcr(formData);
      setOcrResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setOcrLoading(false);
    }
  }

  async function saveOcrTransaction() {
    if (!ocrResult?.parsed) return;
    await onSaveTransaction({ ...ocrResult.parsed, source: "ocr" });
    setOcrSaved(true);
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card
          title="Bank Statement CSV Import"
          subtitle="Map CSV columns & auto-categorize imported rows"
        >
          <form onSubmit={handleCsvSubmit} className="space-y-4">
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center bg-slate-50/50">
              <FileSpreadsheet className="w-8 h-8 text-indigo-600 mx-auto mb-2" />
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600"
              />
              <p className="text-[11px] text-slate-400 mt-2">
                Example headers: date, description, amount, currency, type (debit/credit)
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Date Column</label>
                <input
                  className="input text-xs"
                  value={mapping.dateCol}
                  onChange={(e) => setMapping({ ...mapping, dateCol: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Description Column</label>
                <input
                  className="input text-xs"
                  value={mapping.descCol}
                  onChange={(e) => setMapping({ ...mapping, descCol: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Amount Column</label>
                <input
                  className="input text-xs"
                  value={mapping.amountCol}
                  onChange={(e) => setMapping({ ...mapping, amountCol: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Currency Column</label>
                <input
                  className="input text-xs"
                  value={mapping.currencyCol}
                  onChange={(e) => setMapping({ ...mapping, currencyCol: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Type Column</label>
                <input
                  className="input text-xs"
                  value={mapping.typeCol}
                  onChange={(e) => setMapping({ ...mapping, typeCol: e.target.value })}
                />
              </div>
            </div>

            <button type="submit" disabled={!csvFile || csvLoading} className="btn w-full">
              <Upload className="w-4 h-4" />
              {csvLoading ? "Importing CSV..." : "Import CSV Transactions"}
            </button>

            {csvResult && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3">
                Imported <strong>{csvResult.imported}</strong> of {csvResult.totalRows} rows
                {csvResult.skipped > 0 ? ` (${csvResult.skipped} skipped)` : ""}.
              </div>
            )}
          </form>
        </Card>

        <Card
          title="Receipt OCR Scanner (Stub)"
          subtitle="Upload a receipt image to extract line items & save"
        >
          <form onSubmit={handleOcrSubmit} className="space-y-4">
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center bg-slate-50/50">
              <ScanLine className="w-8 h-8 text-indigo-600 mx-auto mb-2" />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600"
              />
              <p className="text-[11px] text-slate-400 mt-2">
                Tip: Try filenames containing &quot;uber&quot;, &quot;grocery&quot;, or &quot;cafe&quot; to test OCR extraction.
              </p>
            </div>

            <button type="submit" disabled={!imageFile || ocrLoading} className="btn w-full">
              <ScanLine className="w-4 h-4" />
              {ocrLoading ? "Scanning Receipt..." : "Extract Receipt Lines"}
            </button>
          </form>

          {ocrResult && (
            <div className="mt-4 border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
              <p className="text-xs font-semibold text-slate-700">Extracted Lines ({ocrResult.filename})</p>
              <ul className="text-xs font-mono text-slate-600 space-y-1 bg-white p-3 rounded-lg border border-slate-200">
                {ocrResult.lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-600">
                  Parsed: <strong>{ocrResult.parsed.description}</strong> ({ocrResult.parsed.amount} {ocrResult.parsed.currency})
                </span>
                {ocrSaved ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <CheckCircle2 className="w-4 h-4" /> Saved
                  </span>
                ) : (
                  <button type="button" onClick={saveOcrTransaction} className="btn text-xs py-1.5 px-3">
                    Save Transaction
                  </button>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
