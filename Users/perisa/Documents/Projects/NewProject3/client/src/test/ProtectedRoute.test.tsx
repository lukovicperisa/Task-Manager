import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ReactNode } from 'react';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function TestApp({ initialPath }: { initialPath: string }) {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route
            path="/board"
            element={
              <ProtectedRoute>
                <div>Board page</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('redirects to /login when not authenticated', () => {
    render(<TestApp initialPath="/board" />);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('renders protected content when authenticated', async () => {
    localStorage.setItem('token', 'mock-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 1, username: 'testuser', email: 'test@example.com' }),
    );

    render(<TestApp initialPath="/board" />);

    // Wait for useEffect to rehydrate auth state from localStorage
    await waitFor(() => {
      expect(screen.getByText('Board page')).toBeInTheDocument();
    });
  });
});
