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
});
