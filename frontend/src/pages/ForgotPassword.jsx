import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const r = await api('/auth/forgot-password', { method: 'POST', body: { email } }); setMsg({ t: 'info', m: r.message }); }
    catch (e2) { setMsg({ t: 'err', m: e2.message }); }
    setBusy(false);
  };
  return (
    <div className="auth">
      <aside className="auth-aside">
        <h1>Locked out? It happens.</h1>
        <p>Enter your account email and we will send a link to choose a new password. TPO accounts are reset by the placement office.</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <h2>Forgot password</h2>
        {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
        <label>Email</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <p className="small" style={{ marginTop: 14 }}><Link to="/login">Back to sign in</Link></p>
      </form>
    </div>
  );
}
