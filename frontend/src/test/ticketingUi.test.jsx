import { fireEvent, render, screen, within } from '@testing-library/react';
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

const richEvents = [
  {
    id: 10,
    eventCode: 'EVT-CON',
    name: 'Electric Night',
    venue: 'Mumbai Arena',
    category: 'concert',
    eventDateTime: '2027-05-10T19:00:00',
    ticketPrice: 750.0,
    seatsAvailable: 12,
  },
  {
    id: 11,
    eventCode: 'EVT-FEST',
    name: 'Summer Food Fest',
    venue: 'Park Grounds',
    category: 'festival',
    eventDateTime: '2027-05-14T15:00:00',
    ticketPrice: 400.0,
    seatsAvailable: 30,
  },
];

describe('Ticketing UI polish, photos, confirmation popup, and fixes', () => {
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

  it('renders category image with fallback, date badge, and dark-scheme date inputs', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, richEvents));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    const concertCard = (await screen.findByText('Electric Night')).closest('article');
    const festivalCard = screen.getByText('Summer Food Fest').closest('article');

    const concertImg = within(concertCard).getByRole('img', { name: /electric night/i });
    expect(concertImg).toHaveAttribute('src', '/images/concert.jpg');
    fireEvent.error(concertImg);
    expect(concertImg).toHaveAttribute('src', '/images/fallback.svg');

    const festivalImg = within(festivalCard).getByRole('img', { name: /summer food fest/i });
    expect(festivalImg).toHaveAttribute('src', '/images/fallback.svg');

    const dateBadge = within(concertCard).getByTestId('date-badge');
    expect(dateBadge).toHaveTextContent(/may/i);
    expect(dateBadge).toHaveTextContent('10');

    expect(screen.getByLabelText(/from date/i)).toHaveClass('scheme-dark');
    expect(screen.getByLabelText(/to date/i)).toHaveClass('scheme-dark');
  });

  it('shows "No upcoming events yet" when no filters are active and list is empty', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, []));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('No upcoming events yet')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event name/i), 'Nonexistent');
    await user.click(screen.getByRole('button', { name: /search/i }));
    expect(await screen.findByText('No upcoming events match your search.')).toBeInTheDocument();
  });

  it('opens a booking confirmation popup showing total price before submitting the booking', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, richEvents);
      }
      if (String(url).endsWith('/api/events/10/book')) {
        const body = JSON.parse(options.body);
        return mockJsonResponse(201, {
          id: 77,
          eventId: 10,
          eventCode: 'EVT-CON',
          eventName: 'Electric Night',
          venue: 'Mumbai Arena',
          eventDateTime: '2027-05-10T19:00:00',
          tickets: body.tickets,
          totalPrice: 1500.0,
          bookedAt: '2026-12-13T15:00:00',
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

    const concertCard = (await screen.findByText('Electric Night')).closest('article');
    const ticketInput = within(concertCard).getByLabelText(/tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '2');
    await user.click(within(concertCard).getByRole('button', { name: /book/i }));

    // Confirmation popup is open and API has not been called yet
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Electric Night');
    expect(dialog).toHaveTextContent('₹1500.00');
    expect(dialog).toHaveTextContent(/demo payment, no money is charged/i);
    expect(within(dialog).getByRole('radio', { name: /upi/i })).toBeInTheDocument();
    const cardChoice = within(dialog).getByRole('radio', { name: /card/i });
    expect(cardChoice).toBeInTheDocument();
    await user.click(cardChoice);
    expect(cardChoice).toBeChecked();
    expect(within(dialog).queryByLabelText(/card number|cvv|upi id/i)).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Pay ₹1500.00 and book' })).toBeInTheDocument();
    expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('/book'))).toHaveLength(0);

    // Cancel closes without booking
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('/book'))).toHaveLength(0);

    // Confirm submits booking
    await user.click(within(concertCard).getByRole('button', { name: /book/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Pay ₹1500.00 and book' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/booked 2 ticket/i);
    expect(within(concertCard).getByText(/10 seats left/i)).toBeInTheDocument();
  });
});
