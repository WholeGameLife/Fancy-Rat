import { cloneWalletState } from './types';
import type { LifeMode, WalletState } from './types';

export const MAX_OFFLINE_SECONDS = 28_800;
export const MICRO_UNITS_PER_POINT = 1_000_000;
export const QUANTA_PER_POINT = 3_600_000_000_000;

export type OfflineBonusStatus = 'none' | 'available' | 'claimed';

export interface OfflineRateTier {
  startOffsetSeconds: number;
  endOffsetSeconds?: number;
  ratePerHour: number;
}

export interface OfflineBehaviorEnd {
  behaviorId: string;
  endOffsetSeconds: number;
}

export interface OfflineAttributeThreshold {
  id: string;
  offsetSeconds: number;
}

export interface OfflineReport {
  reportId: string;
  fromTime: number;
  toTime: number;
  rewardSeconds: number;
  baseAmount: number;
  bonusStatus: OfflineBonusStatus;
  actualOfflineSeconds: number;
  occurredBehaviors: string[];
  rewardRemainder: number;
}

export interface OfflineSegment {
  fromOffsetSeconds: number;
  toOffsetSeconds: number;
  durationSeconds: number;
  ratePerHour: number;
  creditedPoints: number;
  remainderAfter: number;
  crossedAttributeThresholds: string[];
  endedBehaviors: string[];
}

export interface OfflineSettlementInput {
  lastSettledAt: number;
  now: number;
  wallet: WalletState;
  baseRatePerHour?: number;
  rateTiers?: readonly OfflineRateTier[];
  behaviorEndTimes?: readonly OfflineBehaviorEnd[];
  attributeThresholds?: readonly OfflineAttributeThreshold[];
  maxOfflineSeconds?: number;
  roamingMode?: LifeMode;
  protectionRatePerHour?: number;
  reportId?: string;
}

export interface OfflineSettlementResult {
  report: OfflineReport;
  wallet: WalletState;
  nextSettledAt: number;
  segments: OfflineSegment[];
  occurredBehaviors: string[];
  baseAmount: number;
  rewardSeconds: number;
}

export interface OfflineCalculatorOptions {
  maxOfflineSeconds?: number;
}

export interface OfflineBonusClaimOptions {
  adVerified: boolean;
}

export interface OfflineBonusClaimResult {
  wallet: WalletState;
  report: OfflineReport;
  creditedPoints: number;
  applied: boolean;
  reason?: 'NO_BONUS_AVAILABLE' | 'AD_NOT_VERIFIED';
}

interface NormalizedTier {
  startMs: number;
  endMs: number | null;
  ratePerHour: number;
  rateMicro: number;
}

interface TimedThreshold {
  id: string;
  ms: number;
}

interface TimedBehavior {
  behaviorId: string;
  ms: number;
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be finite`);
  }
}

function assertNonNegativeInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function assertSafeNonNegativeInteger(value: number, name: string): void {
  assertNonNegativeInteger(value, name);
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} exceeds safe integer range`);
  }
}

function validateWallet(wallet: WalletState): void {
  assertSafeNonNegativeInteger(wallet.happyPoop, 'wallet.happyPoop');
  assertSafeNonNegativeInteger(wallet.nutToken, 'wallet.nutToken');
  assertSafeNonNegativeInteger(wallet.rewardRemainder, 'wallet.rewardRemainder');
  if (wallet.rewardRemainder >= QUANTA_PER_POINT) {
    throw new RangeError('wallet.rewardRemainder must be less than QUANTA_PER_POINT');
  }
  for (const [itemId, count] of Object.entries(wallet.itemCounts)) {
    assertSafeNonNegativeInteger(count, `wallet.itemCounts.${itemId}`);
  }
}

function secondsToMs(seconds: number, name: string): number {
  assertFiniteNumber(seconds, name);
  const ms = Math.round(seconds * 1000);
  if (!Number.isSafeInteger(ms)) {
    throw new RangeError(`${name} is out of safe range`);
  }
  return ms;
}

function toRateMicro(ratePerHour: number, name: string): number {
  assertFiniteNumber(ratePerHour, name);
  if (ratePerHour < 0) {
    throw new RangeError(`${name} must be non-negative`);
  }
  const scaled = Math.round(ratePerHour * MICRO_UNITS_PER_POINT);
  if (!Number.isSafeInteger(scaled)) {
    throw new RangeError(`${name} exceeds supported precision range`);
  }
  return scaled;
}

