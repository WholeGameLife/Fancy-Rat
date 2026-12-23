import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GRID_ORIGIN,
  DIAMOND_HALF_HEIGHT,
  DIAMOND_HALF_WIDTH,
  LOGICAL_GRID_UNIT,
  RoomGridData,
  gridToWorld,
  snapWorldToGrid,
  worldToGrid,
} from '../RoomGridData';
import type { FurnitureTemplate, RoomGridConfig } from '../RoomGridData';
import type { FurnitureInstance, RoomState, Rotation } from '../types';

const templates: Record<string, FurnitureTemplate> = {
  food_bowl: { itemId: 'food_bowl', footprint: { width: 1, height: 1 }, category: 'care' },
  wheel: { itemId: 'wheel', footprint: { width: 2, height: 1 }, category: 'play' },
  rug: {
    itemId: 'rug',
    footprint: { width: 1, height: 1 },
    blocksMovement: false,
    category: 'decoration',
  },
  crate: { itemId: 'crate', footprint: { width: 2, height: 2 }, category: 'life' },
};

function makeRoomState(overrides: Partial<RoomState> = {}): RoomState {
  return {
    roomId: 'room_cage',
    unlocked: true,
    layoutRevision: 1,
    placements: [],
    ...overrides,
  };
}

function makeConfig(overrides: Partial<RoomGridConfig> = {}): RoomGridConfig {
  return {
    roomId: 'room_cage',
    gridWidth: 5,
    gridHeight: 5,
    origin: { x: 375, y: 300 },
    furnitureTemplates: templates,
    ...overrides,
  };
}

function makeFurniture(overrides: Partial<FurnitureInstance> = {}): FurnitureInstance {
  return {
    instanceId: 'furn_01',
    itemId: 'food_bowl',
    gridX: 1,
    gridY: 1,
    rotation: 0,
    durability: 100,
    ...overrides,
  };
}

