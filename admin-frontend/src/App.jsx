import { useEffect, useState } from 'react';
import { api, getUser } from './api.js';
import Login from './pages/Login.jsx';
import Admin from './pages/Admin.jsx';

function Notifications() {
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
      <button className="link" onClick={toggle}>🔔 {unread > 0 && `(${unread})`}</button>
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

export default function App() {
  const [user, setUser] = useState(() => { const u = getUser(); return u?.role === 'admin' ? u : null; });
  const logout = () => { localStorage.clear(); setUser(null); };
  return (
    <>
      <nav>
        <strong>🛡️ TPO Admin Portal</strong>
        {user && <span><Notifications /><span style={{ marginLeft: 16 }}>{user.email}</span>
          <button className="link" onClick={logout}>Logout</button></span>}
      </nav>
      <main>{user ? <Admin /> : <Login onLogin={setUser} />}</main>
    </>
  );
}
