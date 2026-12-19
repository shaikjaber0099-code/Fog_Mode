import { useNavigate } from 'react-router-dom';
import { formatIstTime } from '@fog-mode/shared';
import { SvgQrCode } from '../components/SvgQrCode';
import { useFogMode } from '../context/FogModeContext';
import {
  buildTicketShareText,
  buildWhatsAppShareUrl,
  downloadIcsForTicket,
} from '../utils/extras';

export function TicketsPage() {
  const navigate = useNavigate();
  const { tickets, deleteTicket } = useFogMode();

  return (
    <div className="mx-auto max-w-[680px] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="fm-heading mb-0 text-2xl">MY TICKETS (SIMULATED)</h1>
        <button type="button" onClick={() => navigate('/book')} className="fm-btn go">
          + Book simulated ticket
        </button>
      </div>

      {tickets.length === 0 ? (
        <section className="fm-card py-10 text-center">
          <p className="text-sm font-semibold">No simulated tickets yet</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--mute)' }}>
            Complete the simulated rebooking flow to save an e-ticket locally.
          </p>
          <button type="button" onClick={() => navigate('/book')} className="fm-btn go mt-4">
            Open booking flow
          </button>
        </section>
      ) : (
        tickets.map((tkt) => (
          <article key={tkt.id} className="fm-card tk">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded bg-[#E8A317] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#1b1400]">
                  SIMULATED · NOT VALID FOR TRAVEL
                </span>
                <h2 className="mt-1.5 font-bold">
                  {tkt.trainNo} · {tkt.trainName}
                </h2>
                <p className="font-mono text-xs tabular" style={{ color: 'var(--mute)' }}>
                  PNR {tkt.pnr} · {tkt.fromCode} {formatIstTime(tkt.departureUtc)} → {tkt.toCode}{' '}
                  {formatIstTime(tkt.arrivalUtc)}
                </p>
                <p className="mt-1 text-xs" style={{ color: 'var(--ink)' }}>
                  Coach <b>{tkt.coach}</b> · Seats <b>{tkt.seats.join(', ')}</b> · ₹{tkt.totalFare}
                </p>
              </div>
              <SvgQrCode value={tkt.pnr} size={74} />
            </div>

            <div className="mt-3 flex flex-wrap gap-2 border-t border-dashed pt-2.5" style={{ borderColor: 'var(--line)' }}>
              <button type="button" onClick={() => downloadIcsForTicket(tkt)} className="fm-btn text-xs">
                .ics
              </button>
              <a
                href={buildWhatsAppShareUrl(buildTicketShareText(tkt))}
                target="_blank"
                rel="noopener noreferrer"
                className="fm-btn inline-flex items-center text-xs"
              >
                WhatsApp
              </a>
              <button type="button" onClick={() => deleteTicket(tkt.id)} className="fm-btn text-xs">
                Remove
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}
