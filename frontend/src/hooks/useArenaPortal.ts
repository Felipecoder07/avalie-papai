import { useEffect, useState } from 'react';
import { apiFetch } from '../utils/apiFetch';
import { getStoredUser } from '../utils/session';
import { safeStorage } from '../utils/safeStorage';
import { getArenaPortalUrl } from '../utils/arenaPortal';

export function useArenaPortal() {
  const user = getStoredUser();
  const tenantId = user?.tenant_id;
  const sessionSlug = typeof user?.arena_slug === 'string' ? user.arena_slug.trim() : '';
  const sessionName = typeof user?.arena_nome === 'string' ? user.arena_nome.trim() : '';
  const [arena, setArena] = useState<{ tenantId: typeof tenantId; slug: string; name: string }>();

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await apiFetch('/api/arenas/minha');
        if (!response.ok) return;
        const data = await response.json();
        if (active && getStoredUser()?.tenant_id === tenantId && typeof data.slug === 'string' && data.slug.trim()) {
          const nextSlug = data.slug.trim();
          const nextName = (typeof data.nome === 'string' && data.nome.trim()) || sessionName;
          safeStorage.setItem('arena_slug', nextSlug);
          if (nextName) safeStorage.setItem('arena_nome', nextName);
          setArena({ tenantId, slug: nextSlug, name: nextName });
        }
      } catch { /* Keep the arena from the current authenticated session. */ }
    };
    void refresh();
    window.addEventListener('arena_nome_changed', refresh);
    return () => {
      active = false;
      window.removeEventListener('arena_nome_changed', refresh);
    };
  }, [tenantId, sessionSlug, sessionName]);

  const current = arena && arena.tenantId === tenantId ? arena : { slug: sessionSlug, name: sessionName };
  return { arenaName: current.name, clientPortalUrl: getArenaPortalUrl(current.slug) };
}