describe('RoomGridData', () => {
  it('uses the documented isometric projection and inverse mapping', () => {
    const origin = { x: 375, y: 300 };
    expect(DIAMOND_HALF_WIDTH).toBe(48);
    expect(DIAMOND_HALF_HEIGHT).toBe(24);
    expect(LOGICAL_GRID_UNIT).toBe(32);
    expect(DEFAULT_GRID_ORIGIN).toEqual({ x: 375, y: 300 });

    expect(gridToWorld(0, 0, origin)).toEqual({ x: 375, y: 300 });
    expect(gridToWorld(2, 1, origin)).toEqual({ x: 375 + 48, y: 300 + 72 });
    expect(gridToWorld(1, 2, origin)).toEqual({ x: 375 - 48, y: 300 + 72 });
    expect(worldToGrid(375 + 48, 300 + 72, origin)).toEqual({ gridX: 2, gridY: 1 });
    expect(worldToGrid(375 - 48, 300 + 72, origin)).toEqual({ gridX: 1, gridY: 2 });
    expect(snapWorldToGrid(375 + 58, 300 + 67, origin)).toEqual({ gridX: 2, gridY: 1 });
    expect(gridToWorld(3, 2)).toEqual(gridToWorld(3, 2, DEFAULT_GRID_ORIGIN));
  });

  it('persists the exact section 6.1 room and furniture fields', () => {
    const initial = makeRoomState();
    const room = new RoomGridData(initial, makeConfig());
    expect(room.toRoomState()).toEqual(initial);
    expect(Object.keys(room.toRoomState()).sort()).toEqual([
      'layoutRevision',
      'placements',
      'roomId',
      'unlocked',
    ]);
    expect(room.origin).toEqual({ x: 375, y: 300 });

    const placed = room.placeFurniture(makeFurniture());
    expect(placed.ok).toBe(true);
    expect(Object.keys(placed.instance ?? {}).sort()).toEqual([
      'durability',
      'gridX',
      'gridY',
      'instanceId',
      'itemId',
      'rotation',
    ]);
    expect(room.layoutRevision).toBe(2);
    expect(room.toRoomState().placements).toHaveLength(1);
    expect(room.toRoomState().placements[0]).toEqual(placed.instance);

    const exported = room.toRoomState();
    exported.placements.push(makeFurniture({ instanceId: 'external_edit' }));
    expect(room.toRoomState().placements).toHaveLength(1);
    expect(room.placements).toHaveLength(1);
  });

  it('validates constructor inputs and room identity', () => {
    expect(() => new RoomGridData(makeRoomState({ roomId: 'other' }), makeConfig())).toThrow(
      RangeError,
    );
    expect(
      () => new RoomGridData(makeRoomState(), makeConfig({ gridWidth: 0 })),
    ).toThrow(RangeError);
    expect(
      () => new RoomGridData(makeRoomState({ layoutRevision: -1 }), makeConfig()),
    ).toThrow(RangeError);
    expect(
      () =>
        new RoomGridData(
          makeRoomState({ placements: [makeFurniture({ itemId: 'missing_item' })] }),
          makeConfig(),
        ),
    ).toThrow(RangeError);
    expect(
      () =>
        new RoomGridData(
          makeRoomState({
            placements: [makeFurniture({ rotation: 45 as unknown as Rotation })],
          }),
          makeConfig(),
        ),
    ).toThrow(RangeError);
  });

  it('rejects mutations while the room is locked and unlocks atomically', () => {
    const room = new RoomGridData(makeRoomState({ unlocked: false }), makeConfig());
    expect(room.placeFurniture(makeFurniture())).toEqual({
      ok: false,
      reason: 'ROOM_LOCKED',
    });
    expect(room.moveFurniture('furn_01', { gridX: 0, gridY: 0 })).toEqual({
      ok: false,
      reason: 'ROOM_LOCKED',
    });
    expect(room.removeFurniture('furn_01')).toEqual({
      ok: false,
      reason: 'ROOM_LOCKED',
    });
    expect(room.toRoomState()).toEqual(makeRoomState({ unlocked: false }));

    expect(room.unlockRoom()).toBe(true);
    expect(room.unlocked).toBe(true);
    expect(room.layoutRevision).toBe(2);
    expect(room.unlockRoom()).toBe(false);
    expect(room.layoutRevision).toBe(2);
    expect(room.placeFurniture(makeFurniture()).ok).toBe(true);
  });

  it('rejects illegal coordinates, static obstacles, unknown items and invalid rotations', () => {
    const room = new RoomGridData(
      makeRoomState(),
      makeConfig({ staticBlockedCells: [{ gridX: 0, gridY: 4 }] }),
    );
    expect(room.placeFurniture(makeFurniture({ gridX: -1, gridY: 0 }))).toEqual({
      ok: false,
      reason: 'OUT_OF_BOUNDS',
    });
    expect(room.placeFurniture(makeFurniture({ gridX: 5, gridY: 0 }))).toEqual({
      ok: false,
      reason: 'OUT_OF_BOUNDS',
    });
    expect(
      room.placeFurniture(makeFurniture({ itemId: 'wheel', gridX: 4, gridY: 0 })),
    ).toEqual({ ok: false, reason: 'OUT_OF_BOUNDS' });
    expect(room.placeFurniture(makeFurniture({ gridX: 1.5, gridY: 1 }))).toEqual({
      ok: false,
      reason: 'OUT_OF_BOUNDS',
    });
    expect(room.placeFurniture(makeFurniture({ gridX: 0, gridY: 4 }))).toEqual({
      ok: false,
      reason: 'STATIC_BLOCKED',
    });
    expect(room.placeFurniture(makeFurniture({ itemId: 'unknown_item' }))).toEqual({
      ok: false,
      reason: 'UNKNOWN_ITEM',
    });
    expect(
      room.placeFurniture(makeFurniture({ rotation: 45 as unknown as Rotation })),
    ).toEqual({ ok: false, reason: 'INVALID_ROTATION' });
    expect(room.layoutRevision).toBe(1);
    expect(room.toRoomState().placements).toEqual([]);
  });

  it('enforces unique instances within a room and across rooms', () => {
    const room = new RoomGridData(makeRoomState(), makeConfig());
    expect(room.placeFurniture(makeFurniture({ instanceId: 'f1', gridX: 0, gridY: 0 })).ok).toBe(
      true,
    );
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'f1', gridX: 2, gridY: 2 })),
    ).toEqual({ ok: false, reason: 'DUPLICATE_INSTANCE' });
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'f2', gridX: 0, gridY: 0 })),
    ).toEqual({ ok: false, reason: 'CELL_OCCUPIED' });
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'f3', gridX: 2, gridY: 2 }), {
        otherRoomPlacements: [makeFurniture({ instanceId: 'f3' })],
      }),
    ).toEqual({ ok: false, reason: 'INSTANCE_IN_OTHER_ROOM' });
    const otherRoomPreview = room.previewPlacement(
      makeFurniture({ instanceId: 'f4', gridX: 4, gridY: 4 }),
      { otherRoomPlacements: [makeFurniture({ instanceId: 'f4' })] },
    );
    expect(otherRoomPreview.validation).toMatchObject({
      valid: false,
      reason: 'INSTANCE_IN_OTHER_ROOM',
    });
    expect(room.commitPreview(otherRoomPreview)).toEqual({
      ok: false,
      reason: 'INSTANCE_IN_OTHER_ROOM',
    });
    expect(room.layoutRevision).toBe(2);
  });

  it('handles multi-cell footprints and 90/270 degree rotation footprint swaps', () => {
    const room = new RoomGridData(makeRoomState(), makeConfig());
    const wheel = makeFurniture({
      instanceId: 'wheel_01',
      itemId: 'wheel',
      gridX: 1,
      gridY: 1,
      rotation: 0,
    });
    expect(room.placeFurniture(wheel).ok).toBe(true);
    expect(room.getFootprintCells(wheel)).toEqual([
      { gridX: 1, gridY: 1 },
      { gridX: 2, gridY: 1 },
    ]);
    expect(room.getCellOccupant(2, 1)).toBe('wheel_01');
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'overlap', gridX: 2, gridY: 1 })),
    ).toEqual({ ok: false, reason: 'CELL_OCCUPIED' });
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'overlap_2', gridX: 1, gridY: 1 })),
    ).toEqual({ ok: false, reason: 'CELL_OCCUPIED' });

    const rotated = makeFurniture({
      instanceId: 'wheel_02',
      itemId: 'wheel',
      gridX: 4,
      gridY: 1,
      rotation: 90,
    });
    expect(room.placeFurniture(rotated).ok).toBe(true);
    expect(room.getFootprintCells(rotated)).toEqual([
      { gridX: 4, gridY: 1 },
      { gridX: 4, gridY: 2 },
    ]);

    const rotated270 = makeFurniture({
      instanceId: 'wheel_03',
      itemId: 'wheel',
      gridX: 4,
      gridY: 4,
      rotation: 270,
    });
    expect(room.placeFurniture(rotated270)).toEqual({
      ok: false,
      reason: 'OUT_OF_BOUNDS',
    });

    const crate90 = makeFurniture({
      instanceId: 'crate_01',
      itemId: 'crate',
      gridX: 2,
      gridY: 2,
      rotation: 180,
    });
    expect(room.placeFurniture(crate90).ok).toBe(true);
    expect(room.getFootprintCells(crate90)).toHaveLength(4);
  });

  it('keeps cage door, food bowl, water bottle and main interaction points reachable', () => {
    const protectedConfig = (): RoomGridConfig =>
      makeConfig({
        gridWidth: 3,
        gridHeight: 2,
        reachabilityAnchor: { gridX: 0, gridY: 0 },
        protectedPoints: [
          { id: 'cageDoor', gridX: 0, gridY: 0, required: true },
          { id: 'waterBottle', gridX: 2, gridY: 0, required: true },
        ],
      });
    const room = new RoomGridData(makeRoomState(), protectedConfig());
    expect(room.placeFurniture(makeFurniture({ instanceId: 'blocker_1', gridX: 1, gridY: 0 })).ok).toBe(
      true,
    );
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'blocker_2', gridX: 1, gridY: 1 })),
    ).toEqual({ ok: false, reason: 'PATH_BLOCKED' });
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'blocker_3', gridX: 0, gridY: 1 })),
    ).toEqual({ ok: false, reason: 'PATH_BLOCKED' });
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'blocker_4', gridX: 2, gridY: 1 })),
    ).toEqual({ ok: false, reason: 'PATH_BLOCKED' });

    const hallway = new RoomGridData(
      makeRoomState(),
      makeConfig({
        gridWidth: 4,
        gridHeight: 1,
        reachabilityAnchor: { gridX: 0, gridY: 0 },
        protectedPoints: [
          { id: 'cageDoor', gridX: 0, gridY: 0, required: true },
          { id: 'waterBottle', gridX: 3, gridY: 0, required: true },
        ],
      }),
    );
    expect(
      hallway.placeFurniture(
        makeFurniture({ instanceId: 'rug_01', itemId: 'rug', gridX: 1, gridY: 0 }),
      ).ok,
    ).toBe(true);
    expect(hallway.isWalkable(1, 0)).toBe(true);
    expect(hallway.removeFurniture('rug_01').ok).toBe(true);
    expect(
      hallway.placeFurniture(
        makeFurniture({ instanceId: 'wall_1', itemId: 'food_bowl', gridX: 1, gridY: 0 }),
      ),
    ).toEqual({ ok: false, reason: 'PATH_BLOCKED' });
    expect(
      hallway.placeFurniture(
        makeFurniture({ instanceId: 'wall_2', itemId: 'food_bowl', gridX: 3, gridY: 0 }),
      ),
    ).toEqual({ ok: false, reason: 'PATH_BLOCKED' });
    expect(
      hallway.placeFurniture(
        makeFurniture({ instanceId: 'wall_3', itemId: 'food_bowl', gridX: 0, gridY: 0 }),
      ),
    ).toEqual({ ok: false, reason: 'PATH_BLOCKED' });
    expect(hallway.layoutRevision).toBe(3);
  });

  it('ignores optional interaction points for reachability and treats static obstacles as blocked', () => {
    const room = new RoomGridData(
      makeRoomState(),
      makeConfig({
        gridWidth: 4,
        gridHeight: 1,
        staticBlockedCells: [{ gridX: 0, gridY: 0 }],
        reachabilityAnchor: { gridX: 1, gridY: 0 },
        protectedPoints: [
          { id: 'cageDoor', gridX: 1, gridY: 0, required: true },
          { id: 'optionalDecor', gridX: 3, gridY: 0, required: false },
        ],
      }),
    );
    expect(room.isWalkable(0, 0)).toBe(false);
    expect(room.isWalkable(5, 0)).toBe(false);
    expect(
      room.placeFurniture(
        makeFurniture({ instanceId: 'optional_blocker', gridX: 3, gridY: 0 }),
      ).ok,
    ).toBe(true);
    expect(room.isWalkable(3, 0)).toBe(false);
    const rugRoom = new RoomGridData(makeRoomState(), makeConfig());
    expect(
      rugRoom.placeFurniture(
        makeFurniture({ instanceId: 'rug_02', itemId: 'rug', gridX: 2, gridY: 2 }),
      ).ok,
    ).toBe(true);
    expect(rugRoom.isWalkable(2, 2)).toBe(true);
    expect(rugRoom.getCellOccupant(2, 2)).toBe('rug_02');
  });

  it('previews moves locally, cancels without side effects and commits atomically', () => {
    const room = new RoomGridData(makeRoomState(), makeConfig());
    expect(
      room.placeFurniture(makeFurniture({ instanceId: 'f1', gridX: 0, gridY: 0 })).ok,
    ).toBe(true);
    expect(room.placeFurniture(makeFurniture({ instanceId: 'f2', itemId: 'rug', gridX: 1, gridY: 1 })).ok).toBe(
      true,
    );
    expect(room.layoutRevision).toBe(3);
    const beforePreview = room.toRoomState();
    const preview = room.previewMove('f1', { gridX: 3, gridY: 3 });
    expect(preview?.validation.valid).toBe(true);
    expect(preview?.from).toEqual(makeFurniture({ instanceId: 'f1', gridX: 0, gridY: 0 }));
    expect(room.toRoomState()).toEqual(beforePreview);
    expect(room.layoutRevision).toBe(3);
    expect(room.previewMove('missing', { gridX: 0, gridY: 0 })).toBeNull();

    const committed = room.commitPreview(preview!);
    expect(committed.ok).toBe(true);
    expect(room.layoutRevision).toBe(4);
    expect(room.getCellOccupant(0, 0)).toBeNull();
    expect(room.getCellOccupant(3, 3)).toBe('f1');

    const invalidPreview = room.previewMove('f1', { gridX: 1, gridY: 1 });
    expect(invalidPreview?.validation).toMatchObject({
      valid: false,
      reason: 'CELL_OCCUPIED',
    });
    const beforeInvalidCommit = room.toRoomState();
    expect(room.commitPreview(invalidPreview!)).toEqual({
      ok: false,
      reason: 'CELL_OCCUPIED',
    });
    expect(room.toRoomState()).toEqual(beforeInvalidCommit);
    expect(room.layoutRevision).toBe(4);

    const stalePreview = room.previewMove('f1', { gridX: 0, gridY: 0 });
    expect(stalePreview?.validation.valid).toBe(true);
    expect(room.moveFurniture('f2', { gridX: 2, gridY: 2 }).ok).toBe(true);
    expect(room.commitPreview(stalePreview!)).toEqual({
      ok: false,
      reason: 'VERSION_CONFLICT',
    });
    expect(room.toRoomState().placements.find((item) => item.instanceId === 'f1')).toMatchObject({
      gridX: 3,
      gridY: 3,
    });

    const newPreview = room.previewPlacement(
      makeFurniture({ instanceId: 'f3', itemId: 'food_bowl', gridX: 4, gridY: 4 }),
    );
    expect(newPreview.from).toBeNull();
    expect(newPreview.validation.valid).toBe(true);
    const beforeNewCommit = room.toRoomState();
    expect(room.toRoomState()).toEqual(beforeNewCommit);
    expect(room.commitPreview(newPreview).ok).toBe(true);
    expect(room.getCellOccupant(4, 4)).toBe('f3');
  });

  it('moves and removes furniture atomically, freeing cells after success', () => {
    const room = new RoomGridData(makeRoomState(), makeConfig());
    expect(room.placeFurniture(makeFurniture({ instanceId: 'f1', gridX: 0, gridY: 0 })).ok).toBe(
      true,
    );
    expect(room.placeFurniture(makeFurniture({ instanceId: 'f2', gridX: 1, gridY: 1 })).ok).toBe(
      true,
    );
    const beforeFailure = room.toRoomState();
    expect(room.moveFurniture('f1', { gridX: 1, gridY: 1 })).toEqual({
      ok: false,
      reason: 'CELL_OCCUPIED',
    });
    expect(room.toRoomState()).toEqual(beforeFailure);
    expect(room.layoutRevision).toBe(3);

    expect(room.moveFurniture('f1', { gridX: 0, gridY: 2 }).ok).toBe(true);
    expect(room.layoutRevision).toBe(4);
    expect(room.getCellOccupant(0, 0)).toBeNull();
    expect(room.getCellOccupant(0, 2)).toBe('f1');
    expect(room.placeFurniture(makeFurniture({ instanceId: 'f3', gridX: 0, gridY: 0 })).ok).toBe(
      true,
    );

    const removed = room.removeFurniture('f2');
    expect(removed.ok).toBe(true);
    expect(removed.instance).toMatchObject({ instanceId: 'f2' });
    expect(room.getCellOccupant(1, 1)).toBeNull();
    expect(room.removeFurniture('f2')).toEqual({
      ok: false,
      reason: 'INSTANCE_NOT_FOUND',
    });
    expect(room.moveFurniture('missing', { gridX: 0, gridY: 0 })).toEqual({
      ok: false,
      reason: 'INSTANCE_NOT_FOUND',
    });
  });

  it('finds the nearest reachable legal standpoint after a furniture move', () => {
    const room = new RoomGridData(makeRoomState(), makeConfig());
    const wheel = makeFurniture({
      instanceId: 'wheel_01',
      itemId: 'wheel',
      gridX: 1,
      gridY: 1,
      rotation: 0,
    });
    expect(room.placeFurniture(wheel).ok).toBe(true);
    expect(room.findNearestLegalStandpoint('wheel_01', { gridX: 1, gridY: 3 })).toEqual({
      gridX: 1,
      gridY: 2,
    });
    expect(room.findNearestLegalStandpoint('wheel_01', { gridX: 4, gridY: 1 })).toEqual({
      gridX: 3,
      gridY: 1,
    });
    expect(room.findNearestLegalStandpoint('wheel_01', { gridX: 1, gridY: 1 })).toBeNull();
    expect(room.findNearestLegalStandpoint('missing', { gridX: 0, gridY: 0 })).toBeNull();

    const rugRoom = new RoomGridData(makeRoomState(), makeConfig());
    const rug = makeFurniture({ instanceId: 'rug_01', itemId: 'rug', gridX: 2, gridY: 2 });
    expect(rugRoom.placeFurniture(rug).ok).toBe(true);
    expect(rugRoom.findNearestLegalStandpoint('rug_01', { gridX: 2, gridY: 2 })).toEqual({
      gridX: 2,
      gridY: 1,
    });

    const walledConfig = makeConfig({
      staticBlockedCells: [
        { gridX: 3, gridY: 0 },
        { gridX: 3, gridY: 1 },
        { gridX: 3, gridY: 2 },
        { gridX: 3, gridY: 3 },
        { gridX: 3, gridY: 4 },
      ],
    });
    const walledRoom = new RoomGridData(makeRoomState(), walledConfig);
    const rotatedWheel = makeFurniture({
      instanceId: 'wheel_walled',
      itemId: 'wheel',
      gridX: 1,
      gridY: 1,
      rotation: 90,
    });
    expect(walledRoom.placeFurniture(rotatedWheel).ok).toBe(true);
    expect(
      walledRoom.findNearestLegalStandpoint('wheel_walled', { gridX: 4, gridY: 2 }),
    ).toBeNull();
  });
});
