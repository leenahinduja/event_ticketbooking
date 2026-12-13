import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client.js';
import BudgetFinder from '../components/BudgetFinder.jsx';
import EventCard from '../components/EventCard.jsx';
import EventFilters from '../components/EventFilters.jsx';
import { AlertBanner, StatePanel } from '../components/Feedback.jsx';
import { formatPrice, toIsoDateTime } from '../utils/format.js';

const EMPTY_FILTERS = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

const EMPTY_BUDGET = { budget: '', people: '' };

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [budgetInput, setBudgetInput] = useState(EMPTY_BUDGET);
  const [activeBudget, setActiveBudget] = useState(null);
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
      if (activeFilters.from) params.set('from', toIsoDateTime(activeFilters.from));
      if (activeFilters.to) params.set('to', toIsoDateTime(activeFilters.to));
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
    setActiveBudget(null);
    loadEvents(filters);
  }

  function handleReset() {
    setFilters(EMPTY_FILTERS);
    setActiveBudget(null);
    setSuccess('');
    loadEvents(EMPTY_FILTERS);
  }

  async function handleBudgetSearch(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const rawBudget = budgetInput.budget.trim();
    const parsedBudget = Number(rawBudget);
    if (!rawBudget || !Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      setError('Total budget must be greater than 0.');
      return;
    }

    const rawPeople = budgetInput.people.trim();
    const parsedPeople = Number(rawPeople);
    if (!/^\d+$/.test(rawPeople) || parsedPeople < 1) {
      setError('Number of people must be a whole number of at least 1.');
      return;
    }

    await loadEvents(EMPTY_FILTERS);
    setActiveBudget({ budget: parsedBudget, people: parsedPeople });
  }

  function handleBudgetClear() {
    setBudgetInput(EMPTY_BUDGET);
    setActiveBudget(null);
    setError('');
    setSuccess('');
    loadEvents(filters);
  }

  const displayedEvents = useMemo(() => {
    if (!activeBudget) return events;
    const now = new Date();
    return events
      .filter(
        (ev) =>
          new Date(ev.eventDateTime) > now &&
          ev.seatsAvailable >= activeBudget.people &&
          Number(ev.ticketPrice) * activeBudget.people <= activeBudget.budget
      )
      .sort((a, b) => Number(a.ticketPrice) - Number(b.ticketPrice));
  }, [events, activeBudget]);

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
        `Booked ${booking.tickets} ticket(s) for ${event.name}! Total: ${formatPrice(booking.totalPrice)}`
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

      <BudgetFinder
        values={budgetInput}
        onChange={setBudgetInput}
        onSubmit={handleBudgetSearch}
        onClear={handleBudgetClear}
        loading={loading}
      />

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      {loading ? (
        <StatePanel message="Loading events..." />
      ) : displayedEvents.length === 0 ? (
        <StatePanel
          message={
            activeBudget
              ? 'No upcoming events fit your budget and group size.'
              : 'No upcoming events match your search.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {displayedEvents.map((event) => {
            const totalCost = activeBudget ? Number(event.ticketPrice) * activeBudget.people : null;
            const budgetSummary = activeBudget
              ? { totalCost, moneyLeft: activeBudget.budget - totalCost }
              : null;
            return (
              <EventCard
                key={event.id}
                event={event}
                onBook={handleBook}
                bookingId={bookingId}
                initialTickets={activeBudget ? activeBudget.people : 1}
                budgetSummary={budgetSummary}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
