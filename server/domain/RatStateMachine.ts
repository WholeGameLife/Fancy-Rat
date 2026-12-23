import {
  HEALTH_WARNING_MIN_ATTR_COUNT,
  HEALTH_WARNING_THRESHOLD,
  REST_RECOVERY_THRESHOLD,
  clampAttribute,
} from './types';
import type {
  EventStatus,
  HealthStatus,
  LifeMode,
  RatAction,
  RatAttributes,
  RatInstance,
} from './types';

export const BEHAVIOR_PRIORITY_RANK = {
  health_protection: 0,
  return_command: 1,
  player_interaction: 2,
  basic_need: 3,
  personality_exploration: 4,
  idle: 5,
} as const;

export type BehaviorPriority = keyof typeof BEHAVIOR_PRIORITY_RANK;

export interface BehaviorCandidate {
  id: string;
  priority: BehaviorPriority;
  action: RatAction;
  targetPointId?: string;
  furnitureId?: string;
  tags?: string[];
  needScore?: number;
  appeal?: number;
  distance?: number;
  personalityMatch?: number;
  allowedModes?: LifeMode[];
  dangerous?: boolean;
}

export interface BehaviorScoringConfig {
  needWeight: number;
  personalityWeight: number;
  appealWeight: number;
  distancePenalty: number;
  repetitionPenalty: number;
}

export const DEFAULT_BEHAVIOR_SCORING: BehaviorScoringConfig = {
  needWeight: 0.8,
  personalityWeight: 25,
  appealWeight: 0.6,
  distancePenalty: 2,
  repetitionPenalty: 15,
};

