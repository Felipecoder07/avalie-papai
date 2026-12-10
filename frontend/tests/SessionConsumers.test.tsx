import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { PortalCliente } from '../src/screens/public/PortalCliente';
import { AdminTopbar } from '../src/components/AdminTopbar';
import { safeStorage } from '../src/utils/safeStorage';

describe('session consumers', () => {
  it.each(['encoded', 'legacy'])('shows the client portal with a %s session', async (format) => {
    const user = JSON.stringify({ id: 1, nome: 'João Silva', perfil: 'Cliente' });
    if (format === 'encoded') safeStorage.setItem('courtmanager_user', user);
    else localStorage.setItem('courtmanager_user', user);
    safeStorage.setItem('courtmanager_token', 'client-token');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal('fetch', fetchMock);
    render(<MemoryRouter><PortalCliente /></MemoryRouter>);
    expect(await screen.findByText('João Silva')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/reservas/minhas', { credentials: 'same-origin', headers: expect.any(Headers) });
    expect(fetchMock.mock.calls[0][1].headers.has('authorization')).toBe(false);
  });

  it('redirects a corrupted client session to login without rendering errors', async () => {
    localStorage.setItem('courtmanager_user', '%broken');
    safeStorage.setItem('courtmanager_token', 'client-token');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter initialEntries={['/portal']}>
        <Routes>
          <Route path="/portal" element={<PortalCliente />} />
          <Route path="/login" element={<p>Login necessário</p>} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Login necessário')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['encoded', 'legacy'])('displays the readable arena name from a %s session', (format) => {
    const user = JSON.stringify({ perfil: 'Administrador', tenant_id: 2, arena_slug: 'sao-joao', arena_nome: 'Arena São João' });
    if (format === 'encoded') safeStorage.setItem('courtmanager_user', user);
    else localStorage.setItem('courtmanager_user', user);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    render(<MemoryRouter><AdminTopbar onToggleSidebar={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText('Arena São João')).toBeInTheDocument();
  });
});
