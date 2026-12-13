import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

function mockJsonResponse(status, body) {
  return Promise.resolve(
    new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: status === 204 ? {} : { 'Content-Type': 'application/json' },
    })
  );
}

const initialEvent = {
  id: 21,
  eventCode: 'EVT-ADM',
  name: 'Admin Concert',
  venue: 'Main Stadium',
  category: 'concert',
  eventDateTime: '2027-08-15T19:30:00',
  ticketPrice: 999.0,
  seatsAvailable: 40,
};

describe('Admin event management', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hides Admin link and blocks /admin route for normal USER', async () => {
    localStorage.setItem(
      'stagepass_auth',
      JSON.stringify({
        token: 'user-jwt',
        user: { id: 1, name: 'Aarav', email: 'aarav@example.com', role: 'USER' },
      })
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, []));

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('allows ADMIN to create, edit, add seats, and delete events with error handling', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'stagepass_auth',
      JSON.stringify({
        token: 'admin-jwt',
        user: { id: 9, name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
      })
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation((url, options = {}) => {
      const str = String(url);
      if (str.endsWith('/api/events') && (!options.method || options.method === 'GET')) {
        return mockJsonResponse(200, [initialEvent]);
      }
      if (str.endsWith('/api/events') && options.method === 'POST') {
        const body = JSON.parse(options.body);
        return mockJsonResponse(201, { id: 22, ...body });
      }
      if (str.endsWith('/api/events/21') && options.method === 'PUT') {
        const body = JSON.parse(options.body);
        if (body.seatsAvailable !== 40) {
          return mockJsonResponse(409, {
            message: 'Cannot change seatsAvailable for an event with existing bookings; use the add-seats endpoint instead',
          });
        }
        return mockJsonResponse(200, { id: 21, ...body });
      }
      if (str.endsWith('/api/events/21/add-seats') && options.method === 'POST') {
        const body = JSON.parse(options.body);
        return mockJsonResponse(200, { ...initialEvent, seatsAvailable: 40 + body.seats });
      }
      if (str.endsWith('/api/events/21') && options.method === 'DELETE') {
        return mockJsonResponse(409, { message: 'Cannot delete event because it has existing bookings' });
      }
      if (str.endsWith('/api/events/22') && options.method === 'DELETE') {
        return mockJsonResponse(204, null);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
    expect(await screen.findByText('Admin Concert')).toBeInTheDocument();

    // 1. Add seats to event 21
    const eventRow = screen.getByText('Admin Concert').closest('article');
    const seatsInput = within(eventRow).getByLabelText(/add seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(within(eventRow).getByRole('button', { name: /add seats/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/added 25 seat/i);
    expect(within(eventRow).getByText(/65 seats/i)).toBeInTheDocument();

    // 2. Delete booked event 21 -> shows 409 error
    await user.click(within(eventRow).getByRole('button', { name: /delete/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/existing bookings/i);

    // 3. Edit event 21 -> saves updated name when seats unchanged
    await user.click(within(eventRow).getByRole('button', { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Admin Concert Live');
    const seatsField = screen.getByLabelText(/seats available/i);
    await user.clear(seatsField);
    await user.type(seatsField, '40');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/updated/i);
    expect(screen.getByText('Admin Concert Live')).toBeInTheDocument();

    // 4. Create new event 22, then delete it cleanly
    await user.click(screen.getByRole('button', { name: /new event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW');
    await user.type(screen.getByLabelText(/event name/i), 'New Jazz Show');
    await user.type(screen.getByLabelText(/venue/i), 'Blue Note');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2027-09-01T20:00');
    await user.type(screen.getByLabelText(/ticket price/i), '650');
    await user.type(screen.getByLabelText(/seats available/i), '50');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    const createdRow = (await screen.findByText('New Jazz Show')).closest('article');
    await user.click(within(createdRow).getByRole('button', { name: /delete/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/deleted/i);
    expect(screen.queryByText('New Jazz Show')).not.toBeInTheDocument();
  });
});
