import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function Notifications() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const load = () => api('/notifications').then(setItems).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  const unread = items.filter((n) => !n.is_read).length;
  const toggle = async () => {
    setOpen(!open);
    if (!open && unread) { await api('/notifications/read-all', { method: 'PATCH' }); setTimeout(load, 1500); }
  };
  return (
    <span className="bell">
      <button className="bell-btn" onClick={toggle} aria-label="Notifications">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <span className="dot">{unread}</span>}
      </button>
      {open && (
        <div className="dropdown">
          {items.length === 0 && <div>No notifications</div>}
          {items.map((n) => (
            <div key={n.id} className={n.is_read ? '' : 'unread'}>{n.message}
              <div className="small">{new Date(n.created_at).toLocaleString()}</div></div>
          ))}
        </div>
      )}
    </span>
  );
}
