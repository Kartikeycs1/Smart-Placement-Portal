import { useState } from 'react';
import { api } from '../api.js';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EE', 'ME', 'CE'];

// stop characters that make no sense in these number fields
const blockKeys = (e) => { if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault(); };

export default function Register() {
  const [role, setRole] = useState('student');
  const [f, setF] = useState({ branch: 'CSE', backlogs: 0, cgpa: '' });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  // CGPA can't go above 10 (or below 0) and keeps at most 2 decimals, even while typing
  const setCgpa = (e) => {
    let v = e.target.value;
    if (v === '') return setF({ ...f, cgpa: '' });
    if (!/^\d{0,2}(\.\d{0,2})?$/.test(v)) return;
    if (Number(v) > 10) v = '10';
    setF({ ...f, cgpa: v });
  };
  const submit = async (e) => {
    e.preventDefault();
    try {
      const body = { ...f, role, cgpa: Number(f.cgpa), backlogs: Number(f.backlogs) };
      const r = await api('/auth/register', { method: 'POST', body });
      setMsg({ t: 'info', m: r.message });
    } catch (e2) { setMsg({ t: 'err', m: e2.message }); }
  };
  return (
    <div className="auth">
    <aside className="auth-aside">
      <h1>Create your placement account.</h1>
      <p>Students and companies register here. The TPO verifies each account before it can apply or post drives.</p>
    </aside>
    <form className="auth-form" onSubmit={submit}>
      <h2>Register</h2>
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
      <label>I am a</label>
      <select value={role} onChange={(e) => setRole(e.target.value)}><option value="student">Student</option><option value="company">Company / Recruiter</option></select>
      <label>Email</label><input type="email" required onChange={set('email')} />
      <label>Password (min 8 chars)</label><input type="password" minLength={8} required onChange={set('password')} />
      {role === 'student' ? (<>
        <label>Full name</label><input required onChange={set('full_name')} />
        <label>Roll number</label><input required onChange={set('roll_no')} />
        <label>Branch</label><select value={f.branch} onChange={set('branch')}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
        <div className="row"><div><label>CGPA</label><input type="number" step="0.01" min="0" max="10" required value={f.cgpa} onChange={setCgpa} onKeyDown={blockKeys} /></div>
        <div><label>Active backlogs</label><input type="number" min="0" max="50" step="1" value={f.backlogs} onChange={set('backlogs')} onKeyDown={blockKeys} /></div></div>
      </>) : (<>
        <label>Company name</label><input required onChange={set('name')} />
        <label>Website</label><input onChange={set('website')} />
        <label>About</label><textarea rows={3} onChange={set('description')} />
      </>)}
      <button>Create account</button>
    </form>
    </div>
  );
}
