import React, { useMemo, useState } from 'react';
import { Download, Trash2, FlaskConical } from 'lucide-react';
import { TrialRecord, WaveformPoint } from '../types/experiment';
import {
  buildTrialsCSV,
  estimateGravityFromTrials,
  formatRuNumber,
  theoreticalPeriod,
} from '../utils/physics';

interface DataAnalysisSectionProps {
  trials: TrialRecord[];
  gravity: number;
  waveform: WaveformPoint[];
  onDeleteTrial: (id: string) => void;
  onClearTrials: () => void;
  onSeedStandardSeries: () => void;
}

type ChartTab = 'period_vs_length' | 'squared_vs_length' | 'waveform';

export const DataAnalysisSection: React.FC<DataAnalysisSectionProps> = ({
  trials,
  gravity,
  waveform,
  onDeleteTrial,
  onClearTrials,
  onSeedStandardSeries,
}) => {
  const [chartTab, setChartTab] = useState<ChartTab>('period_vs_length');
  const [hoveredTrialId, setHoveredTrialId] = useState<string | null>(null);

  const gRegression = useMemo(() => estimateGravityFromTrials(trials), [trials]);

  const handleDownloadCSV = () => {
    if (trials.length === 0) return;
    const csv = buildTrialsCSV(trials);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'pendulum_experiment_results.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Chart dimensions
  const W = 580;
  const H = 300;
  const padL = 56;
  const padR = 24;
  const padT = 22;
  const padB = 44;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxL = 2.05;
  const maxT = Math.max(
    3.2,
    theoreticalPeriod(2.0, gravity) * 1.1,
    ...trials.map((t) => t.measuredPeriod * 1.1)
  );
  const maxT2 = Math.max(
    9.0,
    Math.pow(theoreticalPeriod(2.0, gravity), 2) * 1.1,
    ...trials.map((t) => t.measuredPeriod * t.measuredPeriod * 1.1)
  );

  const xPosL = (l: number) => padL + (l / maxL) * plotW;
  const yPosT = (t: number) => padT + plotH - (t / maxT) * plotH;
  const yPosT2 = (t2: number) => padT + plotH - (t2 / maxT2) * plotH;

  // Theoretical T(l) curve path
  const tCurvePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const l = (i / steps) * 2.0;
      const t = theoreticalPeriod(l, gravity);
      pts.push(`${i === 0 ? 'M' : 'L'} ${xPosL(l).toFixed(1)} ${yPosT(t).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [gravity, maxT]);

  // Theoretical T^2(l) straight line path
  const t2LinePath = useMemo(() => {
    const t0 = 0;
    const tEnd = Math.pow(theoreticalPeriod(2.0, gravity), 2);
    return `M ${xPosL(0).toFixed(1)} ${yPosT2(t0).toFixed(1)} L ${xPosL(2.0).toFixed(1)} ${yPosT2(tEnd).toFixed(1)}`;
  }, [gravity, maxT2]);

  // Waveform path
  const wavePath = useMemo(() => {
    if (waveform.length < 2) return '';
    const tEnd = waveform[waveform.length - 1].t;
    const tStart = Math.max(0, tEnd - 10);
    const maxAngle = Math.max(15, ...waveform.map((p) => Math.abs(p.angleDeg) * 1.15));

    const visible = waveform.filter((p) => p.t >= tStart);
    if (visible.length < 2) return '';

    return visible
      .map((p, idx) => {
        const x = padL + ((p.t - tStart) / 10) * plotW;
        const y = padT + plotH / 2 - (p.angleDeg / maxAngle) * (plotH / 2);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [waveform]);

  const hoveredTrial = trials.find((t) => t.id === hoveredTrialId) ?? null;

  return (
    <section id="analysis" className="scroll-mt-20 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Графики и журнал измерений
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Наносите результаты замеров на координатную сетку и проверяйте совпадение с теоретической кривой.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSeedStandardSeries}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FlaskConical className="w-3.5 h-3.5 text-sky-700" />
            Заполнить серию (0,25–1,50 м)
          </button>
          <button
            type="button"
            onClick={handleDownloadCSV}
            disabled={trials.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Скачать CSV
          </button>
          <button
            type="button"
            onClick={onClearTrials}
            disabled={trials.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Очистить
          </button>
        </div>
      </div>

      {/* Charts + Table Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive Chart Card */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setChartTab('period_vs_length')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartTab === 'period_vs_length'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                График T(l)
              </button>
              <button
                type="button"
                onClick={() => setChartTab('squared_vs_length')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartTab === 'squared_vs_length'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Прямая T²(l)
              </button>
              <button
                type="button"
                onClick={() => setChartTab('waveform')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartTab === 'waveform'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Угол θ(t)
              </button>
            </div>
          </div>

          <div className="relative bg-slate-50/50 border border-slate-100 rounded-lg p-2">
            {chartTab !== 'waveform' ? (
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
                {/* Horizontal grid */}
                {[0.25, 0.5, 0.75, 1.0].map((frac) => {
                  const y = padT + plotH * (1 - frac);
                  const val = chartTab === 'period_vs_length' ? maxT * frac : maxT2 * frac;
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                      <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-slate-500 text-[10px] font-mono">
                        {val.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical grid */}
                {[0.5, 1.0, 1.5, 2.0].map((lVal) => {
                  const x = xPosL(lVal);
                  return (
                    <g key={lVal}>
                      <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#E2E8F0" strokeWidth="1" />
                      <text x={x} y={padT + plotH + 16} textAnchor="middle" className="fill-slate-500 text-[10px] font-mono">
                        {formatRuNumber(lVal, 1)}
                      </text>
                    </g>
                  );
                })}

                {/* Axes */}
                <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#64748B" strokeWidth="1.4" />
                <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#64748B" strokeWidth="1.4" />

                {/* Axis labels */}
                <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" className="fill-slate-700 text-[11px] font-medium">
                  Длина нити l, м
                </text>
                <text
                  x={16}
                  y={padT + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 16 ${padT + plotH / 2})`}
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  {chartTab === 'period_vs_length' ? 'Период T, с' : 'Квадрат периода T², с²'}
                </text>

                {/* Theoretical Curve */}
                <path
                  d={chartTab === 'period_vs_length' ? tCurvePath : t2LinePath}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="2.2"
                />

                {/* Experimental Points */}
                {trials.map((trial) => {
                  const cx = xPosL(trial.length);
                  const cy =
                    chartTab === 'period_vs_length'
                      ? yPosT(trial.measuredPeriod)
                      : yPosT2(trial.measuredPeriod * trial.measuredPeriod);
                  const isHovered = hoveredTrialId === trial.id;

                  return (
                    <g
                      key={trial.id}
                      onMouseEnter={() => setHoveredTrialId(trial.id)}
                      onMouseLeave={() => setHoveredTrialId(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={cx} cy={cy} r={10} fill="transparent" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 6 : 4.5}
                        fill="#D97706"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
                <line x1={padL} y1={padT + plotH / 2} x2={W - padR} y2={padT + plotH / 2} stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 4" />
                <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#64748B" strokeWidth="1.4" />
                <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#64748B" strokeWidth="1.4" />
                <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" className="fill-slate-700 text-[11px] font-medium">
                  Последние 10 секунд движения
                </text>
                <text
                  x={16}
                  y={padT + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 16 ${padT + plotH / 2})`}
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  Угол θ, °
                </text>
                {wavePath ? (
                  <path d={wavePath} fill="none" stroke="#0284C7" strokeWidth="2.2" />
                ) : (
                  <text x={W / 2} y={H / 2} textAnchor="middle" className="fill-slate-400 text-xs">
                    Запустите маятник, чтобы увидеть осциллограмму
                  </text>
                )}
              </svg>
            )}
          </div>

          {/* Chart Legend & Hover Tooltip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
            {chartTab !== 'waveform' ? (
              <>
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 h-0.5 bg-sky-600 inline-block" />
                    Теория ({chartTab === 'period_vs_length' ? '2π√(l/g)' : '4π²l/g'})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
                    Опыты ({trials.length})
                  </span>
                </div>
                {hoveredTrial ? (
                  <span className="font-mono text-slate-900 font-medium">
                    l={formatRuNumber(hoveredTrial.length, 2)} м · T={formatRuNumber(hoveredTrial.measuredPeriod, 3)} с
                  </span>
                ) : gRegression && chartTab === 'squared_vs_length' ? (
                  <span className="font-mono text-sky-800 font-medium">
                    g<sub>эксп</sub> ≈ {formatRuNumber(gRegression.gExp, 2)} м/с²
                  </span>
                ) : null}
              </>
            ) : (
              <span>Гармоническая кривая угла отклонения в реальном времени</span>
            )}
          </div>
        </div>

        {/* Lab Measurements Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="text-sm font-semibold text-slate-900">
              Таблица результатов ({trials.length})
            </div>
            <div className="text-xs text-slate-500">
              Формула расчёта: <span className="font-formula italic">T<sub>эксп</sub> = t / N</span>
            </div>
          </div>

          {trials.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">
                Журнал измерений пока пуст
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Выберите длину нити на панели управления и нажмите «Замерить 10 колебаний» (или используйте ручной секундомер), чтобы добавить первый опыт.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">№</th>
                    <th className="py-2.5 px-3">l, м</th>
                    <th className="py-2.5 px-3">m, г</th>
                    <th className="py-2.5 px-3">α₀, °</th>
                    <th className="py-2.5 px-3">N</th>
                    <th className="py-2.5 px-3">t, с</th>
                    <th className="py-2.5 px-3 text-sky-900">T<sub>эксп</sub>, с</th>
                    <th className="py-2.5 px-3">T<sub>теор</sub>, с</th>
                    <th className="py-2.5 px-3">δ, %</th>
                    <th className="py-2.5 px-3 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono">
                  {trials.map((trial, index) => (
                    <tr
                      key={trial.id}
                      onMouseEnter={() => setHoveredTrialId(trial.id)}
                      onMouseLeave={() => setHoveredTrialId(null)}
                      className={`transition-colors ${
                        hoveredTrialId === trial.id ? 'bg-sky-50/50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-slate-500">{index + 1}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {formatRuNumber(trial.length, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{trial.mass}</td>
                      <td className="py-2.5 px-3 text-slate-700">{trial.angleDeg}°</td>
                      <td className="py-2.5 px-3 text-slate-700">{trial.oscillations}</td>
                      <td className="py-2.5 px-3 text-slate-700">{formatRuNumber(trial.totalTime, 3)}</td>
                      <td className="py-2.5 px-3 font-semibold text-sky-800">
                        {formatRuNumber(trial.measuredPeriod, 3)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {formatRuNumber(trial.theoreticalPeriod, 3)}
                      </td>
                      <td
                        className={`py-2.5 px-3 ${
                          trial.relativeErrorPct > 2.5 ? 'text-amber-700 font-medium' : 'text-emerald-700'
                        }`}
                      >
                        {formatRuNumber(trial.relativeErrorPct, 2)}%
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteTrial(trial.id)}
                          aria-label={`Удалить опыт ${index + 1}`}
                          className="p-1 text-slate-400 hover:text-rose-700 transition-colors rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
