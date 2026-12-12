import { useState } from 'react';
import { Calendar, MapPin, Tag, Users } from 'lucide-react';

export default function EventCard({ event, onBook, bookingId }) {
  const [tickets, setTickets] = useState('1');

  const isStarted = new Date(event.eventDateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const isUnavailable = isStarted || isSoldOut;
  const isBookingThis = bookingId === event.id;

  const formattedDate = new Date(event.eventDateTime).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  function handleSubmit(e) {
    e.preventDefault();
    const parsed = Number(tickets);
    onBook(event, parsed);
  }

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/25 transition hover:border-slate-700">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold capitalize text-indigo-300 border border-indigo-500/30">
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-400">{event.eventCode}</span>
        </div>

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
                <span className="text-emerald-400 font-medium">{event.seatsAvailable} seats left</span>
              )}
            </span>
            {isStarted && (
              <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300 border border-amber-500/30">
                Started
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-800 pt-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-xs uppercase tracking-wider text-slate-400">Ticket Price</span>
          <span className="text-xl font-bold text-white">₹{Number(event.ticketPrice).toFixed(2)}</span>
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
    </article>
  );
}
