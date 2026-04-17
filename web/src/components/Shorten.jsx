export function Shorten({ value, len = 10 }) {
  if (!value) return <span className="hash">—</span>;
  const s = String(value);
  if (s.length <= len * 2 + 3) return <span className="hash">{s}</span>;
  return <span className="hash" title={s}>{s.slice(0, len)}…{s.slice(-len)}</span>;
}
