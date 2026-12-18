import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SimulationParams } from '../types/experiment';
import { formatRuNumber, theoreticalPeriod } from '../utils/physics';

interface TheorySectionProps {
  params: SimulationParams;
  onRunPresetExperiment: (patch: Partial<SimulationParams>) => void;
}

export const TheorySection: React.FC<TheorySectionProps> = ({
  params,
  onRunPresetExperiment,
}) => {
  const tCurrent = theoreticalPeriod(params.length, params.gravity);
  const tTotalCurrent = tCurrent * params.targetOscillations;

  return (
    <section id="theory" className="scroll-mt-20 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Физика эксперимента и формулы
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Сравните экспериментальный период, измеренный по секундомеру, с теоретическим законом колебаний математического маятника.
          </p>
        </div>
      </div>

      {/* Formulas & Live Substitution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Experimental Formula Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-500">
              01. Экспериментальный расчёт периода
            </div>
            <div className="py-4 px-5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
              <div className="font-formula text-2xl sm:text-3xl text-slate-900 italic">
                T = <span className="inline-flex flex-col items-center align-middle mx-1 text-xl sm:text-2xl leading-none">
                  <span className="border-b border-slate-800 px-1.5 pb-1">t</span>
                  <span className="pt-1">N</span>
                </span>
              </div>
              <div className="text-right font-mono text-xs text-slate-600">
                <div>При текущих настройках:</div>
                <div className="text-sm font-semibold text-sky-800 mt-0.5">
                  T ≈ {formatRuNumber(tTotalCurrent, 2)} / {params.targetOscillations} = {formatRuNumber(tCurrent, 3)} с
                </div>
              </div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
              <div className="bg-slate-50/70 rounded-lg p-2.5">
                <dt className="font-formula italic font-semibold text-slate-900">T</dt>
                <dd className="text-slate-600 mt-0.5">период одного полного колебания, с</dd>
              </div>
              <div className="bg-slate-50/70 rounded-lg p-2.5">
                <dt className="font-formula italic font-semibold text-slate-900">t</dt>
                <dd className="text-slate-600 mt-0.5">время всех колебаний по секундомеру, с</dd>
              </div>
              <div className="bg-slate-50/70 rounded-lg p-2.5">
                <dt className="font-formula italic font-semibold text-slate-900">N</dt>
                <dd className="text-slate-600 mt-0.5">число колебаний (по умолчанию 10)</dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-slate-500">
            Измерение серии из 10 колебаний вместо одного уменьшает случайную ошибку запуска и остановки секундомера в 10 раз.
          </p>
        </div>

        {/* Theoretical Formula Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-500">
              02. Теоретический закон (формула Гюйгенса)
            </div>
            <div className="py-4 px-5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
              <div className="font-formula text-2xl sm:text-3xl text-slate-900 italic">
                T = 2π √<span className="border-t border-slate-800 px-1.5 ml-0.5">(l / g)</span>
              </div>
              <div className="text-right font-mono text-xs text-slate-600">
                <div>l = {formatRuNumber(params.length, 2)} м · g = {formatRuNumber(params.gravity, 2)} м/с²</div>
                <div className="text-sm font-semibold text-sky-800 mt-0.5">
                  T<sub>теор</sub> = {formatRuNumber(tCurrent, 3)} с
                </div>
              </div>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
              <div className="bg-slate-50/70 rounded-lg p-2.5">
                <dt className="font-formula italic font-semibold text-slate-900">T</dt>
                <dd className="text-slate-600 mt-0.5">период при малых углах отклонения, с</dd>
              </div>
              <div className="bg-slate-50/70 rounded-lg p-2.5">
                <dt className="font-formula italic font-semibold text-slate-900">l</dt>
                <dd className="text-slate-600 mt-0.5">длина нити до центра груза, м</dd>
              </div>
              <div className="bg-slate-50/70 rounded-lg p-2.5">
                <dt className="font-formula italic font-semibold text-slate-900">g</dt>
                <dd className="text-slate-600 mt-0.5">ускорение свободного падения (≈ 9,8 м/с²)</dd>
              </div>
            </dl>
          </div>
          <p className="text-xs text-slate-500">
            Период пропорционален квадратному корню из длины нити: чтобы увеличить период вдвое, длину нити нужно увеличить в 4 раза.
          </p>
        </div>
      </div>

      {/* Three Interactive Physical Consequences */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">1. Зависимость от длины нити</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Чем длиннее нить, тем медленнее колеблется маятник и тем больше период. Укоротите нить до 0,25 м — она сделает 10 колебаний вдвое быстрее, чем при 1,00 м.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onRunPresetExperiment({ length: 0.25, mass: 100, initialAngleDeg: 8 })}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              l = 0,25 м
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onRunPresetExperiment({ length: 1.0, mass: 100, initialAngleDeg: 8 })}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100 transition-colors whitespace-nowrap"
            >
              l = 1,00 м
              <ArrowUpRight className="w-3.5 h-3.5 text-sky-700" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">2. Независимость от массы</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Масса груза <span className="font-formula italic">m</span> сокращается в уравнении движения, поэтому лёгкий груз 50 г и тяжёлый 450 г на нити одной длины имеют одинаковый период.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onRunPresetExperiment({ length: 1.0, mass: 50, initialAngleDeg: 8 })}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              m = 50 г
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onRunPresetExperiment({ length: 1.0, mass: 450, initialAngleDeg: 8 })}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100 transition-colors whitespace-nowrap"
            >
              m = 450 г
              <ArrowUpRight className="w-3.5 h-3.5 text-sky-700" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">3. Малые и большие углы</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              При углах до 15° колебания изохронны (период не зависит от угла). При больших отклонениях (например, 45°) реальный период немного увеличивается.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onRunPresetExperiment({ length: 1.0, mass: 100, initialAngleDeg: 6 })}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              α₀ = 6°
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onRunPresetExperiment({ length: 1.0, mass: 100, initialAngleDeg: 45 })}
              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap"
            >
              α₀ = 45°
              <ArrowUpRight className="w-3.5 h-3.5 text-amber-700" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
