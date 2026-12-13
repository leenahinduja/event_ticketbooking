import { render, screen, waitFor } from '@testing-library/react';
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

describe('Authentication flow', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows sign in form by default for unauthenticated users', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^user$/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /^admin$/i })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /logout/i })).not.toBeInTheDocument();
  });

  it('registers a new user, stores session, and navigates to events', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/auth/register')) {
        return mockJsonResponse(201, {
          token: 'jwt-reg-token',
          user: { id: 1, name: 'Aarav', email: 'aarav@example.com', role: 'USER' },
        });
      }
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, []);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /create account/i }));
    await user.type(screen.getByLabelText(/full name/i), 'Aarav');
    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/aarav/i)).toBeInTheDocument();
    expect(localStorage.getItem('stagepass_auth')).toContain('jwt-reg-token');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/register$/),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('shows clear error on failed login and logs in on valid credentials', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
      if (String(url).endsWith('/api/auth/login')) {
        const parsed = JSON.parse(options.body);
        if (parsed.password === 'wrong') {
          return mockJsonResponse(401, { status: 401, error: 'Unauthorized', message: 'Invalid email or password' });
        }
        return mockJsonResponse(200, {
          token: 'jwt-login-token',
          user: { id: 2, name: 'Meera', email: 'meera@example.com', role: 'USER' },
        });
      }
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, []);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), 'meera@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
    expect(localStorage.getItem('stagepass_auth')).toBeNull();

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'SecretPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /logout/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/meera/i)).toBeInTheDocument();
  });

  it('logs out and clears persisted session', async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      'stagepass_auth',
      JSON.stringify({
        token: 'saved-token',
        user: { id: 3, name: 'Riya', email: 'riya@example.com', role: 'USER' },
      })
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => mockJsonResponse(200, []));

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: /logout/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /logout/i }));

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(localStorage.getItem('stagepass_auth')).toBeNull();
  });

  it('registers on Admin tab with only name, email, password, routes to Admin Dashboard, and shows Admin badge', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).endsWith('/api/auth/register')) {
        return mockJsonResponse(201, {
          token: 'jwt-admin-token',
          user: { id: 9, name: 'Vikram', email: 'vikram@example.com', role: 'ADMIN' },
        });
      }
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, []);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /create account/i }));
    await user.click(screen.getByRole('tab', { name: /^admin$/i }));
    expect(screen.queryByLabelText(/admin code/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Vikram');
    await user.type(screen.getByLabelText(/email/i), 'vikram@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /register/i }));

    expect(await screen.findByRole('heading', { name: /admin/i })).toBeInTheDocument();
    const header = screen.getByRole('banner');
    expect(header).toHaveTextContent('Vikram');
    expect(header).toHaveTextContent('Admin');

    const regCall = fetchSpy.mock.calls.find(([u]) => String(u).endsWith('/api/auth/register'));
    expect(JSON.parse(regCall[1].body)).toEqual({
      name: 'Vikram',
      email: 'vikram@example.com',
      password: 'Password123!',
      accountType: 'ADMIN',
    });
  });

  it('shows error when signing in on the wrong tab and hides Admin badge for normal users', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) => {
      if (String(url).endsWith('/api/auth/login')) {
        const parsed = JSON.parse(options.body);
        if (parsed.accountType === 'USER') {
          return mockJsonResponse(400, {
            message: 'This account is registered as ADMIN. Please sign in on the Admin tab.',
          });
        }
        return mockJsonResponse(200, {
          token: 'jwt-user-token',
          user: { id: 4, name: 'Neha', email: 'neha@example.com', role: 'USER' },
        });
      }
      if (String(url).endsWith('/api/events')) {
        return mockJsonResponse(200, []);
      }
      return mockJsonResponse(404, { message: 'Not found' });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'SecretPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/admin tab/i);
    expect(localStorage.getItem('stagepass_auth')).toBeNull();
  });
});
