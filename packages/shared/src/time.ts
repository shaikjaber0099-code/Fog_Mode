const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Parses an ISO UTC timestamp string into epoch milliseconds.
 * Returns null when missing or invalid.
 */
export function parseUtcMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function addMinutesUtc(iso: string, minutes: number): string {
  const ms = parseUtcMs(iso);
  if (ms === null) throw new Error(`Invalid UTC timestamp: ${iso}`);
  return new Date(ms + minutes * 60_000).toISOString();
}

export function diffMinutes(laterIso: string, earlierIso: string): number {
  const a = parseUtcMs(laterIso);
  const b = parseUtcMs(earlierIso);
  if (a === null || b === null) {
    throw new Error(`Invalid UTC timestamps for diffMinutes: ${laterIso}, ${earlierIso}`);
  }
  return (a - b) / 60_000;
}

/**
 * Formats a UTC ISO timestamp in IST (HH:mm) using tabular 24-hour style.
 */
export function formatIstTime(iso: string | null | undefined): string {
  const ms = parseUtcMs(iso);
  if (ms === null) return '--:--';
  const ist = new Date(ms + IST_OFFSET_MS);
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Formats a UTC ISO timestamp in IST with short date (e.g., "19 Dec, 18:35").
 */
export function formatIstDateTime(iso: string | null | undefined): string {
  const ms = parseUtcMs(iso);
  if (ms === null) return '--';
  const ist = new Date(ms + IST_OFFSET_MS);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = ist.getUTCDate();
  const mon = months[ist.getUTCMonth()];
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  return `${day} ${mon}, ${hh}:${mm}`;
}

/**
 * Returns YYYY-MM-DD in IST for a given UTC timestamp.
 */
export function getIstDateString(iso: string): string {
  const ms = parseUtcMs(iso) ?? Date.now();
  const ist = new Date(ms + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Converts an IST calendar date (YYYY-MM-DD) + HH:mm + optional dayOffset
 * into a UTC ISO string. Correctly handles midnight crossings & date rollover.
 */
export function istTimeToUtc(istDate: string, hhmm: string, dayOffset = 0): string {
  const [y, m, d] = istDate.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  const utcMs = Date.UTC(y, m - 1, d + dayOffset, hh, mm, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

/**
 * Formats a duration in minutes as a calm human countdown, e.g. "1h 10m" or "18m" or "-06m".
 */
export function formatMinutesCompact(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '--';
  const rounded = Math.round(minutes);
  const sign = rounded < 0 ? '−' : '';
  const abs = Math.abs(rounded);
  if (abs >= 60) {
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    return `${sign}${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${sign}${abs}m`;
}

export function formatSignedMinutes(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '--';
  const rounded = Math.round(minutes);
  if (rounded > 0) return `+${rounded}m`;
  if (rounded < 0) return `−${Math.abs(rounded)}m`;
  return '0m';
}

export function formatMmSsCountdown(minutes: number): string {
  const clamped = Math.max(0, Math.round(minutes * 60));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
