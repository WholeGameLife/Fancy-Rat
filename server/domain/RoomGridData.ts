import { cloneFurnitureInstance } from './types';
import type { FurnitureInstance, RoomState, Rotation } from './types';

export const DIAMOND_HALF_WIDTH = 48;
export const DIAMOND_HALF_HEIGHT = 24;
export const LOGICAL_GRID_UNIT = 32;

export interface GridPoint {
  x: number;
  y: number;
}

export interface GridCell {
  gridX: number;
  gridY: number;
}

export const DEFAULT_GRID_ORIGIN: GridPoint = { x: 375, y: 300 };

export function gridToWorld(
  gridX: number,
  gridY: number,
  origin: GridPoint = DEFAULT_GRID_ORIGIN,
): GridPoint {
  return {
    x: origin.x + (gridX - gridY) * DIAMOND_HALF_WIDTH,
    y: origin.y + (gridX + gridY) * DIAMOND_HALF_HEIGHT,
  };
}

export function worldToGrid(
  x: number,
  y: number,
  origin: GridPoint = DEFAULT_GRID_ORIGIN,
): { gridX: number; gridY: number } {
  const deltaX = (x - origin.x) / DIAMOND_HALF_WIDTH;
  const deltaY = (y - origin.y) / DIAMOND_HALF_HEIGHT;
  return {
    gridX: (deltaX + deltaY) / 2,
    gridY: (deltaY - deltaX) / 2,
  };
}

export function snapWorldToGrid(
  x: number,
  y: number,
  origin: GridPoint = DEFAULT_GRID_ORIGIN,
): GridCell {
  const fractional = worldToGrid(x, y, origin);
  return {
    gridX: Math.round(fractional.gridX),
    gridY: Math.round(fractional.gridY),
  };
}

export function cellKey(cell: GridCell): string {
  return `${cell.gridX},${cell.gridY}`;
}

export type FurnitureCategory = 'care' | 'play' | 'life' | 'safety' | 'decoration';

export interface FurnitureFootprint {
  width: number;
  height: number;
}

export interface FurnitureTemplate {
  itemId: string;
  footprint: FurnitureFootprint;
  blocksMovement?: boolean;
  appeal?: number;
  category?: FurnitureCategory;
}

export interface InteractionPoint extends GridCell {
  id: string;
  required?: boolean;
}

export interface RoomGridConfig {
  roomId: string;
  gridWidth: number;
  gridHeight: number;
  origin?: GridPoint;
  staticBlockedCells?: GridCell[];
  reachabilityAnchor?: GridCell;
  protectedPoints?: InteractionPoint[];
  furnitureTemplates: Readonly<Record<string, FurnitureTemplate>>;
}

export type PlacementErrorCode =
  | 'ROOM_LOCKED'
  | 'OUT_OF_BOUNDS'
  | 'CELL_OCCUPIED'
  | 'STATIC_BLOCKED'
  | 'PATH_BLOCKED'
  | 'UNKNOWN_ITEM'
  | 'DUPLICATE_INSTANCE'
  | 'INSTANCE_IN_OTHER_ROOM'
  | 'INSTANCE_NOT_FOUND'
  | 'INVALID_ROTATION'
  | 'VERSION_CONFLICT';

export interface PlacementValidation {
  valid: boolean;
  reason?: PlacementErrorCode;
  occupiedCells?: GridCell[];
  blockingCells?: GridCell[];
}

export interface PlacementPreview {
  instanceId: string;
  from: FurnitureInstance | null;
  candidate: FurnitureInstance;
  validation: PlacementValidation;
  baseLayoutRevision: number;
}

export interface PlacementMutationResult {
  ok: boolean;
  instance?: FurnitureInstance;
  reason?: PlacementErrorCode;
}

const DIRECTIONS: readonly GridCell[] = [
  { gridX: 1, gridY: 0 },
  { gridX: -1, gridY: 0 },
  { gridX: 0, gridY: 1 },
  { gridX: 0, gridY: -1 },
];

function isValidRotation(value: number): value is Rotation {
  return value === 0 || value === 90 || value === 180 || value === 270;
}

export class RoomGridData {
  private readonly gridWidth: number;
  private readonly gridHeight: number;
  private readonly originPoint: GridPoint;
  private readonly templates: Readonly<Record<string, FurnitureTemplate>>;
  private readonly staticBlockedKeys: ReadonlySet<string>;
  private readonly anchor: GridCell | null;
  private readonly protectedPoints: readonly InteractionPoint[];
  private state: RoomState;

