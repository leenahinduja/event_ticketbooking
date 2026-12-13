import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Flame, MapPin, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import BookingConfirmModal from '../components/BookingConfirmModal.jsx';
import BudgetFinder from '../components/BudgetFinder.jsx';
import EventCard from '../components/EventCard.jsx';
import EventFilters from '../components/EventFilters.jsx';
import { AlertBanner, StatePanel } from '../components/Feedback.jsx';
import { EVENT_CATEGORIES, formatDateTime, formatPrice, toIsoDateTime } from '../utils/format.js';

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
  const [hasActiveSearch, setHasActiveSearch] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [collectionTab, setCollectionTab] = useState('all');
  const [budgetInput, setBudgetInput] = useState(EMPTY_BUDGET);
  const [activeBudget, setActiveBudget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookingId, setBookingId] = useState(null);
  const [pendingBooking, setPendingBooking] = useState(null);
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
      setHasActiveSearch(Boolean(query));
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
    setSelectedCategory('');
    setCollectionTab('all');
    loadEvents(filters);
  }

  function handleReset() {
    setFilters(EMPTY_FILTERS);
    setActiveBudget(null);
    setSelectedCategory('');
    setCollectionTab('all');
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

    setSelectedCategory('');
    setCollectionTab('all');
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

  function handleRequestBook(event, tickets) {
    setError('');
    setSuccess('');
    if (!Number.isInteger(tickets) || tickets < 1) {
      setError('Tickets must be a whole number of at least 1.');
      return;
    }
    setPendingBooking({ event, tickets });
  }

  async function handleConfirmBooking() {
    if (!pendingBooking) return;
    const { event, tickets } = pendingBooking;
    setError('');
    setSuccess('');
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
      setPendingBooking(null);
    } catch (err) {
      setError(err.message || 'Could not complete booking');
      setPendingBooking(null);
    } finally {
      setBookingId(null);
    }
  }

  const nextUpcomingEvent = useMemo(() => {
    const now = new Date();
    const future = events
      .filter((ev) => new Date(ev.eventDateTime) > now && ev.seatsAvailable > 0)
      .sort((a, b) => new Date(a.eventDateTime) - new Date(b.eventDateTime));
    return future[0] || null;
  }, [events]);

  const displayedEvents = useMemo(() => {
    const now = new Date();
    if (activeBudget) {
      return events
        .filter(
          (ev) =>
            new Date(ev.eventDateTime) > now &&
            ev.seatsAvailable >= activeBudget.people &&
            Number(ev.ticketPrice) * activeBudget.people <= activeBudget.budget
        )
        .sort((a, b) => Number(a.ticketPrice) - Number(b.ticketPrice));
    }

    let list = events;
    if (selectedCategory) {
      list = list.filter((ev) => ev.category?.toLowerCase() === selectedCategory);
    }
    if (collectionTab === 'just-added') {
      return [...list]
        .filter((ev) => new Date(ev.eventDateTime) > now)
        .sort((a, b) => b.id - a.id);
    }
    if (collectionTab === 'selling-fast') {
      return list.filter(
        (ev) => new Date(ev.eventDateTime) > now && ev.seatsAvailable > 0 && ev.seatsAvailable <= 10
      );
    }
    return list;
  }, [events, activeBudget, selectedCategory, collectionTab]);

  const showHomeDiscovery = !loading && !activeBudget && !hasActiveSearch && events.length > 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Upcoming Events</h1>
        <p className="text-sm text-slate-400">
          Discover live concerts, conferences, sports, and theatre near you.
        </p>
      </div>

      {showHomeDiscovery && nextUpcomingEvent && (
        <div
          data-testid="hero-next-event"
          className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/90 via-slate-900 to-violet-950/70 p-6 shadow-xl shadow-indigo-950/30"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-300 border border-indigo-500/30">
                <Sparkles className="h-3.5 w-3.5" />
                Next Upcoming Event
              </span>
              <p className="text-2xl font-extrabold tracking-tight text-white">
                Up Next: {nextUpcomingEvent.name}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-indigo-300" />
                  {nextUpcomingEvent.venue}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-indigo-300" />
                  {formatDateTime(nextUpcomingEvent.eventDateTime)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-5 rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3">
              <div>
                <p className="text-xs text-slate-400">From</p>
                <p className="text-xl font-bold text-white">{formatPrice(nextUpcomingEvent.ticketPrice)}</p>
              </div>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <p className="text-xs text-slate-400">Availability</p>
                <p className="text-sm font-semibold text-emerald-400">
                  {nextUpcomingEvent.seatsAvailable} seats left
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <EventFilters
            filters={filters}
            onChange={setFilters}
            onSubmit={handleSearch}
            onReset={handleReset}
            loading={loading}
          />
        </div>
        <div className="xl:col-span-5">
          <BudgetFinder
            values={budgetInput}
            onChange={setBudgetInput}
            onSubmit={handleBudgetSearch}
            onClear={handleBudgetClear}
            loading={loading}
          />
        </div>
      </div>

      {showHomeDiscovery && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter chips">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition border ${
                selectedCategory === ''
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              All
            </button>
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition border ${
                  selectedCategory === cat
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/90 p-1">
            <button
              type="button"
              onClick={() => setCollectionTab('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                collectionTab === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              All events
            </button>
            <button
              type="button"
              onClick={() => setCollectionTab('just-added')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                collectionTab === 'just-added' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Just added
            </button>
            <button
              type="button"
              onClick={() => setCollectionTab('selling-fast')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                collectionTab === 'selling-fast'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Selling fast
            </button>
          </div>
        </div>
      )}

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      {loading ? (
        <StatePanel message="Loading events..." />
      ) : displayedEvents.length === 0 ? (
        <StatePanel
          message={
            activeBudget
              ? 'No upcoming events fit your budget and group size.'
              : hasActiveSearch || selectedCategory || collectionTab !== 'all'
                ? 'No upcoming events match your search.'
                : 'No upcoming events yet'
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
                onBook={handleRequestBook}
                bookingId={bookingId}
                initialTickets={activeBudget ? activeBudget.people : 1}
                budgetSummary={budgetSummary}
              />
            );
          })}
        </div>
      )}

      <BookingConfirmModal
        bookingDraft={pendingBooking}
        submitting={bookingId !== null}
        onConfirm={handleConfirmBooking}
        onCancel={() => setPendingBooking(null)}
      />
    </section>
  );
}
