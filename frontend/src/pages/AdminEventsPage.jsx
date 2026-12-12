import { useEffect, useState } from 'react';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  eventDateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

const CATEGORIES = ['concert', 'conference', 'theatre', 'sports', 'comedy', 'festival'];

function toDateTimeInput(value) {
  if (!value) return '';
  return value.slice(0, 16);
}

function toIsoDateTime(value) {
  if (!value) return '';
  return value.length === 16 ? `${value}:00` : value;
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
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

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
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
  }

  function cancelEdit() {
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
        setEditingId(null);
        setForm(EMPTY_FORM);
      } else {
        const created = await apiRequest('/api/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setEvents((prev) => [...prev, created]);
        setSuccess(`Created event "${created.name}".`);
        setForm(EMPTY_FORM);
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
        cancelEdit();
      }
      setSuccess(`Deleted event "${event.name}".`);
    } catch (err) {
      setError(err.message || 'Could not delete event');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Admin Event Management</h1>
        <p className="text-sm text-slate-400">
          Create upcoming events, update details, add extra seats, or remove unbooked events.
        </p>
      </div>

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

      <form
        onSubmit={handleFormSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 shadow-lg shadow-black/25 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {editingId !== null ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingId !== null && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              {CATEGORIES.map((cat) => (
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
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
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

          <div>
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
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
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
        </div>
        {editingId !== null && (
          <p className="text-xs text-slate-400">
            Note: If bookings already exist for this event, keep Seats Available unchanged and use Add Seats to increase capacity.
          </p>
        )}
      </form>

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
          Loading events...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
          No upcoming events to manage yet.
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event) => {
            const seatVal = seatInputs[event.id] ?? '10';
            const isBusy = busyId === event.id;
            return (
              <article
                key={event.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-indigo-300">{event.eventCode}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs capitalize text-slate-300">
                      {event.category}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{event.name}</h3>
                  <p className="text-sm text-slate-300">
                    {event.venue} ·{' '}
                    {new Date(event.eventDateTime).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    · ₹{Number(event.ticketPrice).toFixed(2)} ·{' '}
                    <span className="font-semibold text-emerald-400">{event.seatsAvailable} seats</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex items-end gap-2">
                    <div className="w-24">
                      <label htmlFor={`add-seats-${event.id}`} className="mb-1 block text-xs text-slate-400">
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
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAddSeats(event)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Seats</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => startEdit(event)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(event)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
