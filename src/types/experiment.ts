export interface GravityPreset {
  id: string;
  name: string;
  value: number;
  note: string;
}

export interface SimulationParams {
  length: number; // meters (0.20 - 2.00)
  mass: number; // grams (20 - 500)
  initialAngleDeg: number; // degrees (2 - 60)
  targetOscillations: number; // N (5, 10, 15, 20)
  gravity: number; // m/s^2 (default 9.8)
  airResistance: boolean;
  timeScale: number; // 0.5, 1, 2
}

export interface StageOverlays {
  showProtractor: boolean;
  showRuler: boolean;
  showVectors: boolean;
  showTrail: boolean;
}

export interface TrialRecord {
  id: string;
  createdAt: number;
  length: number; // m
  mass: number; // g
  angleDeg: number; // deg
  oscillations: number; // N
  totalTime: number; // t (s)
  measuredPeriod: number; // T = t / N (s)
  theoreticalPeriod: number; // T = 2*pi*sqrt(l/g) (s)
  relativeErrorPct: number; // |T_exp - T_theor| / T_theor * 100
  gravity: number; // m/s^2
  mode: 'auto' | 'manual';
}

export interface WaveformPoint {
  t: number;
  angleDeg: number;
}

export type MeasureMode = 'free' | 'auto_measuring' | 'auto_done';
