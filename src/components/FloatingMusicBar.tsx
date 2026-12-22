import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Music, Pause, Play, SkipForward } from 'lucide-react';
import { TrackItem } from '../types';

interface FloatingMusicBarProps {
  currentTrack: TrackItem;
  isPlaying: boolean;
  audioLevels: number[];
  onTogglePlay: () => void;
  onNext: () => void;
  onOpenMusicTab: () => void;
}

const NAME_LETTERS: { char: string; color: string; gapAfter?: boolean }[] = [
  { char: 'ع', color: '#ff6a00' },
  { char: 'ل', color: '#f59e0b' },
  { char: 'ی', color: '#facc15', gapAfter: true },
  { char: 'ع', color: '#10b981' },
  { char: 'ق', color: '#22d3ee' },
  { char: 'ی', color: '#38bdf8' },
  { char: 'ل', color: '#a855f7' },
  { char: 'ی', color: '#ec4899' },
];

export const FloatingMusicBar: React.FC<FloatingMusicBarProps> = ({
  isPlaying,
  audioLevels,
  onTogglePlay,
  onNext,
  onOpenMusicTab,
}) => {
  const [pos, setPos] = useState<{ bottom: number; left: number }>({
    bottom: 14,
    left: 14,
  });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startBottom: number;
    startLeft: number;
  }>({ active: false, startX: 0, startY: 0, startBottom: 14, startLeft: 14 });
  const [fallbackLevels, setFallbackLevels] = useState<number[]>([
    0.35, 0.55, 0.45, 0.75, 0.6, 0.5, 0.8, 0.42,
  ]);
  const phaseRef = useRef(0);

  // Guaranteed smooth equalizer animation on ALL WebViews
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      phaseRef.current += 0.78;
      const p = phaseRef.current;
      const next: number[] = [];
      for (let i = 0; i < NAME_LETTERS.length; i++) {
        const wave =
          0.5 +
          Math.sin(p * (1.75 + (i % 3) * 0.45) + i * 1.1) * 0.36 +
          Math.cos(p * 2.25 + i * 1.6) * 0.22 +
          (Math.random() - 0.5) * 0.2;
        next.push(Math.max(0.12, Math.min(1, wave)));
      }
      setFallbackLevels(next);
    }, 55);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const move = (clientX: number, clientY: number) => {
      if (!dragRef.current.active) return;
      const dx = clientX - dragRef.current.startX;
      const dy = clientY - dragRef.current.startY;
      const maxLeft = Math.max(8, window.innerWidth - 280);
      const maxBottom = Math.max(8, window.innerHeight - 66);
      setPos({
        left: Math.max(8, Math.min(maxLeft, dragRef.current.startLeft + dx)),
        bottom: Math.max(8, Math.min(maxBottom, dragRef.current.startBottom - dy)),
      });
    };

    const onMouseMove = (e: MouseEvent) => move(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (!dragRef.current.active || !e.touches || e.touches.length === 0) return;
      move(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onEnd = () => {
      dragRef.current.active = false;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchend', onEnd);
    };
  }, []);

  const startDragMouse = (e: React.MouseEvent) => {
    e.preventDefault();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startBottom: pos.bottom,
      startLeft: pos.left,
    };
  };

  const startDragTouch = (e: React.TouchEvent) => {
    if (!e.touches || e.touches.length === 0) return;
    dragRef.current = {
      active: true,
      startX: e.touches[0].clientX,
      startY: e.touches[0].clientY,
      startBottom: pos.bottom,
      startLeft: pos.left,
    };
  };

  const hasLiveAudio = audioLevels.length >= NAME_LETTERS.length && audioLevels.some((v) => v > 0.05);
  const levels = hasLiveAudio ? audioLevels : fallbackLevels;

  return (
    <div
      className={'floating-music' + (isPlaying ? ' playing' : '')}
      style={{ bottom: pos.bottom + 'px', left: pos.left + 'px', height: '60px' }}
      role="region"
      aria-label="پخش‌کننده شناور علی عقیلی"
    >
      <div
        className="floating-drag"
        onMouseDown={startDragMouse}
        onTouchStart={startDragTouch}
        title="برای جابه‌جایی بکشید"
      >
        <GripVertical size={15} />
      </div>

      {/* Letters ride directly on top of the bouncing equalizer bars */}
      <button
        type="button"
        className="eq-letters-btn"
        onClick={onTogglePlay}
        title={isPlaying ? 'توقف پخش' : 'پخش علی عقیلی'}
        aria-label="علی عقیلی"
      >
        {NAME_LETTERS.map((item, idx) => {
          const barHeight = isPlaying ? Math.max(4, Math.round((levels[idx] || 0.35) * 25)) : 4;
          return (
            <span
              key={idx}
              className={'eq-letter-col' + (item.gapAfter ? ' word-gap' : '')}
            >
              <span
                className={'eq-letter-char' + (isPlaying ? ' glow' : '')}
                style={{
                  textShadow: isPlaying ? '0 0 10px ' + item.color : 'none',
                }}
              >
                {item.char}
              </span>
              <span
                className="eq-letter-bar"
                style={{
                  height: barHeight + 'px',
                  backgroundColor: item.color,
                  boxShadow: isPlaying ? '0 0 8px ' + item.color : 'none',
                }}
              />
            </span>
          );
        })}
      </button>

      <button
        type="button"
        className={'floating-ctl' + (isPlaying ? ' active' : '')}
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'توقف آهنگ' : 'پخش آهنگ'}
      >
        {isPlaying ? <Pause size={15} /> : <Play size={15} />}
      </button>

      <button
        type="button"
        className="floating-ctl"
        onClick={onNext}
        aria-label="آهنگ بعدی"
      >
        <SkipForward size={14} />
      </button>

      <button
        type="button"
        className="floating-ctl"
        onClick={onOpenMusicTab}
        aria-label="لیست موسیقی"
      >
        <Music size={14} />
      </button>
    </div>
  );
};
