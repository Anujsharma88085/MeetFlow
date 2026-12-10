import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import SignupPage from '../pages/SignupPage';
import SettingsPage from '../pages/SettingsPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import { UserAvatar } from '../components/common/UserAvatar';
import { AuthProvider } from '../context/AuthContext';
import { api } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual('../services/api');
  return {
    ...actual,
    api: {
      get: vi.fn(async () => {
        throw new Error('Not authenticated');
      }),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe('MeetFlow Frontend Pages', () => {
  it('renders LandingPage with headline and Get Started CTA', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(
      screen.getByText(/Turn conversations into completed work\./i)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Get Started/i).length).toBeGreaterThan(0);
  });

  it('renders LoginPage with Google auth button, password visibility eye toggle, and forgot password link', async () => {
    render(
      <MemoryRouter initialEntries={['/login?oauthError=cancelled']}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(
      screen.getByRole('button', { name: /Continue with Google/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Google sign-in was cancelled\./i)).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^Password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /Show password/i });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');

    expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password'
    );
  });

  it('renders SignupPage with Continue with Google button', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <SignupPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(
      screen.getByRole('button', { name: /Continue with Google/i })
    ).toBeInTheDocument();
  });

  it('renders SettingsPage with profile photo upload and password visibility toggles', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <SettingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.getByText(/Upload Photo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Current password/i)).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/^New password$/i)).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/Confirm new password/i)).toHaveAttribute('type', 'password');
    expect(screen.getAllByRole('button', { name: /Show password/i })).toHaveLength(3);
  });

  it('renders ForgotPasswordPage and ResetPasswordPage cleanly', async () => {
    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <AuthProvider>
          <Routes>
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.getByText(/Forgot your password\?/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send reset link/i })).toBeInTheDocument();

    render(
      <MemoryRouter initialEntries={['/reset-password/sampletoken']}>
        <AuthProvider>
          <Routes>
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.getByText(/Choose a new password/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Show password/i })).toHaveLength(2);
  });

  it('renders UserAvatar with default fallback when image is missing or fails to load', () => {
    const { rerender } = render(<UserAvatar src={null} name="Anuj Kumar Sharma" />);
    expect(screen.getByLabelText(/Anuj Kumar Sharma default avatar/i)).toHaveTextContent('AK');

    rerender(<UserAvatar src="https://lh3.googleusercontent.com/broken.png" name="Anuj Sharma" />);
    const img = screen.getByRole('img', { name: /Anuj Sharma/i });
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.error(img);
    expect(screen.getByLabelText(/Anuj Sharma default avatar/i)).toHaveTextContent('AS');
  });
});
