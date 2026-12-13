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

const sampleBookings = [
  {
    id: 101,
    userId: 1,
    eventId: 10,
    eventCode: 'EVT-FUT',
    eventName: 'Future Symphony',
    venue: 'Grand Opera',
    eventDateTime: '2027-06-01T20:00:00',
    tickets: 2,
    totalPrice: 1600.0,
    bookedAt: '2026-12-12T10:00:00',
    status: 'CONFIRMED',
  },
  {
    id: 102,
    userId: 1,
    eventId: 11,
    eventCode: 'EVT-PAST',
    eventName: 'Started Gala',
    venue: 'City Hall',
    eventDateTime: '2020-01-01T18:00:00',
    tickets: 1,
    totalPrice: 500.0,
    bookedAt: '2019-12-20T10:00:00',
    status: 'CONFIRMED',
  },
  {
    id: 103,
    userId: 1,
    eventId: 12,
    eventCode: 'EVT-CAN',
    eventName: 'Already Cancelled Show',
    venue: 'North Arena',
    eventDateTime: '2027-07-01T19:00:00',
    tickets: 3,
    totalPrice: 900.0,
    bookedAt: '2026-12-11T09:00:00',
    status: 'CANCELLED',
  },
];

describe('My Bookings page', () => {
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

  it('shows loading and empty states on My Bookings', async () => {
    let resolveBookings;
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBookings = resolve;
        })
    );

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByText(/loading your bookings/i)).toBeInTheDocument();

    resolveBookings(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it('shows Cancel only for confirmed future bookings and updates status on cancel', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const str = String(url);
      if (str.endsWith('/api/bookings/me')) {
        return mockJsonResponse(200, sampleBookings);
      }
      if (str.endsWith('/api/bookings/101/cancel')) {
        return mockJsonResponse(200, { ...sampleBookings[0], status: 'CANCELLED' });
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    const futureCard = (await screen.findByText('Future Symphony')).closest('article');
    const startedCard = screen.getByText('Started Gala').closest('article');
    const cancelledCard = screen.getByText('Already Cancelled Show').closest('article');

    expect(within(startedCard).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(within(cancelledCard).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();

    const cancelBtn = within(futureCard).getByRole('button', { name: /cancel/i });
    await user.click(cancelBtn);

    expect(await screen.findByRole('status')).toHaveTextContent(/cancelled/i);
    expect(within(futureCard).getByText('CANCELLED')).toBeInTheDocument();
    expect(within(futureCard).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('shows clear error banner if cancellation fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const str = String(url);
      if (str.endsWith('/api/bookings/me')) {
        return mockJsonResponse(200, [sampleBookings[0]]);
      }
      if (str.endsWith('/api/bookings/101/cancel')) {
        return mockJsonResponse(400, { message: 'Cannot cancel a booking after the event has started' });
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /cancel/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/after the event has started/i);
  });

  it('shows countdown on confirmed future bookings (days/hours or minutes under 1h) and hides it on started or cancelled bookings', async () => {
    const twoDaysFiveHours = new Date(Date.now() + ((2 * 24 + 5) * 60 + 10) * 60_000).toISOString();
    const thirtyFiveMinutes = new Date(Date.now() + 35 * 60_000 + 20_000).toISOString();

    const countdownBookings = [
      { ...sampleBookings[0], id: 201, eventName: 'Days Away Concert', eventDateTime: twoDaysFiveHours },
      { ...sampleBookings[0], id: 202, eventName: 'Soon Comedy Show', eventDateTime: thirtyFiveMinutes },
      { ...sampleBookings[1], id: 203, eventName: 'Started Gala' },
      { ...sampleBookings[2], id: 204, eventName: 'Already Cancelled Show' },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/bookings/me')) {
        return mockJsonResponse(200, countdownBookings);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    const daysCard = (await screen.findByText('Days Away Concert')).closest('article');
    const soonCard = screen.getByText('Soon Comedy Show').closest('article');
    const startedCard = screen.getByText('Started Gala').closest('article');
    const cancelledCard = screen.getByText('Already Cancelled Show').closest('article');

    expect(within(daysCard).getByText('Starts in 2 days 5 hours')).toBeInTheDocument();
    expect(within(soonCard).getByText('Starts in 35 minutes')).toBeInTheDocument();
    expect(within(startedCard).queryByText(/starts in/i)).not.toBeInTheDocument();
    expect(within(cancelledCard).queryByText(/starts in/i)).not.toBeInTheDocument();
  });

  it('copies invite message with event name, venue, date and time on confirmed future bookings and shows Copied', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/bookings/me')) {
        return mockJsonResponse(200, sampleBookings);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    const futureCard = (await screen.findByText('Future Symphony')).closest('article');
    const startedCard = screen.getByText('Started Gala').closest('article');
    const cancelledCard = screen.getByText('Already Cancelled Show').closest('article');

    expect(within(startedCard).queryByRole('button', { name: /invite friends/i })).not.toBeInTheDocument();
    expect(within(cancelledCard).queryByRole('button', { name: /invite friends/i })).not.toBeInTheDocument();

    await user.click(within(futureCard).getByRole('button', { name: /invite friends/i }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0];
    expect(copiedText).toContain('Future Symphony');
    expect(copiedText).toContain('Grand Opera');
    expect(copiedText).toMatch(/2027|jun/i);
    expect(within(futureCard).getByText(/copied/i)).toBeInTheDocument();
  });

  it('shows a clear error when copying invite message fails', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/bookings/me')) {
        return mockJsonResponse(200, [sampleBookings[0]]);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>
    );

    const futureCard = (await screen.findByText('Future Symphony')).closest('article');
    await user.click(within(futureCard).getByRole('button', { name: /invite friends/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not copy/i);
    expect(within(futureCard).queryByText(/^copied$/i)).not.toBeInTheDocument();
  });
});
