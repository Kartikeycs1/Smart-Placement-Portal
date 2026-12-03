import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Login() {
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: f });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      window.location.href = '/' + user.role;
    } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="auth">
      <aside className="auth-aside">
        <h1>Campus drives, matched to your profile.</h1>
        <p>See only the drives you qualify for, apply in one click, and follow every round from aptitude to HR.</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <h2>Sign in</h2>
        {err && <div className="msg err">{err}</div>}
        <label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <label>Password</label><input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <p className="small" style={{ margin: '2px 0 10px', textAlign: 'right' }}><Link to="/forgot-password">Forgot password?</Link></p>
        <button>Sign in</button>
        <p className="small" style={{ marginTop: 14 }}>New here? <Link to="/register">Create a student or company account</Link></p>
      </form>
    </div>
  );
}
