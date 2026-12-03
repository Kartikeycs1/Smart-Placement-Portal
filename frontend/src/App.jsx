import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { getUser } from './api.js';
import ThemeSwitcher from './ThemeSwitcher.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Student from './pages/Student.jsx';
import Company from './pages/Company.jsx';

function Protected({ role, children }) {
  const user = getUser();
  if (!user) return <Navigate to="/login" />;
  if (user.role !== role) return <Navigate to="/" />;
  return children;
}

export default function App() {
  const user = getUser();
  const home = user ? `/${user.role}` : '/login';
  return (
    <>
      {!user && (
        <nav>
          <span className="brand"><span className="mark" />Placement Portal</span>
          <span><ThemeSwitcher /><Link to="/login">Login</Link><Link to="/register">Register</Link></span>
        </nav>
      )}
      <main className={user ? 'bare' : ''}>
        <Routes>
          <Route path="/" element={<Navigate to={home} />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/student/:view?" element={<Protected role="student"><Student /></Protected>} />
          <Route path="/company" element={<Protected role="company"><Company /></Protected>} />
        </Routes>
      </main>
    </>
  );
}
