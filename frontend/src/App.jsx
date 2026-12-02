import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { api, getUser } from './api.js';
import ThemeSwitcher from './ThemeSwitcher.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Student from './pages/Student.jsx';
import Company from './pages/Company.jsx';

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
      <button className="link" onClick={toggle}>Alerts{unread > 0 && <span className="count">{unread}</span>}</button>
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

function Protected({ role, children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" />;
  if (user.role !== role) return <Navigate to="/" />;
  return children;
}

export default function App() {
  const user = getUser();
  const nav = useNavigate();
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); nav('/login'); window.location.reload(); };
  const home = user ? `/${user.role}` : '/login';
  return (
    <>
      <nav>
        <span className="brand"><span className="mark" />Placement Portal</span>
        <span>
          <ThemeSwitcher />
          {user ? (<><Notifications /><span className="who">{user.email}</span>
            <button className="link" onClick={logout}>Logout</button></>)
            : (<><Link to="/login">Login</Link><Link to="/register">Register</Link></>)}
        </span>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Navigate to={home} />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/student" element={<Protected role="student"><Student /></Protected>} />
          <Route path="/company" element={<Protected role="company"><Company /></Protected>} />
        </Routes>
      </main>
    </>
  );
}
