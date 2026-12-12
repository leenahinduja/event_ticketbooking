import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import EventCard from '../components/EventCard.jsx';
import EventFilters from '../components/EventFilters.jsx';

const EMPTY_FILTERS = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

function normalizeDateTimeParam(value) {
  if (!value) return '';
  return value.length === 16 ? `${value}:00` : value;
}

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadEvents = useCallback(async (activeFilters = EMPTY_FILTERS) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (activeFilters.name.trim()) params.set('name', activeFilters.name.trim());
      if (activeFilters.venue.trim()) params.set('venue', activeFilters.venue.trim());
      if (activeFilters.category) params.set('category', activeFilters.category);
      if (activeFilters.from) params.set('from', normalizeDateTimeParam(activeFilters.from));
      if (activeFilters.to) params.set('to', normalizeDateTimeParam(activeFilters.to));
      if (activeFilters.minPrice !== '') params.set('minPrice', activeFilters.minPrice);
      if (activeFilters.maxPrice !== '') params.set('maxPrice', activeFilters.maxPrice);

      const query = params.toString();
      const path = query ? `/api/events/search?${query}` : '/api/events';
      const data = await apiRequest(path);
      setEvents(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load events');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(EMPTY_FILTERS);
  }, [loadEvents]);

  function handleSearch(e) {
    e.preventDefault();
    setSuccess('');
    loadEvents(filters);
  }

  function handleReset() {
    setFilters(EMPTY_FILTERS);
    setSuccess('');
    loadEvents(EMPTY_FILTERS);
  }

  async function handleBook(event, tickets) {
    setError('');
    setSuccess('');
    if (!Number.isInteger(tickets) || tickets < 1) {
      setError('Tickets must be a whole number of at least 1.');
      return;
    }

    setBookingId(event.id);
    try {
      const booking = await apiRequest(`/api/events/${event.id}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      });
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, seatsAvailable: Math.max(0, item.seatsAvailable - tickets) }
            : item
        )
      );
      setSuccess(
        `Booked ${booking.tickets} ticket(s) for ${event.name}! Total: ₹${Number(booking.totalPrice).toFixed(2)}`
      );
    } catch (err) {
      setError(err.message || 'Could not complete booking');
    } finally {
      setBookingId(null);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Upcoming Events</h1>
        <p className="text-sm text-slate-400">
          Browse live shows, filter by venue, category, date, or price, and reserve seats instantly.
        </p>
      </div>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onSubmit={handleSearch}
        onReset={handleReset}
        loading={loading}
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          {success}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
          Loading events...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
          No upcoming events match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleBook} bookingId={bookingId} />
          ))}
        </div>
      )}
    </section>
  );
}
