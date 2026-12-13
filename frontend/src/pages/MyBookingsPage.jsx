import { useEffect, useState } from 'react';
import { Calendar, Check, Clock, Hourglass, MapPin, Share2, Ticket, XCircle } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { AlertBanner, StatePanel } from '../components/Feedback.jsx';
import { formatCountdown, formatDateTime, formatPrice } from '../utils/format.js';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest('/api/bookings/me')
      .then((data) => {
        if (active) setBookings(data || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load bookings');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCancel(booking) {
    setError('');
    setSuccess('');
    setCancellingId(booking.id);
    try {
      const updated = await apiRequest(`/api/bookings/${booking.id}/cancel`, {
        method: 'POST',
      });
      setBookings((prev) => prev.map((item) => (item.id === booking.id ? updated : item)));
      setSuccess(
        `Booking cancelled for ${booking.eventName}. ${booking.tickets} ticket(s) returned to available seats.`
      );
    } catch (err) {
      setError(err.message || 'Could not cancel booking');
    } finally {
      setCancellingId(null);
    }
  }

  async function handleInvite(booking) {
    setError('');
    setCopiedId(null);
    const inviteMessage = `Join me at ${booking.eventName} at ${booking.venue} on ${formatDateTime(
      booking.eventDateTime
    )}!`;

    if (!navigator?.clipboard?.writeText) {
      setError('Could not copy invite message: clipboard is unavailable.');
      return;
    }

    try {
      await navigator.clipboard.writeText(inviteMessage);
      setCopiedId(booking.id);
    } catch {
      setError('Could not copy invite message to clipboard.');
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">My Bookings</h1>
        <p className="text-sm text-slate-400">
          View your confirmed and cancelled tickets. Confirmed bookings can be cancelled before the event starts.
        </p>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      {loading ? (
        <StatePanel message="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <StatePanel message="No bookings yet. Browse upcoming events to book your first ticket!" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === 'CONFIRMED';
            const countdown = isConfirmed ? formatCountdown(booking.eventDateTime, now) : null;
            const canCancel = isConfirmed && countdown !== null;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/25"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-400">{booking.eventCode}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        isConfirmed
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-700/40 text-slate-300 border-slate-600/50'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-white">{booking.eventName}</h2>

                  {countdown && (
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-300 border border-indigo-500/30">
                      <Hourglass className="h-3.5 w-3.5" />
                      <span>{countdown}</span>
                    </p>
                  )}

                  <div className="mt-3 space-y-1.5 text-sm text-slate-300">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>{booking.venue}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>Event: {formatDateTime(booking.eventDateTime)}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>Booked: {formatDateTime(booking.bookedAt)}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>
                        {booking.tickets} ticket(s) —{' '}
                        <strong className="text-white">{formatPrice(booking.totalPrice)}</strong>
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-800 pt-4 flex flex-wrap items-center justify-between gap-2">
                  {canCancel ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleInvite(booking)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
                      >
                        {copiedId === booking.id ? (
                          <>
                            <Check className="h-4 w-4 text-emerald-300" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="h-4 w-4" />
                            <span>Invite Friends</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>{cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}</span>
                      </button>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">
                      {isConfirmed
                        ? 'Event has already started — cancellation closed.'
                        : 'This booking has been cancelled.'}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
