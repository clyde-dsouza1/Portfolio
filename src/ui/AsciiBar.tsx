import './ui.css';

type Props = {
  /** 0–100 */
  value: number;
  /** Number of cells. */
  cells?: number;
  /** Show the trailing percentage. */
  label?: boolean;
  className?: string;
};

/**
 * ASCII progress bar: [████████░░] 80%. Purely visual (aria-hidden): callers
 * provide the accessible value (text or a role="meter" wrapper).
 * The fill types in, stepped, when an ancestor gets `.is-in` or when it mounts with `.abar--play`.
 */
export function AsciiBar({ value, cells = 10, label = true, className = '' }: Props) {
  const v = Math.max(0, Math.min(100, value));
  const on = Math.round((v / 100) * cells);
  return (
    <span className={`abar ${className}`} aria-hidden="true" style={{ ['--cells' as string]: cells, ['--on' as string]: on }}>
      [
      <span className="abar__track">
        {'░'.repeat(cells)}
        <span className="abar__fill">{'█'.repeat(on)}</span>
      </span>
      ]{label && <span className="abar__pct"> {String(v).padStart(3, ' ')}%</span>}
    </span>
  );
}
