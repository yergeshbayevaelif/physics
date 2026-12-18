import React from 'react';
import { PlayCircle, Check } from 'lucide-react';
import { MeasureMode, SimulationParams } from '../types/experiment';
import {
  GRAVITY_PRESETS,
  LENGTH_PRESETS,
  formatRuNumber,
  theoreticalPeriod,
} from '../utils/physics';

interface ControlDeckProps {
  params: SimulationParams;
  measureMode: MeasureMode;
  autoSaveToJournal: boolean;
  onUpdateParam: <K extends keyof SimulationParams>(key: K, value: SimulationParams[K]) => void;
  onToggleAutoSave: () => void;
  onStartAutoMeasurement: () => void;
}

const OSCILLATION_OPTIONS = [5, 10, 15, 20];
const SPEED_OPTIONS = [0.5, 1, 2];

export const ControlDeck: React.FC<ControlDeckProps> = ({
  params,
  measureMode,
  autoSaveToJournal,
  onUpdateParam,
  onToggleAutoSave,
  onStartAutoMeasurement,
}) => {
  const tTheor = theoreticalPeriod(params.length, params.gravity);
  const isLargeAngle = params.initialAngleDeg > 15;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Параметры эксперимента</h2>
        <p className="text-xs text-slate-500 mt-1">
          Изменяйте длину нити, массу груза и угол отклонения для проверки закона.
        </p>
      </div>

      {/* Primary Automated Measurement CTA */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col gap-3">
        <button
          type="button"
          onClick={onStartAutoMeasurement}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-sky-700 text-white hover:bg-sky-800 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 whitespace-nowrap"
        >
          <PlayCircle className="w-4 h-4" />
          {measureMode === 'auto_measuring'
            ? `Идёт замер (${params.targetOscillations} колеб.) — перезапустить`
            : `Замерить ${params.targetOscillations} колебаний`}
        </button>

        <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
          <button
            type="button"
            role="checkbox"
            aria-checked={autoSaveToJournal}
            onClick={onToggleAutoSave}
            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
              autoSaveToJournal
                ? 'bg-sky-700 border-sky-700 text-white'
                : 'bg-white border-slate-300 text-transparent'
            }`}
          >
            <Check className="w-3 h-3" />
          </button>
          <span>Автоматически записывать результат замера в журнал</span>
        </label>
      </div>

      {/* 1. Length Slider (Primary independent variable) */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="slider-length" className="text-sm font-medium text-slate-800">
            Длина нити <span className="font-formula italic">l</span>
          </label>
          <span className="font-mono text-sm font-semibold text-sky-800">
            {formatRuNumber(params.length, 2)} м
          </span>
        </div>
        <input
          id="slider-length"
          type="range"
          min={0.2}
          max={2.0}
          step={0.05}
          value={params.length}
          onChange={(e) => onUpdateParam('length', parseFloat(e.target.value))}
          className="lab-slider"
        />
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>0,20 м</span>
          <span>1,10 м</span>
          <span>2,00 м</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 pt-1">
          {LENGTH_PRESETS.map((val) => {
            const active = Math.abs(params.length - val) < 0.001;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onUpdateParam('length', val)}
                className={`py-1.5 text-xs font-mono rounded-md border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-700 border-sky-700 text-white font-semibold'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {formatRuNumber(val, 2)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-slate-100" />

      {/* 2. Mass Slider */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="slider-mass" className="text-sm font-medium text-slate-800">
            Масса груза <span className="font-formula italic">m</span>
          </label>
          <span className="font-mono text-sm font-semibold text-slate-900">{params.mass} г</span>
        </div>
        <input
          id="slider-mass"
          type="range"
          min={20}
          max={500}
          step={10}
          value={params.mass}
          onChange={(e) => onUpdateParam('mass', parseInt(e.target.value, 10))}
          className="lab-slider"
        />
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>20 г</span>
          <span>250 г</span>
          <span>500 г</span>
        </div>
      </div>

      {/* 3. Initial Angle Slider */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="slider-angle" className="text-sm font-medium text-slate-800">
            Начальный угол <span className="font-formula italic">α₀</span>
          </label>
          <span
            className={`font-mono text-sm font-semibold ${
              isLargeAngle ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {params.initialAngleDeg}°
          </span>
        </div>
        <input
          id="slider-angle"
          type="range"
          min={2}
          max={45}
          step={1}
          value={params.initialAngleDeg}
          onChange={(e) => onUpdateParam('initialAngleDeg', parseInt(e.target.value, 10))}
          className="lab-slider"
        />
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="font-mono text-slate-400">2°</span>
          <span className={isLargeAngle ? 'text-amber-700 font-medium' : 'text-slate-500'}>
            {isLargeAngle
              ? 'Большой угол (>15°): формула малых углов начинает давать поправку'
              : 'Малые углы (≤15°): период практически не зависит от угла'}
          </span>
          <span className="font-mono text-slate-400">45°</span>
        </div>
      </div>

      <div className="border-t border-slate-100" />

      {/* 4. Oscillation Count N & Playback Speed */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">
            Число колебаний <span className="font-formula italic">N</span>
          </span>
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
            {OSCILLATION_OPTIONS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onUpdateParam('targetOscillations', n)}
                className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors ${
                  params.targetOscillations === n
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">Скорость времени</span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onUpdateParam('timeScale', spd)}
                className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors ${
                  params.timeScale === spd
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {spd}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Gravity Environment & Air Resistance */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-700">
            Ускорение свободного падения <span className="font-formula italic">g</span>
          </span>
          <span className="font-mono text-xs text-slate-600">
            {formatRuNumber(params.gravity, 2)} м/с²
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {GRAVITY_PRESETS.map((preset) => {
            const active = Math.abs(params.gravity - preset.value) < 0.005;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onUpdateParam('gravity', preset.value)}
                className={`px-2.5 py-1.5 text-left text-xs rounded-md border transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-sky-50 border-sky-300 text-sky-900 font-semibold'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{preset.name}</span>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">{preset.note}</span>
              </button>
            );
          })}
        </div>

        <label className="flex items-center justify-between pt-1.5 text-xs text-slate-700 cursor-pointer select-none">
          <span>Сопротивление воздуха (затухание)</span>
          <button
            type="button"
            role="switch"
            aria-checked={params.airResistance}
            onClick={() => onUpdateParam('airResistance', !params.airResistance)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              params.airResistance ? 'bg-sky-700' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                params.airResistance ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </label>
      </div>

      {/* Live Theoretical Prediction Readout */}
      <div className="border-t border-slate-200 pt-3.5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs text-slate-500">Расчётный период по формуле</div>
          <div className="font-formula italic text-xs text-slate-600 mt-0.5">
            T = 2π √(l / g)
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-mono font-bold text-slate-900">
            {formatRuNumber(tTheor, 3)} <span className="text-xs font-normal text-slate-500">с</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500">
            {params.targetOscillations} колеб. ≈ {formatRuNumber(tTheor * params.targetOscillations, 2)} с
          </div>
        </div>
      </div>
    </div>
  );
};
