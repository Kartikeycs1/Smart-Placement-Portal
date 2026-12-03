import { NavLink } from 'react-router-dom';
import ThemeSwitcher from './ThemeSwitcher.jsx';
import Notifications from './Notifications.jsx';
import { getUser } from './api.js';

const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  briefcase: 'M4 8h16v11H4zM9 8V5h6v3',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  out: 'M10 4H5v16h5M14 8l5 4-5 4M19 12H9',
};
export const Icon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
);

export default function Shell({ name, nav, title, subtitle, search, onSearch, avatar, children }) {
  const user = getUser();
  const initials = (name || user?.email || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; };
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="side-user">
          {avatar || <div className="avatar">{initials}</div>}
          <strong>{name || user?.email}</strong>
          <div className="small" style={{ textTransform: 'capitalize' }}>{user?.role}</div>
        </div>
        <div className="side-nav">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ico"><Icon name={n.icon} /></span>{n.label}
            </NavLink>
          ))}
        </div>
        <button className="side-logout" onClick={logout}><span className="ico"><Icon name="out" /></span>Log out</button>
      </aside>
      <div className="content">
        <header className="page-head">
          <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
          <div className="head-tools">
            {onSearch && <div className="searchbox"><input placeholder="Search drives or companies" value={search} onChange={(e) => onSearch(e.target.value)} aria-label="Search" /></div>}
            <ThemeSwitcher />
            <Notifications />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
