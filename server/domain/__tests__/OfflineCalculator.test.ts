import { describe, expect, it } from 'vitest';
import {
  MAX_OFFLINE_SECONDS,
  MICRO_UNITS_PER_POINT,
  OfflineCalculator,
  QUANTA_PER_POINT,
  calculateOfflineSettlement,
  claimOfflineBonus,
} from '../OfflineCalculator';
import type { WalletState } from '../types';

const HOUR = 3_600_000;
const T0 = 1_700_000_000_000;

function makeWallet(overrides: Partial<WalletState> = {}): WalletState {
  return {
    happyPoop: 100,
    nutToken: 5,
    itemCounts: { kibble: 2 },
    rewardRemainder: 0,
    ...overrides,
  };
}

describe('OfflineCalculator', () => {
  it('matches the documented 10-hour example at 2 points per hour', () => {
    const calculator = new OfflineCalculator();
    const wallet = makeWallet();
    const result = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 10 * HOUR,
      wallet,
      baseRatePerHour: 2,
    });

    expect(result.report.actualOfflineSeconds).toBe(36_000);
    expect(result.rewardSeconds).toBe(MAX_OFFLINE_SECONDS);
    expect(result.report.rewardSeconds).toBe(28_800);
    expect(result.baseAmount).toBe(16);
    expect(result.report.baseAmount).toBe(16);
    expect(result.report.bonusStatus).toBe('available');
    expect(result.report.fromTime).toBe(T0);
    expect(result.report.toTime).toBe(T0 + 10 * HOUR);
    expect(result.nextSettledAt).toBe(T0 + 10 * HOUR);
    expect(result.wallet.happyPoop).toBe(116);
    expect(result.wallet.rewardRemainder).toBe(0);
    expect(result.report.rewardRemainder).toBe(0);
    expect(result.segments).toHaveLength(1);
    expect(result.segments[0]).toMatchObject({
      fromOffsetSeconds: 0,
      toOffsetSeconds: 28_800,
      durationSeconds: 28_800,
      ratePerHour: 2,
      creditedPoints: 16,
      remainderAfter: 0,
    });

    expect(wallet).toEqual(makeWallet());
    result.wallet.itemCounts.kibble = 99;
    expect(wallet.itemCounts.kibble).toBe(2);
  });

  it('advances the cursor past capped time so a quick re-login never repeats rewards', () => {
    const calculator = new OfflineCalculator();
    const first = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 10 * HOUR,
      wallet: makeWallet(),
      baseRatePerHour: 2,
    });
    expect(first.baseAmount).toBe(16);
    expect(first.nextSettledAt).toBe(T0 + 10 * HOUR);

    const immediate = calculator.settle({
      lastSettledAt: first.nextSettledAt,
      now: T0 + 10 * HOUR,
      wallet: first.wallet,
      baseRatePerHour: 2,
    });
    expect(immediate.baseAmount).toBe(0);
    expect(immediate.wallet.happyPoop).toBe(116);
    expect(immediate.wallet.rewardRemainder).toBe(0);
    expect(immediate.report.bonusStatus).toBe('none');
    expect(immediate.nextSettledAt).toBe(T0 + 10 * HOUR);

    const quickRelogin = calculator.settle({
      lastSettledAt: first.nextSettledAt,
      now: T0 + 10 * HOUR + 5000,
      wallet: first.wallet,
      baseRatePerHour: 2,
    });
    expect(quickRelogin.baseAmount).toBe(0);
    expect(quickRelogin.wallet.happyPoop).toBe(116);
    expect(quickRelogin.wallet.rewardRemainder).toBe(2 * MICRO_UNITS_PER_POINT * 5000);

    const oneMoreHour = calculator.settle({
      lastSettledAt: first.nextSettledAt,
      now: T0 + 11 * HOUR,
      wallet: first.wallet,
      baseRatePerHour: 2,
    });
    expect(oneMoreHour.baseAmount).toBe(2);
    expect(oneMoreHour.wallet.happyPoop).toBe(118);
  });

  it('claims a verified equal bonus once and leaves the base report available otherwise', () => {
    const calculator = new OfflineCalculator();
    const base = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 10 * HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
    });
    expect(base.wallet.happyPoop).toBe(16);

    const unverified = claimOfflineBonus(base.report, base.wallet, { adVerified: false });
    expect(unverified.applied).toBe(false);
    expect(unverified.creditedPoints).toBe(0);
    expect(unverified.reason).toBe('AD_NOT_VERIFIED');
    expect(unverified.wallet.happyPoop).toBe(16);
    expect(unverified.report.bonusStatus).toBe('available');

    const claimed = claimOfflineBonus(base.report, base.wallet, { adVerified: true });
    expect(claimed.applied).toBe(true);
    expect(claimed.creditedPoints).toBe(16);
    expect(claimed.wallet.happyPoop).toBe(32);
    expect(claimed.report.bonusStatus).toBe('claimed');
    expect(base.report.bonusStatus).toBe('available');

    const duplicate = claimOfflineBonus(claimed.report, claimed.wallet, { adVerified: true });
    expect(duplicate.applied).toBe(false);
    expect(duplicate.creditedPoints).toBe(0);
    expect(duplicate.reason).toBe('NO_BONUS_AVAILABLE');
    expect(duplicate.wallet.happyPoop).toBe(32);
    expect(duplicate.report.bonusStatus).toBe('claimed');

    const zeroReport = calculator.settle({
      lastSettledAt: T0,
      now: T0,
      wallet: makeWallet(),
      baseRatePerHour: 2,
    });
    const zeroBonus = claimOfflineBonus(zeroReport.report, zeroReport.wallet, {
      adVerified: true,
    });
    expect(zeroBonus.applied).toBe(false);
    expect(zeroBonus.reason).toBe('NO_BONUS_AVAILABLE');
  });

  it('treats negative or zero time deltas as zero reward and never rewinds the cursor', () => {
    const calculator = new OfflineCalculator();
    const wallet = makeWallet({ rewardRemainder: 1234 });

    const negative = calculator.settle({
      lastSettledAt: T0,
      now: T0 - 60_000,
      wallet,
      baseRatePerHour: 2,
    });
    expect(negative.baseAmount).toBe(0);
    expect(negative.rewardSeconds).toBe(0);
    expect(negative.nextSettledAt).toBe(T0);
    expect(negative.wallet).toEqual(wallet);
    expect(negative.segments).toEqual([]);
    expect(negative.report).toMatchObject({
      fromTime: T0,
      toTime: T0,
      actualOfflineSeconds: 0,
      rewardSeconds: 0,
      baseAmount: 0,
      bonusStatus: 'none',
      rewardRemainder: 1234,
      occurredBehaviors: [],
    });

    const zero = calculator.settle({
      lastSettledAt: T0,
      now: T0,
      wallet,
    });
    expect(zero.baseAmount).toBe(0);
    expect(zero.nextSettledAt).toBe(T0);
    expect(zero.wallet).toEqual(wallet);
  });

  it('keeps fixed-point remainders exact across repeated settlements', () => {
    const calculator = new OfflineCalculator();
    const single = calculator.settle({
      lastSettledAt: T0,
      now: T0 + HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 1,
    });
    expect(single.baseAmount).toBe(1);
    expect(single.wallet.rewardRemainder).toBe(0);

    const firstSecond = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 1000,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 1,
    });
    expect(firstSecond.baseAmount).toBe(0);
    expect(firstSecond.report.bonusStatus).toBe('none');
    expect(firstSecond.wallet.rewardRemainder).toBe(1_000_000_000);

    const remainder = calculator.settle({
      lastSettledAt: T0 + 1000,
      now: T0 + HOUR,
      wallet: firstSecond.wallet,
      baseRatePerHour: 1,
    });
    expect(remainder.baseAmount).toBe(1);
    expect(remainder.wallet.happyPoop).toBe(1);
    expect(remainder.wallet.rewardRemainder).toBe(0);
    expect(single.wallet.happyPoop).toBe(remainder.wallet.happyPoop);

    let oddWallet = makeWallet({ happyPoop: 0 });
    for (let hour = 0; hour < 10; hour += 1) {
      const step = calculator.settle({
        lastSettledAt: T0 + hour * HOUR,
        now: T0 + (hour + 1) * HOUR,
        wallet: oddWallet,
        baseRatePerHour: 0.1,
      });
      oddWallet = step.wallet;
      expect(step.rewardSeconds).toBe(3600);
      expect(step.baseAmount).toBe(hour === 9 ? 1 : 0);
    }
    expect(oddWallet.happyPoop).toBe(1);
    expect(oddWallet.rewardRemainder).toBe(0);
    expect(QUANTA_PER_POINT).toBe(3_600_000_000_000);
  });

  it('splits the window by rate tiers, attribute thresholds and behavior end times', () => {
    const calculator = new OfflineCalculator();
    const result = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 5400 * 1000,
      wallet: makeWallet({ happyPoop: 0 }),
      rateTiers: [
        { startOffsetSeconds: 0, endOffsetSeconds: 3600, ratePerHour: 3 },
        { startOffsetSeconds: 3600, ratePerHour: 1 },
      ],
      attributeThresholds: [{ id: 'satiety<20', offsetSeconds: 1800 }],
      behaviorEndTimes: [
        { behaviorId: 'wheel_run', endOffsetSeconds: 1800 },
        { behaviorId: 'late_nap', endOffsetSeconds: 7200 },
      ],
      reportId: 'report_fixed_001',
    });

    expect(result.report.reportId).toBe('report_fixed_001');
    expect(result.rewardSeconds).toBe(5400);
    expect(result.report.rewardSeconds).toBe(5400);
    expect(result.baseAmount).toBe(3);
    expect(result.wallet.happyPoop).toBe(3);
    expect(result.wallet.rewardRemainder).toBe(1_800_000_000_000);
    expect(result.report.rewardRemainder).toBe(1_800_000_000_000);
    expect(result.occurredBehaviors).toEqual(['wheel_run']);
    expect(result.report.occurredBehaviors).toEqual(['wheel_run']);
    expect(
      result.segments.map((segment) => [
        segment.fromOffsetSeconds,
        segment.toOffsetSeconds,
        segment.durationSeconds,
        segment.ratePerHour,
        segment.creditedPoints,
      ]),
    ).toEqual([
      [0, 1800, 1800, 3, 1],
      [1800, 3600, 1800, 3, 2],
      [3600, 5400, 1800, 1, 0],
    ]);
    expect(result.segments[0]).toMatchObject({
      crossedAttributeThresholds: ['satiety<20'],
      endedBehaviors: ['wheel_run'],
      remainderAfter: 1_800_000_000_000,
    });
    expect(result.segments[1]).toMatchObject({
      crossedAttributeThresholds: [],
      endedBehaviors: [],
      remainderAfter: 0,
    });
    expect(result.segments[2]).toMatchObject({
      crossedAttributeThresholds: [],
      endedBehaviors: [],
      remainderAfter: 1_800_000_000_000,
    });

    const continued = calculator.settle({
      lastSettledAt: result.nextSettledAt,
      now: result.nextSettledAt + 1800 * 1000,
      wallet: result.wallet,
      baseRatePerHour: 1,
    });
    expect(continued.baseAmount).toBe(1);
    expect(continued.wallet.happyPoop).toBe(4);
    expect(continued.wallet.rewardRemainder).toBe(0);
  });

  it('treats ordinary freeRoam as protection mode and keeps safeRoam on normal rates', () => {
    const calculator = new OfflineCalculator();
    const caged = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 10 * HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
      roamingMode: 'caged',
    });
    expect(caged.baseAmount).toBe(16);

    const freeRoam = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 10 * HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
      rateTiers: [{ startOffsetSeconds: 0, ratePerHour: 2 }],
      roamingMode: 'freeRoam',
      protectionRatePerHour: 1,
    });
    expect(freeRoam.baseAmount).toBe(8);
    expect(freeRoam.rewardSeconds).toBe(28_800);
    expect(freeRoam.report.actualOfflineSeconds).toBe(36_000);
    expect(freeRoam.segments).toHaveLength(1);
    expect(freeRoam.segments[0]?.ratePerHour).toBe(1);

    const safeRoam = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 2 * HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
      roamingMode: 'safeRoam',
      protectionRatePerHour: 1,
    });
    expect(safeRoam.baseAmount).toBe(4);
  });

  it('supports per-calculator and per-call offline caps and zero rates', () => {
    const cappedCalculator = new OfflineCalculator({ maxOfflineSeconds: 3600 });
    const capped = cappedCalculator.settle({
      lastSettledAt: T0,
      now: T0 + 5 * HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
    });
    expect(capped.rewardSeconds).toBe(3600);
    expect(capped.baseAmount).toBe(2);
    expect(capped.nextSettledAt).toBe(T0 + 5 * HOUR);

    const calculator = new OfflineCalculator();
    const perCallCap = calculator.settle({
      lastSettledAt: T0,
      now: T0 + 5 * HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
      maxOfflineSeconds: 1800,
    });
    expect(perCallCap.rewardSeconds).toBe(1800);
    expect(perCallCap.baseAmount).toBe(1);

    const zeroRate = calculator.settle({
      lastSettledAt: T0,
      now: T0 + HOUR,
      wallet: makeWallet(),
      baseRatePerHour: 0,
    });
    expect(zeroRate.baseAmount).toBe(0);
    expect(zeroRate.wallet).toEqual(makeWallet());
    expect(zeroRate.report.bonusStatus).toBe('none');

    const standalone = calculateOfflineSettlement({
      lastSettledAt: T0,
      now: T0 + HOUR,
      wallet: makeWallet({ happyPoop: 0 }),
      baseRatePerHour: 2,
    });
    expect(standalone.baseAmount).toBe(2);
    expect(standalone.report.reportId).toBe(`offline_${T0}_${T0 + HOUR}`);
  });

  it('rejects invalid wallets, rates, tier layouts and timestamps', () => {
    const calculator = new OfflineCalculator();
    const validInput = {
      lastSettledAt: T0,
      now: T0 + HOUR,
      wallet: makeWallet(),
      baseRatePerHour: 2,
    };

    expect(() => calculator.settle({ ...validInput, baseRatePerHour: undefined })).toThrow(
      /OFFLINE_RATE_MISSING/,
    );
    expect(() => calculator.settle({ ...validInput, baseRatePerHour: -1 })).toThrow(RangeError);
    expect(() => calculator.settle({ ...validInput, baseRatePerHour: Number.NaN })).toThrow(
      RangeError,
    );
    expect(() => calculator.settle({ ...validInput, now: Number.POSITIVE_INFINITY })).toThrow(
      RangeError,
    );
    expect(() => new OfflineCalculator({ maxOfflineSeconds: 0 })).toThrow(RangeError);
    expect(() => calculator.settle({ ...validInput, maxOfflineSeconds: -5 })).toThrow(RangeError);

    expect(() =>
      calculator.settle({
        ...validInput,
        rateTiers: [
          { startOffsetSeconds: 0, endOffsetSeconds: 3600, ratePerHour: 2 },
          { startOffsetSeconds: 1800, ratePerHour: 1 },
        ],
      }),
    ).toThrow(/OFFLINE_TIER_OVERLAP/);
    expect(() =>
      calculator.settle({
        ...validInput,
        rateTiers: [{ startOffsetSeconds: 100, ratePerHour: 1 }],
      }),
    ).toThrow(/OFFLINE_TIER_GAP/);
    expect(() =>
      calculator.settle({
        ...validInput,
        rateTiers: [{ startOffsetSeconds: 10, endOffsetSeconds: 10, ratePerHour: 1 }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      calculator.settle({
        ...validInput,
        rateTiers: [{ startOffsetSeconds: -1, ratePerHour: 1 }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      calculator.settle({
        ...validInput,
        rateTiers: [{ startOffsetSeconds: 0, ratePerHour: -0.5 }],
      }),
    ).toThrow(RangeError);

    expect(() =>
      calculator.settle({ ...validInput, wallet: makeWallet({ happyPoop: -1 }) }),
    ).toThrow(RangeError);
    expect(() =>
      calculator.settle({ ...validInput, wallet: makeWallet({ nutToken: 1.5 }) }),
    ).toThrow(RangeError);
    expect(() =>
      calculator.settle({ ...validInput, wallet: makeWallet({ itemCounts: { kibble: -1 } }) }),
    ).toThrow(RangeError);
    expect(() =>
      calculator.settle({
        ...validInput,
        wallet: makeWallet({ rewardRemainder: QUANTA_PER_POINT }),
      }),
    ).toThrow(RangeError);
    expect(() =>
      calculator.settle({ ...validInput, wallet: makeWallet({ rewardRemainder: 1.5 }) }),
    ).toThrow(RangeError);
  });
});
