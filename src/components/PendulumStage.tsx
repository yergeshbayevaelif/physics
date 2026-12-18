import React, { useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  BookmarkPlus,
  Timer,
  Compass,
  Ruler,
  MoveRight,
  Activity,
} from 'lucide-react';
import { MeasureMode, SimulationParams, StageOverlays } from '../types/experiment';
import { formatRuNumber, radToDeg } from '../utils/physics';

interface PendulumStageProps {
  params: SimulationParams;
  thetaRad: number;
  omegaRad: number;
  isRunning: boolean;
  measureMode: MeasureMode;
  stopwatchTime: number;
  stopwatchRunning: boolean;
  completedOscillations: number;
  trailPoints: Array<{ x: number; y: number }>;
  overlays: StageOverlays;
  lastMeasuredResult: {
    totalTime: number;
    oscillations: number;
    measuredPeriod: number;
    theoreticalPeriod: number;
    relativeErrorPct: number;
  } | null;
  onToggleOverlay: (key: keyof StageOverlays) => void;
  onDragStart: () => void;
  onDragAngle: (angleDeg: number) => void;
  onDragEnd: () => void;
  onToggleStopwatch: () => void;
  onResetStopwatch: () => void;
  onRecordManual: () => void;
  onSaveAutoResult: () => void;
  onToggleRun: () => void;
  onResetPendulum: () => void;
}

const VIEWBOX_W = 640;
const VIEWBOX_H = 440;
const PIVOT_X = 330;
const PIVOT_Y = 48;
const PX_PER_METER = 172; // 2.00 m -> 344 px (48 + 344 = 392, comfortably above 440)