export interface CandidateWeightOptions {
  personalityTags: readonly string[];
  repeatCount?: number;
  scoring?: Partial<BehaviorScoringConfig>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computePersonalityMatch(
  candidate: BehaviorCandidate,
  personalityTags: readonly string[],
): number {
  if (candidate.personalityMatch !== undefined) {
    return clamp(candidate.personalityMatch, 0, 1);
  }
  const tags = candidate.tags ?? [];
  if (tags.length === 0 || personalityTags.length === 0) {
    return 0;
  }
  return tags.some((tag) => personalityTags.includes(tag)) ? 1 : 0;
}

export function computeCandidateWeight(
  candidate: BehaviorCandidate,
  options: CandidateWeightOptions,
): number {
  const scoring = { ...DEFAULT_BEHAVIOR_SCORING, ...(options.scoring ?? {}) };
  const needScore = clamp(candidate.needScore ?? 0, 0, 100);
  const appeal = clamp(candidate.appeal ?? 0, 0, 100);
  const distance = Math.max(0, candidate.distance ?? 0);
  const repeatCount = Math.max(0, options.repeatCount ?? 0);
  const personalityMatch = computePersonalityMatch(candidate, options.personalityTags);
  const raw =
    1 +
    needScore * scoring.needWeight +
    personalityMatch * scoring.personalityWeight +
    appeal * scoring.appealWeight -
    distance * scoring.distancePenalty -
    repeatCount * scoring.repetitionPenalty;
  return Math.max(0, raw);
}

export function deriveHealthStatus(
  attributes: RatAttributes,
  current: HealthStatus = 'normal',
  recoveryThreshold: number = REST_RECOVERY_THRESHOLD,
): HealthStatus {
  if (attributes.health <= 0) {
    return 'resting';
  }
  if (current === 'resting' && attributes.health < recoveryThreshold) {
    return 'resting';
  }
  const lowCount = [attributes.satiety, attributes.water, attributes.health].filter(
    (value) => value < HEALTH_WARNING_THRESHOLD,
  ).length;
  if (lowCount >= HEALTH_WARNING_MIN_ATTR_COUNT || attributes.health < HEALTH_WARNING_THRESHOLD) {
    return 'warning';
  }
  return 'normal';
}

export interface RatBehaviorProfile {
  personalityTags: string[];
}

export interface RatStateMachineOptions {
  profile?: RatBehaviorProfile;
  scoring?: Partial<BehaviorScoringConfig>;
  decisionIntervalMs?: number | (() => number);
  rng?: () => number;
  restRecoveryThreshold?: number;
  repeatWindowMs?: number;
  initialDecisionAt?: number;
}

export interface BehaviorSelectionContext {
  now?: number;
  occupiedPointIds?: ReadonlySet<string>;
}

export interface EvaluatedBehavior {
  candidate: BehaviorCandidate;
  weight: number;
  eligible: boolean;
  reason?: string;
}

export interface BehaviorSelectionResult {
  selected: BehaviorCandidate | null;
  weight: number;
  topPriority: BehaviorPriority | null;
  totalWeight: number;
  evaluated: EvaluatedBehavior[];
}

export interface ModeChangeOptions {
  appInForeground?: boolean;
  facilitiesReady?: boolean;
  areaReachable?: boolean;
}

export type ModeChangeFailureReason =
  | 'FOREGROUND_REQUIRED'
  | 'SAFE_ROAM_UNAVAILABLE'
  | 'RESTING_REQUIRES_CAGE'
  | 'INVALID_MODE';

export interface ModeChangeResult {
  ok: boolean;
  mode: LifeMode;
  changed: boolean;
  reason?: ModeChangeFailureReason;
}

export interface ForegroundChangeResult {
  mode: LifeMode;
  changed: boolean;
  protectedMode: boolean;
}

export interface EventRecord {
  eventInstanceId: string;
  status: EventStatus;
  choiceId: string | null;
  expiresAt: number | null;
  settledAt: number | null;
}

export type EventActionResult =
  | { ok: true; event: EventRecord }
  | { ok: true; choiceId: string }
  | {
      ok: false;
      reason:
        | 'EVENT_NOT_FOUND'
        | 'EVENT_ALREADY_OPEN'
        | 'ALREADY_SETTLED'
        | 'CANCELLED'
        | 'EVENT_EXPIRED'
        | 'CHOICE_REQUIRED';
    };

export interface RatRuntimeSnapshot {
  rat: RatInstance;
  healthStatus: HealthStatus;
  action: RatAction;
  eventStatus: EventStatus;
  pendingCommand: 'return_to_cage' | null;
  currentIntent: BehaviorCandidate | null;
  reservedPointId: string | null;
  pathActive: boolean;
  lastDecisionAt: number | null;
  nextDecisionAt: number;
}

const VALID_LIFE_MODES: readonly LifeMode[] = ['caged', 'freeRoam', 'safeRoam'];
const DANGEROUS_ACTIONS: readonly RatAction[] = ['playing', 'hiding'];
const EMPTY_OCCUPIED: ReadonlySet<string> = new Set<string>();

export type BridgePointKind = 'under_bridge' | 'bridge_top' | 'bridge_side';

export interface BridgePointOption {
  pointId: string;
  kind: BridgePointKind;
}

const BRIDGE_PREFERENCE: Record<string, BridgePointKind> = {
  timid: 'under_bridge',
  brave: 'bridge_top',
  smart: 'bridge_side',
};

export function pickBridgePointForPersonality(
  personalityTags: readonly string[],
  options: readonly BridgePointOption[],
): BridgePointOption | null {
  for (const tag of personalityTags) {
    const kind = BRIDGE_PREFERENCE[tag];
    if (!kind) {
      continue;
    }
    const matched = options.find((option) => option.kind === kind);
    if (matched) {
      return matched;
    }
  }
  return options[0] ?? null;
}

export class RatStateMachine {
  private rat: RatInstance;
  private healthStatus: HealthStatus;
  private action: RatAction = 'idle';
  private pendingCommand: 'return_to_cage' | null = null;
  private pendingInteraction: BehaviorCandidate | null = null;
  private currentIntent: BehaviorCandidate | null = null;
  private reservedPointId: string | null = null;
  private pathActive = false;
  private lastDecisionAt: number | null = null;
  private nextDecisionAt: number;
  private recentBehaviors: Array<{ behaviorId: string; at: number }> = [];
  private readonly events = new Map<string, EventRecord>();
  private activeEventId: string | null = null;
  private readonly profile: RatBehaviorProfile;
  private readonly scoring: BehaviorScoringConfig;
  private readonly decisionIntervalMs: number | (() => number);
  private readonly rng: () => number;
  private readonly restRecoveryThreshold: number;
  private readonly repeatWindowMs: number;

