import { Search, RotateCcw } from 'lucide-react';

const CATEGORIES = ['', 'concert', 'conference', 'theatre', 'sports', 'comedy', 'festival'];

export default function EventFilters({ filters, onChange, onSubmit, onReset, loading }) {
  function updateField(field, value) {
    onChange({ ...filters, [field]: value });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 shadow-lg shadow-black/20"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="mb-1 block text-xs font-medium text-slate-300">
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            value={filters.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="Search by title..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-slate-300">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue}
            onChange={(e) => updateField('venue', e.target.value)}
            placeholder="City or arena..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-slate-300">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={(e) => updateField('category', e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            {CATEGORIES.filter(Boolean).map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-slate-300">
              Min Price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice}
              onChange={(e) => updateField('minPrice', e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-slate-300">
              Max Price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              placeholder="5000"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-from" className="mb-1 block text-xs font-medium text-slate-300">
            From Date
          </label>
          <input
            id="filter-from"
            type="datetime-local"
            value={filters.from}
            onChange={(e) => updateField('from', e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="filter-to" className="mb-1 block text-xs font-medium text-slate-300">
            To Date
          </label>
          <input
            id="filter-to"
            type="datetime-local"
            value={filters.to}
            onChange={(e) => updateField('to', e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </form>
  );
}
