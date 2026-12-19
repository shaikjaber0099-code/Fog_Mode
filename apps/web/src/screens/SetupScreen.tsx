import { useEffect, useState } from 'react';
import {
  getIstDateString,
  istTimeToUtc,
  type AlertChannel,
  type Journey,
  type Station,
  type WalkingPace,
} from '@fog-mode/shared';
import { api, type SearchTrainResult } from '../api/client';

interface SetupScreenProps {
  stations: Station[];
  activeJourney?: Journey | null;
  onCreated: (journey: Journey) => void;
  onCancel?: () => void;
}

/**
 * Plan tab matching the reference HTML 4-step stepper + dashed vertical timeline,
 * wired to the real POST /api/journeys endpoint.
 */
export function SetupScreen({ stations, onCreated }: SetupScreenProps) {
  const todayIst = getIstDateString(new Date().toISOString());
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [fromCode, setFromCode] = useState('SC');
  const [midCode, setMidCode] = useState('BZA');
  const [toCode, setToCode] = useState('MAS');

  const [trainAOpts, setTrainAOpts] = useState<SearchTrainResult[]>([]);
  const [trainBOpts, setTrainBOpts] = useState<SearchTrainResult[]>([]);

  const [trainANo, setTrainANo] = useState('12728');
  const [trainAName, setTrainAName] = useState('Godavari Express');
  const [trainADep, setTrainADep] = useState('12:20');
  const [trainAArr, setTrainAArr] = useState('18:00');

  const [trainBNo, setTrainBNo] = useState('12622');
  const [trainBName, setTrainBName] = useState('Tamil Nadu Express');
  const [trainBDep, setTrainBDep] = useState('18:45');
  const [trainBArr, setTrainBArr] = useState('01:05');

  const [pace, setPace] = useState<WalkingPace>('normal');
  const [stepFree, setStepFree] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [email, setEmail] = useState('passenger@example.com');

  useEffect(() => {
    api.searchTrains(fromCode, midCode, todayIst).then((r) => setTrainAOpts(r.trains)).catch(() => {});
  }, [fromCode, midCode, todayIst]);

  useEffect(() => {
    api.searchTrains(midCode, toCode, todayIst).then((r) => setTrainBOpts(r.trains)).catch(() => {});
  }, [midCode, toCode, todayIst]);

  async function save() {
    setSaving(true);
    try {
      const aDepUtc = istTimeToUtc(todayIst, trainADep, 0);
      const aArrUtc = istTimeToUtc(todayIst, trainAArr, trainAArr < trainADep ? 1 : 0);
      const bShift = trainBDep < trainAArr ? 1 : 0;
      const bDepUtc = istTimeToUtc(todayIst, trainBDep, bShift);
      const bArrUtc = istTimeToUtc(todayIst, trainBArr, bShift + (trainBArr < trainBDep ? 1 : 0));

      const alertChannel: AlertChannel = emailAlerts ? 'email_and_app' : 'in_app_only';
      const res = await api.createJourney({
        trainA: {
          trainNo: trainANo,
          trainName: trainAName,
          fromCode,
          toCode: midCode,
          scheduledDepartureUtc: aDepUtc,
          scheduledArrivalUtc: aArrUtc,
          platform: '1',
        },
        trainB: {
          trainNo: trainBNo,
          trainName: trainBName,
          fromCode: midCode,
          toCode,
          scheduledDepartureUtc: bDepUtc,
          scheduledArrivalUtc: bArrUtc,
          platform: '4',
        },
        interchangeCode: midCode,
        preferences: { pace, needsStepFree: stepFree, alertChannel, email },
      });
      setStep(0);
      onCreated(res.journey);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="fm-card">
      <h3 className="fm-heading">PLAN JOURNEY · {step + 1}/4</h3>

      <div className="mb-3.5 flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <i
            key={i}
            className="h-1 flex-1 rounded-full transition-colors duration-300"
            style={{ background: i <= step ? 'var(--info)' : 'var(--line)' }}
          />
        ))}
      </div>

      {step === 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
              From
              <select
                value={fromCode}
                onChange={(e) => setFromCode(e.target.value)}
                className="fm-input"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
              Interchange
              <select
                value={midCode}
                onChange={(e) => setMidCode(e.target.value)}
                className="fm-input"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {trainAOpts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {trainAOpts.slice(0, 4).map((o) => (
                <button
                  key={o.trainNo}
                  type="button"
                  onClick={() => {
                    setTrainANo(o.trainNo);
                    setTrainAName(o.trainName);
                    setTrainADep(o.departureIst);
                    setTrainAArr(o.arrivalIst);
                  }}
                  className={`fm-btn text-[12px] ${trainANo === o.trainNo ? 'on' : ''}`}
                >
                  {o.trainNo} ({o.arrivalIst})
                </button>
              ))}
            </div>
          )}

          <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Train A
            <input
              value={`${trainANo} ${trainAName}`}
              onChange={(e) => {
                const [no, ...rest] = e.target.value.split(' ');
                setTrainANo(no || '');
                setTrainAName(rest.join(' ') || trainAName);
              }}
              className="fm-input"
            />
          </label>
          <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Scheduled arrival (IST)
            <input
              type="time"
              value={trainAArr}
              onChange={(e) => setTrainAArr(e.target.value)}
              className="fm-input"
            />
          </label>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Destination
            <select
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              className="fm-input"
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </label>

          {trainBOpts.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {trainBOpts.slice(0, 4).map((o) => (
                <button
                  key={o.trainNo}
                  type="button"
                  onClick={() => {
                    setTrainBNo(o.trainNo);
                    setTrainBName(o.trainName);
                    setTrainBDep(o.departureIst);
                    setTrainBArr(o.arrivalIst);
                  }}
                  className={`fm-btn text-[12px] ${trainBNo === o.trainNo ? 'on' : ''}`}
                >
                  {o.trainNo} ({o.departureIst})
                </button>
              ))}
            </div>
          )}

          <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Train B
            <input
              value={`${trainBNo} ${trainBName}`}
              onChange={(e) => {
                const [no, ...rest] = e.target.value.split(' ');
                setTrainBNo(no || '');
                setTrainBName(rest.join(' ') || trainBName);
              }}
              className="fm-input"
            />
          </label>
          <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
            Departure (IST)
            <input
              type="time"
              value={trainBDep}
              onChange={(e) => setTrainBDep(e.target.value)}
              className="fm-input"
            />
          </label>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <div>
            <span className="mb-1.5 block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
              Walking pace
            </span>
            <div className="flex flex-wrap gap-2">
              {(['relaxed', 'normal', 'quick'] as WalkingPace[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPace(p)}
                  className={`fm-btn capitalize ${pace === p ? 'on' : ''}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--ink)' }}>
            <input
              type="checkbox"
              checked={stepFree}
              onChange={(e) => setStepFree(e.target.checked)}
              className="h-4 w-4"
            />
            Step-free route (adds lift/ramp time)
          </label>

          <label className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--ink)' }}>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-4 w-4"
            />
            Email alerts via SNS (simulated locally)
          </label>

          {emailAlerts && (
            <label className="block text-[12px] font-semibold" style={{ color: 'var(--mute)' }}>
              Email address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="fm-input"
              />
            </label>
          )}
        </div>
      )}

      {step === 3 && (
        <ol
          className="mb-3 ml-1.5 list-none border-l-2 border-dashed pl-4"
          style={{ borderColor: 'var(--line)' }}
        >
          <li className="relative mb-3.5">
            <span
              className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--info)' }}
            />
            <b>{trainANo}</b> {fromCode} → {midCode}
            <br />
            <small style={{ color: 'var(--mute)' }}>Arrives {trainAArr} (scheduled IST)</small>
          </li>
          <li className="relative mb-3.5">
            <span
              className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--risk)' }}
            />
            <b>Interchange · {midCode}</b>
            <br />
            <small style={{ color: 'var(--mute)' }}>
              Pace: {pace}
              {stepFree ? ' · Step-free' : ''} · estimated transfer
            </small>
          </li>
          <li className="relative mb-2">
            <span
              className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--safe)' }}
            />
            <b>{trainBNo}</b> {midCode} → {toCode}
            <br />
            <small style={{ color: 'var(--mute)' }}>Departs {trainBDep} IST</small>
          </li>
        </ol>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className="fm-btn"
          style={{ visibility: step === 0 ? 'hidden' : 'visible' }}
        >
          Back
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => (step < 3 ? setStep((s) => s + 1) : save())}
          className="fm-btn go"
        >
          {step < 3 ? 'Next' : saving ? 'Starting…' : 'Start monitoring'}
        </button>
      </div>

      <p className="mt-3 text-[12px]" style={{ color: 'var(--mute)' }}>
        Uses SIMULATED timetable & updates until an authorized railway API is connected.
      </p>
    </section>
  );
}
