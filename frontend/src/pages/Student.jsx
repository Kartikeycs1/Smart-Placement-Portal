import { useEffect, useState } from 'react';
import { api } from '../api.js';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EE', 'ME', 'CE'];
const Badge = ({ v }) => <span className={'badge ' + v}>{v}</span>;

export default function Student() {
  const [tab, setTab] = useState('drives');
  const [profile, setProfile] = useState(null);
  const [drives, setDrives] = useState([]);
  const [apps, setApps] = useState([]);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    const [p, d, a] = await Promise.all([api('/students/profile'), api('/drives/eligible'), api('/applications/mine')]);
    setProfile(p); setDrives(d); setApps(a);
  };
  useEffect(() => { load().catch((e) => setMsg({ t: 'err', m: e.message })); }, []);

  const run = async (fn) => {
    try { const r = await fn(); setMsg({ t: 'info', m: r?.message || 'Done' }); await load(); }
    catch (e) { setMsg({ t: 'err', m: e.message }); }
  };
  const apply = (id) => run(() => api(`/applications/drives/${id}/apply`, { method: 'POST' }));
  const save = (e) => { e.preventDefault(); run(() => api('/students/profile', { method: 'PUT', body: { ...profile, cgpa: Number(profile.cgpa), backlogs: Number(profile.backlogs) } })); };
  const upload = (e) => { const fd = new FormData(); fd.append('resume', e.target.files[0]); run(() => api('/students/resume', { method: 'POST', form: fd })); };

  if (!profile) return <p>Loading… {msg && <span className="msg err">{msg.m}</span>}</p>;
  const set = (k) => (e) => setProfile({ ...profile, [k]: e.target.value });

  return (
    <>
      {!profile.is_verified && <div className="msg info">Your account is awaiting TPO verification. You can browse drives but cannot apply yet.</div>}
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
      <div className="tabs">
        {['drives', 'applications', 'profile'].map((t) => <button key={t} className={tab === t ? '' : 'ghost'} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'drives' && (<div className="card"><h2>Drives you are eligible for</h2>
        {drives.length === 0 && <p>No open drives match your profile yet. New drives show up here once the TPO approves them.</p>}
        {drives.map((d) => (
          <div key={d.id} className="card">
            <strong>{d.title}</strong> — {d.company} <span className="small">({d.location || 'Location TBA'})</span>
            <p>{d.description}</p>
            <p className="small">Package: {d.package_lpa ?? 'NA'} LPA · Min CGPA {d.min_cgpa} · Max backlogs {d.max_backlogs} · Branches: {d.branches.length ? d.branches.join(', ') : 'All'} · Deadline {new Date(d.deadline).toLocaleString()}</p>
            <button disabled={d.applied || !profile.is_verified} onClick={() => apply(d.id)}>{d.applied ? 'Applied ✓' : 'Apply'}</button>
          </div>))}
      </div>)}

      {tab === 'applications' && (<div className="card"><h2>My applications</h2>
        <table><thead><tr><th>Company</th><th>Role</th><th>Status</th><th>Rounds</th></tr></thead><tbody>
          {apps.map((a) => (<tr key={a.id}><td>{a.company}</td><td>{a.title}</td><td><Badge v={a.status} /></td>
            <td>{a.results.map((r, i) => <div key={i}>{r.seq}. {r.round}: <Badge v={r.result} /> {r.remarks && <span className="small">{r.remarks}</span>}</div>)}</td></tr>))}
        </tbody></table></div>)}

      {tab === 'profile' && (<form className="card" onSubmit={save}><h2>My profile</h2>
        <p className="small">{profile.email} · Roll no {profile.roll_no}. Changing branch, CGPA or backlogs requires TPO re-verification.</p>
        <label>Full name</label><input value={profile.full_name} onChange={set('full_name')} />
        <label>Branch</label><select value={profile.branch} onChange={set('branch')}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
        <div className="row"><div><label>CGPA</label><input type="number" step="0.01" min="0" max="10" value={profile.cgpa} onChange={set('cgpa')} /></div>
        <div><label>Backlogs</label><input type="number" min="0" value={profile.backlogs} onChange={set('backlogs')} /></div></div>
        <label>Skills (comma separated)</label><input value={profile.skills || ''} onChange={set('skills')} />
        <button>Save profile</button>
        <hr />
        <label>Resume (PDF, max 2 MB) {profile.resume_path && '— uploaded ✓'}</label>
        <input type="file" accept="application/pdf" onChange={upload} />
      </form>)}
    </>
  );
}
