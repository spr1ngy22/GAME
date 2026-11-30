import React from 'react';
import { Faction, GameMode } from '../game/types';

interface TitleScreenProps {
  selectedFaction: Faction;
  selectedMode: GameMode;
  onSelectFaction: (f: Faction) => void;
  onSelectMode: (m: GameMode) => void;
  onStart: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedFaction,
  selectedMode,
  onSelectFaction,
  onSelectMode,
  onStart,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-7 md:p-12 pointer-events-none">
      {/* Top quiet row */}
      <div className="flex items-center justify-between">
        <div className="text-xs font-mono text-[#94A3B8] tracking-wide">
          Тактический планшет · Воздушная оборона и БПЛА
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#243447] bg-[#0B1219]/92 text-xs font-semibold text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
        >
          Настройки
        </button>
      </div>

      {/* Left-aligned command lockup over calm map negative space */}
      <div className="max-w-lg my-auto bg-[#0A1017]/88 border border-[#1E2D3D] rounded-lg p-6 md:p-8 pointer-events-auto shadow-2xl">
        {/* Bespoke inline SVG Title Lockup */}
        <svg
          viewBox="0 0 420 112"
          className="w-full max-w-[390px] h-auto mb-4"
          role="img"
          aria-label="Рубеж ПВО"
        >
          <g transform="translate(46, 56)">
            <circle
              cx="0"
              cy="0"
              r="34"
              fill="#0B131C"
              stroke="#38BDF8"
              strokeWidth="1.8"
            />
            <circle
              cx="0"
              cy="0"
              r="22"
              fill="none"
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <path
              d="M0 0 L24 -18"
              stroke="#F59E0B"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M0 -18 L7 -3 L4 11 L-4 11 L-7 -3 Z"
              fill="#1E293B"
              stroke="#E2E8F0"
              strokeWidth="1.4"
            />
            <circle cx="14" cy="-10" r="2.5" fill="#F87171" />
          </g>

          <text
            x="96"
            y="54"
            fill="#F1F5F9"
            fontFamily="Oswald, sans-serif"
            fontWeight="700"
            fontSize="44"
            letterSpacing="2"
          >
            РУБЕЖ ПВО
          </text>
          <text
            x="98"
            y="82"
            fill="#38BDF8"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="500"
            fontSize="13"
            letterSpacing="1.5"
          >
            ЭПР · РЕЛЬЕФ · ЛОГИСТИКА · АВИАЦИЯ
          </text>
          <line x1="98" y1="94" x2="395" y2="94" stroke="#1E293B" strokeWidth="1.5" />
        </svg>

        <p className="text-sm text-[#94A3B8] leading-relaxed mb-5">
          Боевые действия на реальной карте Google Maps: Польша, Литва, Латвия, Эстония, Беларусь, Украина и Россия с выделенными стратегическими городами. Управляйте ЗРК С-300/С-400 с честной ЭПР, РЭБ, энергосетью, логистикой и МиГ-29/35.
        </p>

        {/* Faction Selection */}
        <div className="mb-4">
          <div className="text-xs font-medium text-[#94A3B8] mb-2">
            Сторона конфликта
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectFaction('UA')}
              className={`px-4 py-2.5 rounded-md border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                selectedFaction === 'UA'
                  ? 'bg-[#0F2744] border-[#38BDF8] text-white'
                  : 'bg-[#0E1722] border-[#1E2D3D] text-[#94A3B8] hover:text-white'
              }`}
            >
              Силы Украины (UA)
            </button>
            <button
              type="button"
              onClick={() => onSelectFaction('RU')}
              className={`px-4 py-2.5 rounded-md border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#F87171] ${
                selectedFaction === 'RU'
                  ? 'bg-[#3B151B] border-[#F87171] text-white'
                  : 'bg-[#0E1722] border-[#1E2D3D] text-[#94A3B8] hover:text-white'
              }`}
            >
              Силы России (RU)
            </button>
          </div>
        </div>

        {/* Mode Selection */}
        <div className="mb-6">
          <div className="text-xs font-medium text-[#94A3B8] mb-2">
            Режим операции
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectMode('PVE')}
              className={`px-4 py-2 rounded-md border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                selectedMode === 'PVE'
                  ? 'bg-[#172636] border-[#64748B] text-white'
                  : 'bg-[#0E1722] border-[#1E2D3D] text-[#94A3B8] hover:text-white'
              }`}
            >
              Сражение с ИИ (PvE)
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('SANDBOX')}
              className={`px-4 py-2 rounded-md border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                selectedMode === 'SANDBOX'
                  ? 'bg-[#172636] border-[#64748B] text-white'
                  : 'bg-[#0E1722] border-[#1E2D3D] text-[#94A3B8] hover:text-white'
              }`}
            >
              Песочница
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="w-full py-3.5 px-6 rounded-md bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090E14] font-display font-bold text-xl tracking-wide uppercase transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE68A]"
        >
          Начать операцию
        </button>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-xs font-mono text-[#94A3B8]">
        ЛКМ Стройка / Выбор · ПКМ Курс МиГ · Колесо Зум · K Подсказки · F Форсаж · Space / H Пуск ракет · R Радар · Esc Пауза
      </div>
    </div>
  );
};
