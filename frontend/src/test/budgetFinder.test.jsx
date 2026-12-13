import { render, screen, within } from '@testing-library/react';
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

const budgetEvents = [
  {
    id: 1,
    eventCode: 'EVT-EXP',
    name: 'Expensive VIP Gala',
    venue: 'Grand Hall',
    category: 'concert',
    eventDateTime: '2027-06-10T19:00:00',
    ticketPrice: 1200.0,
    seatsAvailable: 10,
  },
  {
    id: 2,
    eventCode: 'EVT-MID',
    name: 'Midrange Jazz Night',
    venue: 'Blue Note',
    category: 'concert',
    eventDateTime: '2027-06-12T20:00:00',
    ticketPrice: 600.0,
    seatsAvailable: 5,
  },
  {
    id: 3,
    eventCode: 'EVT-CHEAP',
    name: 'Indie Acoustic',
    venue: 'Cafe Stage',
    category: 'concert',
    eventDateTime: '2027-06-15T18:00:00',
    ticketPrice: 350.0,
    seatsAvailable: 4,
  },
  {
    id: 4,
    eventCode: 'EVT-SMALL',
    name: 'Almost Full Show',
    venue: 'Mini Studio',
    category: 'theatre',
    eventDateTime: '2027-06-16T18:00:00',
    ticketPrice: 200.0,
    seatsAvailable: 2,
  },
  {
    id: 5,
    eventCode: 'EVT-PAST',
    name: 'Past Cheap Show',
    venue: 'Old Hall',
    category: 'concert',
    eventDateTime: '2020-01-01T18:00:00',
    ticketPrice: 100.0,
    seatsAvailable: 50,
  },
];

describe('Budget finder on events page', () => {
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

  it('validates total budget and whole-number people count with clear messages', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, budgetEvents));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Expensive VIP Gala');

    await user.type(screen.getByLabelText(/total budget/i), '0');
    await user.type(screen.getByLabelText(/number of people/i), '2');
    await user.click(screen.getByRole('button', { name: /find within budget/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/budget.*greater than 0/i);

    await user.clear(screen.getByLabelText(/total budget/i));
    await user.type(screen.getByLabelText(/total budget/i), '2000');
    await user.clear(screen.getByLabelText(/number of people/i));
    await user.type(screen.getByLabelText(/number of people/i), '2.5');
    await user.click(screen.getByRole('button', { name: /find within budget/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/whole number.*at least 1/i);
  });

  it('shows matching upcoming events cheapest first with total cost, money left, and prefilled tickets for booking', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, budgetEvents);
      }
      if (String(url).endsWith('/api/events/3/book')) {
        const parsed = JSON.parse(options.body);
        return mockJsonResponse(201, {
          id: 90,
          eventId: 3,
          eventCode: 'EVT-CHEAP',
          eventName: 'Indie Acoustic',
          venue: 'Cafe Stage',
          eventDateTime: '2027-06-15T18:00:00',
          tickets: parsed.tickets,
          totalPrice: 1050.0,
          bookedAt: '2026-12-13T12:00:00',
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

    await screen.findByText('Expensive VIP Gala');

    await user.type(screen.getByLabelText(/total budget/i), '2000');
    await user.type(screen.getByLabelText(/number of people/i), '3');
    await user.click(screen.getByRole('button', { name: /find within budget/i }));

    // 3 people @ 350 = 1050 (fits, 4 seats), @ 600 = 1800 (fits, 5 seats)
    // Expensive VIP Gala (3600 > 2000), Almost Full Show (2 < 3 seats), Past Cheap Show (started) excluded
    expect(screen.queryByText('Expensive VIP Gala')).not.toBeInTheDocument();
    expect(screen.queryByText('Almost Full Show')).not.toBeInTheDocument();
    expect(screen.queryByText('Past Cheap Show')).not.toBeInTheDocument();

    const headings = screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent);
    expect(headings).toEqual(['Indie Acoustic', 'Midrange Jazz Night']);

    const cheapCard = screen.getByText('Indie Acoustic').closest('article');
    expect(within(cheapCard).getByText(/total cost/i)).toHaveTextContent('₹1050.00');
    expect(within(cheapCard).getByText(/money left/i)).toHaveTextContent('₹950.00');
    expect(within(cheapCard).getByLabelText(/tickets/i)).toHaveValue(3);

    await user.click(within(cheapCard).getByRole('button', { name: /book/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/booked 3 ticket/i);

    const bookCall = fetchSpy.mock.calls.find(([u]) => String(u).endsWith('/api/events/3/book'));
    expect(JSON.parse(bookCall[1].body)).toEqual({ tickets: 3 });
  });

  it('shows empty state when nothing fits and restores normal list on Clear', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, budgetEvents));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Expensive VIP Gala');

    await user.type(screen.getByLabelText(/total budget/i), '100');
    await user.type(screen.getByLabelText(/number of people/i), '3');
    await user.click(screen.getByRole('button', { name: /find within budget/i }));

    expect(await screen.findByText(/no upcoming events fit your budget/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear budget/i }));
    expect(await screen.findByText('Expensive VIP Gala')).toBeInTheDocument();
    expect(screen.getByLabelText(/total budget/i)).toHaveValue('');
    expect(screen.getByLabelText(/number of people/i)).toHaveValue('');
  });

  it('uses a non-wrapping full-width responsive layout for labels and buttons', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, budgetEvents));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Expensive VIP Gala');

    expect(screen.getByText(/total budget/i)).toHaveClass('whitespace-nowrap');
    expect(screen.getByText(/number of people/i)).toHaveClass('whitespace-nowrap');
    expect(screen.getByRole('button', { name: /find within budget/i })).toHaveClass('whitespace-nowrap');
    expect(screen.getByRole('button', { name: /clear budget/i })).toHaveClass('whitespace-nowrap');

    const budgetForm = screen.getByLabelText(/total budget/i).closest('form');
    expect(budgetForm.parentElement).not.toHaveClass('xl:col-span-5');
  });
});
