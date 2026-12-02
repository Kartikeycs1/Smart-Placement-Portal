export default function Ring({ pct = 0, size = 36, color = 'var(--ok)', text }) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r, mid = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}%`}>
      <circle cx={mid} cy={mid} r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
      <circle cx={mid} cy={mid} r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round"
        strokeDasharray={`${(c * Math.min(pct, 100)) / 100} ${c}`} transform={`rotate(-90 ${mid} ${mid})`} />
      <text x={mid} y={mid} textAnchor="middle" dominantBaseline="central" fontSize={size > 50 ? 14 : 9} fontWeight="600" fill="currentColor">{text ?? `${pct}%`}</text>
    </svg>
  );
}
