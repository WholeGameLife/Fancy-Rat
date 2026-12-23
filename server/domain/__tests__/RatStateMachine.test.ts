import { describe, expect, it } from 'vitest';
import {
  RatStateMachine,
  computeCandidateWeight,
  computePersonalityMatch,
  deriveHealthStatus,
  pickBridgePointForPersonality,
} from '../RatStateMachine';
import type { BehaviorCandidate } from '../RatStateMachine';
import type { RatInstance } from '../types';

function makeRat(overrides: Partial<RatInstance> = {}): RatInstance {
  return {
    ratId: 'rat_tangtang_01',
    templateId: 'tangtang',
    stage: 'young',
    satiety: 80,
    water: 80,
    affection: 50,
    playNeed: 30,
    health: 80,
    mode: 'caged',
    roomId: 'room_cage',
    ...overrides,
  };
}

describe('RatStateMachine', () => {
  it('persists the exact section 6.1 fields and keeps dimensions separate', () => {
    const rat = makeRat();
    const machine = new RatStateMachine(rat);
    const snapshot = machine.getSnapshot();

    expect(Object.keys(snapshot.rat).sort()).toEqual(
      [
        'ratId',
        'templateId',
        'stage',
        'satiety',
        'water',
        'affection',
        'playNeed',
        'health',
        'mode',
        'roomId',
      ].sort(),
    );
    expect(snapshot.rat).toEqual(rat);
    expect(snapshot.healthStatus).toBe('normal');
    expect(snapshot.action).toBe('idle');
    expect(snapshot.eventStatus).toBe('pending');
    expect(snapshot.pendingCommand).toBeNull();
  });

  it('derives normal, warning and resting health states from attribute thresholds', () => {
    const normal = makeRat();
    expect(deriveHealthStatus(normal, 'normal')).toBe('normal');
    expect(deriveHealthStatus(makeRat({ satiety: 19, water: 80, health: 80 }), 'normal')).toBe(
      'normal',
    );
    expect(deriveHealthStatus(makeRat({ satiety: 19, water: 19, health: 80 }), 'normal')).toBe(
      'warning',
    );
    expect(deriveHealthStatus(makeRat({ satiety: 20, water: 20, health: 20 }), 'normal')).toBe(
      'normal',
    );
    expect(deriveHealthStatus(makeRat({ satiety: 80, water: 80, health: 19 }), 'normal')).toBe(
      'warning',
    );
    expect(deriveHealthStatus(makeRat({ satiety: 80, water: 80, health: 0 }), 'normal')).toBe(
      'resting',
    );
  });

  it('enters resting protection at zero health and recovers at the configured threshold', () => {
    const machine = new RatStateMachine(makeRat({ health: 0, mode: 'freeRoam' }));
    expect(machine.getSnapshot().healthStatus).toBe('resting');
    expect(machine.getSnapshot().rat.mode).toBe('caged');

    machine.updateAttributes({ health: 59 });
    expect(machine.getSnapshot().healthStatus).toBe('resting');

    machine.updateAttributes({ health: 1 });
    expect(machine.getSnapshot().healthStatus).toBe('normal');
  });

  it('clamps attributes into the legal 0..100 range', () => {
    const machine = new RatStateMachine(makeRat());
    const updated = machine.updateAttributes({
      satiety: 1000,
      water: -1000,
      affection: 100,
      playNeed: -1000,
      health: -1000,
    });
    expect(updated).toEqual({
      satiety: 100,
      water: 0,
      affection: 100,
      playNeed: 0,
      health: 0,
    });
    expect(machine.getSnapshot().healthStatus).toBe('resting');
  });

  it('enforces foreground rules for freeRoam and facility rules for safeRoam', () => {
    const machine = new RatStateMachine(makeRat());

    expect(machine.setMode('freeRoam', { appInForeground: false })).toEqual({
      ok: false,
      mode: 'caged',
      changed: false,
      reason: 'FOREGROUND_REQUIRED',
    });
    expect(machine.setMode('freeRoam', { appInForeground: true })).toEqual({
      ok: true,
      mode: 'freeRoam',
      changed: true,
    });
    expect(
      machine.setMode('safeRoam', { facilitiesReady: true, areaReachable: false }),
    ).toEqual({
      ok: false,
      mode: 'freeRoam',
      changed: false,
      reason: 'SAFE_ROAM_UNAVAILABLE',
    });
    expect(
      machine.setMode('safeRoam', { facilitiesReady: false, areaReachable: true }),
    ).toMatchObject({ ok: false, reason: 'SAFE_ROAM_UNAVAILABLE' });
    expect(
      machine.setMode('safeRoam', { facilitiesReady: true, areaReachable: true }),
    ).toEqual({
      ok: true,
      mode: 'safeRoam',
      changed: true,
    });
    expect(machine.setMode('caged')).toEqual({ ok: true, mode: 'caged', changed: true });
    expect(machine.setMode('caged')).toEqual({ ok: true, mode: 'caged', changed: false });
  });

  it('protects a normal freeRoam rat when the app goes to background', () => {
    const machine = new RatStateMachine(makeRat());
    machine.setMode('freeRoam', { appInForeground: true });
    expect(machine.onForegroundChanged(false)).toEqual({
      mode: 'caged',
      changed: true,
      protectedMode: true,
    });
    expect(machine.getSnapshot().rat.mode).toBe('caged');
    expect(machine.onForegroundChanged(true)).toEqual({
      mode: 'caged',
      changed: false,
      protectedMode: false,
    });

    machine.setMode('safeRoam', { facilitiesReady: true, areaReachable: true });
    expect(machine.onForegroundChanged(false)).toEqual({
      mode: 'safeRoam',
      changed: false,
      protectedMode: false,
    });
  });

  it('forces resting rats into cage and rejects roaming modes', () => {
    const machine = new RatStateMachine(makeRat({ health: 0 }));
    expect(machine.setMode('freeRoam', { appInForeground: true })).toEqual({
      ok: false,
      mode: 'caged',
      changed: false,
      reason: 'RESTING_REQUIRES_CAGE',
    });
    expect(
      machine.setMode('safeRoam', { facilitiesReady: true, areaReachable: true }),
    ).toEqual({
      ok: false,
      mode: 'caged',
      changed: false,
      reason: 'RESTING_REQUIRES_CAGE',
    });
    expect(machine.setMode('caged')).toEqual({
      ok: true,
      mode: 'caged',
      changed: false,
    });
  });

  it('pauses dangerous actions during rest while retaining basic care', () => {
    const machine = new RatStateMachine(makeRat({ health: 0 }), { rng: () => 0 });
    const candidates: BehaviorCandidate[] = [
      {
        id: 'run_wheel',
        priority: 'personality_exploration',
        action: 'playing',
        needScore: 100,
        appeal: 100,
      },
      {
        id: 'hide_bridge',
        priority: 'personality_exploration',
        action: 'hiding',
        needScore: 100,
      },
      { id: 'eat_food', priority: 'basic_need', action: 'eating', needScore: 30 },
      {
        id: 'drink_water',
        priority: 'basic_need',
        action: 'drinking',
        needScore: 20,
      },
    ];
    const result = machine.chooseBehavior(candidates, { now: 0 });
    expect(result.selected?.id).toBe('eat_food');
    expect(result.evaluated.find((entry) => entry.candidate.id === 'run_wheel')).toMatchObject({
      eligible: false,
      reason: 'PAUSED_FOR_RESTING',
    });
    expect(
      result.evaluated.find((entry) => entry.candidate.id === 'hide_bridge'),
    ).toMatchObject({
      eligible: false,
      reason: 'PAUSED_FOR_RESTING',
    });
  });

  it('follows the documented behavior priority order strictly', () => {
    const candidateSet = (): BehaviorCandidate[] => [
      { id: 'idle_look', priority: 'idle', action: 'idle' },
      {
        id: 'explore_bridge',
        priority: 'personality_exploration',
        action: 'playing',
        needScore: 100,
        appeal: 100,
      },
      { id: 'eat_food', priority: 'basic_need', action: 'eating', needScore: 100 },
      {
        id: 'player_stroke',
        priority: 'player_interaction',
        action: 'idle',
        needScore: 100,
      },
      {
        id: 'return_cage',
        priority: 'return_command',
        action: 'returning',
        needScore: 100,
      },
      {
        id: 'take_medicine',
        priority: 'health_protection',
        action: 'sleeping',
        needScore: 1,
      },
    ];
    const machine = new RatStateMachine(makeRat(), { rng: () => 0 });

    expect(machine.chooseBehavior(candidateSet(), { now: 0 }).topPriority).toBe(
      'health_protection',
    );
    expect(
      machine
        .chooseBehavior(
          candidateSet().filter((item) => item.priority !== 'health_protection'),
          { now: 2000 },
        )
        .topPriority,
    ).toBe('return_command');
    expect(
      machine
        .chooseBehavior(
          candidateSet().filter(
            (item) =>
              item.priority !== 'health_protection' && item.priority !== 'return_command',
          ),
          { now: 4000 },
        )
        .topPriority,
    ).toBe('player_interaction');
    expect(
      machine
        .chooseBehavior(
          candidateSet().filter(
            (item) =>
              item.priority === 'basic_need' ||
              item.priority === 'personality_exploration' ||
              item.priority === 'idle',
          ),
          { now: 6000 },
        )
        .topPriority,
    ).toBe('basic_need');
    expect(
      machine
        .chooseBehavior(
          candidateSet().filter(
            (item) => item.priority === 'personality_exploration' || item.priority === 'idle',
          ),
          { now: 8000 },
        )
        .topPriority,
    ).toBe('personality_exploration');
    expect(
      machine.chooseBehavior(
        candidateSet().filter((item) => item.priority === 'idle'),
        { now: 10_000 },
      ).topPriority,
    ).toBe('idle');
  });

  it('synthesizes return commands and player interactions at their priority tiers', () => {
    const machine = new RatStateMachine(makeRat(), { rng: () => 0 });
    const basicOnly: BehaviorCandidate[] = [
      { id: 'eat_food', priority: 'basic_need', action: 'eating', needScore: 100 },
    ];
    machine.requestReturnToCage();
    machine.interact({ action: 'drinking', targetPointId: 'water_bottle' });

    const returnResult = machine.chooseBehavior(basicOnly, { now: 0 });
    expect(returnResult.selected).toMatchObject({
      id: 'return_to_cage',
      priority: 'return_command',
      action: 'returning',
    });
    expect(machine.getSnapshot().action).toBe('returning');
    expect(machine.getSnapshot().pendingCommand).toBe('return_to_cage');

    machine.completeReturnToCage();
    expect(machine.getSnapshot().rat.mode).toBe('caged');
    expect(machine.getSnapshot().pendingCommand).toBeNull();
    expect(machine.getSnapshot().action).toBe('idle');

    const interactionResult = machine.chooseBehavior(basicOnly, { now: 2000 });
    expect(interactionResult.topPriority).toBe('player_interaction');
    expect(interactionResult.selected).toMatchObject({
      id: 'player_interaction',
      action: 'drinking',
      targetPointId: 'water_bottle',
    });
    expect(machine.getSnapshot().reservedPointId).toBe('water_bottle');
    expect(machine.getSnapshot().action).toBe('moving');
    machine.finishAction();
    expect(machine.getSnapshot().reservedPointId).toBeNull();
  });

  it('filters candidates by allowed mode and occupied interaction points', () => {
    const machine = new RatStateMachine(makeRat({ mode: 'caged' }), { rng: () => 0 });
    const roamOnly: BehaviorCandidate = {
      id: 'hunt_nut',
      priority: 'personality_exploration',
      action: 'hiding',
      allowedModes: ['freeRoam', 'safeRoam'],
      needScore: 80,
    };
    const eatAtBowl: BehaviorCandidate = {
      id: 'eat_food',
      priority: 'basic_need',
      action: 'eating',
      targetPointId: 'food_bowl',
      needScore: 50,
    };
    const modeFiltered = machine.chooseBehavior([roamOnly], { now: 0 });
    expect(modeFiltered.selected).toBeNull();
    expect(modeFiltered.evaluated[0]?.reason).toBe('MODE_NOT_ALLOWED');

    const occupied = machine.chooseBehavior([eatAtBowl], {
      now: 2000,
      occupiedPointIds: new Set(['food_bowl']),
    });
    expect(occupied.selected).toBeNull();
    expect(occupied.evaluated[0]?.reason).toBe('TARGET_OCCUPIED');
    expect(machine.getSnapshot().action).toBe('idle');

    const selected = machine.chooseBehavior([eatAtBowl], { now: 4000 });
    expect(selected.selected?.id).toBe('eat_food');
    expect(machine.getSnapshot().action).toBe('moving');
    expect(machine.getSnapshot().reservedPointId).toBe('food_bowl');
    expect(machine.getSnapshot().pathActive).toBe(true);

    expect(machine.arriveAtTarget()).toBe('eating');
    expect(machine.getSnapshot().action).toBe('eating');
    expect(machine.getSnapshot().pathActive).toBe(false);
    expect(machine.getSnapshot().reservedPointId).toBe('food_bowl');
    machine.finishAction();
    expect(machine.getSnapshot().reservedPointId).toBeNull();
    expect(machine.getSnapshot().action).toBe('idle');
  });

  it('releases invalid targets and aborts paths when their furniture moves', () => {
    const machine = new RatStateMachine(makeRat(), { rng: () => 0 });
    const wheel: BehaviorCandidate = {
      id: 'run_wheel',
      priority: 'personality_exploration',
      action: 'playing',
      furnitureId: 'wheel_01',
      targetPointId: 'wheel_entry',
      needScore: 80,
    };
    machine.chooseBehavior([wheel], { now: 0 });
    expect(machine.getSnapshot().action).toBe('moving');
    expect(machine.getSnapshot().reservedPointId).toBe('wheel_entry');

    expect(machine.onTargetInvalid('other_point')).toEqual({ replanRequired: false });
    expect(machine.getSnapshot().reservedPointId).toBe('wheel_entry');
    expect(machine.onTargetInvalid('wheel_entry')).toEqual({ replanRequired: true });
    expect(machine.getSnapshot()).toMatchObject({
      action: 'idle',
      reservedPointId: null,
      pathActive: false,
      currentIntent: null,
    });

    machine.chooseBehavior([wheel], { now: 2000 });
    expect(machine.onFurnitureMoved('other_furniture')).toEqual({ replanRequired: false });
    expect(machine.onFurnitureMoved('wheel_01')).toEqual({ replanRequired: true });
    expect(machine.getSnapshot()).toMatchObject({
      action: 'idle',
      reservedPointId: null,
      pathActive: false,
      currentIntent: null,
    });
  });

  it('scores candidates from needs, personality, appeal, distance and repetition', () => {
    const candidate: BehaviorCandidate = {
      id: 'eat_food',
      priority: 'basic_need',
      action: 'eating',
      needScore: 50,
      appeal: 40,
      distance: 2,
      tags: ['timid'],
    };
    const baseWeight = computeCandidateWeight(candidate, {
      personalityTags: ['timid'],
      repeatCount: 0,
    });
    expect(baseWeight).toBeCloseTo(1 + 50 * 0.8 + 25 + 40 * 0.6 - 2 * 2, 6);
    expect(
      computeCandidateWeight(candidate, { personalityTags: ['timid'], repeatCount: 2 }),
    ).toBeCloseTo(baseWeight - 2 * 15, 6);
    expect(
      computeCandidateWeight(
        { ...candidate, tags: ['brave'], needScore: 0, appeal: 0, distance: 0 },
        { personalityTags: ['timid'] },
      ),
    ).toBe(1);
    expect(computePersonalityMatch({ ...candidate, personalityMatch: 0.5 }, ['timid'])).toBe(0.5);
    expect(computePersonalityMatch({ ...candidate, personalityMatch: 5 }, ['timid'])).toBe(1);
    expect(computePersonalityMatch({ ...candidate, tags: [] }, ['timid'])).toBe(0);
    expect(
      computeCandidateWeight(
        { ...candidate, needScore: 500, appeal: -50, distance: -10 },
        { personalityTags: [] },
      ),
    ).toBeCloseTo(1 + 100 * 0.8, 6);
  });

  it('lets repetition penalty steer the next decision toward a less repeated option', () => {
    const machine = new RatStateMachine(makeRat(), { rng: () => 0.4 });
    const keepPlaying: BehaviorCandidate = {
      id: 'play_a',
      priority: 'personality_exploration',
      action: 'playing',
      needScore: 40,
    };
    const alternative: BehaviorCandidate = {
      id: 'play_b',
      priority: 'personality_exploration',
      action: 'playing',
      needScore: 35,
    };
    const first = machine.chooseBehavior([keepPlaying, alternative], { now: 0 });
    expect(first.selected?.id).toBe('play_a');

    const second = machine.chooseBehavior([keepPlaying, alternative], { now: 1500 });
    expect(
      second.evaluated.find((entry) => entry.candidate.id === 'play_a')?.weight,
    ).toBeCloseTo(1 + 40 * 0.8 - 15, 6);
    expect(
      second.evaluated.find((entry) => entry.candidate.id === 'play_b')?.weight,
    ).toBeCloseTo(1 + 35 * 0.8, 6);
    expect(second.selected?.id).toBe('play_b');
  });

  it('maps timid, brave and smart rats to the matching wood-bridge standpoint', () => {
    const options = [
      { pointId: 'bridge_bottom_01', kind: 'under_bridge' as const },
      { pointId: 'bridge_top_01', kind: 'bridge_top' as const },
      { pointId: 'bridge_side_01', kind: 'bridge_side' as const },
    ];
    expect(pickBridgePointForPersonality(['timid'], options)?.pointId).toBe('bridge_bottom_01');
    expect(pickBridgePointForPersonality(['brave'], options)?.pointId).toBe('bridge_top_01');
    expect(pickBridgePointForPersonality(['smart'], options)?.pointId).toBe('bridge_side_01');
    expect(pickBridgePointForPersonality(['gluttonous'], options)?.pointId).toBe(
      'bridge_bottom_01',
    );
    expect(pickBridgePointForPersonality([], [])).toBeNull();

    const timidMachine = new RatStateMachine(makeRat(), {
      profile: { personalityTags: ['timid'] },
      rng: () => 0.9,
    });
    const candidates: BehaviorCandidate[] = [
      {
        id: 'bridge_top',
        priority: 'personality_exploration',
        action: 'playing',
        tags: ['brave'],
        needScore: 40,
      },
      {
        id: 'bridge_side',
        priority: 'personality_exploration',
        action: 'hiding',
        tags: ['smart'],
        needScore: 40,
      },
      {
        id: 'bridge_under',
        priority: 'personality_exploration',
        action: 'hiding',
        tags: ['timid'],
        needScore: 40,
      },
    ];
    const result = timidMachine.chooseBehavior(candidates, { now: 0 });
    expect(result.selected?.id).toBe('bridge_under');
    expect(
      result.evaluated.find((entry) => entry.candidate.id === 'bridge_under')?.weight,
    ).toBeGreaterThan(
      result.evaluated.find((entry) => entry.candidate.id === 'bridge_top')?.weight ?? 0,
    );
  });

  it('ticks only when due and schedules stagger offsets within the 1..2 second window', () => {
    const offsets = [0, 1, 2, 3, 4, 5].map((index) =>
      RatStateMachine.staggeredInitialDecisionAt(index),
    );
    expect(offsets).toEqual([0, 250, 500, 750, 1000, 1250]);
    expect(new Set(offsets).size).toBe(6);
    expect(RatStateMachine.staggeredInitialDecisionAt(6)).toBe(0);
    expect(() => RatStateMachine.staggeredInitialDecisionAt(-1)).toThrow(RangeError);

    expect(() => new RatStateMachine(makeRat(), { decisionIntervalMs: 500 })).toThrow(
      RangeError,
    );
    expect(() => new RatStateMachine(makeRat(), { decisionIntervalMs: 2001 })).toThrow(
      RangeError,
    );

    let interval = 0;
    const machine = new RatStateMachine(makeRat(), {
      decisionIntervalMs: () => {
        interval += 1;
        return interval === 1 ? 1200 : 1800;
      },
      rng: () => 0,
      initialDecisionAt: 250,
    });
    const idle: BehaviorCandidate = { id: 'idle_look', priority: 'idle', action: 'idle' };
    expect(machine.tick(200, [idle])).toBeNull();
    expect(machine.tick(250, [idle])?.selected?.id).toBe('idle_look');
    expect(machine.getSnapshot().lastDecisionAt).toBe(250);
    expect(machine.getSnapshot().nextDecisionAt).toBe(1450);
    expect(machine.tick(1449, [idle])).toBeNull();
    const nextIdle: BehaviorCandidate = { id: 'idle_look_2', priority: 'idle', action: 'idle' };
    expect(machine.tick(1450, [nextIdle])?.selected?.id).toBe('idle_look_2');
    expect(machine.getSnapshot().nextDecisionAt).toBe(3250);
  });

  it('settles each event instance at most once and rejects expired or cancelled events', () => {
    const machine = new RatStateMachine(makeRat());
    expect(machine.settleEvent('missing')).toEqual({ ok: false, reason: 'EVENT_NOT_FOUND' });

    const opened = machine.openEvent('event_01', { expiresAt: 5000, now: 0 });
    expect(opened.ok).toBe(true);
    expect(machine.getSnapshot().eventStatus).toBe('showing');
    expect(machine.openEvent('event_01')).toEqual({ ok: false, reason: 'EVENT_ALREADY_OPEN' });
    expect(machine.settleEvent('event_01', 100)).toEqual({
      ok: false,
      reason: 'CHOICE_REQUIRED',
    });

    const selected = machine.chooseEventOption('event_01', 'choice_wood', 200);
    expect(selected.ok).toBe(true);
    expect(machine.getSnapshot().eventStatus).toBe('selected');
    expect(machine.settleEvent('event_01', 300)).toEqual({
      ok: true,
      choiceId: 'choice_wood',
    });
    expect(machine.getSnapshot().eventStatus).toBe('settled');
    expect(machine.getEvent('event_01')).toMatchObject({
      status: 'settled',
      settledAt: 300,
      choiceId: 'choice_wood',
    });
    expect(machine.settleEvent('event_01', 300)).toEqual({
      ok: false,
      reason: 'ALREADY_SETTLED',
    });
    expect(machine.chooseEventOption('event_01', 'choice_other', 300)).toEqual({
      ok: false,
      reason: 'ALREADY_SETTLED',
    });
    expect(machine.openEvent('event_01')).toEqual({ ok: false, reason: 'ALREADY_SETTLED' });

    machine.openEvent('event_02', { expiresAt: 1000 });
    machine.chooseEventOption('event_02', 'choice_wait', 500);
    expect(machine.settleEvent('event_02', 1001)).toEqual({
      ok: false,
      reason: 'EVENT_EXPIRED',
    });
    expect(machine.getEvent('event_02')?.status).toBe('cancelled');
    expect(machine.settleEvent('event_02', 1002)).toEqual({ ok: false, reason: 'CANCELLED' });

    machine.openEvent('event_03');
    expect(machine.cancelEvent('event_03').ok).toBe(true);
    expect(machine.settleEvent('event_03')).toEqual({ ok: false, reason: 'CANCELLED' });
  });
});
