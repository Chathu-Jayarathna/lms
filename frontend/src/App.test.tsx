import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

describe('Frontend Health Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders application header and platform status', async () => {
    // Provide a resolved mock fetch
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            status: 'healthy',
            service: 'tgl-lms-backend',
            environment: 'test',
            uptime: 42,
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        }),
      })
    );

    render(<App />);

    expect(screen.getByText(/Thakral Global Learning LMS/i)).toBeInTheDocument();
    expect(screen.getByText(/System Health & Diagnostics Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Platform Ready/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Healthy/i)).toBeInTheDocument();
    });
  });

  it('displays backend healthy status upon successful fetch', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            status: 'healthy',
            service: 'tgl-lms-backend',
            environment: 'development',
            uptime: 100,
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        }),
      })
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Healthy/i)).toBeInTheDocument();
    });
  });
});
