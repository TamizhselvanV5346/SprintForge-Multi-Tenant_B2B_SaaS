import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { useThemeStore } from '../stores/themeStore';

function renderApp() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  useThemeStore.getState().setTheme('light');
});

describe('SprintForge Web Foundation', () => {
  it('renders brand header and live health metrics when gateway responds', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'sprintforge-gateway',
          correlation_id: 'req_ui_1',
          timestamp: '2026-12-10T00:00:00Z',
          gateway_db: { status: 'ok' },
          upstream_api: {
            status: 'ok',
            service: 'sprintforge-api',
            version: '0.1.0',
            timestamp: '2026-12-10T00:00:00Z',
            dependencies: {
              database: { status: 'ok' },
              redis: { status: 'ok' },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderApp();

    expect(screen.getByText('SprintForge')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('OK').length).toBeGreaterThanOrEqual(4);
    });
  });

  it('toggles between light and dark themes', () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));
    renderApp();

    const toggleBtn = screen.getByRole('button', { name: /switch to dark mode/i });
    fireEvent.click(toggleBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeInTheDocument();
  });
});
