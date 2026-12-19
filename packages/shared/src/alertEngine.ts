import { RISK_CONFIG } from './config.js';
import { diffMinutes, formatIstTime } from './time.js';
import type {
  AlertDecisionResult,
  AlertRecord,
  AlertTrigger,
  AlertUrgency,
  AlternativeTrain,
  Journey,
  RiskEvaluation,
  RiskStatus,
} from './types.js';

export interface AlertDecisionInput {
  journey: Journey;
  previousEvaluation: RiskEvaluation | null;
  currentEvaluation: RiskEvaluation;
  topAlternative: AlternativeTrain | null;
  recentAlerts: AlertRecord[]; // newest first or any order
  nowUtc: string;
  alertId?: string;
}

/**
 * Deterministic dedup fingerprint per PRD Section 8.5:
 * journeyId + status + conservative-buffer bucket (5 minutes).
 */
export function buildAlertFingerprint(
  journeyId: string,
  status: RiskStatus,
  conservativeBufferMinutes: number | null,
  trigger?: AlertTrigger,
): string {
  const bucket =
    conservativeBufferMinutes === null
      ? 'na'
      : String(Math.floor(conservativeBufferMinutes / RISK_CONFIG.dedupBucketMinutes));
  // Include trigger only when needed to distinguish distinct operational events
  // like recovery_safe or platform_change from an unrelated initial SAFE bucket.
  if (trigger === 'recovery_safe' || trigger === 'platform_change' || trigger === 'keep_watching') {
    return `${journeyId}|${status}|${bucket}|${trigger}`;
  }
  return `${journeyId}|${status}|${bucket}`;
}

function simPrefix(simulated: boolean): string {
  return simulated ? '[SIMULATED] ' : '';
}

function buildTimeToActInstruction(evalData: RiskEvaluation): {
  isActionCard: boolean;
  actionInstruction?: string;
} {
  const isUrgentWindow =
    evalData.minutesUntilTrainBDeparture <= RISK_CONFIG.timeToActThresholdMinutes &&
    (evalData.status === 'AT_RISK' || evalData.status === 'CRITICAL');

  if (!isUrgentWindow) {
    return { isActionCard: false };
  }

  if (evalData.trainBPlatform) {
    return {
      isActionCard: true,
      actionInstruction: `Walk now to Platform ${evalData.trainBPlatform} for Train B.`,
    };
  }
  return {
    isActionCard: true,
    actionInstruction: 'Ask station staff for the Train B platform immediately.',
  };
}

/**
 * Alert decision engine implementing PRD Section 8.5 table:
 * - Transition -> AT_RISK: send once (Warning)
 * - Transition -> CRITICAL: send immediately, bypass cooldown (Urgent)
 * - Same status, conservative buffer worsened >= 8m: send update (cooldown 10m)
 * - SAFE but conservative buffer < 15m and delay rising: in-app "keep watching" only
 * - INSUFFICIENT_DATA: one alert within 60m of arrival and data > 10m old (20m repeat cooldown)
 * - Recovery -> SAFE (post-hysteresis): send once (Info)
 * - Platform change: send only if status changes or transfer range shifts >= 3m
 * - Anything else: suppress and count as suppressed
 */
