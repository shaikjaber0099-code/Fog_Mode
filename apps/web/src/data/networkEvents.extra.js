// New alert templates ONLY for new network event types.
// Existing alertEngine.ts templates remain untouched.

export const NEW_EVENT_TEMPLATES = {
  platform_change: ({ trainNo, stationCode, fromPf, toPf, walkMin }) => ({
    title: `[SIMULATED] Platform changed: ${trainNo} at ${stationCode}`,
    body: `Train ${trainNo} moved from PF ${fromPf} to PF ${toPf}. Updated walking estimate: ~${walkMin} min. Availability not verified.`,
    severity: 'warning',
  }),
  outer_hold: ({ trainNo, stationCode, holdMinutes, blockingTrainNo }) => ({
    title: `[SIMULATED] Outer signal hold: ${trainNo} near ${stationCode}`,
    body: `Held ${holdMinutes} min at outer signal${blockingTrainNo ? ` while ${blockingTrainNo} clears the platform` : ''}. SIMULATED, not live railway data.`,
    severity: 'warning',
  }),
  diverted: ({ trainNo, fromStation, toStation, extraMinutes }) => ({
    title: `[SIMULATED] Diverted: ${trainNo}`,
    body: `Routed around ${fromStation} via ${toStation} (+${extraMinutes} min expected). SIMULATED event.`,
    severity: 'warning',
  }),
  fog_slowdown: ({ stationCode, zone, extraMinutes }) => ({
    title: `[SIMULATED] Dense fog slowdown (${zone}): ${stationCode}`,
    body: `Low visibility adding ~${extraMinutes} min delay across ${stationCode} corridor. SIMULATED, not live railway data.`,
    severity: extraMinutes >= 25 ? 'urgent' : 'warning',
  }),
  cancelled: ({ trainNo, trainName, stationCode }) => ({
    title: `[SIMULATED] Train cancelled: ${trainNo} ${trainName ?? ''}`.trim(),
    body: `Service ${trainNo} is cancelled at ${stationCode} in the current simulation. Check next trains from the catalog.`,
    severity: 'urgent',
  }),
};

export function formatNetworkEventAlert(type, payload, nowMin, id) {
  const fn = NEW_EVENT_TEMPLATES[type];
  if (!fn) return null;
  const tpl = fn(payload);
  return {
    id: id ?? `net-evt-${type}-${payload.trainNo ?? payload.stationCode ?? 'x'}-${Math.round(nowMin)}`,
    type,
    severity: tpl.severity,
    title: tpl.title,
    body: tpl.body,
    simMinutes: Math.round(nowMin),
    stationCode: payload.stationCode ?? null,
    trainNo: payload.trainNo ?? null,
    simulated: true,
    read: false,
  };
}