  constructor(roomState: RoomState, config: RoomGridConfig) {
    if (roomState.roomId !== config.roomId) {
      throw new RangeError('roomState.roomId must match config.roomId');
    }
    if (
      !Number.isInteger(config.gridWidth) ||
      config.gridWidth <= 0 ||
      !Number.isInteger(config.gridHeight) ||
      config.gridHeight <= 0
    ) {
      throw new RangeError('gridWidth and gridHeight must be positive integers');
    }
    if (!Number.isInteger(roomState.layoutRevision) || roomState.layoutRevision < 0) {
      throw new RangeError('layoutRevision must be a non-negative integer');
    }
    this.gridWidth = config.gridWidth;
    this.gridHeight = config.gridHeight;
    this.originPoint = config.origin ? { ...config.origin } : { ...DEFAULT_GRID_ORIGIN };
    this.templates = config.furnitureTemplates;
    this.staticBlockedKeys = new Set(
      (config.staticBlockedCells ?? []).map((cell) => cellKey(cell)),
    );
    this.anchor = config.reachabilityAnchor ? { ...config.reachabilityAnchor } : null;
    this.protectedPoints = (config.protectedPoints ?? []).map((point) => ({ ...point }));
    this.state = {
      roomId: roomState.roomId,
      unlocked: roomState.unlocked,
      layoutRevision: roomState.layoutRevision,
      placements: roomState.placements.map(cloneFurnitureInstance),
    };
    for (const placement of this.state.placements) {
      if (!this.templates[placement.itemId]) {
        throw new RangeError(`Missing furniture template for itemId: ${placement.itemId}`);
      }
      if (!isValidRotation(placement.rotation)) {
        throw new RangeError(`Invalid rotation for placement: ${placement.instanceId}`);
      }
    }
  }

  get roomId(): string {
    return this.state.roomId;
  }

  get unlocked(): boolean {
    return this.state.unlocked;
  }

  get layoutRevision(): number {
    return this.state.layoutRevision;
  }

  get placements(): readonly FurnitureInstance[] {
    return this.state.placements.map(cloneFurnitureInstance);
  }

  get origin(): GridPoint {
    return { ...this.originPoint };
  }

  toRoomState(): RoomState {
    return {
      roomId: this.state.roomId,
      unlocked: this.state.unlocked,
      layoutRevision: this.state.layoutRevision,
      placements: this.state.placements.map(cloneFurnitureInstance),
    };
  }

  unlockRoom(): boolean {
    if (this.state.unlocked) {
      return false;
    }
    this.state.unlocked = true;
    this.state.layoutRevision += 1;
    return true;
  }

  getFootprintCells(instance: FurnitureInstance): GridCell[] {
    const template = this.templates[instance.itemId];
    if (!template || !isValidRotation(instance.rotation)) {
      return [];
    }
    return this.footprintCells(instance, template);
  }

  getCellOccupant(gridX: number, gridY: number): string | null {
    const targetKey = cellKey({ gridX, gridY });
    for (const placement of this.state.placements) {
      const template = this.templates[placement.itemId];
      if (!template) {
        continue;
      }
      if (this.footprintCells(placement, template).some((cell) => cellKey(cell) === targetKey)) {
        return placement.instanceId;
      }
    }
    return null;
  }

  isWalkable(gridX: number, gridY: number): boolean {
    if (!this.inBounds(gridX, gridY)) {
      return false;
    }
    const key = cellKey({ gridX, gridY });
    if (this.staticBlockedKeys.has(key)) {
      return false;
    }
    return !this.getBlockingKeys().has(key);
  }

  validatePlacement(
    candidate: FurnitureInstance,
    options: { ignoreInstanceId?: string; otherRoomPlacements?: readonly FurnitureInstance[] } = {},
  ): PlacementValidation {
    return this.validateCandidate(candidate, options);
  }

  placeFurniture(
    instance: FurnitureInstance,
    options: { otherRoomPlacements?: readonly FurnitureInstance[] } = {},
  ): PlacementMutationResult {
    const validation = this.validateCandidate(instance, {
      otherRoomPlacements: options.otherRoomPlacements,
    });
    if (!validation.valid) {
      return { ok: false, reason: validation.reason };
    }
    this.state.placements.push(cloneFurnitureInstance(instance));
    this.state.layoutRevision += 1;
    return { ok: true, instance: cloneFurnitureInstance(instance) };
  }

