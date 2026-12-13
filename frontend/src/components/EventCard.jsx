import { useEffect, useState } from 'react';
import { Calendar, MapPin, Tag, Users } from 'lucide-react';
import {
  FALLBACK_EVENT_IMAGE,
  formatDateTime,
  formatPrice,
  getCategoryImage,
  getDateBadgeParts,
} from '../utils/format.js';

export default function EventCard({ event, onBook, bookingId, initialTickets = 1, budgetSummary = null }) {
  const [tickets, setTickets] = useState(String(initialTickets));
  const [imgSrc, setImgSrc] = useState(() => getCategoryImage(event.category));

  useEffect(() => {
    setTickets(String(initialTickets));
  }, [initialTickets]);

  useEffect(() => {
    setImgSrc(getCategoryImage(event.category));
  }, [event.category]);

  const isStarted = new Date(event.eventDateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const isUnavailable = isStarted || isSoldOut;
  const isBookingThis = bookingId === event.id;

  const formattedDate = formatDateTime(event.eventDateTime);
  const dateBadge = getDateBadgeParts(event.eventDateTime);

  function handleSubmit(e) {
    e.preventDefault();
    const parsed = Number(tickets);
    onBook(event, parsed);
  }

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-lg shadow-black/30 transition hover:-translate-y-0.5 hover:border-indigo-500/40">
      <div>
        <div className="relative h-44 w-full overflow-hidden bg-slate-950">
          <img
            src={imgSrc}
            alt={event.name}
            onError={() => setImgSrc(FALLBACK_EVENT_IMAGE)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/80 px-2.5 py-1 text-xs font-semibold capitalize text-indigo-200 backdrop-blur">
            <Tag className="h-3 w-3" />
            {event.category}
          </span>

          <div
            data-testid="date-badge"
            className="absolute top-3 right-3 flex min-w-[3.1rem] flex-col items-center rounded-xl border border-white/15 bg-slate-950/85 px-2.5 py-1.5 text-center backdrop-blur"
          >
            <span className="text-[10px] font-bold tracking-wider text-indigo-300">{dateBadge.month}</span>
            <span className="text-base font-extrabold leading-tight text-white">{dateBadge.day}</span>
          </div>

          <span className="absolute bottom-2.5 left-3 rounded bg-slate-950/75 px-2 py-0.5 text-[11px] font-mono text-slate-300">
            {event.eventCode}
          </span>
        </div>

        <div className="p-5 pb-0">
          <h2 className="text-lg font-bold text-white">{event.name}</h2>

          <div className="mt-3 space-y-1.5 text-sm text-slate-300">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <span>{event.venue}</span>
            </p>
            <p className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <span>{formattedDate}</span>
            </p>
            <p className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-400 shrink-0" />
              <span>
                {isSoldOut ? (
                  <span className="font-semibold text-rose-400">Sold Out</span>
                ) : (
                  <span className="font-medium text-emerald-400">{event.seatsAvailable} seats left</span>
                )}
              </span>
              {isStarted && (
                <span className="ml-auto rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                  Started
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 pt-4">
        <div className="border-t border-slate-800 pt-4">
          {budgetSummary && (
            <div className="mb-3 space-y-0.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs">
              <p className="flex justify-between text-slate-200">
                Total cost <strong className="text-white">{formatPrice(budgetSummary.totalCost)}</strong>
              </p>
              <p className="flex justify-between text-emerald-300">
                Money left <strong>{formatPrice(budgetSummary.moneyLeft)}</strong>
              </p>
            </div>
          )}

          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-xs uppercase tracking-wider text-slate-400">Ticket Price</span>
            <span className="text-xl font-bold text-white">{formatPrice(event.ticketPrice)}</span>
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <div className="w-24">
              <label htmlFor={`tickets-${event.id}`} className="mb-1 block text-xs text-slate-400">
                Tickets
              </label>
              <input
                id={`tickets-${event.id}`}
                type="number"
                min="1"
                step="1"
                value={tickets}
                disabled={isUnavailable || isBookingThis}
                onChange={(e) => setTickets(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={isUnavailable || isBookingThis}
              className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isBookingThis ? 'Booking...' : 'Book'}
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}
