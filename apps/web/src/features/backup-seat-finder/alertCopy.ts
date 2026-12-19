import type { BackupAlertKind, RankedBackupTrain } from './types';

export interface BackupAlertMessage {
  kind: BackupAlertKind;
  text: string;
}

/**
 * Generates the NEW backup-seat alert copy without touching existing alert templates.
 */
export function buildBackupAlertCopy(ranked: RankedBackupTrain[]): BackupAlertMessage {
  const best = ranked[0];
  if (!best) {
    return {
      kind: 'none',
      text: 'No seats on next trains. Try Tatkal, general coach or a bus.',
    };
  }

  const confirmed = best.rankedClasses.filter((c) => c.info.status === 'AVAILABLE' && c.cls !== 'GN');
  const full = best.rankedClasses.filter((c) => c.info.status === 'WL' || c.info.status === 'REGRET');

  if (confirmed.length > 0) {
    const availList = confirmed
      .slice(0, 2)
      .map((c) => `${c.cls}: ${c.info.seats} seats`)
      .join(', ');
    const fullNote = full[0] ? ` ${full[0].cls} full.` : '';
    return {
      kind: 'seats',
      text: `Connection at risk. Best backup: ${best.availability.trainNo} at ${best.availability.dep}. ${availList}.${fullNote}`,
    };
  }

  const racOrWl = best.rankedClasses.filter(
    (c) => c.info.status === 'RAC' || c.info.status === 'WL',
  );
  if (racOrWl.length > 0) {
    const summary = racOrWl
      .slice(0, 2)
      .map((c) =>
        c.info.status === 'RAC'
          ? `${c.cls}: RAC ${c.info.seats}`
          : `${c.cls}: WL ${c.info.wlPos ?? '?'} (${c.info.confirmChance} chance)`,
      )
      .join(', ');
    return {
      kind: 'rac_wl_only',
      text: `No confirmed seats on ${best.availability.trainNo}. ${summary}. Tap for options.`,
    };
  }

  return {
    kind: 'none',
    text: 'No seats on next trains. Try Tatkal, general coach or a bus.',
  };
}
