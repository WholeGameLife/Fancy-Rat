export type LifeMode = 'caged' | 'freeRoam' | 'safeRoam';

export type HealthStatus = 'normal' | 'warning' | 'resting';

export type RatAction =
  | 'idle'
  | 'moving'
  | 'eating'
  | 'drinking'
  | 'playing'
  | 'hiding'
  | 'sleeping'
  | 'returning';

export type EventStatus = 'pending' | 'showing' | 'selected' | 'settled' | 'cancelled';

export type Rotation = 0 | 90 | 180 | 270;

export const RAT_ATTRIBUTE_MIN = 0;
export const RAT_ATTRIBUTE_MAX = 100;
export const HEALTH_WARNING_THRESHOLD = 20;
export const HEALTH_WARNING_MIN_ATTR_COUNT = 2;
export const REST_RECOVERY_THRESHOLD = 60;

export interface RatAttributes {
  satiety: number;
  water: number;
  affection: number;
  playNeed: number;
  health: number;
}

export interface RatInstance extends RatAttributes {
  ratId: string;
  templateId: string;
  stage: string;
  mode: LifeMode;
  roomId: string;
}

export interface FurnitureInstance {
  instanceId: string;
  itemId: string;
  gridX: number;
  gridY: number;
  rotation: Rotation;
  durability: number;
}

export interface RoomState {
  roomId: string;
  unlocked: boolean;
  layoutRevision: number;
  placements: FurnitureInstance[];
}

export interface WalletState {
  happyPoop: number;
  nutToken: number;
  itemCounts: Record<string, number>;
  rewardRemainder: number;
}

export function clampAttribute(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError('Attribute value must be finite');
  }
  return Math.min(RAT_ATTRIBUTE_MAX, Math.max(RAT_ATTRIBUTE_MIN, value));
}

export function cloneRatInstance(rat: RatInstance): RatInstance {
  return { ...rat };
}

export function cloneFurnitureInstance(instance: FurnitureInstance): FurnitureInstance {
  return { ...instance };
}

export function cloneWalletState(wallet: WalletState): WalletState {
  return {
    happyPoop: wallet.happyPoop,
    nutToken: wallet.nutToken,
    itemCounts: { ...wallet.itemCounts },
    rewardRemainder: wallet.rewardRemainder,
  };
}
