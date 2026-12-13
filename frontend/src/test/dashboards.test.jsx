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

const dashboardEvents = [
  {
    id: 1,
    eventCode: 'EVT-01',
    name: 'Morning Tech Summit',
    venue: 'Bengaluru Expo',
    category: 'conference',
    eventDateTime: '2027-04-10T09:00:00',
    ticketPrice: 1200.0,
    seatsAvailable: 50,
  },
  {
    id: 2,
    eventCode: 'EVT-02',
    name: 'City Derby Finals',
    venue: 'National Stadium',
    category: 'sports',
    eventDateTime: '2027-04-15T17:00:00',
    ticketPrice: 800.0,
    seatsAvailable: 8,
  },
  {
    id: 3,
    eventCode: 'EVT-03',
    name: 'Sold Out Opera',
    venue: 'Grand Theatre',
    category: 'theatre',
    eventDateTime: '2027-04-20T19:30:00',
    ticketPrice: 1500.0,
    seatsAvailable: 0,
  },
  {
    id: 4,
    eventCode: 'EVT-04',
    name: 'Midnight Indie Concert',
    venue: 'Mumbai Arena',
    category: 'concert',
    eventDateTime: '2027-04-25T21:00:00',
    ticketPrice: 650.0,
    seatsAvailable: 5,
  },
];

describe('Separate User Home and Admin Dashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders User Home hero, category chips, Just added, Selling fast, and All events views', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'stagepass_auth',
      JSON.stringify({
        token: 'user-jwt',
        user: { id: 1, name: 'Aarav', email: 'aarav@example.com', role: 'USER' },
      })
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, dashboardEvents);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    // Hero shows the soonest upcoming event
    const hero = await screen.findByTestId('hero-next-event');
    expect(hero).toHaveTextContent('Morning Tech Summit');
    expect(hero).toHaveTextContent('Bengaluru Expo');

    // Category chips filter visible events
    await user.click(screen.getByRole('button', { name: /^sports$/i }));
    expect(screen.getByText('City Derby Finals')).toBeInTheDocument();
    expect(screen.queryByText('Midnight Indie Concert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^all$/i }));
    expect(screen.getByText('Midnight Indie Concert')).toBeInTheDocument();

    // "Selling fast" shows events with <= 10 seats (excluding sold out 0)
    await user.click(screen.getByRole('button', { name: /selling fast/i }));
    expect(screen.getByText('City Derby Finals')).toBeInTheDocument();
    expect(screen.getByText('Midnight Indie Concert')).toBeInTheDocument();
    expect(screen.queryByText('Morning Tech Summit')).not.toBeInTheDocument();
    expect(screen.queryByText('Sold Out Opera')).not.toBeInTheDocument();

    // "Just added" orders by highest id first
    await user.click(screen.getByRole('button', { name: /just added/i }));
    const headings = screen.getAllByRole('heading', { level: 2 }).map((el) => el.textContent);
    expect(headings[0]).toBe('Midnight Indie Concert');

    // "All events" restores full list
    await user.click(screen.getByRole('button', { name: /all events/i }));
    expect(screen.getByText('Morning Tech Summit')).toBeInTheDocument();
  });

  it('renders Admin Dashboard stat cards, events table, and create form popup', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'stagepass_auth',
      JSON.stringify({
        token: 'admin-jwt',
        user: { id: 9, name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
      })
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, dashboardEvents);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText('Morning Tech Summit')).toBeInTheDocument();

    // Stat cards
    const statsGrid = screen.getByTestId('admin-stats');
    expect(within(statsGrid).getByTestId('stat-upcoming')).toHaveTextContent('4');
    expect(within(statsGrid).getByTestId('stat-seats')).toHaveTextContent('63');
    expect(within(statsGrid).getByTestId('stat-sold-out')).toHaveTextContent('1');
    expect(within(statsGrid).getByTestId('stat-selling-fast')).toHaveTextContent('2');

    // Events table
    expect(screen.getByRole('table')).toBeInTheDocument();

    // Create form is in a popup modal
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/event code/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
