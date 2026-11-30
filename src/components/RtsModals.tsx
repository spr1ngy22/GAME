import React from 'react';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export const RtsPauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenSettings,
  onRestart,
  onReturnToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060B10]/80 p-4">
      <div className="animate-modal-enter w-full max-w-md bg-[#0B131C] border border-[#243647] rounded-lg p-7 shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-wide text-[#F1F5F9] uppercase mb-1">
          Операция на паузе
        </h2>
        <p className="text-sm text-[#94A3B8] mb-5">
          Краткая памятка по тактике и управлению
        </p>

        <div className="space-y-2 text-xs text-[#CBD5E1] bg-[#0F1924] border border-[#1E2E3E] rounded-md p-4 mb-6 leading-relaxed">
          <div>
            <strong className="text-[#38BDF8]">БПЛА, Склады и Фуры:</strong> На Дроновом заводе «Лютый» и «Валькирия» едут по дорогам на ВПП, а «FP-1» и «Паляница» — на Тыловой склад. Поставьте «Фуру БПЛА» из Арсенала в радиусе 75 км от Склада для её загрузки и пуска.
          </div>
          <div>
            <strong className="text-[#34D399]">РЛС и ВПП:</strong> На 120м РЛС работает без ограничений рельефа и радиуса. ПКМ по ВПП сажает выбранный МиГ для дозаправки и перезарядки.
          </div>
          <div>
            <strong className="text-[#E879F9]">Авиация и ПРР:</strong> Выключайте РЛС клавишей <span className="font-mono text-white">R</span>, если вражеский МиГ выпустил противорадарную ракету (<span className="font-mono text-white">H</span>).
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-5 rounded-md bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090E14] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Продолжить
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-5 rounded-md bg-[#13202E] hover:bg-[#1A2B3D] border border-[#243647] text-[#E2E8F0] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Настройки
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-5 rounded-md bg-[#13202E] hover:bg-[#1A2B3D] border border-[#243647] text-[#E2E8F0] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Начать заново
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full py-2.5 px-5 rounded-md bg-transparent hover:bg-[#111C28] text-[#94A3B8] hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Выйти в главное меню
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  isMuted: boolean;
  volume: number;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isMuted,
  volume,
  onToggleMute,
  onChangeVolume,
  onClose,
}) => {
  const volumePct = Math.round(volume * 100);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060B10]/80 p-4">
      <div className="animate-modal-enter w-full max-w-sm bg-[#0B131C] border border-[#243647] rounded-lg p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#F1F5F9] uppercase">
            Настройки
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="text-[#94A3B8] hover:text-white text-sm px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 bg-[#0F1924] border border-[#1E2E3E] rounded-md p-4 mb-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-[#E2E8F0]">Звук</div>
              <div className="text-xs text-[#94A3B8]">
                Эффекты ПВО, ракет и интерфейса (клавиша M)
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`px-3.5 py-1.5 rounded-md border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !isMuted
                  ? 'bg-[#17304A] border-[#38BDF8] text-[#38BDF8]'
                  : 'bg-[#1E293B] border-[#334155] text-[#94A3B8]'
              }`}
            >
              {isMuted ? 'Выкл' : 'Вкл'}
            </button>
          </div>

          <div className="pt-3 border-t border-[#1E2E3E]">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#CBD5E1] font-medium">Громкость</span>
              <span className="font-mono tabular-nums text-[#38BDF8]">
                {isMuted ? '0%' : `${volumePct}%`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={isMuted ? 0 : volumePct}
              onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
              aria-label="Громкость звука"
              className="w-full accent-[#38BDF8] cursor-pointer"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-5 rounded-md bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090E14] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          Готово
        </button>
      </div>
    </div>
  );
};

interface EndModalProps {
  hud: HudSnapshot;
  isVictory: boolean;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
}

export const RtsEndModal: React.FC<EndModalProps> = ({
  hud,
  isVictory,
  onPlayAgain,
  onReturnToTitle,
}) => {
  const mins = Math.floor(hud.matchElapsedSec / 60);
  const secs = hud.matchElapsedSec % 60;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060B10]/82 p-4">
      <div className="animate-modal-enter w-full max-w-md bg-[#0B131C] border border-[#243647] rounded-lg p-7 shadow-2xl">
        <div
          className={`text-xs font-mono mb-1 ${
            isVictory ? 'text-[#34D399]' : 'text-[#FB7185]'
          }`}
        >
          {isVictory ? 'Инфраструктура противника уничтожена' : 'Тыловая инфраструктура потеряна'}
        </div>
        <h2 className="font-display text-4xl font-bold tracking-wide text-[#F1F5F9] uppercase mb-5">
          {isVictory ? 'Победа в секторе' : 'Поражение'}
        </h2>

        <div className="grid grid-cols-3 gap-3 py-4 border-y border-[#1E2E3E] mb-6">
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">Время боя</div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#F1F5F9]">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">Сбито БПЛА</div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#38BDF8]">
              {hud.dronesIntercepted}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8] mb-0.5">Уничтожено</div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#F59E0B]">
              {hud.enemyTargetsDestroyed}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-3 px-5 rounded-md bg-[#F59E0B] hover:bg-[#FBBF24] text-[#090E14] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Играть снова
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="py-3 px-5 rounded-md bg-[#13202E] hover:bg-[#1A2B3D] border border-[#243647] text-[#E2E8F0] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            В меню
          </button>
        </div>
      </div>
    </div>
  );
};