  constructor(rat: RatInstance, options: RatStateMachineOptions = {}) {
    this.rat = {
      ...rat,
      satiety: clampAttribute(rat.satiety),
      water: clampAttribute(rat.water),
      affection: clampAttribute(rat.affection),
      playNeed: clampAttribute(rat.playNeed),
      health: clampAttribute(rat.health),
    };
    this.profile = { personalityTags: [...(options.profile?.personalityTags ?? [])] };
    this.scoring = { ...DEFAULT_BEHAVIOR_SCORING, ...(options.scoring ?? {}) };
    this.decisionIntervalMs = options.decisionIntervalMs ?? 1500;
    if (typeof this.decisionIntervalMs === 'number') {
      this.resolveDecisionInterval();
    }
    this.rng = options.rng ?? Math.random;
    this.restRecoveryThreshold = options.restRecoveryThreshold ?? REST_RECOVERY_THRESHOLD;
    this.repeatWindowMs = options.repeatWindowMs ?? 30_000;
    this.nextDecisionAt = options.initialDecisionAt ?? 0;
    this.healthStatus = deriveHealthStatus(this.rat, 'normal', this.restRecoveryThreshold);
    if (this.healthStatus === 'resting') {
      this.enterRestState();
    }
  }

  static staggeredInitialDecisionAt(ratIndex: number, intervalMs = 1500): number {
    if (!Number.isInteger(ratIndex) || ratIndex < 0) {
      throw new RangeError('ratIndex must be a non-negative integer');
    }
    if (!Number.isFinite(intervalMs) || intervalMs < 1000 || intervalMs > 2000) {
      throw new RangeError('intervalMs must be between 1000 and 2000');
    }
    const slot = ratIndex % 6;
    return Math.round((slot * intervalMs) / 6);
  }

  getSnapshot(): RatRuntimeSnapshot {
    return {
      rat: { ...this.rat },
      healthStatus: this.healthStatus,
      action: this.action,
      eventStatus: this.getCurrentEventStatus(),
      pendingCommand: this.pendingCommand,
      currentIntent: this.currentIntent ? { ...this.currentIntent } : null,
      reservedPointId: this.reservedPointId,
      pathActive: this.pathActive,
      lastDecisionAt: this.lastDecisionAt,
      nextDecisionAt: this.nextDecisionAt,
    };
  }

  getAttributes(): RatAttributes {
    return {
      satiety: this.rat.satiety,
      water: this.rat.water,
      affection: this.rat.affection,
      playNeed: this.rat.playNeed,
      health: this.rat.health,
    };
  }

  updateAttributes(delta: Partial<RatAttributes>): RatAttributes {
    const previousStatus = this.healthStatus;
    this.rat.satiety = clampAttribute(this.rat.satiety + (delta.satiety ?? 0));
    this.rat.water = clampAttribute(this.rat.water + (delta.water ?? 0));
    this.rat.affection = clampAttribute(this.rat.affection + (delta.affection ?? 0));
    this.rat.playNeed = clampAttribute(this.rat.playNeed + (delta.playNeed ?? 0));
    this.rat.health = clampAttribute(this.rat.health + (delta.health ?? 0));
    this.healthStatus = deriveHealthStatus(this.rat, previousStatus, this.restRecoveryThreshold);
    if (this.healthStatus === 'resting' && previousStatus !== 'resting') {
      this.enterRestState();
    }
    return this.getAttributes();
  }

  enterRest(): void {
    this.healthStatus = 'resting';
    this.enterRestState();
  }

  private enterRestState(): void {
    this.rat.mode = 'caged';
    this.pendingInteraction = null;
    this.cancelActiveAction();
  }

  private cancelActiveAction(): void {
    this.currentIntent = null;
    this.reservedPointId = null;
    this.pathActive = false;
    this.action = 'idle';
  }