function normalizeTiers(input: OfflineSettlementInput): NormalizedTier[] {
  const rawTiers: OfflineRateTier[] = [];
  if (input.roamingMode === 'freeRoam' && input.protectionRatePerHour !== undefined) {
    rawTiers.push({ startOffsetSeconds: 0, ratePerHour: input.protectionRatePerHour });
  } else if (input.rateTiers && input.rateTiers.length > 0) {
    rawTiers.push(...input.rateTiers);
  } else if (input.baseRatePerHour !== undefined) {
    rawTiers.push({ startOffsetSeconds: 0, ratePerHour: input.baseRatePerHour });
  } else {
    throw new RangeError('OFFLINE_RATE_MISSING');
  }

  const normalized: NormalizedTier[] = rawTiers.map((tier, index) => {
    const startMs = secondsToMs(
      tier.startOffsetSeconds,
      `rateTiers[${index}].startOffsetSeconds`,
    );
    if (startMs < 0) {
      throw new RangeError('rate tier startOffsetSeconds must be non-negative');
    }
    let endMs: number | null = null;
    if (tier.endOffsetSeconds !== undefined) {
      endMs = secondsToMs(tier.endOffsetSeconds, `rateTiers[${index}].endOffsetSeconds`);
      if (endMs <= startMs) {
        throw new RangeError(
          'rate tier endOffsetSeconds must be greater than startOffsetSeconds',
        );
      }
    }
    return {
      startMs,
      endMs,
      ratePerHour: tier.ratePerHour,
      rateMicro: toRateMicro(tier.ratePerHour, `rateTiers[${index}].ratePerHour`),
    };
  });

  normalized.sort((left, right) => left.startMs - right.startMs);
  for (let index = 1; index < normalized.length; index += 1) {
    const previous = normalized[index - 1] as NormalizedTier;
    const current = normalized[index] as NormalizedTier;
    if (previous.endMs === null || previous.endMs > current.startMs) {
      throw new RangeError('OFFLINE_TIER_OVERLAP');
    }
  }
  return normalized;
}

export class OfflineCalculator {
  private readonly defaultMaxOfflineSeconds: number;

  constructor(options: OfflineCalculatorOptions = {}) {
    const maxOfflineSeconds = options.maxOfflineSeconds ?? MAX_OFFLINE_SECONDS;
    if (!Number.isInteger(maxOfflineSeconds) || maxOfflineSeconds <= 0) {
      throw new RangeError('maxOfflineSeconds must be a positive integer');
    }
    this.defaultMaxOfflineSeconds = maxOfflineSeconds;
  }

