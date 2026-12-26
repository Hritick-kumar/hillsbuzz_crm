import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '@/pages/LoginPage';
import { HomePage } from '@/pages/HomePage';
import { AuthProvider } from '@/context/AuthContext';
import { formatINR, formatDateIN } from '@/lib/utils';

describe('Frontend Utilities & Components', () => {
  it('formats INR currency and DD-MM-YYYY dates properly', () => {
    expect(formatINR(125000)).toContain('1,25,000.00');
    expect(formatDateIN('2026-12-15T10:00:00Z')).toMatch(/15-12-2026/);
  });

  it('renders HillsBuzz LoginPage with email, password, and Sign In button', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByText('HillsBuzz Private Limited')).toBeInTheDocument();
    expect(screen.getByLabelText('Work Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders public HomePage with CRM details and Login button', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Unified CRM & Business Management/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CRM Login/i })).toBeInTheDocument();
  });
});