  setMode(nextMode: LifeMode, options: ModeChangeOptions = {}): ModeChangeResult {
    if (!VALID_LIFE_MODES.includes(nextMode)) {
      return {
        ok: false,
        mode: this.rat.mode,
        changed: false,
        reason: 'INVALID_MODE',
      };
    }
    if (this.healthStatus === 'resting' && nextMode !== 'caged') {
      return {
        ok: false,
        mode: this.rat.mode,
        changed: false,
        reason: 'RESTING_REQUIRES_CAGE',
      };
    }
    if (nextMode === 'freeRoam' && options.appInForeground === false) {
      return {
        ok: false,
        mode: this.rat.mode,
        changed: false,
        reason: 'FOREGROUND_REQUIRED',
      };
    }
    if (
      nextMode === 'safeRoam' &&
      !(options.facilitiesReady === true && options.areaReachable === true)
    ) {
      return {
        ok: false,
        mode: this.rat.mode,
        changed: false,
        reason: 'SAFE_ROAM_UNAVAILABLE',
      };
    }
    if (nextMode === this.rat.mode) {
      return { ok: true, mode: this.rat.mode, changed: false };
    }
    const previousMode = this.rat.mode;
    this.rat.mode = nextMode;
    if (nextMode === 'caged' && previousMode !== 'caged') {
      const intentModeRestricted =
        this.currentIntent?.allowedModes !== undefined &&
        !this.currentIntent.allowedModes.includes('caged');
      if (
        intentModeRestricted ||
        DANGEROUS_ACTIONS.includes(this.action) ||
        (this.currentIntent !== null && DANGEROUS_ACTIONS.includes(this.currentIntent.action))
      ) {
        this.cancelActiveAction();
      }
    }
    return { ok: true, mode: nextMode, changed: true };
  }

  onForegroundChanged(isForeground: boolean): ForegroundChangeResult {
    if (!isForeground && this.rat.mode === 'freeRoam') {
      this.rat.mode = 'caged';
      if (
        DANGEROUS_ACTIONS.includes(this.action) ||
        (this.currentIntent !== null && DANGEROUS_ACTIONS.includes(this.currentIntent.action))
      ) {
        this.cancelActiveAction();
      }
      return { mode: 'caged', changed: true, protectedMode: true };
    }
    return { mode: this.rat.mode, changed: false, protectedMode: false };
  }

  requestReturnToCage(): void {
    this.pendingCommand = 'return_to_cage';
  }

  interact(intent: {
    id?: string;
    action: RatAction;
    targetPointId?: string;
    furnitureId?: string;
  }): void {
    this.pendingInteraction = {
      id: intent.id ?? 'player_interaction',
      priority: 'player_interaction',
      action: intent.action,
      targetPointId: intent.targetPointId,
      furnitureId: intent.furnitureId,
      needScore: 100,
    };
  }

  clearPendingInteraction(): void {
    this.pendingInteraction = null;
  }

  tick(
    now: number,
    candidates: readonly BehaviorCandidate[],
    context: BehaviorSelectionContext = {},
  ): BehaviorSelectionResult | null {
    if (now < this.nextDecisionAt) {
      return null;
    }
    return this.chooseBehavior(candidates, { ...context, now });
  }

  chooseBehavior(
    candidates: readonly BehaviorCandidate[],
    context: BehaviorSelectionContext = {},
  ): BehaviorSelectionResult {
    const now = context.now ?? 0;
    const occupiedPointIds = context.occupiedPointIds ?? EMPTY_OCCUPIED;
    const effective: BehaviorCandidate[] = candidates.map((candidate) => ({
      ...candidate,
      tags: candidate.tags ? [...candidate.tags] : undefined,
      allowedModes: candidate.allowedModes ? [...candidate.allowedModes] : undefined,
    }));

    if (this.pendingCommand === 'return_to_cage') {
      const alreadyHasReturn = effective.some(
        (candidate) => candidate.priority === 'return_command',
      );
      if (!alreadyHasReturn) {
        effective.push({
          id: 'return_to_cage',
          priority: 'return_command',
          action: 'returning',
          needScore: 100,
        });
      }
    }

    if (this.pendingInteraction !== null) {
      const pending = this.pendingInteraction;
      const alreadyHasPending = effective.some(
        (candidate) =>
          candidate.priority === 'player_interaction' && candidate.id === pending.id,
      );
      if (!alreadyHasPending) {
        effective.push({ ...pending });
      }
    }

    const evaluated: EvaluatedBehavior[] = effective.map((candidate) => {
      const exclusionReason = this.getExclusionReason(candidate, occupiedPointIds);
      const repeatCount = this.getRepeatCount(candidate.id, now);
      const weight =
        exclusionReason === undefined
          ? computeCandidateWeight(candidate, {
              personalityTags: this.profile.personalityTags,
              repeatCount,
              scoring: this.scoring,
            })
          : 0;
      const eligible = exclusionReason === undefined && weight > 0;
      let reason: string | undefined;
      if (exclusionReason !== undefined) {
        reason = exclusionReason;
      } else if (weight <= 0) {
        reason = 'ZERO_WEIGHT';
      }
      return reason === undefined
        ? { candidate, weight, eligible }
        : { candidate, weight, eligible, reason };
    });

    const eligibleEntries = evaluated.filter((entry) => entry.eligible);
    if (eligibleEntries.length === 0) {
      this.advanceSchedule(now);
      this.currentIntent = null;
      this.reservedPointId = null;
      this.pathActive = false;
      this.action = 'idle';
      return {
        selected: null,
        weight: 0,
        topPriority: null,
        totalWeight: 0,
        evaluated,
      };
    }

    const topRank = Math.min(
      ...eligibleEntries.map((entry) => BEHAVIOR_PRIORITY_RANK[entry.candidate.priority]),
    );
    const topGroup = eligibleEntries.filter(
      (entry) => BEHAVIOR_PRIORITY_RANK[entry.candidate.priority] === topRank,
    );
    const totalWeight = topGroup.reduce((sum, entry) => sum + entry.weight, 0);
    const randomValue = clamp(this.rng(), 0, 0.999_999_999);
    let threshold = randomValue * totalWeight;
    let chosen = topGroup[topGroup.length - 1] as EvaluatedBehavior;
    for (const entry of topGroup) {
      threshold -= entry.weight;
      if (threshold < 0) {
        chosen = entry;
        break;
      }
    }

    this.applySelection(chosen.candidate, now);
    return {
      selected: { ...chosen.candidate },
      weight: chosen.weight,
      topPriority: chosen.candidate.priority,
      totalWeight,
      evaluated,
    };
  }

