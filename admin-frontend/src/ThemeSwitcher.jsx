import { useState } from 'react';

const THEMES = [
  { id: 'daylight', label: 'Daylight', color: '#2b3f9e' },
  { id: 'night', label: 'Night', color: '#1d2642' },
  { id: 'banyan', label: 'Banyan', color: '#1f6f54' },
  { id: 'plum', label: 'Plum', color: '#8c2f5e' },
];

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'daylight');
  const pick = (id) => {
    document.documentElement.dataset.theme = id;
    localStorage.setItem('theme', id);
    setTheme(id);
  };
  return (
    <span className="themes" role="group" aria-label="Colour theme">
      {THEMES.map((t) => (
        <button key={t.id} className="swatch" style={{ background: t.color }} title={t.label}
          aria-label={t.label + ' theme'} aria-pressed={theme === t.id} onClick={() => pick(t.id)} />
      ))}
    </span>
  );
}
