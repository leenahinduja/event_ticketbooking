import { Calendar, MapPin, Ticket, X } from 'lucide-react';
import { formatDateTime, formatPrice } from '../utils/format.js';

export default function BookingConfirmModal({
  bookingDraft,
  submitting,
  onConfirm,
  onCancel,
}) {
  if (!bookingDraft) return null;

  const { event, tickets } = bookingDraft;
  const totalPrice = Number(event.ticketPrice) * tickets;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-booking-title"
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl shadow-black/60"
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-indigo-400" />
            <h2 id="confirm-booking-title" className="text-lg font-bold text-white">
              Confirm Your Booking
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div>
            <p className="text-xs font-mono text-indigo-300">{event.eventCode}</p>
            <p className="text-lg font-bold text-white">{event.name}</p>
          </div>

          <div className="space-y-1 text-slate-300">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <span>{event.venue}</span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <span>{formatDateTime(event.eventDateTime)}</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-2">
            <div className="flex justify-between text-slate-300">
              <span>Tickets</span>
              <span>
                {tickets} × {formatPrice(event.ticketPrice)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-800 pt-2 text-base font-bold text-white">
              <span>Total Price</span>
              <span className="text-indigo-300">{formatPrice(totalPrice)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
          >
            {submitting ? 'Confirming...' : 'Confirm Booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
