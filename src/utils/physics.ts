import { GravityPreset, TrialRecord } from '../types/experiment';

export const GRAVITY_PRESETS: GravityPreset[] = [
  { id: 'earth_std', name: 'Земля (учебное)', value: 9.8, note: '9,8 м/с²' },
  { id: 'earth_exact', name: 'Земля (точное)', value: 9.81, note: '9,81 м/с²' },
  { id: 'moon', name: 'Луна', value: 1.62, note: '1,62 м/с²' },
  { id: 'mars', name: 'Марс', value: 3.71, note: '3,71 м/с²' },
];

export const LENGTH_PRESETS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5];

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Small-angle theoretical period: T = 2 * pi * sqrt(l / g)
 */
export function theoreticalPeriod(length: number, gravity: number): number {
  if (length <= 0 || gravity <= 0) return 0;
  return 2 * Math.PI * Math.sqrt(length / gravity);
}

/**
 * Exact nonlinear period series approximation for finite amplitude theta0 (radians)
 */
export function exactNonlinearPeriod(length: number, gravity: number, angleDeg: number): number {
  const base = theoreticalPeriod(length, gravity);
  const k = Math.sin(degToRad(Math.abs(angleDeg)) / 2);
  const k2 = k * k;
  const k4 = k2 * k2;
  const k6 = k4 * k2;
  return base * (1 + (1 / 4) * k2 + (9 / 64) * k4 + (25 / 256) * k6);
}

export function experimentalPeriod(totalTime: number, oscillations: number): number {
  if (oscillations <= 0) return 0;
  return totalTime / oscillations;
}

export function relativeErrorPercent(measured: number, theoretical: number): number {
  if (theoretical <= 0) return 0;
  return (Math.abs(measured - theoretical) / theoretical) * 100;
}

/**
 * RK4 integration step for nonlinear pendulum ODE:
 * d(theta)/dt = omega
 * d(omega)/dt = -(g / l) * sin(theta) - damping * omega
 */
export function stepPendulumRK4(
  theta: number,
  omega: number,
  dt: number,
  length: number,
  gravity: number,
  damping = 0
): { theta: number; omega: number } {
  const accel = (th: number, om: number) => -(gravity / length) * Math.sin(th) - damping * om;

  const k1Theta = omega;
  const k1Omega = accel(theta, omega);

  const k2Theta = omega + 0.5 * dt * k1Omega;
  const k2Omega = accel(theta + 0.5 * dt * k1Theta, k2Theta);

  const k3Theta = omega + 0.5 * dt * k2Omega;
  const k3Omega = accel(theta + 0.5 * dt * k2Theta, k3Theta);

  const k4Theta = omega + dt * k3Omega;
  const k4Omega = accel(theta + dt * k3Theta, k4Theta);

  return {
    theta: theta + (dt / 6) * (k1Theta + 2 * k2Theta + 2 * k3Theta + k4Theta),
    omega: omega + (dt / 6) * (k1Omega + 2 * k2Omega + 2 * k3Omega + k4Omega),
  };
}

/**
 * Linear regression through origin for T^2 = (4 * pi^2 / g) * l
 * Returns slope and estimated g_exp if >= 2 points with distinct lengths
 */
export function estimateGravityFromTrials(
  trials: TrialRecord[]
): { slope: number; gExp: number } | null {
  if (trials.length < 2) return null;
  const uniqueLengths = new Set(trials.map((t) => t.length.toFixed(2)));
  if (uniqueLengths.size < 2) return null;

  let sumLT2 = 0;
  let sumL2 = 0;
  for (const trial of trials) {
    const t2 = trial.measuredPeriod * trial.measuredPeriod;
    sumLT2 += trial.length * t2;
    sumL2 += trial.length * trial.length;
  }

  if (sumL2 === 0) return null;
  const slope = sumLT2 / sumL2;
  if (slope <= 0) return null;

  const gExp = (4 * Math.PI * Math.PI) / slope;
  return { slope, gExp };
}

export function formatRuNumber(value: number, decimals = 2): string {
  return value.toFixed(decimals).replace('.', ',');
}

export function buildTrialsCSV(trials: TrialRecord[]): string {
  const header = [
    '№',
    'Длина l (м)',
    'Масса m (г)',
    'Угол α₀ (°)',
    'Колебаний N',
    'Время t (с)',
    'T_эксп = t/N (с)',
    'T_теор = 2π√(l/g) (с)',
    'Погрешность δ (%)',
    'g (м/с²)',
  ].join(';');

  const rows = trials.map((t, index) =>
    [
      index + 1,
      t.length.toFixed(2),
      t.mass,
      t.angleDeg,
      t.oscillations,
      t.totalTime.toFixed(3),
      t.measuredPeriod.toFixed(3),
      t.theoreticalPeriod.toFixed(3),
      t.relativeErrorPct.toFixed(2),
      t.gravity.toFixed(2),
    ].join(';')
  );

  return '\uFEFF' + [header, ...rows].join('\n');
}
