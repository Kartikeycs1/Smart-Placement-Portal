import { useState } from 'react';
import { api } from '../api.js';

const Aside = ({ h, p }) => (
  <aside className="auth-aside"><h1>{h}</h1><p>{p}</p></aside>
);

export function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const r = await api('/auth/forgot-password', { method: 'POST', body: { email, admin: true } }); setMsg({ t: 'info', m: r.message }); }
    catch (e2) { setMsg({ t: 'err', m: e2.message }); }
    setBusy(false);
  };
  return (
    <div className="auth">
      <Aside h="Locked out of the TPO account?" p="Enter the TPO email and we will send a link to choose a new password. The link works once and expires in 30 minutes." />
      <form className="auth-form" onSubmit={submit}>
        <h2>TPO forgot password</h2>
        {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
        <label>TPO email</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <p className="small" style={{ marginTop: 14 }}><button type="button" className="link" style={{ width: 'auto', margin: 0, padding: 0 }} onClick={onBack}>Back to sign in</button></p>
      </form>
    </div>
  );
}

export function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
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
      <Aside h="Choose a new password." p="Use at least 8 characters. After this you can sign in to the TPO portal with it." />
      <form className="auth-form" onSubmit={submit}>
        <h2>Reset TPO password</h2>
        {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
        {!token && <div className="msg err">This reset link is incomplete. Request a new one.</div>}
        {!done && (<>
          <label>New password (min 8 chars)</label><input type="password" minLength={8} maxLength={72} required value={p1} onChange={(e) => setP1(e.target.value)} />
          <label>Confirm new password</label><input type="password" minLength={8} maxLength={72} required value={p2} onChange={(e) => setP2(e.target.value)} />
          <button disabled={!token}>Update password</button>
        </>)}
        <p className="small" style={{ marginTop: 14 }}><a href="/">Go to sign in</a></p>
      </form>
    </div>
  );
}
