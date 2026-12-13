import { RotateCcw, Wallet } from 'lucide-react';

export default function BudgetFinder({ values, onChange, onSubmit, onClear, loading }) {
  function updateField(field, value) {
    onChange({ ...values, [field]: value });
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="rounded-2xl border border-indigo-500/25 bg-slate-900/70 p-4 sm:p-5 shadow-lg shadow-black/20"
    >
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-indigo-300">
        <Wallet className="h-4 w-4 shrink-0" />
        <span>Budget Finder</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <label
            htmlFor="budget-total"
            className="mb-1 block whitespace-nowrap text-xs font-medium text-slate-300"
          >
            Total Budget (₹)
          </label>
          <input
            id="budget-total"
            type="text"
            inputMode="decimal"
            value={values.budget}
            onChange={(e) => updateField('budget', e.target.value)}
            placeholder="e.g. 2000"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="min-w-0">
          <label
            htmlFor="budget-people"
            className="mb-1 block whitespace-nowrap text-xs font-medium text-slate-300"
          >
            Number of People
          </label>
          <input
            id="budget-people"
            type="text"
            inputMode="numeric"
            value={values.people}
            onChange={(e) => updateField('people', e.target.value)}
            placeholder="e.g. 3"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 sm:flex-nowrap lg:col-span-1">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 sm:flex-initial"
          >
            <Wallet className="h-4 w-4 shrink-0" />
            <span>Find Within Budget</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>Clear Budget</span>
          </button>
        </div>
      </div>
    </form>
  );
}
