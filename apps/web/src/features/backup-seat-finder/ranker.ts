import {
  CLASS_ORDER,
  type ClassAvailabilityInfo,
  type FallbackStep,
  type RankedBackupTrain,
  type RankedClassOption,
  type SeatClassCode,
  type TrainAvailability,
} from './types';

function availabilityPenalty(info: ClassAvailabilityInfo, passengers: number): number {
  if (info.status === 'AVAILABLE') {
    return info.seats >= passengers ? 0 : 12; // Partial seats slightly behind full match
  }
  if (info.status === 'RAC') return 25;
  if (info.status === 'WL') {
    if (info.confirmChance === 'high') return 45;
    if (info.confirmChance === 'medium') return 70;
    return 95;
  }
  return 160; // REGRET / none
}

function classDistance(a: SeatClassCode, b: SeatClassCode): number {
  return Math.abs(CLASS_ORDER.indexOf(a) - CLASS_ORDER.indexOf(b));
}

export function rankBackupTrains(
  trains: TrainAvailability[],
  preferredClass: SeatClassCode = '3A',
  passengers = 1,
): RankedBackupTrain[] {
  const pax = Math.max(1, passengers);

  const ranked = trains.map((availability) => {
    const classEntries = Object.entries(availability.classes).filter(
      ([, v]) => Boolean(v),
    ) as Array<[SeatClassCode, ClassAvailabilityInfo]>;

    const rankedClasses: RankedClassOption[] = classEntries
      .map(([cls, info]) => {
        const fitsPassengers = info.status === 'AVAILABLE' && info.seats >= pax;
        return {
          cls,
          info,
          isStarred: false,
          isPreferred: cls === preferredClass,
          fitsPassengers,
          availabilityScore: availabilityPenalty(info, pax),
        };
      })
      .sort((a, b) => {
        if (a.availabilityScore !== b.availabilityScore) {
          return a.availabilityScore - b.availabilityScore;
        }
        return classDistance(a.cls, preferredClass) - classDistance(b.cls, preferredClass);
      });

    const bestOption = rankedClasses[0] ?? null;
    if (bestOption && bestOption.info.status !== 'REGRET') {
      bestOption.isStarred = true;
    }

    const prefOpt = rankedClasses.find((c) => c.cls === preferredClass) ?? null;
    const preferredClassFull =
      !prefOpt ||
      prefOpt.info.status === 'WL' ||
      prefOpt.info.status === 'REGRET' ||
      (prefOpt.info.status === 'AVAILABLE' && prefOpt.info.seats < pax);

    // If preferred class is full, suggest the nearest class with confirmed seats
    const nearestWithSeats = rankedClasses
      .filter((c) => c.fitsPassengers)
      .sort((a, b) => classDistance(a.cls, preferredClass) - classDistance(b.cls, preferredClass))[0];

    const suggestedClass = preferredClassFull
      ? (nearestWithSeats?.cls ?? bestOption?.cls ?? null)
      : preferredClass;

    // Score = arrival delay vs plan (lower is better) + best availability penalty
    const bestAvailScore = bestOption ? bestOption.availabilityScore : 180;
    const score = availability.delayVsPlanMin + bestAvailScore;

    const hasConfirmedForPassengers = rankedClasses.some((c) => c.fitsPassengers);
    const hasRacOrWl = rankedClasses.some(
      (c) => c.info.status === 'RAC' || c.info.status === 'WL',
    );

    return {
      availability,
      score,
      isBestBackup: false,
      bestClass: bestOption?.cls ?? null,
      suggestedClass,
      preferredClassFull,
      rankedClasses,
      hasConfirmedForPassengers,
      hasRacOrWl,
    };
  });

  ranked.sort((a, b) => a.score - b.score);
  if (ranked[0]) ranked[0].isBestBackup = true;
  return ranked;
}

export function buildFallbackChain(
  train: RankedBackupTrain,
  nextTrain: RankedBackupTrain | null,
): FallbackStep[] {
  const steps: FallbackStep[] = [];
  const otherAvail = train.rankedClasses.filter(
    (c) => !c.isPreferred && (c.info.status === 'AVAILABLE' || c.info.status === 'RAC'),
  );
  if (otherAvail.length > 0) {
    steps.push({
      step: steps.length + 1,
      label: `Other classes on ${train.availability.trainNo}`,
      detail: otherAvail
        .slice(0, 3)
        .map((c) =>
          c.info.status === 'AVAILABLE'
            ? `${c.cls}: ${c.info.seats} seats`
            : `${c.cls}: RAC ${c.info.seats}`,
        )
        .join(', '),
      kind: 'same_train_class',
    });
  }

  if (nextTrain) {
    steps.push({
      step: steps.length + 1,
      label: `Next train: ${nextTrain.availability.trainNo} (${nextTrain.availability.dep})`,
      detail: `${nextTrain.availability.name} — +${nextTrain.availability.delayVsPlanMin}m vs original plan.`,
      kind: 'next_train',
    });
  }

  steps.push({
    step: steps.length + 1,
    label: 'Tatkal / Premium Tatkal quota',
    detail: 'Check IRCTC Tatkal window (10:00 AC / 11:00 SL, subject to change).',
    kind: 'tatkal',
  });

  steps.push({
    step: steps.length + 1,
    label: 'General coach (GN unreserved)',
    detail: 'Buy an unreserved UTS ticket at the station counter for the earliest train.',
    kind: 'general',
  });

  steps.push({
    step: steps.length + 1,
    label: 'Bus / intercity cab fallback',
    detail: 'AC sleeper buses or cab from junction bus stand if rail options are sold out.',
    kind: 'road',
  });

  return steps;
}
