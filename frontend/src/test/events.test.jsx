import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

function mockJsonResponse(status, body) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  );
}

const sampleEvents = [
  {
    id: 10,
    eventCode: 'EVT-10',
    name: 'Rock Night',
    venue: 'Mumbai Arena',
    category: 'concert',
    eventDateTime: '2027-05-10T19:00:00',
    ticketPrice: 750.0,
    seatsAvailable: 12,
  },
  {
    id: 11,
    eventCode: 'EVT-11',
    name: 'Sold Out Show',
    venue: 'Delhi Hall',
    category: 'theatre',
    eventDateTime: '2027-05-12T18:00:00',
    ticketPrice: 500.0,
    seatsAvailable: 0,
  },
  {
    id: 12,
    eventCode: 'EVT-12',
    name: 'Started Show',
    venue: 'Pune Stadium',
    category: 'sports',
    eventDateTime: '2020-01-01T10:00:00',
    ticketPrice: 300.0,
    seatsAvailable: 20,
  },
];

describe('Upcoming events, search filters, and booking', () => {
  beforeEach(() => {
    localStorage.setItem(
      'stagepass_auth',
      JSON.stringify({
        token: 'user-jwt',
        user: { id: 1, name: 'Aarav', email: 'aarav@example.com', role: 'USER' },
      })
    );
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows loading state and empty state when no upcoming events exist', async () => {
    let resolveEvents;
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEvents = resolve;
        })
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByText(/loading events/i)).toBeInTheDocument();

    resolveEvents(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('searches events with combinable filters and resets back to all upcoming events', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const str = String(url);
      if (str.includes('/api/events/search')) {
        return mockJsonResponse(200, [sampleEvents[0]]);
      }
      if (str.endsWith('/api/events')) {
        return mockJsonResponse(200, sampleEvents);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Show')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Rock');
    await user.type(screen.getByLabelText(/venue/i), 'Mumbai');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price/i), '500');
    await user.type(screen.getByLabelText(/max price/i), '1000');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(screen.queryByText('Sold Out Show')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Rock Night')).toBeInTheDocument();

    const searchCall = fetchSpy.mock.calls.find(([u]) => String(u).includes('/api/events/search'));
    expect(searchCall).toBeTruthy();
    expect(String(searchCall[0])).toContain('name=Rock');
    expect(String(searchCall[0])).toContain('venue=Mumbai');
    expect(String(searchCall[0])).toContain('category=concert');
    expect(String(searchCall[0])).toContain('minPrice=500');
    expect(String(searchCall[0])).toContain('maxPrice=1000');

    await user.click(screen.getByRole('button', { name: /reset/i }));
    expect(await screen.findByText('Sold Out Show')).toBeInTheDocument();
  });

  it('books tickets, updates seats, disables sold-out/started events, and displays API errors', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
      const str = String(url);
      if (str.endsWith('/api/events')) {
        return mockJsonResponse(200, sampleEvents);
      }
      if (str.endsWith('/api/events/10/book')) {
        const parsed = JSON.parse(options.body);
        if (parsed.tickets === 99) {
          return mockJsonResponse(400, { message: 'Requested tickets exceed available seats' });
        }
        return mockJsonResponse(201, {
          id: 55,
          eventId: 10,
          eventCode: 'EVT-10',
          eventName: 'Rock Night',
          tickets: parsed.tickets,
          totalPrice: 1500.0,
          status: 'CONFIRMED',
        });
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    const rockCard = (await screen.findByText('Rock Night')).closest('article');
    const soldOutCard = screen.getByText('Sold Out Show').closest('article');
    const startedCard = screen.getByText('Started Show').closest('article');

    expect(within(soldOutCard).getByRole('button', { name: /book/i })).toBeDisabled();
    expect(within(soldOutCard).getByText('Sold Out')).toBeInTheDocument();

    expect(within(startedCard).getByRole('button', { name: /book/i })).toBeDisabled();
    expect(within(startedCard).getByText('Started')).toBeInTheDocument();

    const ticketInput = within(rockCard).getByLabelText(/tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '2');
    await user.click(within(rockCard).getByRole('button', { name: /book/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /pay ₹.*and book/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/booked 2 ticket/i);
    expect(within(rockCard).getByText(/10 seats left/i)).toBeInTheDocument();

    await user.clear(ticketInput);
    await user.type(ticketInput, '99');
    await user.click(within(rockCard).getByRole('button', { name: /book/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /pay ₹.*and book/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/exceed available seats/i);
  });
});
