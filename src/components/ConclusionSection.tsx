import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Copy, Check } from 'lucide-react';
import { TrialRecord } from '../types/experiment';
import { estimateGravityFromTrials, formatRuNumber } from '../utils/physics';

interface ConclusionSectionProps {
  trials: TrialRecord[];
}

export const ConclusionSection: React.FC<ConclusionSectionProps> = ({ trials }) => {
  const [copied, setCopied] = useState(false);

  const checks = useMemo(() => {
    // 1. Different lengths tested (>= 3 distinct lengths)
    const uniqueLengths = new Set(trials.map((t) => t.length.toFixed(2)));
    const lengthTested = uniqueLengths.size >= 3;

    // 2. Different masses at the same length
    let massTested = false;
    const byLength = new Map<string, TrialRecord[]>();
    for (const t of trials) {
      const key = t.length.toFixed(2);
      const arr = byLength.get(key) ?? [];
      arr.push(t);
      byLength.set(key, arr);
    }
    for (const group of byLength.values()) {
      const masses = group.map((g) => g.mass);
      if (masses.length >= 2 && Math.max(...masses) - Math.min(...masses) >= 50) {
        massTested = true;
        break;
      }
    }

    // 3. Different small angles (<= 15 deg) at the same length
    let angleTested = false;
    for (const group of byLength.values()) {
      const smallAngles = group.filter((g) => g.angleDeg <= 15).map((g) => g.angleDeg);
      if (smallAngles.length >= 2 && Math.max(...smallAngles) - Math.min(...smallAngles) >= 3) {
        angleTested = true;
        break;
      }
    }

    return { lengthTested, massTested, angleTested };
  }, [trials]);

  const summaryText = useMemo(() => {
    if (trials.length === 0) {
      return 'Проведите хотя бы 2–3 опыта с разной длиной нити, чтобы сформировать итоговый вывод по лабораторной работе.';
    }
    const sorted = [...trials].sort((a, b) => a.length - b.length);
    const minTrial = sorted[0];
    const maxTrial = sorted[sorted.length - 1];
    const avgError = trials.reduce((acc, t) => acc + t.relativeErrorPct, 0) / trials.length;
    const gEst = estimateGravityFromTrials(trials);

    const base =
      `В ходе виртуального эксперимента были исследованы колебания математического маятника (всего опытов: ${trials.length}). ` +
      `При увеличении длины нити с ${formatRuNumber(minTrial.length, 2)} м до ${formatRuNumber(maxTrial.length, 2)} м ` +
      `период колебаний возрос с ${formatRuNumber(minTrial.measuredPeriod, 3)} с до ${formatRuNumber(maxTrial.measuredPeriod, 3)} с. ` +
      `Гипотеза подтверждена: чем длиннее нить маятника, тем медленнее он колеблется и тем больше период его колебаний. ` +
      `Среднее отклонение экспериментальных значений T = t / N от теоретической формулы T = 2π√(l / g) составило ${formatRuNumber(avgError, 2)}%.`;

    const extraMass = checks.massTested
      ? ' Опыты с различной массой груза при неизменной длине нити подтвердили, что период практически не зависит от массы.'
      : '';
    const extraGravity = gEst
      ? ` По наклону графика T²(l) экспериментальное ускорение свободного падения составило g ≈ ${formatRuNumber(gEst.gExp, 2)} м/с².`
      : '';

    return base + extraMass + extraGravity;
  }, [trials, checks.massTested]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <section id="conclusion" className="scroll-mt-20 space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Проверка гипотезы и вывод по проекту
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Выполните контрольные проверки на симуляторе, и программа автоматически сформирует научный вывод по вашим замерам.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Verification Checklist */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Чеклист закономерностей</h3>
          <ul className="space-y-3 text-xs">
            <li className="flex items-start gap-2.5">
              {checks.lengthTested ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-medium text-slate-900">
                  1. Исследовано не менее 3 разных длин нити
                </div>
                <div className="text-slate-500 mt-0.5">
                  Подтверждает рост периода T при увеличении l.
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              {checks.massTested ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-medium text-slate-900">
                  2. Проверено влияние массы груза (при одной длине)
                </div>
                <div className="text-slate-500 mt-0.5">
                  Сделайте 2 опыта с одинаковой длиной l, но разной массой m (разница ≥ 50 г).
                </div>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              {checks.angleTested ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-medium text-slate-900">
                  3. Проверена изохронность малых углов (≤ 15°)
                </div>
                <div className="text-slate-500 mt-0.5">
                  Сделайте 2 опыта с одинаковой длиной l при разных малых углах (например, 5° и 12°).
                </div>
              </div>
            </li>
          </ul>
        </div>

        {/* Auto-Generated Conclusion */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">Готовый вывод для отчёта</h3>
              <button
                type="button"
                onClick={handleCopy}
                disabled={trials.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Скопировано' : 'Копировать вывод'}
              </button>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4">
              {summaryText}
            </p>
          </div>
          <div className="text-xs text-slate-500">
            Данные журнала автоматически сохраняются в вашем браузере.
          </div>
        </div>
      </div>
    </section>
  );
};
