import { PlusCircle, X } from 'lucide-react';
import { EVENT_CATEGORIES } from '../utils/format.js';

export default function EventFormModal({
  open,
  editingId,
  form,
  submitting,
  onChange,
  onSubmit,
  onClose,
}) {
  if (!open) return null;

  function updateField(field, value) {
    onChange({ ...form, [field]: value });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-modal-title"
        className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl shadow-black/60"
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 id="event-modal-title" className="text-lg font-bold text-white">
            {editingId !== null ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-code" className="mb-1 block text-xs font-medium text-slate-300">
                Event Code
              </label>
              <input
                id="admin-code"
                type="text"
                required
                value={form.eventCode}
                onChange={(e) => updateField('eventCode', e.target.value)}
                placeholder="EVT-101"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-name" className="mb-1 block text-xs font-medium text-slate-300">
                Event Name
              </label>
              <input
                id="admin-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Rock Night"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-venue" className="mb-1 block text-xs font-medium text-slate-300">
                Venue
              </label>
              <input
                id="admin-venue"
                type="text"
                required
                value={form.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="Mumbai Arena"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-category" className="mb-1 block text-xs font-medium text-slate-300">
                Category
              </label>
              <select
                id="admin-category"
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="admin-datetime" className="mb-1 block text-xs font-medium text-slate-300">
                Date &amp; Time
              </label>
              <input
                id="admin-datetime"
                type="datetime-local"
                required
                value={form.eventDateTime}
                onChange={(e) => updateField('eventDateTime', e.target.value)}
                className="scheme-dark w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-price" className="mb-1 block text-xs font-medium text-slate-300">
                Ticket Price
              </label>
              <input
                id="admin-price"
                type="number"
                required
                min="0"
                step="0.01"
                value={form.ticketPrice}
                onChange={(e) => updateField('ticketPrice', e.target.value)}
                placeholder="999.00"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="admin-seats" className="mb-1 block text-xs font-medium text-slate-300">
                Seats Available
              </label>
              <input
                id="admin-seats"
                type="number"
                required
                min="0"
                step="1"
                value={form.seatsAvailable}
                onChange={(e) => updateField('seatsAvailable', e.target.value)}
                placeholder="100"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              {editingId !== null && (
                <p className="mt-1.5 text-xs text-slate-400">
                  Note: If bookings already exist for this event, keep Seats Available unchanged and use Add Seats to increase capacity.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Save Changes'
                    : 'Create Event'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
