import { useEffect, useRef, useState } from 'react';

const VIEW = 280;   // on-screen crop size
const OUT = 256;    // saved image size (pixels)

// Profile picture with a hover "Edit" overlay and a crop / replace / remove dialog.
export default function AvatarEditor({ url, initials, size = 84, label = 'profile photo', onSave, onRemove }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="avatar avatar-btn" style={{ width: size, height: size, fontSize: size / 3 }}
        onClick={() => setOpen(true)} aria-label={`Edit ${label}`} title={`Edit ${label}`}>
        {url ? <img src={url} alt="Profile" /> : initials}
        <span className="avatar-hover"><svg viewBox="0 0 24 24" width={Math.max(16, size / 4)} height={Math.max(16, size / 4)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4l10-10-4-4L4 16zM13 7l4 4" /></svg>Edit</span>
      </button>
      {open && <Dialog label={label} url={url} initials={initials} onClose={() => setOpen(false)} onSave={onSave} onRemove={onRemove} />}
    </>
  );
}

function Dialog({ label, url, initials, onClose, onSave, onRemove }) {
  const canvas = useRef(null);
  const input = useRef(null);
  const drag = useRef(null);
  const [img, setImg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // draw the image into a canvas of side `s`, scaled from the on-screen view
  const draw = (c, s) => {
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, s, s);
    if (!img) return;
    const k = s / VIEW;
    const base = Math.max(VIEW / img.width, VIEW / img.height) * zoom;
    const w = img.width * base * k, h = img.height * base * k;
    ctx.drawImage(img, (s - w) / 2 + off.x * k, (s - h) / 2 + off.y * k, w, h);
  };
  useEffect(() => { if (canvas.current) draw(canvas.current, VIEW); });

  const limit = (o, z) => {
    const base = Math.max(VIEW / img.width, VIEW / img.height) * z;
    const mx = Math.max(0, (img.width * base - VIEW) / 2), my = Math.max(0, (img.height * base - VIEW) / 2);
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  };

  const pick = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) return setErr('Please choose an image file (JPG, PNG or WebP).');
    if (f.size > 10 * 1024 * 1024) return setErr('That image is too large. Choose one under 10 MB.');
    const i = new Image();
    i.onload = () => { setImg(i); setZoom(1); setOff({ x: 0, y: 0 }); setErr(''); URL.revokeObjectURL(i.src); };
    i.onerror = () => setErr('Could not read that image.');
    i.src = URL.createObjectURL(f);
  };

  const down = (e) => { if (!img) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - off.x, y: e.clientY - off.y }; };
  const move = (e) => { if (drag.current) setOff(limit({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }, zoom)); };
  const up = () => { drag.current = null; };
  const onZoom = (e) => { const z = Number(e.target.value); setZoom(z); setOff(limit(off, z)); };

  const save = async () => {
    setBusy(true); setErr('');
    try {
      const out = document.createElement('canvas');
      out.width = out.height = OUT;
      draw(out, OUT);
      const blob = await new Promise((r) => out.toBlob(r, 'image/jpeg', 0.85));
      await onSave(blob);
      onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  const remove = async () => {
    setBusy(true); setErr('');
    try { await onRemove(); onClose(); } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Edit ${label}`}>
        <h3 style={{ textTransform: 'capitalize' }}>{label}</h3>
        {err && <div className="msg err">{err}</div>}
        <div className="crop" onPointerDown={down} onPointerMove={move} onPointerUp={up} style={{ width: VIEW, height: VIEW, cursor: img ? 'grab' : 'default' }}>
          {img ? <canvas ref={canvas} width={VIEW} height={VIEW} />
            : url ? <img src={url} alt={`Current ${label}`} /> : <div className="crop-empty">{initials}</div>}
          <div className="crop-ring" />
        </div>
        {img ? (<>
          <label>Zoom</label>
          <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={onZoom} />
          <p className="small">Drag the photo to reposition it.</p>
        </>) : <p className="small">JPG, PNG or WebP. It is cropped to a square.</p>}
        <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
        <div className="modal-actions">
          <button type="button" className="ghost" disabled={busy} onClick={() => input.current.click()}>{url || img ? 'Choose another' : `Upload ${label.split(' ').pop()}`}</button>
          {img && <button type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : `Save ${label.split(' ').pop()}`}</button>}
          {!img && url && <button type="button" className="bad" disabled={busy} onClick={remove}>Delete {label.split(' ').pop()}</button>}
          <button type="button" className="ghost" disabled={busy} onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