export const PendulumStage: React.FC<PendulumStageProps> = ({
  params,
  thetaRad,
  omegaRad,
  isRunning,
  measureMode,
  stopwatchTime,
  stopwatchRunning,
  completedOscillations,
  trailPoints,
  overlays,
  lastMeasuredResult,
  onToggleOverlay,
  onDragStart,
  onDragAngle,
  onDragEnd,
  onToggleStopwatch,
  onResetStopwatch,
  onRecordManual,
  onSaveAutoResult,
  onToggleRun,
  onResetPendulum,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const ropePx = params.length * PX_PER_METER;
  const bobX = PIVOT_X + ropePx * Math.sin(thetaRad);
  const bobY = PIVOT_Y + ropePx * Math.cos(thetaRad);

  // Scale bob radius subtly by cube root of mass (20g -> 11px, 500g -> 23px)
  const bobRadius = 9 + Math.cbrt(params.mass / 20) * 4.5;

  const currentAngleDeg = radToDeg(thetaRad);

  // Compute vectors in screen space
  const tangentX = Math.cos(thetaRad);
  const tangentY = -Math.sin(thetaRad);
  // Tangential velocity: v = l * omega
  const vMag = params.length * omegaRad;
  const vScale = 22;
  const vx = tangentX * vMag * vScale;
  const vy = tangentY * vMag * vScale;

  // Restoring tangential force proxy: F_t = -(m * g * sin(theta))
  // Normalized nicely for visual clarity
  const fMag = -(params.mass / 100) * (params.gravity / 9.8) * Math.sin(thetaRad);
  const fScale = 36;
  const fx = tangentX * fMag * fScale;
  const fy = tangentY * fMag * fScale;

  const computePointerAngle = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const sx = ((clientX - rect.left) / rect.width) * VIEWBOX_W;
    const sy = ((clientY - rect.top) / rect.height) * VIEWBOX_H;

    const dx = sx - PIVOT_X;
    const dy = Math.max(20, sy - PIVOT_Y);
    const rawRad = Math.atan2(dx, dy);
    const clampedDeg = Math.max(-55, Math.min(55, radToDeg(rawRad)));
    return Math.round(clampedDeg * 2) / 2;
  };

  const handlePointerDown = (e: React.PointerEvent<SVGCircleElement | SVGGElement>) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setIsDragging(true);
    onDragStart();
    const deg = computePointerAngle(e.clientX, e.clientY);
    if (deg !== null) onDragAngle(deg);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGElement>) => {
    if (!isDragging) return;
    const deg = computePointerAngle(e.clientX, e.clientY);
    if (deg !== null) onDragAngle(deg);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGElement>) => {
    if (!isDragging) return;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    setIsDragging(false);
    onDragEnd();
  };

  // Protractor ticks (-45 to +45)
  const protractorTicks = [];
  for (let deg = -45; deg <= 45; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const rOuter = 96;
    const rInner = deg % 15 === 0 ? 84 : 90;
    const x1 = PIVOT_X + rInner * Math.sin(rad);
    const y1 = PIVOT_Y + rInner * Math.cos(rad);
    const x2 = PIVOT_X + rOuter * Math.sin(rad);
    const y2 = PIVOT_Y + rOuter * Math.cos(rad);
    protractorTicks.push({ deg, x1, y1, x2, y2, major: deg % 15 === 0 });
  }

  // Ruler ticks (0.0 to 2.0 m)
  const rulerTicks = [];
  for (let m = 0; m <= 20; m += 1) {
    const meters = m * 0.1;
    const y = PIVOT_Y + meters * PX_PER_METER;
    const isMajor = m % 5 === 0;
    rulerTicks.push({ meters, y, isMajor });
  }

  const trailPath =
    trailPoints.length > 1
      ? trailPoints.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
      : '';

  const targetAmpRad = (params.initialAngleDeg * Math.PI) / 180;
  const ampArcR = Math.min(ropePx, 118);
  const ampLeftX = PIVOT_X - ampArcR * Math.sin(targetAmpRad);
  const ampLeftY = PIVOT_Y + ampArcR * Math.cos(targetAmpRad);
  const ampRightX = PIVOT_X + ampArcR * Math.sin(targetAmpRad);
  const ampRightY = PIVOT_Y + ampArcR * Math.cos(targetAmpRad);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Stage Top Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Интерактивный стенд</span>
          <span aria-hidden="true">·</span>
          <span>Потяните груз мышкой или задайте параметры справа</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onToggleOverlay('showRuler')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              overlays.showRuler
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            Линейка
          </button>
          <button
            type="button"
            onClick={() => onToggleOverlay('showProtractor')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              overlays.showProtractor
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Транспортир
          </button>
          <button
            type="button"
            onClick={() => onToggleOverlay('showVectors')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              overlays.showVectors
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <MoveRight className="w-3.5 h-3.5" />
            Векторы
          </button>
          <button
            type="button"
            onClick={() => onToggleOverlay('showTrail')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              overlays.showTrail
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Траектория
          </button>
        </div>
      </div>

      {/* Main SVG Physics Canvas */}
      <div className="relative bg-slate-50/40 select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
          className="w-full h-auto block touch-none"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="img"
          aria-label="Симуляция математического маятника"
        >
          <defs>
            <pattern id="lab-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
            </pattern>
            <radialGradient id="bob-metal" cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#7DD3FC" />
              <stop offset="45%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#0C4A6E" />
            </radialGradient>
            <marker id="arrow-vel" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 z" fill="#059669" />
            </marker>
            <marker id="arrow-force" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
              <path d="M0,0 L7,3.5 L0,7 z" fill="#D97706" />
            </marker>
          </defs>

          {/* Subtle millimeter/graph grid */}
          <rect width={VIEWBOX_W} height={VIEWBOX_H} fill="url(#lab-grid)" />

          {/* Laboratory Stand (Штатив) */}
          <g aria-hidden="true">
            {/* Vertical stand rod on left */}
            <rect x="136" y="20" width="8" height="398" rx="2" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="1" />
            {/* Base */}
            <rect x="96" y="414" width="112" height="12" rx="3" fill="#64748B" />
            {/* Horizontal top arm */}
            <rect x="134" y="34" width="224" height="10" rx="2" fill="#94A3B8" />
            {/* Clamp at pivot */}
            <rect x="320" y="30" width="20" height="18" rx="3" fill="#334155" />
            <circle cx={PIVOT_X} cy={PIVOT_Y} r="4.5" fill="#0F172A" />
          </g>

          {/* Vertical Meter Ruler (Линейка длины l) */}
          {overlays.showRuler && (
            <g>
              <rect x="44" y={PIVOT_Y - 8} width="40" height={2.0 * PX_PER_METER + 16} rx="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              {rulerTicks.map((tick) => (
                <g key={tick.meters}>
                  <line
                    x1={tick.isMajor ? 68 : 75}
                    y1={tick.y}
                    x2={84}
                    y2={tick.y}
                    stroke={tick.isMajor ? '#334155' : '#94A3B8'}
                    strokeWidth={tick.isMajor ? 1.4 : 0.9}
                  />
                  {tick.isMajor && (
                    <text
                      x="63"
                      y={tick.y + 3.5}
                      textAnchor="end"
                      className="fill-slate-600 text-[10px] font-mono"
                    >
                      {tick.meters.toFixed(1)}
                    </text>
                  )}
                </g>
              ))}
              <text x="64" y={PIVOT_Y - 14} textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                l, м
              </text>
              {/* Horizontal guideline from ruler to bob equilibrium height */}
              <line
                x1="84"
                y1={PIVOT_Y + ropePx}
                x2={PIVOT_X}
                y2={PIVOT_Y + ropePx}
                stroke="#0284C7"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.55"
              />
              <circle cx="84" cy={PIVOT_Y + ropePx} r="3" fill="#0284C7" />
              <rect
                x="88"
                y={PIVOT_Y + ropePx - 19}
                width="62"
                height="16"
                rx="3"
                fill="#0284C7"
              />
              <text
                x="119"
                y={PIVOT_Y + ropePx - 8}
                textAnchor="middle"
                className="fill-white text-[10px] font-mono font-semibold"
              >
                {formatRuNumber(params.length, 2)} м
              </text>
            </g>
          )}

          {/* Equilibrium vertical plumb line */}
          <line
            x1={PIVOT_X}
            y1={PIVOT_Y}
            x2={PIVOT_X}
            y2={PIVOT_Y + ropePx + 24}
            stroke="#94A3B8"
            strokeWidth="1"
            strokeDasharray="5 5"
          />

          {/* Protractor Arc */}
          {overlays.showProtractor && (
            <g>
              <path
                d={`M ${PIVOT_X - 96 * Math.sin(Math.PI / 4)} ${PIVOT_Y + 96 * Math.cos(Math.PI / 4)} A 96 96 0 0 0 ${
                  PIVOT_X + 96 * Math.sin(Math.PI / 4)
                } ${PIVOT_Y + 96 * Math.cos(Math.PI / 4)}`}
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
              {protractorTicks.map((t) => (
                <g key={t.deg}>
                  <line
                    x1={t.x1}
                    y1={t.y1}
                    x2={t.x2}
                    y2={t.y2}
                    stroke={t.deg === 0 ? '#0284C7' : '#94A3B8'}
                    strokeWidth={t.major ? 1.4 : 0.8}
                  />
                  {(t.deg === -30 || t.deg === 0 || t.deg === 30) && (
                    <text
                      x={PIVOT_X + 110 * Math.sin((t.deg * Math.PI) / 180)}
                      y={PIVOT_Y + 110 * Math.cos((t.deg * Math.PI) / 180) + 3}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-mono"
                    >
                      {t.deg > 0 ? `+${t.deg}°` : `${t.deg}°`}
                    </text>
                  )}
                </g>
              ))}
              {/* Amplitude envelope markers */}
              <path
                d={`M ${ampLeftX} ${ampLeftY} A ${ampArcR} ${ampArcR} 0 0 0 ${ampRightX} ${ampRightY}`}
                fill="none"
                stroke="#0EA5E9"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.55"
              />
            </g>
          )}

          {/* Motion Trail */}
          {overlays.showTrail && trailPath && (
            <path d={trailPath} fill="none" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round" opacity="0.32" />
          )}

          {/* Pendulum Cord */}
          <line
            x1={PIVOT_X}
            y1={PIVOT_Y}
            x2={bobX}
            y2={bobY}
            stroke="#1E293B"
            strokeWidth="2.2"
          />

          {/* Vectors (Velocity & Restoring Force) */}
          {overlays.showVectors && (
            <g>
              {Math.hypot(vx, vy) > 4 && (
                <line
                  x1={bobX}
                  y1={bobY}
                  x2={bobX + vx}
                  y2={bobY + vy}
                  stroke="#059669"
                  strokeWidth="2.4"
                  markerEnd="url(#arrow-vel)"
                />
              )}
              {Math.hypot(fx, fy) > 4 && (
                <line
                  x1={bobX}
                  y1={bobY}
                  x2={bobX + fx}
                  y2={bobY + fy}
                  stroke="#D97706"
                  strokeWidth="2.4"
                  markerEnd="url(#arrow-force)"
                />
              )}
            </g>
          )}

          {/* Draggable Pendulum Bob */}
          <g
            onPointerDown={handlePointerDown}
            className={isDragging ? 'cursor-grabbing' : 'cursor-grab'}
          >
            {/* Larger invisible hit area for effortless touch/mouse grabbing */}
            <circle cx={bobX} cy={bobY} r={Math.max(28, bobRadius + 12)} fill="transparent" />
            {/* Subtle highlight halo on hover/drag */}
            <circle
              cx={bobX}
              cy={bobY}
              r={bobRadius + 5}
              fill="none"
              stroke="#0284C7"
              strokeWidth="1.5"
              opacity={isDragging ? 0.65 : 0.2}
            />
            <circle
              cx={bobX}
              cy={bobY}
              r={bobRadius}
              fill="url(#bob-metal)"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
            {/* Mass label on bob if large enough */}
            <text
              x={bobX}
              y={bobY + bobRadius + 15}
              textAnchor="middle"
              className="fill-slate-700 text-[10px] font-mono font-medium pointer-events-none"
            >
              {params.mass} г
            </text>
          </g>

          {/* Top-right floating angle & vector legend inside SVG */}
          <g transform="translate(462, 18)">
            <rect width="160" height={overlays.showVectors ? 74 : 44} rx="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
            <text x="12" y="19" className="fill-slate-500 text-[10px]">
              Отклонение θ
            </text>
            <text x="148" y="20" textAnchor="end" className="fill-slate-900 text-[12px] font-mono font-semibold">
              {currentAngleDeg >= 0 ? `+${formatRuNumber(currentAngleDeg, 1)}°` : `${formatRuNumber(currentAngleDeg, 1)}°`}
            </text>
            <text x="12" y="36" className="fill-slate-500 text-[10px]">
              Амплитуда α₀
            </text>
            <text x="148" y="36" textAnchor="end" className="fill-sky-700 text-[11px] font-mono font-medium">
              ±{params.initialAngleDeg}°
            </text>
            {overlays.showVectors && (
              <>
                <line x1="12" y1="49" x2="26" y2="49" stroke="#059669" strokeWidth="2.2" />
                <text x="32" y="52" className="fill-slate-600 text-[10px]">
                  Скорость v
                </text>
                <line x1="12" y1="64" x2="26" y2="64" stroke="#D97706" strokeWidth="2.2" />
                <text x="32" y="67" className="fill-slate-600 text-[10px]">
                  Возвращ. сила F
                </text>
              </>
            )}
          </g>
        </svg>
      </div>

      {/* Integrated Instrument Telemetry & Stopwatch Strip */}
      <div className="border-t border-slate-200 bg-white px-4 py-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          {/* Live Readouts */}
          <div className="sm:col-span-6 grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5 text-sky-700" />
                <span>Время всех колебаний t</span>
              </div>
              <div className="mt-0.5 text-2xl font-mono font-bold text-slate-900 tracking-tight">
                {formatRuNumber(stopwatchTime, 3)} <span className="text-xs font-normal text-slate-500">с</span>
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500">Количество колебаний N</div>
              <div className="mt-0.5 text-2xl font-mono font-bold text-slate-900 tracking-tight">
                {completedOscillations}
                {measureMode !== 'free' && (
                  <span className="text-sm font-normal text-slate-400"> / {params.targetOscillations}</span>
                )}
              </div>
            </div>
          </div>

          {/* Playback & Stopwatch Controls */}
          <div className="sm:col-span-6 flex flex-wrap items-center justify-start sm:justify-end gap-2">
            <button
              type="button"
              onClick={onToggleRun}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isRunning ? 'Пауза' : 'Пуск'}
            </button>

            <button
              type="button"
              onClick={onResetPendulum}
              title="Вернуть маятник в исходный угол"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Сброс
            </button>

            {measureMode === 'free' && (
              <>
                <button
                  type="button"
                  onClick={onToggleStopwatch}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    stopwatchRunning
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  {stopwatchRunning ? 'Стоп секундомер' : 'Старт секундомер'}
                </button>

                {stopwatchTime > 0 && !stopwatchRunning && (
                  <>
                    <button
                      type="button"
                      onClick={onResetStopwatch}
                      className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      Обнулить
                    </button>
                    {completedOscillations >= 1 && (
                      <button
                        type="button"
                        onClick={onRecordManual}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-sky-700 text-white hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Записать опыт
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Auto-measurement Result Banner */}
        {measureMode === 'auto_done' && lastMeasuredResult && (
          <div className="mt-3 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-sky-50/70 -mx-4 -mb-3.5 px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
              <span className="font-semibold text-sky-900">
                Замер {lastMeasuredResult.oscillations} колебаний завершён
              </span>
              <span className="font-mono">
                T<sub>эксп</sub> = {formatRuNumber(lastMeasuredResult.totalTime, 3)} / {lastMeasuredResult.oscillations} ={' '}
                <strong className="text-slate-900">{formatRuNumber(lastMeasuredResult.measuredPeriod, 3)} с</strong>
              </span>
              <span className="font-mono text-slate-600">
                T<sub>теор</sub> = {formatRuNumber(lastMeasuredResult.theoreticalPeriod, 3)} с (δ ={' '}
                {formatRuNumber(lastMeasuredResult.relativeErrorPct, 2)}%)
              </span>
            </div>
            <button
              type="button"
              onClick={onSaveAutoResult}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-sky-700 text-white hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Записать в журнал
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
