import { useEffect, useState } from 'react';
import { api, getUser } from '../api.js';
import Shell from '../Shell.jsx';
import AvatarEditor from '../AvatarEditor.jsx';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EE', 'ME', 'CE'];
const Badge = ({ v }) => <span className={'badge ' + v}>{v}</span>;
const NEXT = { applied: ['shortlisted', 'rejected'], shortlisted: ['selected', 'rejected'], selected: [], rejected: [] };

export default function Company() {
  const [drives, setDrives] = useState([]);
  const [sel, setSel] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [msg, setMsg] = useState(null);
  const [f, setF] = useState({ title: '', description: '', package_lpa: '', location: '', deadline: '', min_cgpa: 6, max_backlogs: 0, branches: [] });
  const [round, setRound] = useState({ name: '', seq: 1 });
  const [co, setCo] = useState(null);
  const [logo, setLogo] = useState(null);

  const loadCompany = async () => {
    const p = await api('/companies/profile');
    setCo(p);
    if (p.has_logo) { const b = await api('/companies/logo'); setLogo((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }); }
    else setLogo((old) => { if (old) URL.revokeObjectURL(old); return null; });
  };
  useEffect(() => { loadCompany().catch((e) => setMsg({ t: 'err', m: e.message })); }, []);
  const saveLogo = async (blob) => {
    const fd = new FormData(); fd.append('logo', blob, 'logo.jpg');
    await api('/companies/logo', { method: 'POST', form: fd });
    await loadCompany(); setMsg({ t: 'info', m: 'Company logo updated' });
  };
  const removeLogo = async () => { await api('/companies/logo', { method: 'DELETE' }); await loadCompany(); setMsg({ t: 'info', m: 'Company logo removed' }); };
  const companyName = co?.name || getUser()?.email?.split('@')[0] || '';
  const initials = companyName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

  const loadDrives = () => api('/drives/mine').then(setDrives).catch((e) => setMsg({ t: 'err', m: e.message }));
  useEffect(() => { loadDrives(); }, []);

  const open = async (d) => {
    setSel(d);
    const [a, r] = await Promise.all([api(`/drives/${d.id}/applicants`), api(`/drives/${d.id}/rounds`)]);
    setApplicants(a); setRounds(r); setRound({ name: '', seq: r.length + 1 });
  };
  const run = async (fn, reopen) => {
    try { const r = await fn(); setMsg({ t: 'info', m: r?.message || 'Done' }); if (reopen && sel) await open(sel); loadDrives(); }
    catch (e) { setMsg({ t: 'err', m: e.message }); }
  };

  const create = (e) => {
    e.preventDefault();
    run(() => api('/drives', { method: 'POST', body: { ...f, package_lpa: f.package_lpa ? Number(f.package_lpa) : null, min_cgpa: Number(f.min_cgpa), max_backlogs: Number(f.max_backlogs), deadline: new Date(f.deadline).toISOString() } })
      .then(() => ({ message: 'Drive submitted for TPO approval' })));
  };
  const toggleBranch = (b) => setF({ ...f, branches: f.branches.includes(b) ? f.branches.filter((x) => x !== b) : [...f.branches, b] });
  const resume = async (uid) => { const blob = await api(`/students/${uid}/resume`); window.open(URL.createObjectURL(blob)); };

  return (
    <Shell name={companyName} avatar={<AvatarEditor label="company logo" url={logo} initials={initials} size={84} onSave={saveLogo} onRemove={removeLogo} />} nav={[{ to: '/company', label: 'Dashboard', icon: 'home', end: true }]}
      title="Your placement drives" subtitle="Create drives, review applicants and record round results.">
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
      <form className="card" onSubmit={create}>
        <h2>Create placement drive</h2>
        <div className="row"><div><label>Job title</label><input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div><label>Package (LPA)</label><input type="number" step="0.1" value={f.package_lpa} onChange={(e) => setF({ ...f, package_lpa: e.target.value })} /></div>
          <div><label>Location</label><input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></div></div>
        <label>Description</label><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="row"><div><label>Application deadline</label><input type="datetime-local" required value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></div>
          <div><label>Min CGPA</label><input type="number" step="0.1" min="0" max="10" value={f.min_cgpa} onChange={(e) => setF({ ...f, min_cgpa: e.target.value })} /></div>
          <div><label>Max backlogs</label><input type="number" min="0" value={f.max_backlogs} onChange={(e) => setF({ ...f, max_backlogs: e.target.value })} /></div></div>
        <label>Allowed branches (none selected = all)</label>
        <div style={{ marginBottom: 10 }}>{BRANCHES.map((b) => <label key={b} style={{ marginRight: 12 }}><input type="checkbox" style={{ width: 'auto' }} checked={f.branches.includes(b)} onChange={() => toggleBranch(b)} /> {b}</label>)}</div>
        <button>Submit drive</button>
      </form>

      <div className="card"><h2>My drives</h2>
        <table><thead><tr><th>Title</th><th>Status</th><th>Deadline</th><th>Applicants</th><th></th></tr></thead><tbody>
          {drives.map((d) => (<tr key={d.id}><td>{d.title}</td><td><Badge v={d.status} /></td><td>{new Date(d.deadline).toLocaleString()}</td><td>{d.applicants}</td>
            <td><button className="ghost" onClick={() => open(d)}>Manage</button></td></tr>))}
        </tbody></table></div>

      {sel && (<div className="card"><h2>{sel.title}: applicants & rounds</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => api(`/drives/${sel.id}/rounds`, { method: 'POST', body: { name: round.name, seq: Number(round.seq) } }), true); }}>
          <input placeholder="Round name (Aptitude / Technical / HR)" required value={round.name} onChange={(e) => setRound({ ...round, name: e.target.value })} />
          <input type="number" min="1" value={round.seq} onChange={(e) => setRound({ ...round, seq: e.target.value })} />
          <button>Add round</button></form>
        <p className="small">Rounds: {rounds.map((r) => `${r.seq}. ${r.name}`).join(' → ') || 'none yet'}</p>
        <table><thead><tr><th>Student</th><th>Branch</th><th>CGPA</th><th>Status</th><th>Round result</th><th>Action</th></tr></thead><tbody>
          {applicants.map((a) => (<tr key={a.id}>
            <td>{a.full_name}<div className="small">{a.roll_no} · {a.skills}</div>{a.has_resume && <button className="ghost" onClick={() => resume(a.user_id)}>Resume</button>}</td>
            <td>{a.branch}</td><td>{a.cgpa}</td><td><Badge v={a.status} /></td>
            <td>{rounds.map((r) => { const res = a.results.find((x) => x.round_id === r.id);
              return (<div key={r.id}>{r.name}: {res ? <Badge v={res.result} /> : '—'}{' '}
                {['applied', 'shortlisted'].includes(a.status) && <>
                  <button className="ok" onClick={() => run(() => api(`/applications/${a.id}/results`, { method: 'POST', body: { round_id: r.id, result: 'pass' } }), true)}>Pass</button>{' '}
                  <button className="bad" onClick={() => run(() => api(`/applications/${a.id}/results`, { method: 'POST', body: { round_id: r.id, result: 'fail' } }), true)}>Fail</button></>}</div>); })}</td>
            <td>{NEXT[a.status].map((s) => <button key={s} className={s === 'rejected' ? 'bad' : 'ok'} style={{ marginRight: 4 }} onClick={() => run(() => api(`/applications/${a.id}/status`, { method: 'PATCH', body: { status: s } }), true)}>{s}</button>)}</td>
          </tr>))}
        </tbody></table></div>)}
    </Shell>
  );
}
