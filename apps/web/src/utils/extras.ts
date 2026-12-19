import type { AlternativeTrain } from '@fog-mode/shared';
import { formatIstTime } from '@fog-mode/shared';

export type CoachClass = 'SL' | '3A' | '2A' | '1A' | 'CC';
export type AvailabilityStatus = 'AVL' | 'RAC' | 'WL';

export interface ClassAvailability {
  cls: CoachClass;
  status: AvailabilityStatus;
  label: string;
  confirmPct: number;
  baseFare: number;
  reservationFee: number;
  tatkalFee: number;
}

export interface BookableTrain {
  trainNo: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMinutes: number;
  bufferMinutes: number;
  feasibility: AlternativeTrain['feasibility'];
  bestCatch: boolean;
  classes: ClassAvailability[];
  confirmScore: number; // 0..100 for "Most likely to be confirmed"
}

export interface Passenger {
  id: string;
  name: string;
  age: number;
  gender: 'F' | 'M' | 'O';
  berth: 'Lower' | 'Middle' | 'Upper' | 'Side Lower' | 'Window' | 'No pref';
}

export interface SimulatedTicket {
  id: string;
  pnr: string;
  bookedAtUtc: string;
  trainNo: string;
  trainName: string;
  fromCode: string;
  toCode: string;
  departureUtc: string;
  arrivalUtc: string;
  coachClass: CoachClass;
  coach: string;
  seats: string[];
  passengers: Passenger[];
  tatkal: boolean;
  totalFare: number;
  paymentMethod: string;
  status: 'CONFIRMED (SIMULATED)';
}

export function buildBookableTrains(alts: AlternativeTrain[]): BookableTrain[] {
  const bestCandidate = alts.find((a) => a.feasibility === 'Comfortable') ?? alts[0];

  return alts.map((a, idx) => {
    const hash = Math.abs(
      a.trainNo.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7),
    );
    const makeCls = (
      cls: CoachClass,
      base: number,
      res: number,
      tatkal: number,
      seedOffset: number,
    ): ClassAvailability => {
      const roll = (hash + idx * 17 + seedOffset) % 10;
      if (roll >= 5) {
        const count = 4 + (roll * 7) % 38;
        return {
          cls,
          status: 'AVL',
          label: `AVL ${count}`,
          confirmPct: 98,
          baseFare: base,
          reservationFee: res,
          tatkalFee: tatkal,
        };
      }
      if (roll >= 3) {
        const rac = 2 + (roll * 3) % 18;
        return {
          cls,
          status: 'RAC',
          label: `RAC ${rac}`,
          confirmPct: 84,
          baseFare: base,
          reservationFee: res,
          tatkalFee: tatkal,
        };
      }
      const wl = 5 + (roll * 9) % 24;
      return {
        cls,
        status: 'WL',
        label: `WL ${wl}`,
        confirmPct: Math.max(25, 72 - wl * 2),
        baseFare: base,
        reservationFee: res,
        tatkalFee: tatkal,
      };
    };

    const classes: ClassAvailability[] = [
      makeCls('SL', 320, 20, 100, 1),
      makeCls('3A', 840, 40, 300, 3),
      makeCls('2A', 1210, 50, 400, 5),
      makeCls('1A', 2050, 60, 400, 7),
      makeCls('CC', 620, 40, 150, 9),
    ];

    const confirmScore = Math.max(...classes.map((c) => c.confirmPct));

    return {
      trainNo: a.trainNo,
      trainName: a.trainName,
      fromCode: a.fromCode,
      toCode: a.toCode,
      departureUtc: a.departureUtc,
      arrivalUtc: a.arrivalUtc,
      durationMinutes: a.durationMinutes,
      bufferMinutes: a.bufferMinutes,
      feasibility: a.feasibility,
      bestCatch: Boolean(bestCandidate && bestCandidate.trainNo === a.trainNo && bestCandidate.departureUtc === a.departureUtc),
      classes,
      confirmScore,
    };
  });
}

export function generateFakePnr(): string {
  const a = String(Math.floor(100 + Math.random() * 899));
  const b = String(Math.floor(1000000 + Math.random() * 8999999));
  return `SIM-${a}-${b}`;
}

