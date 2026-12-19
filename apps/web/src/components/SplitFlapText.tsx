interface SplitFlapTextProps {
  text: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const FONT_SIZE: Record<NonNullable<SplitFlapTextProps['size']>, string> = {
  sm: '14px',
  md: '22px',
  lg: '34px',
  xl: '38px',
};

/**
 * Always-visible departure-board split-flap digits.
 * Re-triggers a clean CSS rotateX flip when a character changes without hiding it.
 */
export function SplitFlapText({ text, size = 'lg', className = '' }: SplitFlapTextProps) {
  const chars = Array.from(text);

  return (
    <span
      className={`fm-flap-row ${className}`}
      style={{ fontSize: FONT_SIZE[size] }}
      aria-label={text}
    >
      {chars.map((ch, idx) => (
        <span key={idx} className="fm-flap-char" aria-hidden="true" style={{ perspective: '220px' }}>
          <span
            key={`${idx}-${ch}`}
            className="fm-flap-flip"
            style={{ animationDelay: `${idx * 18}ms` }}
          >
            {ch}
          </span>
        </span>
      ))}
    </span>
  );
}
