import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { formatIstTime, formatMinutesCompact } from '@fog-mode/shared';
import { SvgQrCode } from '../components/SvgQrCode';
import { SplitFlapText } from '../components/SplitFlapText';
import { useFogMode } from '../context/FogModeContext';
import {
  assignMockSeats,
  buildBookableTrains,
  buildTicketShareText,
  buildWhatsAppShareUrl,
  computeFare,
  downloadIcsForTicket,
  generateFakePnr,
  type ClassAvailability,
  type Passenger,
  type SimulatedTicket,
} from '../utils/extras';
import { IRCTC_URL } from '../config/irctc';
import { IrctcContinueAction } from '../features/irctc-handoff';

export function BookPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const {
    snap,
    savedPassengers,
    addSavedPassenger,
    addTicket,
    selectedBookingTrainNo,
    setSelectedBookingTrainNo,
    toast,
  } = useFogMode();

  const bookable = useMemo(() => buildBookableTrains(snap.alternatives), [snap.alternatives]);

  const [step, setStep] = useState(0); // 0..4
  const [dir, setDir] = useState<1 | -1>(1);
  const [sortBy, setSortBy] = useState<'best' | 'fastest' | 'earliest' | 'confirm'>('best');

  const initialTrain =
    bookable.find((t) => t.trainNo === selectedBookingTrainNo) ?? bookable[0] ?? null;
  const [pickedTrainNo, setPickedTrainNo] = useState<string>(initialTrain?.trainNo ?? '');
  const [pickedClass, setPickedClass] = useState<ClassAvailability['cls']>('3A');

  const [passengers, setPassengers] = useState<Passenger[]>([
    savedPassengers[0] ?? { id: 'px-1', name: 'Shaik Rahman', age: 23, gender: 'M', berth: 'Lower' },
  ]);
  const [tatkal, setTatkal] = useState(false);
  const [payMethod, setPayMethod] = useState<'upi' | 'card' | 'wallet'>('upi');
  const [processing, setProcessing] = useState(false);
  const [issuedTicket, setIssuedTicket] = useState<SimulatedTicket | null>(null);

  const sortedTrains = useMemo(() => {
    const list = [...bookable];
    if (sortBy === 'fastest') list.sort((a, b) => a.durationMinutes - b.durationMinutes);
    else if (sortBy === 'earliest')
      list.sort((a, b) => Date.parse(a.departureUtc) - Date.parse(b.departureUtc));
    else if (sortBy === 'confirm') list.sort((a, b) => b.confirmScore - a.confirmScore);
    else list.sort((a, b) => Number(b.bestCatch) - Number(a.bestCatch));
    return list;
  }, [bookable, sortBy]);

  const activeTrain = bookable.find((t) => t.trainNo === pickedTrainNo) ?? sortedTrains[0] ?? null;
  const activeCls =
    activeTrain?.classes.find((c) => c.cls === pickedClass) ?? activeTrain?.classes[1] ?? null;

  const fare = activeCls
    ? computeFare(activeCls, passengers.length, tatkal)
    : { base: 0, reservation: 0, tatkalCharge: 0, gst: 0, total: 0 };

  function go(next: number) {
    setDir(next > step ? 1 : -1);
    setStep(next);
  }

  function addBlankPassenger() {
    if (passengers.length >= 4) return;
    setPassengers((prev) => [
      ...prev,
      { id: `px-${Date.now()}`, name: '', age: 25, gender: 'M', berth: 'No pref' },
    ]);
  }

  function autofillPassenger(p: Passenger) {
    if (passengers.length >= 4 && passengers.every((x) => x.name.trim())) return;
    if (passengers.some((x) => x.name.toLowerCase() === p.name.toLowerCase())) return;
    setPassengers((prev) => [...prev.filter((x) => x.name.trim() !== ''), { ...p, id: `px-${Date.now()}` }].slice(0, 4));
  }

  function handlePay() {
    if (!activeTrain || !activeCls) return;
    setProcessing(true);
    window.setTimeout(() => {
      const pnr = generateFakePnr();
      const { coach, seats } = assignMockSeats(activeCls.cls, passengers.length);
      const validPassengers = passengers.filter((p) => p.name.trim());
      validPassengers.forEach((p) => addSavedPassenger(p));

      const ticket: SimulatedTicket = {
        id: `tkt-${Date.now().toString(36)}`,
        pnr,
        bookedAtUtc: new Date().toISOString(),
        trainNo: activeTrain.trainNo,
        trainName: activeTrain.trainName,
        fromCode: activeTrain.fromCode,
        toCode: activeTrain.toCode,
        departureUtc: activeTrain.departureUtc,
        arrivalUtc: activeTrain.arrivalUtc,
        coachClass: activeCls.cls,
        coach,
        seats,
        passengers: validPassengers.length > 0 ? validPassengers : passengers,
        tatkal,
        totalFare: fare.total,
        paymentMethod: payMethod.toUpperCase() + ' (mock)',
        status: 'CONFIRMED (SIMULATED)',
      };
      addTicket(ticket);
      setIssuedTicket(ticket);
      setProcessing(false);
      setSelectedBookingTrainNo(null);
      go(4);
      toast('Simulated e-ticket issued!');
    }, 1300);
  }

  const availColor = (st: ClassAvailability['status']) =>
    st === 'AVL' ? '#1F9D63' : st === 'RAC' ? '#E8A317' : '#D64045';

  return (
    <div className="mx-auto max-w-[780px] space-y-3">
      {/* Mandatory SIMULATED banner on EVERY step */}
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold"
        style={{
          background: 'rgba(232,163,23,0.16)',
          borderColor: 'rgba(232,163,23,0.55)',
          color: 'var(--ink)',
        }}
      >
        <span>
          Fog Mode does not book tickets or take payments. Final booking happens on the official
          IRCTC site.
        </span>
        <a
          href={IRCTC_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border px-2.5 py-1 text-[11px] font-bold hover:opacity-85"
          style={{ borderColor: 'var(--ink)', color: 'var(--ink)' }}
        >
          Book on IRCTC ↗
        </a>
      </div>

      {/* Tatkal helper card */}
      {step < 4 && (
        <div
          className="rounded-xl border px-3.5 py-2 text-[11px]"
          style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--mute)' }}
        >
          <b style={{ color: 'var(--ink)' }}>Tatkal helper (info tip):</b> AC classes open at{' '}
          <span className="font-mono font-bold">10:00 IST</span>, non-AC (SL) opens at{' '}
          <span className="font-mono font-bold">11:00 IST</span> one day before journey.
        </div>
      )}

      {/* Stepper indicator */}
      <div className="flex items-center gap-1.5">
        {['Train', 'Passengers', 'Fare', 'Payment', 'E-ticket'].map((lbl, i) => (
          <div key={lbl} className="flex-1">
            <div
              className="h-1.5 rounded-full transition-colors duration-300"
              style={{ background: i <= step ? 'var(--info)' : 'var(--line)' }}
            />
            <span
              className="mt-1 hidden text-[10px] font-semibold uppercase tracking-wider sm:block"
              style={{ color: i === step ? 'var(--ink)' : 'var(--mute)' }}
            >
              {i + 1}. {lbl}
            </span>
          </div>
        ))}
      </div>

      {/* Coach-coupling transition container */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={
            reduced
              ? { opacity: 0 }
              : { opacity: 0, x: dir > 0 ? 48 : -48, scale: 0.96 }
          }
          animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
          exit={
            reduced
              ? { opacity: 0 }
              : { opacity: 0, x: dir > 0 ? -42 : 42, scale: 0.9 }
          }
          transition={{ duration: reduced ? 0.15 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* STEP 1: Choose train */}
          {step === 0 && (
            <section className="fm-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="fm-heading mb-0">STEP 1 · CHOOSE ALTERNATIVE TRAIN</h2>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['best', 'Best catch'],
                      ['fastest', 'Fastest'],
                      ['earliest', 'Earliest'],
                      ['confirm', 'Most likely'],
                    ] as const
                  ).map(([id, lbl]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSortBy(id)}
                      className={`fm-btn px-2.5 py-1 text-[11px] ${sortBy === id ? 'on' : ''}`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {sortedTrains.map((tr) => {
                  const selected = activeTrain?.trainNo === tr.trainNo;
                  return (
                    <motion.article
                      key={tr.trainNo}
                      layoutId={`book-train-${tr.trainNo}`}
                      onClick={() => setPickedTrainNo(tr.trainNo)}
                      className="cursor-pointer rounded-xl border p-3.5 transition"
                      style={{
                        background: 'var(--bg)',
                        borderColor: selected ? 'var(--info)' : 'var(--line)',
                        boxShadow: selected ? '0 0 0 1px var(--info)' : undefined,
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold" style={{ color: 'var(--mute)' }}>
                              {tr.trainNo}
                            </span>
                            <b className="text-sm">{tr.trainName}</b>
                            {tr.bestCatch && (
                              <span className="rounded-full bg-[#1F9D63] px-2 py-0.5 text-[10px] font-bold text-white">
                                Best catch
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-mono text-xs tabular" style={{ color: 'var(--mute)' }}>
                            {formatIstTime(tr.departureUtc)} → {formatIstTime(tr.arrivalUtc)} ·{' '}
                            {formatMinutesCompact(tr.durationMinutes)}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-semibold" style={{ color: 'var(--mute)' }}>
                          {tr.feasibility}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {tr.classes.map((cls) => {
                          const isCls = selected && pickedClass === cls.cls;
                          return (
                            <button
                              key={cls.cls}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPickedTrainNo(tr.trainNo);
                                setPickedClass(cls.cls);
                              }}
                              className="rounded-lg border px-2 py-1 text-left font-mono text-[11px] transition"
                              style={{
                                borderColor: isCls ? availColor(cls.status) : 'var(--line)',
                                background: isCls ? `${availColor(cls.status)}22` : 'var(--card)',
                                color: 'var(--ink)',
                              }}
                            >
                              <b>{cls.cls}</b>{' '}
                              <span style={{ color: availColor(cls.status) }}>{cls.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </motion.article>
                  );
                })}
              </div>

              <div className="flex justify-end border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                <button
                  type="button"
                  disabled={!activeTrain}
                  onClick={() => go(1)}
                  className="fm-btn go"
                >
                  Continue with {activeTrain?.trainNo} ({pickedClass}) →
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: Passengers */}
          {step === 1 && (
            <section className="fm-card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="fm-heading mb-0">STEP 2 · PASSENGERS (UP TO 4)</h2>
                <button
                  type="button"
                  disabled={passengers.length >= 4}
                  onClick={addBlankPassenger}
                  className="fm-btn text-xs"
                >
                  + Add passenger
                </button>
              </div>

              {/* Saved passengers autofill */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span style={{ color: 'var(--mute)' }}>Saved autofill:</span>
                {savedPassengers.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => autofillPassenger(sp)}
                    className="fm-btn px-2 py-1 text-[11px]"
                  >
                    + {sp.name} ({sp.age}/{sp.gender})
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {passengers.map((p, i) => (
                  <div
                    key={p.id}
                    className="grid gap-2 rounded-xl border p-3 sm:grid-cols-4"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    <input
                      value={p.name}
                      onChange={(e) =>
                        setPassengers((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)),
                        )
                      }
                      placeholder={`Passenger ${i + 1} name`}
                      className="fm-input mt-0 sm:col-span-2"
                    />
                    <input
                      type="number"
                      min={1}
                      max={110}
                      value={p.age}
                      onChange={(e) =>
                        setPassengers((prev) =>
                          prev.map((x) =>
                            x.id === p.id ? { ...x, age: Number(e.target.value) } : x,
                          ),
                        )
                      }
                      placeholder="Age"
                      className="fm-input mt-0"
                    />
                    <div className="flex gap-1.5">
                      <select
                        value={p.gender}
                        onChange={(e) =>
                          setPassengers((prev) =>
                            prev.map((x) =>
                              x.id === p.id
                                ? { ...x, gender: e.target.value as Passenger['gender'] }
                                : x,
                            ),
                          )
                        }
                        className="fm-input mt-0"
                      >
                        <option value="M">M</option>
                        <option value="F">F</option>
                        <option value="O">O</option>
                      </select>
                      <select
                        value={p.berth}
                        onChange={(e) =>
                          setPassengers((prev) =>
                            prev.map((x) =>
                              x.id === p.id
                                ? { ...x, berth: e.target.value as Passenger['berth'] }
                                : x,
                            ),
                          )
                        }
                        className="fm-input mt-0"
                      >
                        <option value="Lower">Lower</option>
                        <option value="Middle">Middle</option>
                        <option value="Upper">Upper</option>
                        <option value="Side Lower">Side Lower</option>
                        <option value="Window">Window</option>
                        <option value="No pref">No pref</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                <button type="button" onClick={() => go(0)} className="fm-btn">
                  Back
                </button>
                <button type="button" onClick={() => go(2)} className="fm-btn go">
                  Review fare →
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Review & Fare breakdown */}
          {step === 2 && activeTrain && activeCls && (
            <section className="fm-card space-y-3">
              <h2 className="fm-heading">STEP 3 · REVIEW &amp; FARE BREAKDOWN</h2>
              <div className="rounded-xl border p-3 text-sm" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
                <b>
                  {activeTrain.trainNo} · {activeTrain.trainName}
                </b>
                <div className="font-mono text-xs" style={{ color: 'var(--mute)' }}>
                  {activeTrain.fromCode} {formatIstTime(activeTrain.departureUtc)} →{' '}
                  {activeTrain.toCode} {formatIstTime(activeTrain.arrivalUtc)} · Class {activeCls.cls} ·{' '}
                  {passengers.length} passenger(s)
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium" style={{ borderColor: 'var(--line)' }}>
                <span>Apply Tatkal quota surcharge (simulated)</span>
                <input
                  type="checkbox"
                  checked={tatkal}
                  onChange={(e) => setTatkal(e.target.checked)}
                  className="h-4 w-4 accent-[#2F6FDE]"
                />
              </label>

              <div className="space-y-1.5 rounded-xl border p-3.5 font-mono text-xs tabular" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
                <div className="flex justify-between">
                  <span>Base fare × {passengers.length}</span>
                  <span>₹{fare.base}</span>
                </div>
                <div className="flex justify-between">
                  <span>Reservation fee</span>
                  <span>₹{fare.reservation}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tatkal surcharge</span>
                  <span>₹{fare.tatkalCharge}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST ({activeCls.cls === 'SL' ? '0%' : '5%'})</span>
                  <span>₹{fare.gst}</span>
                </div>
                <div
                  className="flex justify-between border-t pt-2 text-sm font-bold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <span>Total (SIMULATED)</span>
                  <span>₹{fare.total}</span>
                </div>
              </div>

              <IrctcContinueAction
                trainNo={activeTrain.trainNo}
                trainName={activeTrain.trainName}
                fromCode={activeTrain.fromCode}
                toCode={activeTrain.toCode}
                departureUtc={activeTrain.departureUtc}
                travelClass={activeCls.cls}
                passengers={passengers}
                onBack={() => go(1)}
                onToast={toast}
              />
            </section>
          )}

          {/* STEP 4: Fake Payment */}
          {step === 3 && (
            <section className="fm-card space-y-3">
              <h2 className="fm-heading">STEP 4 · MOCK PAYMENT (NO REAL CHARGE)</h2>
              <p className="text-xs" style={{ color: 'var(--mute)' }}>
                Zero card numbers or bank credentials are collected here. Pick a simulated payment
                method to watch the e-ticket reveal.
              </p>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['upi', 'Mock UPI'],
                    ['card', 'Mock Card'],
                    ['wallet', 'Mock Wallet'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPayMethod(id)}
                    className={`fm-btn ${payMethod === id ? 'on' : ''}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {processing ? (
                <div className="rounded-xl border py-8 text-center" style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}>
                  <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-[#2F6FDE] border-t-transparent" />
                  <p className="text-sm font-semibold">Issuing simulated e-ticket…</p>
                </div>
              ) : (
                <div className="flex justify-between border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                  <button type="button" onClick={() => go(2)} className="fm-btn">
                    Back
                  </button>
                  <button type="button" onClick={handlePay} className="fm-btn go">
                    Simulate paying ₹{fare.total}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* STEP 5: E-ticket Reveal with punch-hole slot & stamp */}
          {step === 4 && issuedTicket && (
            <div className="space-y-3">
              <motion.section
                initial={reduced ? { opacity: 0 } : { y: -42, opacity: 0 }}
                animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                className="fm-card tk relative overflow-hidden"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--mute)' }}>
                      SIMULATED PNR
                    </div>
                    <SplitFlapText text={issuedTicket.pnr} size="sm" />
                    <h2 className="mt-2 font-bold text-lg">
                      {issuedTicket.trainNo} · {issuedTicket.trainName}
                    </h2>
                    <p className="font-mono text-xs tabular" style={{ color: 'var(--mute)' }}>
                      {issuedTicket.fromCode} {formatIstTime(issuedTicket.departureUtc)} →{' '}
                      {issuedTicket.toCode} {formatIstTime(issuedTicket.arrivalUtc)} · Coach{' '}
                      <b>{issuedTicket.coach}</b> · Seats <b>{issuedTicket.seats.join(', ')}</b>
                    </p>
                  </div>

                  <SvgQrCode value={issuedTicket.pnr} size={96} />
                </div>

                {/* Confirmed stamp animation */}
                <motion.div
                  initial={reduced ? { opacity: 1 } : { scale: 2.2, rotate: -14, opacity: 0 }}
                  animate={{ scale: 1, rotate: -8, opacity: 0.92 }}
                  transition={{ delay: reduced ? 0 : 0.35, type: 'spring', stiffness: 320, damping: 16 }}
                  className="pointer-events-none absolute right-6 bottom-12 rounded-lg border-2 border-[#1F9D63] px-3 py-1 font-mono text-xs font-extrabold uppercase tracking-widest text-[#1F9D63]"
                >
                  CONFIRMED (SIMULATED)
                </motion.div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-dashed pt-3" style={{ borderColor: 'var(--line)' }}>
                  <button
                    type="button"
                    onClick={() => downloadIcsForTicket(issuedTicket)}
                    className="fm-btn"
                  >
                    Add to calendar (.ics)
                  </button>
                  <a
                    href={buildWhatsAppShareUrl(buildTicketShareText(issuedTicket))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fm-btn inline-flex items-center"
                  >
                    Share on WhatsApp
                  </a>
                  <button type="button" onClick={() => window.print()} className="fm-btn">
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/tickets')}
                    className="fm-btn go"
                  >
                    View My tickets
                  </button>
                </div>
              </motion.section>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
