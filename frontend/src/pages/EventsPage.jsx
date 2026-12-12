import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest('/api/events')
      .then((data) => {
        if (active) setEvents(data || []);
      })
      .catch(() => {
        if (active) setEvents([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold text-white">Upcoming Events</h1>
      {loading ? (
        <p className="text-slate-400">Loading events...</p>
      ) : events.length === 0 ? (
        <p className="text-slate-400">No upcoming events found.</p>
      ) : null}
    </section>
  );
}
