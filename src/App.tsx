import { useCallback, useEffect, useRef, useState } from 'react';
import { PendulumStage } from './components/PendulumStage';
import { ControlDeck } from './components/ControlDeck';
import { TheorySection } from './components/TheorySection';
import { DataAnalysisSection } from './components/DataAnalysisSection';
import { ConclusionSection } from './components/ConclusionSection';
import {
  MeasureMode,
  SimulationParams,
  StageOverlays,
  TrialRecord,
  WaveformPoint,
} from './types/experiment';
import {
  LENGTH_PRESETS,
  degToRad,
  experimentalPeriod,
  radToDeg,
  relativeErrorPercent,
  stepPendulumRK4,
  theoreticalPeriod,
} from './utils/physics';

const STORAGE_KEY_TRIALS = 'pendulum_lab_trials_v1';

const DEFAULT_PARAMS: SimulationParams = {
  length: 1.0,
  mass: 100,
  initialAngleDeg: 8,
  targetOscillations: 10,
  gravity: 9.8,
  airResistance: false,
  timeScale: 1,
};

const PIVOT_X = 330;
const PIVOT_Y = 48;
const PX_PER_METER = 172;

export default function App() {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [overlays, setOverlays] = useState<StageOverlays>({
    showProtractor: true,
    showRuler: true,
    showVectors: false,
    showTrail: true,
  });

  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [measureMode, setMeasureMode] = useState<MeasureMode>('free');
  const [autoSaveToJournal, setAutoSaveToJournal] = useState<boolean>(true);
  const [stopwatchRunning, setStopwatchRunning] = useState<boolean>(false);

  // Visual render states synced from physics ref
  const [thetaRad, setThetaRad] = useState<number>(() => degToRad(DEFAULT_PARAMS.initialAngleDeg));
  const [omegaRad, setOmegaRad] = useState<number>(0);
  const [stopwatchTime, setStopwatchTime] = useState<number>(0);
  const [completedOscillations, setCompletedOscillations] = useState<number>(0);
  const [trailPoints, setTrailPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [waveform, setWaveform] = useState<WaveformPoint[]>([]);
  const [lastMeasuredResult, setLastMeasuredResult] = useState<{
    totalTime: number;
    oscillations: number;
    measuredPeriod: number;
    theoreticalPeriod: number;
    relativeErrorPct: number;
  } | null>(null);

  const [trials, setTrials] = useState<TrialRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TRIALS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TRIALS, JSON.stringify(trials));
    } catch {
      // ignore storage errors
    }
  }, [trials]);

  // Mutable simulation state for smooth 60fps RK4 physics
  const simRef = useRef({
    theta: degToRad(DEFAULT_PARAMS.initialAngleDeg),
    omega: 0,
    simTime: 0,
    stopwatchTime: 0,
    completedOscillations: 0,
    isDragging: false,
    trail: [] as Array<{ x: number; y: number }>,
    waveform: [] as WaveformPoint[],
    lastWaveSample: -1,
    lastTrailSample: -1,
    autoSavedCurrentRun: false,
  });

  const paramsRef = useRef(params);
  paramsRef.current = params;

  const isRunningRef = useRef(isRunning);
  isRunningRef.current = isRunning;

  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;

  const stopwatchRunningRef = useRef(stopwatchRunning);
  stopwatchRunningRef.current = stopwatchRunning;

  const autoSaveRef = useRef(autoSaveToJournal);
  autoSaveRef.current = autoSaveToJournal;

  const appendTrialRecord = useCallback(
    (
      p: SimulationParams,
      totalTime: number,
      oscillations: number,
      mode: 'auto' | 'manual'
    ) => {
      const tExp = experimentalPeriod(totalTime, oscillations);
      const tTheor = theoreticalPeriod(p.length, p.gravity);
      const errPct = relativeErrorPercent(tExp, tTheor);

      const record: TrialRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        length: p.length,
        mass: p.mass,
        angleDeg: p.initialAngleDeg,
        oscillations,
        totalTime,
        measuredPeriod: tExp,
        theoreticalPeriod: tTheor,
        relativeErrorPct: errPct,
        gravity: p.gravity,
        mode,
      };
      setTrials((prev) => [...prev, record]);
    },
    []
  );

  // Main animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const s = simRef.current;
      const p = paramsRef.current;

      if (isRunningRef.current && !s.isDragging && rawDt > 0) {
        const scaledDt = rawDt * p.timeScale;
        const maxStep = 0.002;
        const steps = Math.max(1, Math.ceil(scaledDt / maxStep));
        const subDt = scaledDt / steps;
        const damping = p.airResistance ? 0.035 : 0;

        for (let i = 0; i < steps; i++) {
          const prevTheta = s.theta;
          const prevOmega = s.omega;
          const next = stepPendulumRK4(s.theta, s.omega, subDt, p.length, p.gravity, damping);

          s.theta = next.theta;
          s.omega = next.omega;
          s.simTime += subDt;

          if (measureModeRef.current === 'auto_measuring') {
            // Detect completion of a full oscillation at the positive turning point (omega crosses + -> -)
            if (prevOmega > 0 && next.omega <= 0 && next.theta > 0) {
              const frac = prevOmega / (prevOmega - next.omega);
              const exactStepTime = subDt * frac;
              s.stopwatchTime += exactStepTime;
              s.completedOscillations += 1;

              if (s.completedOscillations >= p.targetOscillations) {
                const totalTime = s.stopwatchTime;
                const tExp = experimentalPeriod(totalTime, p.targetOscillations);
                const tTheor = theoreticalPeriod(p.length, p.gravity);
                const errPct = relativeErrorPercent(tExp, tTheor);

                isRunningRef.current = false;
                measureModeRef.current = 'auto_done';
                setIsRunning(false);
                setMeasureMode('auto_done');
                setLastMeasuredResult({
                  totalTime,
                  oscillations: p.targetOscillations,
                  measuredPeriod: tExp,
                  theoreticalPeriod: tTheor,
                  relativeErrorPct: errPct,
                });

                if (autoSaveRef.current && !s.autoSavedCurrentRun) {
                  s.autoSavedCurrentRun = true;
                  appendTrialRecord(p, totalTime, p.targetOscillations, 'auto');
                }
                break;
              } else {
                s.stopwatchTime += subDt - exactStepTime;
              }
            } else {
              s.stopwatchTime += subDt;
            }
          } else if (stopwatchRunningRef.current) {
            s.stopwatchTime += subDt;
            if (prevTheta < 0 && next.theta >= 0) {
              s.completedOscillations += 1;
            }
          }
        }

        // Sample trail & waveform periodically
        if (s.simTime - s.lastTrailSample >= 0.025) {
          s.lastTrailSample = s.simTime;
          const ropePx = p.length * PX_PER_METER;
          const bx = PIVOT_X + ropePx * Math.sin(s.theta);
          const by = PIVOT_Y + ropePx * Math.cos(s.theta);
          s.trail.push({ x: bx, y: by });
          if (s.trail.length > 48) s.trail.shift();
          setTrailPoints([...s.trail]);
        }

        if (s.simTime - s.lastWaveSample >= 0.04) {
          s.lastWaveSample = s.simTime;
          s.waveform.push({ t: s.simTime, angleDeg: radToDeg(s.theta) });
          if (s.waveform.length > 260) s.waveform.shift();
          setWaveform([...s.waveform]);
        }

        setThetaRad(s.theta);
        setOmegaRad(s.omega);
        setStopwatchTime(s.stopwatchTime);
        setCompletedOscillations(s.completedOscillations);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [appendTrialRecord]);

  const resetToAngle = useCallback((angleDeg: number, autoRun: boolean) => {
    const rad = degToRad(angleDeg);
    const s = simRef.current;
    s.theta = rad;
    s.omega = 0;
    s.stopwatchTime = 0;
    s.completedOscillations = 0;
    s.trail = [];
    s.autoSavedCurrentRun = false;

    setThetaRad(rad);
    setOmegaRad(0);
    setStopwatchTime(0);
    setCompletedOscillations(0);
    setTrailPoints([]);
    setLastMeasuredResult(null);
    setStopwatchRunning(false);
    setMeasureMode('free');
    setIsRunning(autoRun);
  }, []);

  const handleUpdateParam = <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K]
  ) => {
    setParams((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'initialAngleDeg' && typeof value === 'number') {
        const rad = degToRad(value);
        simRef.current.theta = rad;
        simRef.current.omega = 0;
        simRef.current.trail = [];
        setThetaRad(rad);
        setOmegaRad(0);
        setTrailPoints([]);
      }
      if (key === 'length' || key === 'gravity' || key === 'targetOscillations') {
        if (measureModeRef.current === 'auto_measuring' || measureModeRef.current === 'auto_done') {
          simRef.current.stopwatchTime = 0;
          simRef.current.completedOscillations = 0;
          setStopwatchTime(0);
          setCompletedOscillations(0);
          setMeasureMode('free');
          setLastMeasuredResult(null);
        }
      }
      return next;
    });
  };

  const handleStartAutoMeasurement = useCallback(
    (overrideParams?: SimulationParams) => {
      const p = overrideParams ?? paramsRef.current;
      const rad = degToRad(p.initialAngleDeg);
      const s = simRef.current;
      s.theta = rad;
      s.omega = 0;
      s.stopwatchTime = 0;
      s.completedOscillations = 0;
      s.trail = [];
      s.autoSavedCurrentRun = false;

      measureModeRef.current = 'auto_measuring';
      isRunningRef.current = true;

      setThetaRad(rad);
      setOmegaRad(0);
      setStopwatchTime(0);
      setCompletedOscillations(0);
      setTrailPoints([]);
      setLastMeasuredResult(null);
      setStopwatchRunning(false);
      setMeasureMode('auto_measuring');
      setIsRunning(true);
    },
    []
  );

  const handleRunPresetExperiment = (patch: Partial<SimulationParams>) => {
    const nextParams = { ...params, ...patch };
    setParams(nextParams);
    paramsRef.current = nextParams;
    handleStartAutoMeasurement(nextParams);
    const el = document.getElementById('simulation');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDragStart = () => {
    simRef.current.isDragging = true;
    simRef.current.omega = 0;
    simRef.current.trail = [];
    setMeasureMode('free');
    setLastMeasuredResult(null);
    setTrailPoints([]);
  };

  const handleDragAngle = (angleDeg: number) => {
    const rad = degToRad(angleDeg);
    simRef.current.theta = rad;
    simRef.current.omega = 0;
    setThetaRad(rad);
    setOmegaRad(0);

    const absDeg = Math.max(2, Math.min(45, Math.round(Math.abs(angleDeg))));
    setParams((prev) => ({ ...prev, initialAngleDeg: absDeg }));
  };

  const handleDragEnd = () => {
    simRef.current.isDragging = false;
    setIsRunning(true);
  };

  const handleToggleStopwatch = () => {
    if (stopwatchRunning) {
      setStopwatchRunning(false);
    } else {
      simRef.current.stopwatchTime = 0;
      simRef.current.completedOscillations = 0;
      setStopwatchTime(0);
      setCompletedOscillations(0);
      setStopwatchRunning(true);
      if (!isRunning) setIsRunning(true);
    }
  };

  const handleResetStopwatch = () => {
    setStopwatchRunning(false);
    simRef.current.stopwatchTime = 0;
    simRef.current.completedOscillations = 0;
    setStopwatchTime(0);
    setCompletedOscillations(0);
  };

  const handleRecordManual = () => {
    if (stopwatchTime <= 0 || completedOscillations <= 0) return;
    appendTrialRecord(params, stopwatchTime, completedOscillations, 'manual');
    handleResetStopwatch();
  };

  const handleSaveAutoResult = () => {
    if (!lastMeasuredResult) return;
    if (!simRef.current.autoSavedCurrentRun) {
      simRef.current.autoSavedCurrentRun = true;
      appendTrialRecord(
        params,
        lastMeasuredResult.totalTime,
        lastMeasuredResult.oscillations,
        'auto'
      );
    }
    setMeasureMode('free');
    setLastMeasuredResult(null);
  };

  const handleSeedStandardSeries = () => {
    const newRecords: TrialRecord[] = LENGTH_PRESETS.map((l, idx) => {
      // Simulate N oscillations accurately using the exact RK4 solver
      let th = degToRad(params.initialAngleDeg);
      let om = 0;
      let t = 0;
      let count = 0;
      const dt = 0.002;
      const damping = params.airResistance ? 0.035 : 0;

      while (count < params.targetOscillations && t < 120) {
        const prevOm = om;
        const next = stepPendulumRK4(th, om, dt, l, params.gravity, damping);
        th = next.theta;
        om = next.omega;
        if (prevOm > 0 && next.omega <= 0 && next.theta > 0) {
          const frac = prevOm / (prevOm - next.omega);
          t += dt * frac;
          count += 1;
        } else {
          t += dt;
        }
      }

      const tExp = experimentalPeriod(t, params.targetOscillations);
      const tTheor = theoreticalPeriod(l, params.gravity);
      return {
        id: `seed-${Date.now()}-${idx}`,
        createdAt: Date.now() + idx,
        length: l,
        mass: params.mass,
        angleDeg: params.initialAngleDeg,
        oscillations: params.targetOscillations,
        totalTime: t,
        measuredPeriod: tExp,
        theoreticalPeriod: tTheor,
        relativeErrorPct: relativeErrorPercent(tExp, tTheor),
        gravity: params.gravity,
        mode: 'auto',
      };
    });

    setTrials((prev) => [...prev, ...newRecords]);
  };

  const handleToggleOverlay = (key: keyof StageOverlays) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleResetAll = () => {
    setParams(DEFAULT_PARAMS);
    resetToAngle(DEFAULT_PARAMS.initialAngleDeg, true);
    const el = document.getElementById('simulation');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Лаборатория маятника
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#simulation"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Симуляция
            </a>
            <a
              href="#theory"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Теория и формулы
            </a>
            <a
              href="#analysis"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Графики и журнал
            </a>
            <a
              href="#conclusion"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Вывод
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleResetAll}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Новый опыт
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-12">
        {/* Project Brief Header (Goal & Hypothesis) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Физический практикум</span>
            <span aria-hidden="true">·</span>
            <span>Механические колебания</span>
            <span aria-hidden="true">·</span>
            <span>Математический маятник</span>
          </div>

          <h1
            className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 max-w-4xl"
            style={{ textWrap: 'balance' }}
          >
            Исследование зависимости периода колебаний математического маятника от длины нити
          </h1>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
              <div className="text-xs font-semibold text-slate-500">Цель эксперимента</div>
              <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                Выяснить, как изменение длины нити влияет на время одного полного колебания маятника.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
              <div className="text-xs font-semibold text-slate-500">Гипотеза</div>
              <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                Чем длиннее нить маятника, тем медленнее он колеблется и тем больше период его колебаний.
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Two-Zone Sandbox (Stage + Control Deck) */}
        <section id="simulation" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <PendulumStage
              params={params}
              thetaRad={thetaRad}
              omegaRad={omegaRad}
              isRunning={isRunning}
              measureMode={measureMode}
              stopwatchTime={stopwatchTime}
              stopwatchRunning={stopwatchRunning}
              completedOscillations={completedOscillations}
              trailPoints={trailPoints}
              overlays={overlays}
              lastMeasuredResult={lastMeasuredResult}
              onToggleOverlay={handleToggleOverlay}
              onDragStart={handleDragStart}
              onDragAngle={handleDragAngle}
              onDragEnd={handleDragEnd}
              onToggleStopwatch={handleToggleStopwatch}
              onResetStopwatch={handleResetStopwatch}
              onRecordManual={handleRecordManual}
              onSaveAutoResult={handleSaveAutoResult}
              onToggleRun={() => setIsRunning((r) => !r)}
              onResetPendulum={() => resetToAngle(params.initialAngleDeg, true)}
            />
          </div>

          <div className="lg:col-span-5">
            <ControlDeck
              params={params}
              measureMode={measureMode}
              autoSaveToJournal={autoSaveToJournal}
              onUpdateParam={handleUpdateParam}
              onToggleAutoSave={() => setAutoSaveToJournal((v) => !v)}
              onStartAutoMeasurement={() => handleStartAutoMeasurement()}
            />
          </div>
        </section>

        {/* Formulas & Physics Section */}
        <TheorySection params={params} onRunPresetExperiment={handleRunPresetExperiment} />

        {/* Graphs & Lab Journal Section */}
        <DataAnalysisSection
          trials={trials}
          gravity={params.gravity}
          waveform={waveform}
          onDeleteTrial={(id) => setTrials((prev) => prev.filter((t) => t.id !== id))}
          onClearTrials={() => setTrials([])}
          onSeedStandardSeries={handleSeedStandardSeries}
        />

        {/* Hypothesis Check & Auto Conclusion */}
        <ConclusionSection trials={trials} />
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Интерактивный учебный проект по физике · Математический маятник</span>
          <span>Формулы: T = t / N и T = 2π√(l / g)</span>
        </div>
      </footer>
    </div>
  );
}
