import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onLogin }) {
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try {
      const { token, user } = await api('/auth/admin-login', { method: 'POST', body: f });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLogin(user);
    } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="auth">
      <aside className="auth-aside">
        <h1>Verify, approve, report.</h1>
        <p>Check student and company accounts, approve placement drives, and export final placement numbers.</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <h2>TPO sign in</h2>
        {err && <div className="msg err">{err}</div>}
        <label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <label>Password</label><input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <button>Sign in</button>
      </form>
    </div>
  );
}
