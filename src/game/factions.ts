import type { UnitKind } from './types';

export type FactionId = 'king' | 'blue' | 'medic' | 'red';

export type FactionRelation = 'ally' | 'hostile' | 'neutral';

/**
 * Explicit configurable faction relationship matrix.
 * Gameplay logic MUST query these helpers instead of checking visual colors.
 */
const DEFAULT_FACTION_MATRIX: Record<FactionId, Record<FactionId, FactionRelation>> = {
  king: {
    king: 'ally',
    blue: 'ally',
    medic: 'ally',
    red: 'hostile',
  },
  blue: {
    king: 'ally',
    blue: 'ally',
    medic: 'ally',
    red: 'hostile',
  },
  medic: {
    king: 'ally',
    blue: 'ally',
    medic: 'ally',
    red: 'hostile',
  },
  red: {
    king: 'hostile',
    blue: 'hostile',
    medic: 'hostile',
    red: 'ally',
  },
};

export class FactionRegistry {
  private matrix: Record<FactionId, Record<FactionId, FactionRelation>>;

  constructor() {
    this.matrix = {
      king: { ...DEFAULT_FACTION_MATRIX.king },
      blue: { ...DEFAULT_FACTION_MATRIX.blue },
      medic: { ...DEFAULT_FACTION_MATRIX.medic },
      red: { ...DEFAULT_FACTION_MATRIX.red },
    };
  }

  static getFactionForUnitKind(kind: UnitKind): FactionId {
    if (kind === 'king') return 'king';
    if (kind === 'blue_medic') return 'medic';
    if (kind === 'red_soldier' || kind === 'red_giant') return 'red';
    return 'blue';
  }

  getRelation(a: FactionId, b: FactionId): FactionRelation {
    return this.matrix[a][b];
  }

  setRelation(a: FactionId, b: FactionId, relation: FactionRelation, symmetric = true): void {
    this.matrix[a][b] = relation;
    if (symmetric) this.matrix[b][a] = relation;
  }

  isHostile(a: FactionId, b: FactionId): boolean {
    return this.matrix[a][b] === 'hostile';
  }

  isAlly(a: FactionId, b: FactionId): boolean {
    return this.matrix[a][b] === 'ally';
  }

  isHostileUnits(aKind: UnitKind, bKind: UnitKind): boolean {
    return this.isHostile(
      FactionRegistry.getFactionForUnitKind(aKind),
      FactionRegistry.getFactionForUnitKind(bKind)
    );
  }

  isAllyUnits(aKind: UnitKind, bKind: UnitKind): boolean {
    return this.isAlly(
      FactionRegistry.getFactionForUnitKind(aKind),
      FactionRegistry.getFactionForUnitKind(bKind)
    );
  }
}

export const defaultFactions = new FactionRegistry();
