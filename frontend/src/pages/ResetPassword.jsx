import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';

export default function ResetPassword() {
  const token = useSearchParams()[0].get('token') || '';
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [msg, setMsg] = useState(null);
  const [done, setDone] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (p1 !== p2) return setMsg({ t: 'err', m: 'The two passwords do not match.' });
    try { const r = await api('/auth/reset-password', { method: 'POST', body: { token, password: p1 } }); setMsg({ t: 'info', m: r.message }); setDone(true); }
    catch (e2) { setMsg({ t: 'err', m: e2.message }); }
  };
  return (
    <div className="auth">
      <aside className="auth-aside">
        <h1>Choose a new password.</h1>
        <p>Use at least 8 characters. The link works once and expires 30 minutes after it was sent.</p>
      </aside>
      <form className="auth-form" onSubmit={submit}>
        <h2>Reset password</h2>
        {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
        {!token && <div className="msg err">This reset link is incomplete. Request a new one.</div>}
        {!done && (<>
          <label>New password (min 8 chars)</label><input type="password" minLength={8} maxLength={72} required value={p1} onChange={(e) => setP1(e.target.value)} />
          <label>Confirm new password</label><input type="password" minLength={8} maxLength={72} required value={p2} onChange={(e) => setP2(e.target.value)} />
          <button disabled={!token}>Update password</button>
        </>)}
        <p className="small" style={{ marginTop: 14 }}>{done ? <Link to="/login">Go to sign in</Link> : <Link to="/forgot-password">Request a new link</Link>}</p>
      </form>
    </div>
  );
}
