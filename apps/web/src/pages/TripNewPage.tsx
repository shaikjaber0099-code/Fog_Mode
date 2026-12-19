import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { getIstDateString, istTimeToUtc, type WalkingPace } from '@fog-mode/shared';
import { STATION_DIRECTORY } from '../data/stations';
import { TripRoutePlannerPanel } from '../components/TripRoutePlannerPanel';
import { useNetworkExtension } from '../context/NetworkExtensionContext';
import { useFogMode, type AlertChannelChoice } from '../context/FogModeContext';

function StationAutocomplete({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (code: string) => void;
}) {
  const { dataSource } = useNetworkExtension();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);

  const allStations = dataSource.getStations().length > 0 ? dataSource.getStations() : STATION_DIRECTORY;
  const matches = allStations
    .filter(
    (s) =>
      s.code.toLowerCase().includes(query.toLowerCase()) ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      s.city.toLowerCase().includes(query.toLowerCase()),
  ).slice(0, 6);

  return (
    <div className="relative">
      <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
        {label}
        <input
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            setQuery(e.target.value);
            const exact = allStations.find(
              (s) => s.code.toLowerCase() === e.target.value.trim().toLowerCase(),
            );
            if (exact) onChange(exact.code);
          }}
          placeholder="Search code or city (e.g. BZA)"
          className="fm-input"
          aria-autocomplete="list"
        />
      </label>
      {open && matches.length > 0 && (
        <ul
          role="listbox"
          className="absolute inset-x-0 top-full z-20 m-0 mt-1 max-h-48 list-none overflow-y-auto rounded-xl border p-1 shadow-xl"
          style={{ background: 'var(--card)', borderColor: 'var(--line)' }}
        >
          {matches.map((s) => (
            <li key={s.code}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(s.code);
                  setQuery(`${s.code} · ${s.name}`);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:opacity-80"
                style={{ color: 'var(--ink)' }}
              >
                <span>
                  <b>{s.code}</b> · {s.name}
                </span>
                <span style={{ color: 'var(--mute)' }}>{s.city}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TripNewPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { addTrip } = useFogMode();
  const todayIst = getIstDateString(new Date().toISOString());

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [error, setError] = useState<string | null>(null);

  // Train A
  const [fromCode, setFromCode] = useState('SC');
  const [midCode, setMidCode] = useState('BZA');
  const [trainANo, setTrainANo] = useState('12728');
  const [trainAName, setTrainAName] = useState('Godavari Express');
  const [trainADep, setTrainADep] = useState('12:20');
  const [trainAArr, setTrainAArr] = useState('18:00');

  // Train B
  const [toCode, setToCode] = useState('MAS');
  const [trainBNo, setTrainBNo] = useState('12622');
  const [trainBName, setTrainBName] = useState('Tamil Nadu Express');
  const [trainBDep, setTrainBDep] = useState('18:45');
  const [trainBArr, setTrainBArr] = useState('01:05');

  // Buffer & alert preferences
  const [walkSpeed, setWalkSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [knownPlatform, setKnownPlatform] = useState(false);
  const [luggageExtra, setLuggageExtra] = useState(0);
  const [stepFree, setStepFree] = useState(false);
  const [alertChannel, setAlertChannel] = useState<AlertChannelChoice>('whatsapp');

  function nextStep() {
    setError(null);
    if (step === 0) {
      if (!trainANo.trim() || fromCode === midCode) {
        setError('Enter Train A number and choose different boarding & interchange stations.');
        return;
      }
    }
    if (step === 1) {
      if (!trainBNo.trim() || midCode === toCode) {
        setError('Enter Train B number and choose a destination different from the interchange.');
        return;
      }
    }
    setDir(1);
    setStep((s) => Math.min(2, s + 1));
  }

  function prevStep() {
    setError(null);
    setDir(-1);
    setStep((s) => Math.max(0, s - 1));
  }

  function handleSave() {
    const pace: WalkingPace =
      walkSpeed === 'slow' ? 'relaxed' : walkSpeed === 'fast' ? 'quick' : 'normal';
    const id = `trip-${Date.now().toString(36)}`;
    const aDepUtc = istTimeToUtc(todayIst, trainADep, 0);
    const aArrUtc = istTimeToUtc(todayIst, trainAArr, trainAArr < trainADep ? 1 : 0);
    const bShift = trainBDep < trainAArr ? 1 : 0;
    const bDepUtc = istTimeToUtc(todayIst, trainBDep, bShift);
    const bArrUtc = istTimeToUtc(todayIst, trainBArr, bShift + (trainBArr < trainBDep ? 1 : 0));

    addTrip({
      journey: {
        id,
        userId: 'local-user',
        trainA: {
          trainNo: trainANo.trim(),
          trainName: trainAName.trim() || `Train ${trainANo}`,
          fromCode,
          toCode: midCode,
          scheduledDepartureUtc: aDepUtc,
          scheduledArrivalUtc: aArrUtc,
          platform: knownPlatform ? '1' : null,
        },
        trainB: {
          trainNo: trainBNo.trim(),
          trainName: trainBName.trim() || `Train ${trainBNo}`,
          fromCode: midCode,
          toCode,
          scheduledDepartureUtc: bDepUtc,
          scheduledArrivalUtc: bArrUtc,
          platform: knownPlatform ? '4' : null,
        },
        interchangeCode: midCode,
        preferences: {
          pace,
          needsStepFree: stepFree,
          alertChannel: alertChannel === 'in_app' ? 'in_app_only' : 'email_and_app',
          email: 'passenger@example.com',
        },
        status: 'SAFE',
        active: true,
        simulated: true,
        suppressedAlertCount: 0,
        createdAtUtc: new Date().toISOString(),
        updatedAtUtc: new Date().toISOString(),
      },
      alertChannel,
      luggageExtraMinutes: luggageExtra,
      knownPlatform,
      label: `${fromCode} → ${midCode} → ${toCode} (${trainANo})`,
    });

    navigate('/');
  }

  const previewText = `[SIMULATED · ${alertChannel.toUpperCase()}] Fog Mode: ${trainANo} is running 28m late. Walk at ${midCode} takes ${walkSpeed === 'slow' ? '15–25' : walkSpeed === 'fast' ? '10–17' : '12–20'}m${luggageExtra ? ` (+${luggageExtra}m luggage)` : ''}. Train ${trainBNo} leaves ${trainBDep}. Backup options ready.`;

  return (
    <div className="mx-auto max-w-[680px]">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="fm-heading mb-0 text-2xl">ADD MY TRIP</h1>
        <span className="rounded-full bg-[#E8A317] px-2.5 py-0.5 text-[10px] font-bold text-[#1b1400]">
          SIMULATED
        </span>
      </div>

      <TripRoutePlannerPanel
        onPickPair={(p) => {
          setFromCode(p.fromCode);
          setMidCode(p.midCode);
          setToCode(p.toCode);
          setTrainANo(p.trainANo);
          setTrainAName(p.trainAName);
          setTrainADep(p.trainADep);
          setTrainAArr(p.trainAArr);
          setTrainBNo(p.trainBNo);
          setTrainBName(p.trainBName);
          setTrainBDep(p.trainBDep);
          setTrainBArr(p.trainBArr);
          setStep(2);
        }}
      />

      <section className="fm-card">
        {/* Progress bar */}
        <div className="mb-4 flex gap-2">
          {['Train A', 'Train B', 'Buffer & Alerts'].map((lbl, i) => (
            <div key={lbl} className="flex-1">
              <div
                className="h-1.5 rounded-full transition-colors duration-300"
                style={{ background: i <= step ? 'var(--info)' : 'var(--line)' }}
              />
              <div
                className="mt-1 text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: i === step ? 'var(--ink)' : 'var(--mute)' }}
              >
                {i + 1}. {lbl}
              </div>
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: dir > 0 ? 32 : -32, scale: 0.98 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir > 0 ? -32 : 32, scale: 0.95 }}
            transition={{ duration: reduced ? 0.15 : 0.28 }}
            className="space-y-3"
          >
            {step === 0 && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <StationAutocomplete label="Boarding station" value={fromCode} onChange={setFromCode} />
                  <StationAutocomplete label="Interchange station" value={midCode} onChange={setMidCode} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Train A number
                    <input value={trainANo} onChange={(e) => setTrainANo(e.target.value)} className="fm-input" />
                  </label>
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Train A name
                    <input value={trainAName} onChange={(e) => setTrainAName(e.target.value)} className="fm-input" />
                  </label>
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Departure (IST)
                    <input type="time" value={trainADep} onChange={(e) => setTrainADep(e.target.value)} className="fm-input" />
                  </label>
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Scheduled arrival (IST)
                    <input type="time" value={trainAArr} onChange={(e) => setTrainAArr(e.target.value)} className="fm-input" />
                  </label>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <StationAutocomplete label="Final destination" value={toCode} onChange={setToCode} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Train B number
                    <input value={trainBNo} onChange={(e) => setTrainBNo(e.target.value)} className="fm-input" />
                  </label>
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Train B name
                    <input value={trainBName} onChange={(e) => setTrainBName(e.target.value)} className="fm-input" />
                  </label>
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Departure (IST)
                    <input type="time" value={trainBDep} onChange={(e) => setTrainBDep(e.target.value)} className="fm-input" />
                  </label>
                  <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Arrival (IST)
                    <input type="time" value={trainBArr} onChange={(e) => setTrainBArr(e.target.value)} className="fm-input" />
                  </label>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <span className="mb-1.5 block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Walking speed
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(['slow', 'normal', 'fast'] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setWalkSpeed(spd)}
                        className={`fm-btn capitalize ${walkSpeed === spd ? 'on' : ''}`}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      checked={knownPlatform}
                      onChange={(e) => setKnownPlatform(e.target.checked)}
                      className="h-4 w-4"
                    />
                    I know the platform
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      checked={stepFree}
                      onChange={(e) => setStepFree(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Accessibility / step-free route
                  </label>
                </div>

                <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                  Luggage / accessibility extra buffer: {luggageExtra} min
                  <input
                    type="range"
                    min={0}
                    max={15}
                    value={luggageExtra}
                    onChange={(e) => setLuggageExtra(Number(e.target.value))}
                    className="mt-2 w-full accent-[#2F6FDE]"
                  />
                </label>

                <div>
                  <span className="mb-1.5 block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
                    Alert channel (all simulated)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['in_app', 'In-app'],
                        ['email', 'Email'],
                        ['sms', 'SMS'],
                        ['whatsapp', 'WhatsApp'],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setAlertChannel(id)}
                        className={`fm-btn ${alertChannel === id ? 'on' : ''}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div
                    className="mt-2.5 rounded-xl border border-dashed p-3 font-mono text-[11px] leading-relaxed"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
                  >
                    {previewText}
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {error && <p className="mt-3 text-xs font-semibold text-[#D64045]">{error}</p>}

        <div className="mt-5 flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--line)' }}>
          <button
            type="button"
            onClick={prevStep}
            disabled={step === 0}
            className="fm-btn"
          >
            Back
          </button>
          {step < 2 ? (
            <button type="button" onClick={nextStep} className="fm-btn go">
              Next →
            </button>
          ) : (
            <button type="button" onClick={handleSave} className="fm-btn go">
              Save &amp; start guarding
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