export function decideAlert(input: AlertDecisionInput): AlertDecisionResult {
  const { journey, previousEvaluation, currentEvaluation, topAlternative, recentAlerts, nowUtc } =
    input;

  const prevStatus = previousEvaluation?.status ?? null;
  const currStatus = currentEvaluation.status;
  const simulated = currentEvaluation.simulated || journey.simulated;
  const prefix = simPrefix(simulated);
  const id = input.alertId ?? `alert-${journey.id}-${Date.now()}`;

  const lastAlertOfTrigger = (trigger: AlertTrigger) =>
    recentAlerts
      .filter((a) => a.trigger === trigger)
      .sort((a, b) => Date.parse(b.timestampUtc) - Date.parse(a.timestampUtc))[0] ?? null;

  const lastAlertOfStatus = (status: RiskStatus) =>
    recentAlerts
      .filter((a) => a.status === status && !a.inAppOnly)
      .sort((a, b) => Date.parse(b.timestampUtc) - Date.parse(a.timestampUtc))[0] ?? null;

  const minutesSince = (iso: string) => {
    try {
      return diffMinutes(nowUtc, iso);
    } catch {
      return 9999;
    }
  };

  const makeAlert = (opts: {
    trigger: AlertTrigger;
    urgency: AlertUrgency;
    title: string;
    message: string;
    reason: string;
    inAppOnly: boolean;
    includeAlternative: boolean;
    forceActionCard?: boolean;
  }): AlertRecord => {
    const timeToAct = buildTimeToActInstruction(currentEvaluation);
    const fingerprint = buildAlertFingerprint(
      journey.id,
      currStatus,
      currentEvaluation.conservativeBufferMinutes,
      opts.trigger,
    );
    const altLine =
      opts.includeAlternative && topAlternative
        ? ` Next option: ${topAlternative.trainName} (${topAlternative.trainNo}) at ${formatIstTime(topAlternative.departureUtc)} — availability not verified.`
        : '';

    return {
      id,
      journeyId: journey.id,
      timestampUtc: nowUtc,
      fingerprint,
      trigger: opts.trigger,
      status: currStatus,
      urgency: opts.urgency,
      title: `${prefix}${opts.title}`,
      message: `${opts.message}${altLine}`,
      reason: opts.reason,
      isActionCard: opts.forceActionCard ?? timeToAct.isActionCard,
      actionInstruction: timeToAct.actionInstruction,
      inAppOnly: opts.inAppOnly,
      read: false,
      simulated,
      deliveryStatus: opts.inAppOnly ? 'in_app_only' : 'pending',
      topAlternative: opts.includeAlternative ? topAlternative : null,
      conservativeBufferMinutes: currentEvaluation.conservativeBufferMinutes,
    };
  };

  // 1. Transition to CRITICAL — immediate, bypass cooldown
  if (prevStatus !== null && prevStatus !== 'CRITICAL' && currStatus === 'CRITICAL') {
    const altText = topAlternative
      ? `Consider ${topAlternative.trainNo} at ${formatIstTime(topAlternative.departureUtc)}.`
      : 'Check station boards for the next departure.';
    return {
      action: 'send',
      alert: makeAlert({
        trigger: 'transition_critical',
        urgency: 'urgent',
        title: 'Connection now CRITICAL',
        message: `${currentEvaluation.explanation} ${altText}`,
        reason: `Status escalated ${prevStatus} → CRITICAL (best buffer ${currentEvaluation.bestBufferMinutes !== null ? Math.round(currentEvaluation.bestBufferMinutes) : '--'}m). Bypassed cooldown.`,
        inAppOnly: false,
        includeAlternative: true,
        forceActionCard: currentEvaluation.minutesUntilTrainBDeparture <= RISK_CONFIG.timeToActThresholdMinutes,
      }),
    };
  }

  // 2. Transition to AT_RISK — send once with reason and top alternative
  if (prevStatus !== null && prevStatus !== 'AT_RISK' && prevStatus !== 'CRITICAL' && currStatus === 'AT_RISK') {
    return {
      action: 'send',
      alert: makeAlert({
        trigger: 'transition_at_risk',
        urgency: 'warning',
        title: 'Connection at risk',
        message: currentEvaluation.explanation,
        reason: `Status transitioned ${prevStatus} → AT_RISK (conservative buffer ${currentEvaluation.conservativeBufferMinutes !== null ? Math.round(currentEvaluation.conservativeBufferMinutes) : '--'}m).`,
        inAppOnly: false,
        includeAlternative: true,
      }),
    };
  }

  // 3. Recovery to SAFE (after hysteresis) — send once
  if (
    prevStatus !== null &&
    (prevStatus === 'AT_RISK' || prevStatus === 'CRITICAL' || prevStatus === 'INSUFFICIENT_DATA') &&
    currStatus === 'SAFE'
  ) {
    return {
      action: 'send',
      alert: makeAlert({
        trigger: 'recovery_safe',
        urgency: 'info',
        title: "You're back on track",
        message: `Fog is clearing: ${currentEvaluation.explanation}`,
        reason: `Recovered ${prevStatus} → SAFE after hysteresis confirmation.`,
        inAppOnly: false,
        includeAlternative: false,
      }),
    };
  }

  // 4. INSUFFICIENT_DATA — one alert within 60m of arrival and data > 10m old (or outage), repeat >= 20m
  if (currStatus === 'INSUFFICIENT_DATA') {
    const within60 =
      currentEvaluation.minutesUntilTrainAArrival === null ||
      currentEvaluation.minutesUntilTrainAArrival <= RISK_CONFIG.insufficientAlertWindowMinutes;
    const isStaleOrOutage =
      currentEvaluation.dataQuality === 'OUTAGE' ||
      currentEvaluation.dataQuality === 'MISSING' ||
      (currentEvaluation.updateAgeMinutes !== null &&
        currentEvaluation.updateAgeMinutes > RISK_CONFIG.insufficientStaleAgeMinutes) ||
      currentEvaluation.confidence < RISK_CONFIG.insufficientConfidenceThreshold;

    if (!within60 || !isStaleOrOutage) {
      return {
        action: 'suppress',
        alert: null,
        suppressedReason: 'Insufficient data outside 60-minute alert window.',
      };
    }

    const lastInsuff = lastAlertOfTrigger('insufficient_data');
    if (lastInsuff && minutesSince(lastInsuff.timestampUtc) < RISK_CONFIG.insufficientAlertRepeatMinutes) {
      return {
        action: 'suppress',
        alert: null,
        suppressedReason: `INSUFFICIENT_DATA cooldown active (${RISK_CONFIG.insufficientAlertRepeatMinutes}m repeat guard).`,
      };
    }

    const urgency: AlertUrgency =
      (currentEvaluation.minutesUntilTrainBDeparture ?? 999) <= 45 ? 'warning' : 'info';
    return {
      action: 'send',
      alert: makeAlert({
        trigger: 'insufficient_data',
        urgency,
        title: "Can't see the train clearly",
        message: currentEvaluation.explanation,
        reason: `Data quality=${currentEvaluation.dataQuality}, age=${currentEvaluation.updateAgeMinutes ?? 'unknown'}m, confidence=${currentEvaluation.confidence}%.`,
        inAppOnly: false,
        includeAlternative: Boolean(topAlternative),
      }),
    };
  }

  // 5. Platform change — send only if transfer range changed by >= 3 minutes (status change handled above)
  if (previousEvaluation) {
    const prevPf = `${previousEvaluation.trainAPlatform ?? '?'}-${previousEvaluation.trainBPlatform ?? '?'}`;
    const currPf = `${currentEvaluation.trainAPlatform ?? '?'}-${currentEvaluation.trainBPlatform ?? '?'}`;
    const rangeDelta = Math.abs(
      currentEvaluation.transfer.maxMinutes - previousEvaluation.transfer.maxMinutes,
    );
    if (prevPf !== currPf && rangeDelta >= RISK_CONFIG.platformChangeMinDeltaMinutes) {
      return {
        action: 'send',
        alert: makeAlert({
          trigger: 'platform_change',
          urgency: 'warning',
          title: 'Platform change affects transfer time',
          message: `Transfer estimate updated to ${Math.round(currentEvaluation.transfer.minMinutes)}–${Math.round(currentEvaluation.transfer.maxMinutes)} minutes (${currentEvaluation.transfer.platformKnown ? `PF ${currentEvaluation.trainAPlatform} → PF ${currentEvaluation.trainBPlatform}` : 'platform unannounced'}).`,
          reason: `Transfer range shifted by ${Math.round(rangeDelta)}m (≥ ${RISK_CONFIG.platformChangeMinDeltaMinutes}m threshold).`,
          inAppOnly: false,
          includeAlternative: currStatus !== 'SAFE',
        }),
      };
    }
  }

  // 6. Same status, conservative buffer worsened by >= 8 minutes (cooldown 10 min)
  if (
    previousEvaluation &&
    prevStatus === currStatus &&
    previousEvaluation.conservativeBufferMinutes !== null &&
    currentEvaluation.conservativeBufferMinutes !== null
  ) {
    const worsen =
      previousEvaluation.conservativeBufferMinutes - currentEvaluation.conservativeBufferMinutes;
    if (worsen >= RISK_CONFIG.bufferWorsenThresholdMinutes) {
      const last = lastAlertOfStatus(currStatus);
      if (!last || minutesSince(last.timestampUtc) >= RISK_CONFIG.bufferWorsenCooldownMinutes) {
        return {
          action: 'send',
          alert: makeAlert({
            trigger: 'buffer_worsened',
            urgency: currStatus === 'CRITICAL' ? 'urgent' : 'warning',
            title: `Margin dropped by ${Math.round(worsen)} minutes`,
            message: currentEvaluation.explanation,
            reason: `Conservative buffer worsened by ${Math.round(worsen)}m (≥ ${RISK_CONFIG.bufferWorsenThresholdMinutes}m threshold).`,
            inAppOnly: false,
            includeAlternative: true,
          }),
        };
      }
      return {
        action: 'suppress',
        alert: null,
        suppressedReason: `Buffer worsened by ${Math.round(worsen)}m, but ${RISK_CONFIG.bufferWorsenCooldownMinutes}m cooldown is active.`,
      };
    }
  }

  // 7. SAFE but conservative buffer < 15 minutes and delay rising -> in-app "keep watching" only
  if (
    currStatus === 'SAFE' &&
    currentEvaluation.conservativeBufferMinutes !== null &&
    currentEvaluation.conservativeBufferMinutes < RISK_CONFIG.keepWatchingConservativeThresholdMinutes &&
    currentEvaluation.delayTrend === 'rising'
  ) {
    const lastWatch = lastAlertOfTrigger('keep_watching');
    if (!lastWatch || minutesSince(lastWatch.timestampUtc) >= 15) {
      return {
        action: 'send',
        alert: makeAlert({
          trigger: 'keep_watching',
          urgency: 'info',
          title: 'Keep watching Train A',
          message: `You are still SAFE, but your worst-case buffer is ${Math.round(currentEvaluation.conservativeBufferMinutes)} minutes and the delay is creeping upward. No email sent.`,
          reason: 'SAFE with conservative buffer < 15m and rising delay trend (in-app only).',
          inAppOnly: true,
          includeAlternative: false,
        }),
      };
    }
  }

  return {
    action: 'suppress',
    alert: null,
    suppressedReason: 'No meaningful status or buffer change worth interrupting the passenger.',
  };
}