  settle(input: OfflineSettlementInput): OfflineSettlementResult {
    assertFiniteNumber(input.lastSettledAt, 'lastSettledAt');
    assertFiniteNumber(input.now, 'now');
    validateWallet(input.wallet);

    const maxOfflineSeconds = input.maxOfflineSeconds ?? this.defaultMaxOfflineSeconds;
    if (!Number.isInteger(maxOfflineSeconds) || maxOfflineSeconds <= 0) {
      throw new RangeError('maxOfflineSeconds must be a positive integer');
    }

    const actualMs = Math.max(0, input.now - input.lastSettledAt);
    const cursor = Math.max(input.lastSettledAt, input.now);
    const countableMs = Math.min(actualMs, maxOfflineSeconds * 1000);
    const reportId = input.reportId ?? `offline_${input.lastSettledAt}_${cursor}`;
    const actualOfflineSeconds = Math.floor(actualMs / 1000);

    if (countableMs <= 0) {
      return {
        report: {
          reportId,
          fromTime: input.lastSettledAt,
          toTime: cursor,
          rewardSeconds: 0,
          baseAmount: 0,
          bonusStatus: 'none',
          actualOfflineSeconds,
          occurredBehaviors: [],
          rewardRemainder: input.wallet.rewardRemainder,
        },
        wallet: cloneWalletState(input.wallet),
        nextSettledAt: cursor,
        segments: [],
        occurredBehaviors: [],
        baseAmount: 0,
        rewardSeconds: 0,
      };
    }

    const tiers = normalizeTiers(input);

    const thresholds: TimedThreshold[] = (input.attributeThresholds ?? [])
      .map((threshold, index) => ({
        id: threshold.id,
        ms: secondsToMs(
          threshold.offsetSeconds,
          `attributeThresholds[${index}].offsetSeconds`,
        ),
      }))
      .filter((threshold) => threshold.ms >= 0 && threshold.ms <= countableMs);

    const behaviorEnds: TimedBehavior[] = (input.behaviorEndTimes ?? [])
      .map((behavior, index) => ({
        behaviorId: behavior.behaviorId,
        ms: secondsToMs(
          behavior.endOffsetSeconds,
          `behaviorEndTimes[${index}].endOffsetSeconds`,
        ),
      }))
      .filter((behavior) => behavior.ms >= 0 && behavior.ms <= countableMs);

    const breakpoints = new Set<number>([0, countableMs]);
    for (const tier of tiers) {
      if (tier.startMs > 0 && tier.startMs < countableMs) {
        breakpoints.add(tier.startMs);
      }
      if (tier.endMs !== null && tier.endMs > 0 && tier.endMs < countableMs) {
        breakpoints.add(tier.endMs);
      }
    }
    for (const threshold of thresholds) {
      if (threshold.ms > 0 && threshold.ms < countableMs) {
        breakpoints.add(threshold.ms);
      }
    }
    for (const behavior of behaviorEnds) {
      if (behavior.ms > 0 && behavior.ms < countableMs) {
        breakpoints.add(behavior.ms);
      }
    }
    const sortedBreakpoints = [...breakpoints].sort((left, right) => left - right);

    const occurredBehaviors: string[] = [];
    for (const behavior of behaviorEnds) {
      if (!occurredBehaviors.includes(behavior.behaviorId)) {
        occurredBehaviors.push(behavior.behaviorId);
      }
    }

    const quantaPerPoint = BigInt(QUANTA_PER_POINT);
    let remainder = BigInt(input.wallet.rewardRemainder);
    let baseAmount = 0;
    const segments: OfflineSegment[] = [];

    for (let index = 0; index < sortedBreakpoints.length - 1; index += 1) {
      const fromMs = sortedBreakpoints[index] as number;
      const toMs = sortedBreakpoints[index + 1] as number;
      if (toMs <= fromMs) {
        continue;
      }
      const tier = tiers.find(
        (candidate) =>
          candidate.startMs <= fromMs &&
          (candidate.endMs === null || candidate.endMs > fromMs),
      );
      if (!tier) {
        throw new RangeError('OFFLINE_TIER_GAP');
      }
      const durationMs = toMs - fromMs;
      const gainQuanta = BigInt(tier.rateMicro) * BigInt(durationMs);
      const totalQuanta = remainder + gainQuanta;
      const earnedQuantaPoints = totalQuanta / quantaPerPoint;
      remainder = totalQuanta % quantaPerPoint;
      if (earnedQuantaPoints > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new RangeError('Offline reward overflow');
      }
      const creditedPoints = Number(earnedQuantaPoints);
      baseAmount += creditedPoints;
      if (!Number.isSafeInteger(baseAmount)) {
        throw new RangeError('Offline reward overflow');
      }
      const crossedAttributeThresholds = thresholds
        .filter(
          (threshold) =>
            threshold.ms >= fromMs &&
            threshold.ms <= toMs &&
            (threshold.ms > fromMs || fromMs === 0),
        )
        .map((threshold) => threshold.id);
      const endedBehaviors = behaviorEnds
        .filter(
          (behavior) =>
            behavior.ms >= fromMs &&
            behavior.ms <= toMs &&
            (behavior.ms > fromMs || fromMs === 0),
        )
        .map((behavior) => behavior.behaviorId);
      segments.push({
        fromOffsetSeconds: fromMs / 1000,
        toOffsetSeconds: toMs / 1000,
        durationSeconds: durationMs / 1000,
        ratePerHour: tier.ratePerHour,
        creditedPoints,
        remainderAfter: Number(remainder),
        crossedAttributeThresholds,
        endedBehaviors,
      });
    }

    const wallet = cloneWalletState(input.wallet);
    if (!Number.isSafeInteger(wallet.happyPoop + baseAmount)) {
      throw new RangeError('wallet.happyPoop overflow');
    }
    wallet.happyPoop += baseAmount;
    wallet.rewardRemainder = Number(remainder);

    const rewardSeconds = Math.floor(countableMs / 1000);
    const report: OfflineReport = {
      reportId,
      fromTime: input.lastSettledAt,
      toTime: cursor,
      rewardSeconds,
      baseAmount,
      bonusStatus: baseAmount > 0 ? 'available' : 'none',
      actualOfflineSeconds,
      occurredBehaviors: [...occurredBehaviors],
      rewardRemainder: wallet.rewardRemainder,
    };

    return {
      report,
      wallet,
      nextSettledAt: cursor,
      segments,
      occurredBehaviors: [...occurredBehaviors],
      baseAmount,
      rewardSeconds,
    };
  }
}

export function calculateOfflineSettlement(
  input: OfflineSettlementInput,
  options: OfflineCalculatorOptions = {},
): OfflineSettlementResult {
  return new OfflineCalculator(options).settle(input);
}

export function claimOfflineBonus(
  report: OfflineReport,
  wallet: WalletState,
  options: OfflineBonusClaimOptions,
): OfflineBonusClaimResult {
  validateWallet(wallet);
  const clonedReport: OfflineReport = {
    ...report,
    occurredBehaviors: [...report.occurredBehaviors],
  };
  if (report.bonusStatus !== 'available' || report.baseAmount <= 0) {
    return {
      wallet: cloneWalletState(wallet),
      report: clonedReport,
      creditedPoints: 0,
      applied: false,
      reason: 'NO_BONUS_AVAILABLE',
    };
  }
  if (!options.adVerified) {
    return {
      wallet: cloneWalletState(wallet),
      report: clonedReport,
      creditedPoints: 0,
      applied: false,
      reason: 'AD_NOT_VERIFIED',
    };
  }
  if (!Number.isSafeInteger(wallet.happyPoop + report.baseAmount)) {
    throw new RangeError('wallet.happyPoop overflow');
  }
  const nextWallet = cloneWalletState(wallet);
  nextWallet.happyPoop += report.baseAmount;
  clonedReport.bonusStatus = 'claimed';
  return {
    wallet: nextWallet,
    report: clonedReport,
    creditedPoints: report.baseAmount,
    applied: true,
  };
}
