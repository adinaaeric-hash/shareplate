'use client';

import { useCallback, useEffect, useState } from 'react';
import Guard, { Message } from '@/components/Guard';
import { api, formatDate } from '@/lib/api';

export default function NotificationsPage() {
  const [data, setData] = useState({ unread: 0, items: [] });
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/api/notifications').then(setData).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);   // keep the list fresh (FR-48)
    return () => clearInterval(timer);
  }, [load]);

  async function markRead(id) {
    try {
      await api(`/api/notifications/${id}/read`, { method: 'PATCH' });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <Guard>
      <h1 className="mb-1 text-4xl font-black">Notifications</h1>
      <p className="mb-4 text-sm text-olive/60">{data.unread} unread</p>
      <Message>{error}</Message>
      <div className="mt-2 space-y-2">
        {data.items.length === 0 && <p className="text-olive/60">No notifications yet.</p>}
        {data.items.map((n) => (
          <div key={n.notification_id}
               className={`card flex items-center justify-between gap-3 ${n.is_read ? 'opacity-60' : 'border-terracotta'}`}>
            <div>
              <p className="text-sm">{n.message}</p>
              <p className="text-xs text-olive/60">{formatDate(n.created_at)}</p>
            </div>
            {!n.is_read && <button className="btn-secondary" onClick={() => markRead(n.notification_id)}>Mark read</button>}
          </div>
        ))}
      </div>
    </Guard>
  );
}