export function assignMockSeats(cls: CoachClass, count: number): { coach: string; seats: string[] } {
  const prefix = cls === 'SL' ? 'S' : cls === '3A' ? 'B' : cls === '2A' ? 'A' : cls === '1A' ? 'H' : 'C';
  const coach = `${prefix}${1 + Math.floor(Math.random() * 4)}`;
  const start = 12 + Math.floor(Math.random() * 32);
  const seats = Array.from({ length: count }, (_, i) => `${coach}-${start + i}`);
  return { coach, seats };
}

export function computeFare(cls: ClassAvailability, passengerCount: number, tatkal: boolean) {
  const base = cls.baseFare * passengerCount;
  const reservation = cls.reservationFee * passengerCount;
  const tatkalCharge = tatkal ? cls.tatkalFee * passengerCount : 0;
  const subtotal = base + reservation + tatkalCharge;
  const gst = cls.cls === 'SL' ? 0 : Math.round(subtotal * 0.05);
  return { base, reservation, tatkalCharge, gst, total: subtotal + gst };
}

export function downloadIcsForTicket(ticket: SimulatedTicket): void {
  const toIcsDate = (iso: string) =>
    iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fog Mode//SIMULATED//EN',
    'BEGIN:VEVENT',
    `UID:${ticket.pnr}@fog-mode.simulated`,
    `DTSTAMP:${toIcsDate(new Date().toISOString())}`,
    `DTSTART:${toIcsDate(ticket.departureUtc)}`,
    `DTEND:${toIcsDate(ticket.arrivalUtc)}`,
    `SUMMARY:[SIMULATED] ${ticket.trainNo} ${ticket.trainName} (${ticket.fromCode} -> ${ticket.toCode})`,
    `DESCRIPTION:PNR ${ticket.pnr} | Coach ${ticket.coach} | Seats ${ticket.seats.join(', ')} | SIMULATED ticket, not valid for travel.`,
    `LOCATION:${ticket.fromCode} Railway Station`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fog-mode-${ticket.pnr}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildTicketShareText(ticket: SimulatedTicket): string {
  return `[SIMULATED] Fog Mode e-ticket\nTrain: ${ticket.trainNo} ${ticket.trainName}\nRoute: ${ticket.fromCode} -> ${ticket.toCode}\nDeparts: ${formatIstTime(ticket.departureUtc)} IST\nPNR: ${ticket.pnr}\nSeats: ${ticket.seats.join(', ')}\n(Simulated demo — not valid for travel)`;
}

/**
 * Optional station announcement chime (Web Audio API, OFF by default).
 */
export function playStationChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 soft railway chime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + i * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.16 + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.5);
    });
  } catch {
    // Ignore audio errors (autoplay policies, etc.)
  }
}

/**
 * Optional distant Indian express dual-tone horn (OFF by default).
 */
export function playDistantTrainHorn(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [164.81, 207.65].forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.03, ctx.currentTime + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.35);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 1.4);
    });
  } catch {
    // Ignore audio errors
  }
}

export function triggerHaptic(pattern: number | number[] = [120, 60, 160]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
}

export function estimatePlatformWalkMinutes(fromPf: number, toPf: number, stepFree: boolean): {
  minutes: [number, number];
  note: string;
} {
  if (!Number.isFinite(fromPf) || !Number.isFinite(toPf) || fromPf < 1 || toPf < 1) {
    return { minutes: [12, 20], note: 'Enter valid platform numbers (1–16).' };
  }
  const diff = Math.abs(Math.round(toPf) - Math.round(fromPf));
  if (diff === 0) {
    return { minutes: [2, 4], note: 'Same platform! Check coach position boards.' };
  }
  const baseMin = 4 + Math.min(10, diff * 1.1);
  const extra = stepFree ? 5 : 0;
  const lo = Math.round(baseMin + extra);
  const hi = Math.round(baseMin + 3 + (diff >= 6 ? 3 : 1) + extra);
  return {
    minutes: [lo, hi],
    note: diff >= 6
      ? `Crosses ${diff} platforms — allow extra time for foot overbridge crowd.`
      : `Moderate walk across ${diff} platform${diff > 1 ? 's' : ''}${stepFree ? ' (lift/ramp buffer included)' : ''}.`,
  };
}
