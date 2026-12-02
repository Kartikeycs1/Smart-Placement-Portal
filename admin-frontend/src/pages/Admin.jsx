import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [drives, setDrives] = useState([]);
  const [rep, setRep] = useState(null);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    try {
      const [u, d, r] = await Promise.all([api('/admin/users/pending'), api('/drives/pending'), api('/admin/reports/summary')]);
      setUsers(u); setDrives(d); setRep(r);
    } catch (e) { setMsg(e.message); }
  };
  useEffect(() => { load(); }, []);

  const act = async (fn) => { try { await fn(); await load(); } catch (e) { setMsg(e.message); } };
  const exportCsv = async () => {
    const blob = await api('/admin/reports/export.csv');
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'placements.csv'; a.click();
  };

  return (
    <>
      {msg && <div className="msg err">{msg}</div>}
      {rep && (<div className="card"><h2>Placement overview</h2>
        <div className="stats">{[['Students', rep.totals.students], ['Active drives', rep.totals.drives], ['Applications', rep.totals.applications], ['Placed', rep.totals.placed]].map(([k, v]) => <div key={k} className="card stat"><b>{v}</b>{k}</div>)}</div>
        <p>Package (selected): avg {rep.packages.avg_lpa ?? '—'} · max {rep.packages.max_lpa ?? '—'} · min {rep.packages.min_lpa ?? '—'} LPA</p>
        <div className="row"><div><h3>Branch-wise</h3><table><thead><tr><th>Branch</th><th>Total</th><th>Placed</th></tr></thead><tbody>
          {rep.branchWise.map((b) => <tr key={b.branch}><td>{b.branch}</td><td>{b.total}</td><td>{b.placed}</td></tr>)}</tbody></table></div>
          <div><h3>Company-wise</h3><table><thead><tr><th>Company</th><th>Selected</th></tr></thead><tbody>
            {rep.companyWise.map((c) => <tr key={c.company}><td>{c.company}</td><td>{c.selected}</td></tr>)}</tbody></table></div></div>
        <button onClick={exportCsv}>Export placed students (CSV)</button></div>)}

      <div className="card"><h2>Pending verifications</h2>
        {users.length === 0 && <p className="small">Nothing waiting.</p>}
        <table><tbody>{users.map((u) => (<tr key={u.id}><td>{u.name}<div className="small">{u.email} · {u.role}</div></td>
          <td>{u.role === 'student' ? `${u.roll_no} · ${u.branch} · CGPA ${u.cgpa} · backlogs ${u.backlogs}` : u.website}</td>
          <td><button className="ok" onClick={() => act(() => api(`/admin/users/${u.id}/verify`, { method: 'PATCH' }))}>Verify</button></td></tr>))}</tbody></table></div>

      <div className="card"><h2>Drives awaiting approval</h2>
        {drives.length === 0 && <p className="small">Nothing waiting.</p>}
        {drives.map((d) => (<div key={d.id} className="card"><strong>{d.title}</strong> — {d.company}
          <p className="small">{d.package_lpa ?? 'NA'} LPA · CGPA ≥ {d.min_cgpa} · backlogs ≤ {d.max_backlogs} · {d.branches.length ? d.branches.join(', ') : 'All branches'} · deadline {new Date(d.deadline).toLocaleString()}</p>
          <button className="ok" onClick={() => act(() => api(`/drives/${d.id}/status`, { method: 'PATCH', body: { status: 'approved' } }))}>Approve</button>{' '}
          <button className="bad" onClick={() => act(() => api(`/drives/${d.id}/status`, { method: 'PATCH', body: { status: 'rejected' } }))}>Reject</button></div>))}</div>
    </>
  );
}
