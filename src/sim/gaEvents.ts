import { GeneName, SelectionOperator, Species } from './config';

export type GaEventType = 'selection' | 'crossover' | 'mutation' | 'birth' | 'death';
export type DeathCause = 'starvation' | 'predation' | 'oldAge';

export interface SelectionEvent {
  seq: number;
  type: 'selection';
  tick: number;
  species: Species;
  operator: SelectionOperator;
  candidates: { id: number; fitness: number }[];
  winnerId: number;
}

export interface CrossoverEvent {
  seq: number;
  type: 'crossover';
  tick: number;
  species: Species;
  parentAId: number;
  parentBId: number;
  /** Parallel to GENE_NAMES: 'A' means inherited from parentA, 'B' from parentB. */
  sources: ('A' | 'B')[];
}

export interface MutationEvent {
  seq: number;
  type: 'mutation';
  tick: number;
  species: Species;
  gene: GeneName;
  oldValue: number;
  newValue: number;
}

export interface BirthEvent {
  seq: number;
  type: 'birth';
  tick: number;
  species: Species;
  childId: number;
  generation: number;
  parentIds: [number | null, number | null];
  asexual: boolean;
  frozen: boolean;
}

export interface DeathLogEvent {
  seq: number;
  type: 'death';
  tick: number;
  species: Species;
  animalId: number;
  cause: DeathCause;
}

export type GaEvent =
  | SelectionEvent
  | CrossoverEvent
  | MutationEvent
  | BirthEvent
  | DeathLogEvent;

export type GaEventCounters = Record<GaEventType, number>;

export const MAX_GA_EVENT_LOG = 200;

export function createEmptyEventCounters(): GaEventCounters {
  return {
    selection: 0,
    crossover: 0,
    mutation: 0,
    birth: 0,
    death: 0,
  };
}
