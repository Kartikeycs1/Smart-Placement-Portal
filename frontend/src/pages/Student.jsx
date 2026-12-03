import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import Shell from '../Shell.jsx';
import Ring from '../Ring.jsx';
import AvatarEditor from '../AvatarEditor.jsx';

const BRANCHES = ['CSE', 'IT', 'ECE', 'EE', 'ME', 'CE'];
const Badge = ({ v }) => <span className={'badge ' + v}>{v}</span>;
const STATUS_PCT = { applied: 25, shortlisted: 60, selected: 100, rejected: 0 };
const NAV = [
  { to: '/student', label: 'Dashboard', icon: 'home', end: true },
  { to: '/student/drives', label: 'Drives', icon: 'briefcase' },
  { to: '/student/applications', label: 'Applications', icon: 'doc' },
  { to: '/student/profile', label: 'Profile', icon: 'user' },
];
const fmt = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function Student() {
  const view = useParams().view || 'dashboard';
  const go = useNavigate();
  const [profile, setProfile] = useState(null);
  const [drives, setDrives] = useState([]);
  const [apps, setApps] = useState([]);
  const [msg, setMsg] = useState(null);
  const [q, setQ] = useState('');
  const [photo, setPhoto] = useState(null);

  const load = async () => {
    const [p, d, a] = await Promise.all([api('/students/profile'), api('/drives/eligible'), api('/applications/mine')]);
    setProfile(p); setDrives(d); setApps(a);
    if (p.has_avatar) { const b = await api('/students/avatar'); setPhoto((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }); }
    else setPhoto((old) => { if (old) URL.revokeObjectURL(old); return null; });
  };
  useEffect(() => { load().catch((e) => setMsg({ t: 'err', m: e.message })); }, []);

  const run = async (fn) => {
    try { const r = await fn(); setMsg({ t: 'info', m: r?.message || 'Done' }); await load(); }
    catch (e) { setMsg({ t: 'err', m: e.message }); }
  };
  const apply = (id) => run(() => api(`/applications/drives/${id}/apply`, { method: 'POST' }));
  const save = (e) => { e.preventDefault(); run(() => api('/students/profile', { method: 'PUT', body: { ...profile, cgpa: Number(profile.cgpa), backlogs: Number(profile.backlogs) } })); };
  const savePhoto = async (blob) => {
    const fd = new FormData(); fd.append('avatar', blob, 'avatar.jpg');
    await api('/students/avatar', { method: 'POST', form: fd });
    await load(); setMsg({ t: 'info', m: 'Profile photo updated' });
  };
  const removePhoto = async () => { await api('/students/avatar', { method: 'DELETE' }); await load(); setMsg({ t: 'info', m: 'Profile photo removed' }); };
  const upload = (e) => { const fd = new FormData(); fd.append('resume', e.target.files[0]); run(() => api('/students/resume', { method: 'POST', form: fd })); };

  if (!profile) return <p style={{ padding: 24 }}>Loading… {msg && <span className="msg err">{msg.m}</span>}</p>;
  const set = (k) => (e) => setProfile({ ...profile, [k]: e.target.value });

  const first = profile.full_name.split(' ')[0];
  const initials = profile.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const avatar = (size) => <AvatarEditor url={photo} initials={initials} size={size} onSave={savePhoto} onRemove={removePhoto} />;
  const setCgpa = (e) => {
    let v = e.target.value;
    if (v === '') return setProfile({ ...profile, cgpa: '' });
    if (!/^\d{0,2}(\.\d{0,2})?$/.test(v)) return;
    if (Number(v) > 10) v = '10';
    setProfile({ ...profile, cgpa: v });
  };
  const needle = q.trim().toLowerCase();
  const shown = drives.filter((d) => !needle || `${d.title} ${d.company}`.toLowerCase().includes(needle));
  const open = drives.filter((d) => !d.applied);
  const moving = apps.filter((a) => ['shortlisted', 'selected'].includes(a.status)).length;

  // profile strength: only real, checkable fields
  const checks = [
    ['name', !!profile.full_name], ['branch', !!profile.branch], ['CGPA', Number(profile.cgpa) > 0],
    ['skills', !!(profile.skills || '').trim()], ['resume', !!profile.resume_path], ['TPO verification', !!profile.is_verified],
  ];
  const strength = Math.round((100 * checks.filter((c) => c[1]).length) / checks.length);
  const missing = checks.filter((c) => !c[1]).map((c) => c[0]);

  // next 6 days strip, marking days with an application deadline
  const today = new Date();
  const days = Array.from({ length: 6 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() + i); return d; });
  const deadlineDays = new Set(open.map((d) => new Date(d.deadline).toDateString()));
  const upcoming = [...open].sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).slice(0, 4);

  const DriveTable = ({ rows, detailed }) => (
    <div style={{ overflowX: 'auto' }}>
      <table>
        <thead><tr><th>Role</th><th>Company</th><th>Package</th><th>Deadline</th>{detailed && <th>Criteria</th>}<th></th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={detailed ? 6 : 5} className="small">No open drives match. New drives appear here once the TPO approves them.</td></tr>}
          {rows.map((d) => (
            <tr key={d.id}>
              <td><strong>{d.title}</strong>{detailed && <div className="small">{d.description}</div>}</td>
              <td>{d.company}</td>
              <td>{d.package_lpa ? `${d.package_lpa} LPA` : '—'}</td>
              <td>{fmt(d.deadline)}</td>
              {detailed && <td className="small">CGPA ≥ {d.min_cgpa} · backlogs ≤ {d.max_backlogs}<br />{d.branches.length ? d.branches.join(', ') : 'All branches'}</td>}
              <td><button className={d.applied ? 'btn-pill ghost' : 'btn-pill'} disabled={d.applied || !profile.is_verified} onClick={() => apply(d.id)}>{d.applied ? 'Applied ✓' : 'Apply'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const titles = {
    dashboard: ['Explore Your Drives', `Welcome back, ${first}. ${open.length} open ${open.length === 1 ? 'drive is' : 'drives are'} waiting for you.`],
    drives: ['Drives for you', 'Only drives that match your branch, CGPA and backlogs are shown.'],
    applications: ['My applications', 'Status and round results for every drive you applied to.'],
    profile: ['My profile', 'Keep your details accurate. The TPO verifies them.'],
  };

  return (
    <Shell name={profile.full_name} avatar={avatar(84)} nav={NAV} title={titles[view][0]} subtitle={titles[view][1]}
      search={view === 'dashboard' || view === 'drives' ? q : undefined} onSearch={view === 'dashboard' || view === 'drives' ? setQ : undefined}>
      {!profile.is_verified && <div className="msg info">Your account is waiting for TPO verification. You can browse drives, but applying unlocks after verification.</div>}
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}

      {view === 'dashboard' && (<>
        <div className="section-title"><h2>My Applications</h2><span className="small">{apps.length} applications | {moving} moving forward</span></div>
        {apps.length === 0 ? <div className="panel small" style={{ marginBottom: 20 }}>You have not applied yet. Pick a drive from the list below.</div> : (
          <div className="course-row">
            {apps.map((a) => {
              const last = a.results[a.results.length - 1];
              return (
                <div key={a.id} className="course-card">
                  <span className="chip">{a.company[0]}</span>
                  <div className="tile"><span className="glyph">{a.company[0]}</span></div>
                  <div className="cc-body">
                    <strong>{a.title}</strong><span className="small">{a.company}</span>
                    {last && <span className="small">{last.round}: {last.result}</span>}
                    <div className="cc-foot">
                      <Ring pct={STATUS_PCT[a.status]} color={a.status === 'rejected' ? 'var(--bad)' : 'var(--ok)'} text={a.status === 'rejected' ? '0%' : undefined} />
                      <Badge v={a.status} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="section-title"><h2>More Drives</h2></div>
        <div className="dash-grid">
          <div className="panel">
            <DriveTable rows={shown.slice(0, 5)} />
            <div style={{ textAlign: 'center', marginTop: 12 }}><button className="btn-pill ghost" onClick={() => go('/student/drives')}>See all drives</button></div>
          </div>
          <div className="side-stack">
            <div className="panel">
              <h3>Upcoming deadlines</h3>
              <div className="small">{today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
              <div className="cal-strip">
                {days.map((d, i) => (
                  <div key={i} className={'cal-day' + (deadlineDays.has(d.toDateString()) ? ' has' : '') + (i === 0 ? ' today' : '')}>
                    {String(d.getDate()).padStart(2, '0')}<small>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</small>
                  </div>
                ))}
              </div>
              <div className="deadline-list">
                {upcoming.length === 0 && <span className="small">No pending deadlines.</span>}
                {upcoming.map((d) => <div key={d.id}><span>{d.title}</span><span className="small">{fmt(d.deadline)}</span></div>)}
              </div>
            </div>
            <div className="panel" style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
              <Ring pct={strength} size={64} color="var(--primary)" />
              <div><h3 style={{ margin: 0 }}>Profile strength</h3>
                <span className="small">{missing.length ? `Still missing: ${missing.join(', ')}.` : 'Your profile is complete.'}</span></div>
            </div>
          </div>
        </div>

        <div className="progress-row">
          <div className="progress-bar">
            <strong>Progress</strong>
            <div className="track"><div className="fill" style={{ width: apps.length ? `${(100 * moving) / apps.length}%` : '0%' }} /></div>
            <span className="small">{moving}/{apps.length}</span>
          </div>
          <div className="panel" style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
            <span><strong>{apps.length}</strong> <span className="small">Applications</span></span>
            <span><strong>{open.length}</strong> <span className="small">Not applied yet</span></span>
            <span><strong>{profile.is_verified ? 'Verified' : 'Pending'}</strong> <span className="small">Account</span></span>
          </div>
        </div>
      </>)}

      {view === 'drives' && <div className="panel"><DriveTable rows={shown} detailed /></div>}

      {view === 'applications' && (
        <div className="panel" style={{ overflowX: 'auto' }}>
          <table><thead><tr><th>Company</th><th>Role</th><th>Status</th><th>Rounds</th></tr></thead><tbody>
            {apps.length === 0 && <tr><td colSpan="4" className="small">No applications yet.</td></tr>}
            {apps.map((a) => (<tr key={a.id}><td>{a.company}</td><td>{a.title}</td><td><Badge v={a.status} /></td>
              <td>{a.results.map((r, i) => <div key={i}>{r.seq}. {r.round}: <Badge v={r.result} /> {r.remarks && <span className="small">{r.remarks}</span>}</div>)}</td></tr>))}
          </tbody></table>
        </div>
      )}

      {view === 'profile' && (
        <form className="panel" onSubmit={save} style={{ maxWidth: 640 }}>
          <div className="profile-photo">{avatar(110)}<div><strong>Profile photo</strong><p className="small" style={{ margin: '4px 0 0' }}>Hover the photo and click Edit to upload, reposition or delete it.</p></div></div>
          <p className="small">{profile.email} · Roll no {profile.roll_no}. Changing branch, CGPA or backlogs needs TPO re-verification.</p>
          <label>Full name</label><input value={profile.full_name} onChange={set('full_name')} />
          <label>Branch</label><select value={profile.branch} onChange={set('branch')}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
          <div className="row"><div><label>CGPA</label><input type="number" step="0.01" min="0" max="10" value={profile.cgpa} onChange={setCgpa} onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()} /></div>
            <div><label>Backlogs</label><input type="number" min="0" value={profile.backlogs} onChange={set('backlogs')} /></div></div>
          <label>Skills (comma separated)</label><input value={profile.skills || ''} onChange={set('skills')} />
          <button>Save profile</button>
          <hr />
          <label>Resume (PDF, max 2 MB) {profile.resume_path && '— uploaded ✓'}</label>
          <input type="file" accept="application/pdf" onChange={upload} />
        </form>
      )}
    </Shell>
  );
}
