/**
 * Deterministic inline SVG QR-like matrix for SIMULATED e-tickets (zero dependencies).
 */
export function SvgQrCode({ value, size = 104 }: { value: string; size?: number }) {
  const cells = 21;
  const seed = value.split('').reduce((acc, ch) => acc * 33 + ch.charCodeAt(0), 5381);

  const isFinder = (r: number, c: number) => {
    const inCorner = (rr: number, cc: number) => rr < 7 && cc < 7;
    return inCorner(r, c) || inCorner(r, cells - 1 - c) || inCorner(cells - 1 - r, c);
  };

  const finderOn = (r: number, c: number) => {
    const lr = r < 7 ? r : r >= cells - 7 ? r - (cells - 7) : 0;
    const lc = c < 7 ? c : c >= cells - 7 ? c - (cells - 7) : 0;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const rects: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      let on = false;
      if (isFinder(r, c)) {
        on = finderOn(r, c);
      } else {
        const bit = ((seed ^ (r * 73856093) ^ (c * 19349663)) >>> ((r + c) % 16)) & 1;
        on = bit === 1;
      }
      if (on) rects.push({ x: c, y: r });
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${cells} ${cells}`}
      role="img"
      aria-label={`Simulated QR code for ${value}`}
      className="rounded-lg bg-white p-1.5 shadow-sm"
    >
      <rect width={cells} height={cells} fill="#fff" />
      {rects.map((pt, i) => (
        <rect key={i} x={pt.x} y={pt.y} width={1} height={1} fill="#0E1B2C" />
      ))}
    </svg>
  );
}
