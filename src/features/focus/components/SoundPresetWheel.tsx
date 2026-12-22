import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { SOUND_PRESETS } from '@/domain/constants/presets';
import { getSoundWheelKeyIndex, nearestSoundWheelIndex } from './soundWheelNavigation';
import './soundPresetWheel.css';

function snapPoint(rail: HTMLDivElement, option: HTMLElement): number {
  return option.offsetLeft - (rail.firstElementChild as HTMLElement).offsetLeft;
}

interface SoundPresetWheelProps {
  activePresetId: string | null;
  isLight: boolean;
  onSelect: (id: string) => void;
}

export function SoundPresetWheel({ activePresetId, isLight, onSelect }: SoundPresetWheelProps) {
  const baseId = useId();
  const railRef = useRef<HTMLDivElement>(null);
  const initialIndex = Math.max(0, SOUND_PRESETS.findIndex((preset) => preset.id === activePresetId));
  const [index, setIndex] = useState(initialIndex);
  const indexRef = useRef(initialIndex);
  const current = SOUND_PRESETS[index];

  function scrollWheelTo(target: number) {
    const rail = railRef.current;
    const option = rail?.children[target] as HTMLElement | undefined;
    if (!rail || !option) return;
    rail.scrollLeft = snapPoint(rail, option);
    indexRef.current = target;
    setIndex(target);
  }

  useLayoutEffect(() => {
    scrollWheelTo(initialIndex);
    railRef.current?.focus({ preventScroll: true });
  }, [initialIndex]);

  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail || typeof ResizeObserver === 'undefined') return;
    let width = rail.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === rail.clientWidth) return;
      width = rail.clientWidth;
      scrollWheelTo(indexRef.current);
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sound-wheel">
      <p id={`${baseId}-help`} className="sr-only">
        滑动浏览；也可用方向键或 Home、End 定位，按回车或空格应用。
      </p>
      <div
        ref={railRef}
        role="listbox"
        aria-label="声景预设"
        aria-describedby={`${baseId}-help`}
        aria-orientation="horizontal"
        aria-activedescendant={`${baseId}-${current.id}`}
        tabIndex={0}
        className="sound-wheel__rail"
        onScroll={(event) => {
          const rail = event.currentTarget;
          const snapPoints = Array.from(rail.children, (option) => snapPoint(rail, option as HTMLElement));
          const next = nearestSoundWheelIndex(rail.scrollLeft, snapPoints);
          indexRef.current = next;
          setIndex(next);
        }}
        onKeyDown={(event) => {
          const next = getSoundWheelKeyIndex(event.key, indexRef.current, SOUND_PRESETS.length);
          if (next !== null) {
            event.preventDefault();
            scrollWheelTo(next);
          } else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (!event.repeat) onSelect(SOUND_PRESETS[indexRef.current].id);
          }
        }}
      >
        {SOUND_PRESETS.map((preset, position) => {
          const colors = isLight ? preset.palette.light : preset.palette.dark;
          const applied = preset.id === activePresetId;
          return (
            <div
              key={preset.id}
              id={`${baseId}-${preset.id}`}
              role="option"
              aria-selected={applied}
              aria-label={`${preset.name}，${preset.description}`}
              data-centered={position === index}
              data-light={isLight}
              className="sound-wheel__option"
              style={{
                '--sound-wheel-a': colors[0],
                '--sound-wheel-b': colors[1],
                '--sound-wheel-c': colors[2],
              } as CSSProperties}
              onClick={() => onSelect(preset.id)}
            >
              <div className="sound-wheel__card">
                <span className="sound-wheel__card-top">
                  <span className="sound-wheel__english">{preset.english}</span>
                  {applied && <Check size={16} aria-hidden="true" />}
                </span>
                <span>
                  <strong>{preset.name}</strong>
                  <span className="sound-wheel__description">{preset.description}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="sound-wheel__actions">
        <button
          type="button"
          className="sound-wheel__step surface-panel"
          aria-label="上一个声景"
          disabled={index === 0}
          onClick={() => scrollWheelTo(indexRef.current - 1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="sound-wheel__apply surface-panel"
          onClick={() => onSelect(SOUND_PRESETS[indexRef.current].id)}
        >
          应用{current.name} <span aria-hidden="true">{index + 1}/{SOUND_PRESETS.length}</span>
        </button>
        <button
          type="button"
          className="sound-wheel__step surface-panel"
          aria-label="下一个声景"
          disabled={index === SOUND_PRESETS.length - 1}
          onClick={() => scrollWheelTo(indexRef.current + 1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