  moveFurniture(
    instanceId: string,
    target: { gridX: number; gridY: number; rotation?: Rotation },
  ): PlacementMutationResult {
    if (!this.state.unlocked) {
      return { ok: false, reason: 'ROOM_LOCKED' };
    }
    const index = this.state.placements.findIndex(
      (placement) => placement.instanceId === instanceId,
    );
    if (index === -1) {
      return { ok: false, reason: 'INSTANCE_NOT_FOUND' };
    }
    const existing = this.state.placements[index] as FurnitureInstance;
    const candidate: FurnitureInstance = {
      ...existing,
      gridX: target.gridX,
      gridY: target.gridY,
      rotation: target.rotation ?? existing.rotation,
    };
    const validation = this.validateCandidate(candidate, { ignoreInstanceId: instanceId });
    if (!validation.valid) {
      return { ok: false, reason: validation.reason };
    }
    this.state.placements[index] = candidate;
    this.state.layoutRevision += 1;
    return { ok: true, instance: cloneFurnitureInstance(candidate) };
  }

  previewPlacement(
    instance: FurnitureInstance,
    options: { otherRoomPlacements?: readonly FurnitureInstance[] } = {},
  ): PlacementPreview {
    const validation = this.validateCandidate(instance, {
      otherRoomPlacements: options.otherRoomPlacements,
    });
    return {
      instanceId: instance.instanceId,
      from: null,
      candidate: cloneFurnitureInstance(instance),
      validation,
      baseLayoutRevision: this.state.layoutRevision,
    };
  }

  previewMove(
    instanceId: string,
    target: { gridX: number; gridY: number; rotation?: Rotation },
  ): PlacementPreview | null {
    const existing = this.state.placements.find(
      (placement) => placement.instanceId === instanceId,
    );
    if (!existing) {
      return null;
    }
    const candidate: FurnitureInstance = {
      ...existing,
      gridX: target.gridX,
      gridY: target.gridY,
      rotation: target.rotation ?? existing.rotation,
    };
    const validation = this.validateCandidate(candidate, { ignoreInstanceId: instanceId });
    return {
      instanceId,
      from: cloneFurnitureInstance(existing),
      candidate: cloneFurnitureInstance(candidate),
      validation,
      baseLayoutRevision: this.state.layoutRevision,
    };
  }

  commitPreview(preview: PlacementPreview): PlacementMutationResult {
    if (this.state.layoutRevision !== preview.baseLayoutRevision) {
      return { ok: false, reason: 'VERSION_CONFLICT' };
    }
    if (!preview.validation.valid) {
      return { ok: false, reason: preview.validation.reason };
    }
    if (preview.from === null) {
      const validation = this.validateCandidate(preview.candidate);
      if (!validation.valid) {
        return { ok: false, reason: validation.reason };
      }
      this.state.placements.push(cloneFurnitureInstance(preview.candidate));
      this.state.layoutRevision += 1;
      return { ok: true, instance: cloneFurnitureInstance(preview.candidate) };
    }
    const index = this.state.placements.findIndex(
      (placement) => placement.instanceId === preview.from?.instanceId,
    );
    if (index === -1) {
      return { ok: false, reason: 'INSTANCE_NOT_FOUND' };
    }
    const validation = this.validateCandidate(preview.candidate, {
      ignoreInstanceId: preview.from.instanceId,
    });
    if (!validation.valid) {
      return { ok: false, reason: validation.reason };
    }
    this.state.placements[index] = cloneFurnitureInstance(preview.candidate);
    this.state.layoutRevision += 1;
    return { ok: true, instance: cloneFurnitureInstance(preview.candidate) };
  }

  removeFurniture(instanceId: string): PlacementMutationResult {
    if (!this.state.unlocked) {
      return { ok: false, reason: 'ROOM_LOCKED' };
    }
    const index = this.state.placements.findIndex(
      (placement) => placement.instanceId === instanceId,
    );
    if (index === -1) {
      return { ok: false, reason: 'INSTANCE_NOT_FOUND' };
    }
    const removed = this.state.placements[index] as FurnitureInstance;
    this.state.placements = this.state.placements.filter(
      (_, placementIndex) => placementIndex !== index,
    );
    this.state.layoutRevision += 1;
    return { ok: true, instance: cloneFurnitureInstance(removed) };
  }