  private getExclusionReason(
    candidate: BehaviorCandidate,
    occupiedPointIds: ReadonlySet<string>,
  ): string | undefined {
    if (candidate.allowedModes && !candidate.allowedModes.includes(this.rat.mode)) {
      return 'MODE_NOT_ALLOWED';
    }
    if (
      candidate.targetPointId !== undefined &&
      candidate.targetPointId !== this.reservedPointId &&
      occupiedPointIds.has(candidate.targetPointId)
    ) {
      return 'TARGET_OCCUPIED';
    }
    if (this.healthStatus === 'resting') {
      const dangerous =
        candidate.dangerous ?? DANGEROUS_ACTIONS.includes(candidate.action);
      if (dangerous) {
        return 'PAUSED_FOR_RESTING';
      }
    }
    return undefined;
  }

  private getRepeatCount(behaviorId: string, now: number): number {
    return this.recentBehaviors.filter(
      (entry) =>
        entry.behaviorId === behaviorId &&
        now >= entry.at &&
        now - entry.at <= this.repeatWindowMs,
    ).length;
  }

  private applySelection(candidate: BehaviorCandidate, now: number): void {
    if (
      this.reservedPointId !== null &&
      this.reservedPointId !== candidate.targetPointId
    ) {
      this.reservedPointId = null;
    }
    if (this.pendingInteraction !== null && candidate.id === this.pendingInteraction.id) {
      this.pendingInteraction = null;
    }
    this.currentIntent = { ...candidate };
    if (candidate.targetPointId !== undefined) {
      this.reservedPointId = candidate.targetPointId;
      this.action = 'moving';
      this.pathActive = true;
    } else {
      this.action = candidate.action;
      this.pathActive = false;
    }
    this.recentBehaviors = this.recentBehaviors.filter(
      (entry) => now >= entry.at && now - entry.at <= this.repeatWindowMs,
    );
    this.recentBehaviors.push({ behaviorId: candidate.id, at: now });
    this.lastDecisionAt = now;
    this.nextDecisionAt = now + this.resolveDecisionInterval();
  }

  private advanceSchedule(now: number): void {
    this.recentBehaviors = this.recentBehaviors.filter(
      (entry) => now >= entry.at && now - entry.at <= this.repeatWindowMs,
    );
    this.lastDecisionAt = now;
    this.nextDecisionAt = now + this.resolveDecisionInterval();
  }

  private resolveDecisionInterval(): number {
    const raw =
      typeof this.decisionIntervalMs === 'function'
        ? this.decisionIntervalMs()
        : this.decisionIntervalMs;
    if (!Number.isFinite(raw) || raw < 1000 || raw > 2000) {
      throw new RangeError('decisionIntervalMs must be between 1000 and 2000');
    }
    return Math.round(raw);
  }

