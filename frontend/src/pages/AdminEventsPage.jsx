import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Flame, Pencil, Plus, PlusCircle, Ticket, Trash2, Users } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import EventFormModal from '../components/EventFormModal.jsx';
import { AlertBanner, StatePanel } from '../components/Feedback.jsx';
import { formatDateTime, formatPrice, toIsoDateTime } from '../utils/format.js';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  eventDateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

function toDateTimeInput(value) {
  if (!value) return '';
  return value.slice(0, 16);
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [seatInputs, setSeatInputs] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/events')
      .then((data) => {
        if (active) setEvents(data || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load events');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const now = new Date();
    const upcoming = events.filter((ev) => new Date(ev.eventDateTime) > now);
    const totalSeats = upcoming.reduce((sum, ev) => sum + Number(ev.seatsAvailable || 0), 0);
    const soldOut = upcoming.filter((ev) => ev.seatsAvailable === 0).length;
    const sellingFast = upcoming.filter((ev) => ev.seatsAvailable > 0 && ev.seatsAvailable <= 10).length;
    return {
      upcomingCount: upcoming.length,
      totalSeats,
      soldOut,
      sellingFast,
    };
  }, [events]);

  function openCreateModal() {
    setError('');
    setSuccess('');
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function startEdit(event) {
    setError('');
    setSuccess('');
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      eventDateTime: toDateTimeInput(event.eventDateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const seats = Number(form.seatsAvailable);
    const price = Number(form.ticketPrice);
    if (!Number.isInteger(seats) || seats < 0) {
      setError('Seats available must be a whole number of 0 or more.');
      return;
    }

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      eventDateTime: toIsoDateTime(form.eventDateTime),
      ticketPrice: price,
      seatsAvailable: seats,
    };

    setSubmitting(true);
    try {
      if (editingId !== null) {
        const updated = await apiRequest(`/api/events/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? updated : ev)));
        setSuccess(`Updated event "${updated.name}".`);
        closeModal();
      } else {
        const created = await apiRequest('/api/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setEvents((prev) => [...prev, created]);
        setSuccess(`Created event "${created.name}".`);
        closeModal();
      }
    } catch (err) {
      setError(err.message || 'Could not save event');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddSeats(event) {
    setError('');
    setSuccess('');
    const raw = seatInputs[event.id] ?? '10';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }

    setBusyId(event.id);
    try {
      const updated = await apiRequest(`/api/events/${event.id}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats }),
      });
      setEvents((prev) => prev.map((ev) => (ev.id === event.id ? updated : ev)));
      setSuccess(`Added ${seats} seat(s) to "${event.name}".`);
    } catch (err) {
      setError(err.message || 'Could not add seats');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(event) {
    setError('');
    setSuccess('');
    setBusyId(event.id);
    try {
      await apiRequest(`/api/events/${event.id}`, { method: 'DELETE' });
      setEvents((prev) => prev.filter((ev) => ev.id !== event.id));
      if (editingId === event.id) {
        closeModal();
      }
      setSuccess(`Deleted event "${event.name}".`);
    } catch (err) {
      setError(err.message || 'Could not delete event');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">
            Monitor seat inventory, create upcoming events, update details, and manage capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:from-indigo-500 hover:to-violet-500"
        >
          <PlusCircle className="h-4 w-4" />
          <span>New Event</span>
        </button>
      </div>

      <div data-testid="admin-stats" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div
          data-testid="stat-upcoming"
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg shadow-black/20"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Upcoming Events</span>
            <CalendarDays className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{stats.upcomingCount}</p>
        </div>

        <div
          data-testid="stat-seats"
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg shadow-black/20"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Seats Available</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-300">{stats.totalSeats}</p>
        </div>

        <div
          data-testid="stat-sold-out"
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg shadow-black/20"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Sold Out</span>
            <Ticket className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-300">{stats.soldOut}</p>
        </div>

        <div
          data-testid="stat-selling-fast"
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg shadow-black/20"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Selling Fast</span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-300">{stats.sellingFast}</p>
        </div>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      <EventFormModal
        open={modalOpen}
        editingId={editingId}
        form={form}
        submitting={submitting}
        onChange={setForm}
        onSubmit={handleFormSubmit}
        onClose={closeModal}
      />

      {loading ? (
        <StatePanel message="Loading events..." />
      ) : events.length === 0 ? (
        <StatePanel message="No upcoming events yet." />
      ) : (
        <div
          role="table"
          aria-label="Events management table"
          className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg shadow-black/25"
        >
          <div
            role="row"
            className="hidden border-b border-slate-800 bg-slate-950/70 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400 lg:grid lg:grid-cols-12 lg:gap-4"
          >
            <div role="columnheader" className="lg:col-span-3">Event</div>
            <div role="columnheader" className="lg:col-span-3">Venue &amp; Date</div>
            <div role="columnheader" className="lg:col-span-1">Price</div>
            <div role="columnheader" className="lg:col-span-1">Seats</div>
            <div role="columnheader" className="lg:col-span-2">Add Seats</div>
            <div role="columnheader" className="lg:col-span-2 text-right">Actions</div>
          </div>

          <div className="divide-y divide-slate-800">
            {events.map((event) => {
              const seatVal = seatInputs[event.id] ?? '10';
              const isBusy = busyId === event.id;
              return (
                <article
                  key={event.id}
                  role="row"
                  className="grid grid-cols-1 gap-4 px-5 py-4 transition hover:bg-slate-800/35 lg:grid-cols-12 lg:items-center"
                >
                  <div role="cell" className="lg:col-span-3 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-indigo-300">{event.eventCode}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs capitalize text-slate-300">
                        {event.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-white">{event.name}</h3>
                  </div>

                  <div role="cell" className="lg:col-span-3 text-sm text-slate-300 space-y-0.5">
                    <p>{event.venue}</p>
                    <p className="text-xs text-slate-400">{formatDateTime(event.eventDateTime)}</p>
                  </div>

                  <div role="cell" className="lg:col-span-1 text-sm font-semibold text-white">
                    {formatPrice(event.ticketPrice)}
                  </div>

                  <div role="cell" className="lg:col-span-1 text-sm">
                    <span
                      className={`font-semibold ${
                        event.seatsAvailable === 0
                          ? 'text-rose-400'
                          : event.seatsAvailable <= 10
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {event.seatsAvailable} seats
                    </span>
                  </div>

                  <div role="cell" className="lg:col-span-2 flex items-end gap-2">
                    <div className="w-20">
                      <label htmlFor={`add-seats-${event.id}`} className="mb-1 block text-xs text-slate-400 lg:sr-only">
                        Add Seats
                      </label>
                      <input
                        id={`add-seats-${event.id}`}
                        type="number"
                        min="1"
                        step="1"
                        value={seatVal}
                        onChange={(e) =>
                          setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAddSeats(event)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Seats</span>
                    </button>
                  </div>

                  <div role="cell" className="lg:col-span-2 flex flex-wrap items-center gap-2 lg:justify-end">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startEdit(event)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(event)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