  findNearestLegalStandpoint(
    instanceId: string,
    from: GridCell,
  ): GridCell | null {
    const placement = this.state.placements.find(
      (item) => item.instanceId === instanceId,
    );
    if (!placement) {
      return null;
    }
    const template = this.templates[placement.itemId];
    if (!template || !isValidRotation(placement.rotation)) {
      return null;
    }
    const footprintCells = this.footprintCells(placement, template);
    const footprintKeys = new Set(footprintCells.map(cellKey));
    const blocked = this.getBlockingKeys();
    const isPassable = (cell: GridCell): boolean =>
      this.inBounds(cell.gridX, cell.gridY) &&
      !blocked.has(cellKey(cell));
    const isStandpoint = (cell: GridCell): boolean =>
      isPassable(cell) && !footprintKeys.has(cellKey(cell));

    if (!isPassable(from)) {
      return null;
    }

    const standpoints = new Set<string>();
    for (const cell of footprintCells) {
      for (const direction of DIRECTIONS) {
        const neighbor = {
          gridX: cell.gridX + direction.gridX,
          gridY: cell.gridY + direction.gridY,
        };
        if (isStandpoint(neighbor)) {
          standpoints.add(cellKey(neighbor));
        }
      }
    }
    if (standpoints.size === 0) {
      return null;
    }

    const distances = new Map<string, number>();
    const queue: GridCell[] = [{ gridX: from.gridX, gridY: from.gridY }];
    distances.set(cellKey(from), 0);
    let head = 0;
    while (head < queue.length) {
      const current = queue[head] as GridCell;
      head += 1;
      const currentDistance = distances.get(cellKey(current)) as number;
      for (const direction of DIRECTIONS) {
        const neighbor = {
          gridX: current.gridX + direction.gridX,
          gridY: current.gridY + direction.gridY,
        };
        const neighborKey = cellKey(neighbor);
        if (distances.has(neighborKey) || !isPassable(neighbor)) {
          continue;
        }
        distances.set(neighborKey, currentDistance + 1);
        queue.push(neighbor);
      }
    }

    let best: GridCell | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const key of standpoints) {
      const distance = distances.get(key);
      if (distance === undefined) {
        continue;
      }
      const [gridXText, gridYText] = key.split(',');
      const candidate = {
        gridX: Number(gridXText),
        gridY: Number(gridYText),
      };
      if (
        best === null ||
        distance < bestDistance ||
        (distance === bestDistance &&
          (candidate.gridY < best.gridY ||
            (candidate.gridY === best.gridY && candidate.gridX < best.gridX)))
      ) {
        best = candidate;
        bestDistance = distance;
      }
    }
    return best;
  }

  private validateCandidate(
    candidate: FurnitureInstance,
    options: { ignoreInstanceId?: string; otherRoomPlacements?: readonly FurnitureInstance[] } = {},
  ): PlacementValidation {
    if (!this.state.unlocked) {
      return { valid: false, reason: 'ROOM_LOCKED' };
    }
    if (!isValidRotation(candidate.rotation)) {
      return { valid: false, reason: 'INVALID_ROTATION' };
    }
    const template = this.templates[candidate.itemId];
    if (!template) {
      return { valid: false, reason: 'UNKNOWN_ITEM' };
    }
    if (!Number.isInteger(candidate.gridX) || !Number.isInteger(candidate.gridY)) {
      return { valid: false, reason: 'OUT_OF_BOUNDS' };
    }
    const isDuplicate = this.state.placements.some(
      (placement) =>
        placement.instanceId === candidate.instanceId &&
        placement.instanceId !== options.ignoreInstanceId,
    );
    if (isDuplicate) {
      return { valid: false, reason: 'DUPLICATE_INSTANCE' };
    }
    if (
      options.otherRoomPlacements?.some(
        (placement) => placement.instanceId === candidate.instanceId,
      )
    ) {
      return { valid: false, reason: 'INSTANCE_IN_OTHER_ROOM' };
    }
    const cells = this.footprintCells(candidate, template);
    for (const cell of cells) {
      if (!this.inBounds(cell.gridX, cell.gridY)) {
        return { valid: false, reason: 'OUT_OF_BOUNDS', occupiedCells: cells };
      }
    }
    for (const cell of cells) {
      if (this.staticBlockedKeys.has(cellKey(cell))) {
        return { valid: false, reason: 'STATIC_BLOCKED', occupiedCells: cells };
      }
    }
    const occupied = this.getOccupiedKeys(options.ignoreInstanceId);
    for (const cell of cells) {
      if (occupied.has(cellKey(cell))) {
        return { valid: false, reason: 'CELL_OCCUPIED', occupiedCells: cells };
      }
    }
    const blockingCells = template.blocksMovement === false ? [] : cells;
    if (
      !this.reachabilityPreserved(blockingCells, options.ignoreInstanceId)
    ) {
      return {
        valid: false,
        reason: 'PATH_BLOCKED',
        occupiedCells: cells,
        blockingCells,
      };
    }
    return { valid: true, occupiedCells: cells, blockingCells };
  }

  private footprintCells(
    instance: FurnitureInstance,
    template: FurnitureTemplate,
  ): GridCell[] {
    const baseWidth = template.footprint.width;
    const baseHeight = template.footprint.height;
    if (
      !Number.isInteger(baseWidth) ||
      baseWidth <= 0 ||
      !Number.isInteger(baseHeight) ||
      baseHeight <= 0
    ) {
      throw new RangeError(`Invalid footprint for itemId: ${template.itemId}`);
    }
    const isQuarterTurn = instance.rotation === 90 || instance.rotation === 270;
    const width = isQuarterTurn ? baseHeight : baseWidth;
    const height = isQuarterTurn ? baseWidth : baseHeight;
    const cells: GridCell[] = [];
    for (let offsetX = 0; offsetX < width; offsetX += 1) {
      for (let offsetY = 0; offsetY < height; offsetY += 1) {
        cells.push({
          gridX: instance.gridX + offsetX,
          gridY: instance.gridY + offsetY,
        });
      }
    }
    return cells;
  }

  private getOccupiedKeys(excludeInstanceId?: string): Set<string> {
    const keys = new Set<string>();
    for (const placement of this.state.placements) {
      if (placement.instanceId === excludeInstanceId) {
        continue;
      }
      const template = this.templates[placement.itemId];
      if (!template) {
        continue;
      }
      for (const cell of this.footprintCells(placement, template)) {
        keys.add(cellKey(cell));
      }
    }
    return keys;
  }

  private getBlockingKeys(excludeInstanceId?: string): Set<string> {
    const keys = new Set<string>(this.staticBlockedKeys);
    for (const placement of this.state.placements) {
      if (placement.instanceId === excludeInstanceId) {
        continue;
      }
      const template = this.templates[placement.itemId];
      if (!template || template.blocksMovement === false) {
        continue;
      }
      for (const cell of this.footprintCells(placement, template)) {
        keys.add(cellKey(cell));
      }
    }
    return keys;
  }

  private reachabilityPreserved(
    candidateBlockingCells: readonly GridCell[],
    excludeInstanceId?: string,
  ): boolean {
    if (this.anchor === null) {
      return true;
    }
    const blocked = this.getBlockingKeys(excludeInstanceId);
    for (const cell of candidateBlockingCells) {
      blocked.add(cellKey(cell));
    }
    const anchorKey = cellKey(this.anchor);
    if (
      !this.inBounds(this.anchor.gridX, this.anchor.gridY) ||
      blocked.has(anchorKey)
    ) {
      return false;
    }
    const reached = this.floodFill(this.anchor, blocked);
    for (const point of this.protectedPoints) {
      if (point.required === false) {
        continue;
      }
      const key = cellKey(point);
      if (
        !this.inBounds(point.gridX, point.gridY) ||
        blocked.has(key) ||
        !reached.has(key)
      ) {
        return false;
      }
    }
    return true;
  }

  private floodFill(start: GridCell, blocked: ReadonlySet<string>): Set<string> {
    const reached = new Set<string>([cellKey(start)]);
    const queue: GridCell[] = [{ ...start }];
    let head = 0;
    while (head < queue.length) {
      const current = queue[head] as GridCell;
      head += 1;
      for (const direction of DIRECTIONS) {
        const neighbor = {
          gridX: current.gridX + direction.gridX,
          gridY: current.gridY + direction.gridY,
        };
        const key = cellKey(neighbor);
        if (
          reached.has(key) ||
          !this.inBounds(neighbor.gridX, neighbor.gridY) ||
          blocked.has(key)
        ) {
          continue;
        }
        reached.add(key);
        queue.push(neighbor);
      }
    }
    return reached;
  }

  private inBounds(gridX: number, gridY: number): boolean {
    return (
      gridX >= 0 &&
      gridY >= 0 &&
      gridX < this.gridWidth &&
      gridY < this.gridHeight
    );
  }
}