  arriveAtTarget(): RatAction | null {
    if (this.currentIntent === null) {
      return null;
    }
    this.pathActive = false;
    this.action = this.currentIntent.action;
    return this.action;
  }

  finishAction(): void {
    this.cancelActiveAction();
  }

  completeReturnToCage(): void {
    this.rat.mode = 'caged';
    this.pendingCommand = null;
    this.cancelActiveAction();
  }

  onTargetInvalid(targetPointId?: string): { replanRequired: boolean } {
    if (
      targetPointId !== undefined &&
      this.reservedPointId !== targetPointId &&
      this.currentIntent?.targetPointId !== targetPointId
    ) {
      return { replanRequired: false };
    }
    this.reservedPointId = null;
    this.currentIntent = null;
    this.pathActive = false;
    this.action = 'idle';
    return { replanRequired: true };
  }

  onFurnitureMoved(furnitureId: string): { replanRequired: boolean } {
    if (this.currentIntent?.furnitureId !== furnitureId) {
      return { replanRequired: false };
    }
    this.cancelActiveAction();
    return { replanRequired: true };
  }

  openEvent(
    eventInstanceId: string,
    options: { expiresAt?: number; now?: number } = {},
  ): EventActionResult {
    const existing = this.events.get(eventInstanceId);
    if (existing) {
      if (existing.status === 'settled') {
        return { ok: false, reason: 'ALREADY_SETTLED' };
      }
      return { ok: false, reason: 'EVENT_ALREADY_OPEN' };
    }
    const record: EventRecord = {
      eventInstanceId,
      status: 'showing',
      choiceId: null,
      expiresAt: options.expiresAt ?? null,
      settledAt: null,
    };
    this.events.set(eventInstanceId, record);
    this.activeEventId = eventInstanceId;
    return { ok: true, event: { ...record } };
  }

  chooseEventOption(
    eventInstanceId: string,
    choiceId: string,
    now?: number,
  ): EventActionResult {
    const record = this.events.get(eventInstanceId);
    if (!record) {
      return { ok: false, reason: 'EVENT_NOT_FOUND' };
    }
    if (record.status === 'settled') {
      return { ok: false, reason: 'ALREADY_SETTLED' };
    }
    if (record.status === 'cancelled') {
      return { ok: false, reason: 'CANCELLED' };
    }
    if (
      now !== undefined &&
      record.expiresAt !== null &&
      now > record.expiresAt
    ) {
      record.status = 'cancelled';
      return { ok: false, reason: 'EVENT_EXPIRED' };
    }
    record.choiceId = choiceId;
    record.status = 'selected';
    return { ok: true, event: { ...record } };
  }

  settleEvent(eventInstanceId: string, now?: number): EventActionResult {
    const record = this.events.get(eventInstanceId);
    if (!record) {
      return { ok: false, reason: 'EVENT_NOT_FOUND' };
    }
    if (record.status === 'settled') {
      return { ok: false, reason: 'ALREADY_SETTLED' };
    }
    if (record.status === 'cancelled') {
      return { ok: false, reason: 'CANCELLED' };
    }
    if (
      now !== undefined &&
      record.expiresAt !== null &&
      now > record.expiresAt
    ) {
      record.status = 'cancelled';
      return { ok: false, reason: 'EVENT_EXPIRED' };
    }
    if (record.choiceId === null) {
      return { ok: false, reason: 'CHOICE_REQUIRED' };
    }
    record.status = 'settled';
    record.settledAt = now ?? null;
    return { ok: true, choiceId: record.choiceId };
  }

  cancelEvent(eventInstanceId: string): EventActionResult {
    const record = this.events.get(eventInstanceId);
    if (!record) {
      return { ok: false, reason: 'EVENT_NOT_FOUND' };
    }
    if (record.status === 'settled') {
      return { ok: false, reason: 'ALREADY_SETTLED' };
    }
    record.status = 'cancelled';
    return { ok: true, event: { ...record } };
  }

  getEvent(eventInstanceId: string): EventRecord | null {
    const record = this.events.get(eventInstanceId);
    return record ? { ...record } : null;
  }

  private getCurrentEventStatus(): EventStatus {
    if (this.activeEventId === null) {
      return 'pending';
    }
    return this.events.get(this.activeEventId)?.status ?? 'pending';
  }
}
