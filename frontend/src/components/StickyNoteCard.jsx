import React, { useRef } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  Bell,
  BellOff,
  Pencil,
  Trash2,
  Flame,
  Trophy,
  ArrowRight,
  RotateCcw,
  GripVertical,
} from 'lucide-react';
import { resolveNotePalette, getNoteTilt } from '../utils/stickyTheme';
import { formatShort, formatTime12 } from '../utils/dateUtils';
import { fireNoteConfetti } from '../utils/confettiHelper';

function PushPin({ color, highlight }) {
  return (
    <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
      {/* Needle shadow */}
      <div className="w-4 h-4 rounded-full relative flex items-center justify-center shadow-[0_5px_8px_rgba(15,23,42,0.42)]"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${highlight}, ${color} 68%, #0f172a 140%)`,
        }}
      >
        <div className="w-1.5 h-1.5 rounded-full bg-white/80 absolute top-1 left-1" />
      </div>
      <div className="w-1 h-1.5 -mt-0.5 rounded-b-full bg-slate-600/70" />
    </div>
  );
}

export default function StickyNoteCard({
  item,
  kind = 'habit', // 'habit' | 'challenge'
  isDark,
  done,
  inProgress = false,
  streak = 0,
  rate = 0,
  challengeProgress = null, // { doneDays, totalDays, pct, completed }
  columnMode = false, // true inside 3-column Board View
  draggableId = null,
  onToggleComplete,
  onMoveColumn, // ('todo' | 'in_progress' | 'done') => void
  onEdit,
  onToggleReminder,
  onDelete,
  goldCelebration = false,
}) {
  const cardRef = useRef(null);

  const palette = resolveNotePalette(item);
  const restTilt = columnMode ? getNoteTilt(item.id) * 0.45 : getNoteTilt(item.id);
  const reminderActive = item.reminderEnabled !== false;

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: draggableId || `${kind}:${item.id}`,
    disabled: !draggableId,
  });

  const setMergedRef = (el) => {
    cardRef.current = el;
    if (draggableId) setNodeRef(el);
  };

  const handleCompleteClick = (e) => {
    e?.stopPropagation();
    if (!done) {
      fireNoteConfetti(cardRef.current);
    }
    onToggleComplete?.(cardRef.current);
  };

  const dragStyle = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 60,
      }
    : undefined;

  const noteBgClass = goldCelebration
    ? isDark
      ? 'bg-amber-500/30 border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.45)] text-amber-50'
      : 'bg-gradient-to-br from-amber-200 via-yellow-200 to-amber-300 border-amber-400 text-slate-900 shadow-[0_14px_30px_rgba(245,158,11,0.35)]'
    : isDark
    ? `${palette.darkBorder} ${palette.darkText} backdrop-blur-md sticky-paper-shadow-dark`
    : `${palette.lightBorder} ${palette.lightText} sticky-paper-shadow-light`;

  const noteCardStyle = {
    ...(dragStyle || { transform: `rotate(${restTilt}deg)` }),
    ...(!goldCelebration
      ? { backgroundImage: isDark ? palette.darkGradient : palette.lightGradient }
      : {}),
  };

  const subTextClass = isDark ? palette.darkSub : palette.lightSub;
  const tagClass = isDark ? palette.darkTag : palette.lightTag;

  const title = kind === 'challenge' ? item.title : item.name;
  const timeDisplay = formatTime12(item.reminderTime || (kind === 'challenge' ? '09:00' : '08:00')).replace(/\s*\([^)]*\)/, '');
  const rawCreated = item.createdDate || item.startDate;
  const createdDisplay = rawCreated ? formatShort(rawCreated) : null;

  return (
    <div
      ref={setMergedRef}
      style={noteCardStyle}
      className={`relative rounded-2xl border p-4 pt-5 flex flex-col justify-between gap-3 select-none ${noteBgClass} ${
        isDragging ? 'opacity-65' : done && !goldCelebration ? 'opacity-85' : ''
      }`}
    >
      <PushPin color={palette.pinColor} highlight={palette.pinHighlight} />

      {/* Top Row: Handwritten kind label + Category + Drag handle */}
      <div className="relative z-10 flex flex-col justify-between gap-3 flex-1">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className={`font-hand text-base font-bold leading-none ${subTextClass}`}>
            {kind === 'challenge' ? 'Timed Challenge' : 'Daily Habit'}
          </span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tagClass}`}>
            {item.category}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {draggableId && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label="Drag sticky note"
              title="Drag to move column"
              className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-grab active:cursor-grabbing touch-none ${subTextClass} hover:bg-black/5 dark:hover:bg-white/10`}
            >
              <GripVertical className="w-4 h-4" />
            </button>
          )}

          {/* Circular Checkmark */}
          <button
            type="button"
            onClick={handleCompleteClick}
            aria-label={done ? `Mark ${title} pending` : `Mark ${title} complete`}
            className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${
              done
                ? 'bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-500/30'
                : isDark
                ? 'border-white/30 bg-white/5 hover:border-emerald-400'
                : 'border-slate-700/30 bg-white/60 hover:border-emerald-600'
            }`}
          >
            {done ? (
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <span className="w-2 h-2 rounded-full bg-current opacity-20" />
            )}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="space-y-1.5">
        <div className="flex items-start gap-2.5">
          <span className="text-2xl leading-none shrink-0 mt-0.5">{item.icon}</span>
          <div className="min-w-0 flex-1">
            <h4 className={`text-[15px] font-extrabold leading-snug break-words ${done ? 'line-through opacity-65' : ''}`}>
              {title}
            </h4>
            {item.note && (
              <p className={`font-hand text-[19px] sm:text-xl leading-snug mt-0.5 line-clamp-2 ${subTextClass}`}>
                {item.note}
              </p>
            )}
          </div>
        </div>

        {/* Challenge Mini Progress Bar */}
        {kind === 'challenge' && challengeProgress && (
          <div className="pt-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold mb-1">
              <span>
                Day {challengeProgress.doneDays}/{challengeProgress.totalDays}
              </span>
              <span className="flex items-center gap-1">
                {challengeProgress.completed && <Trophy className="w-3.5 h-3.5 text-amber-500" />}
                {challengeProgress.pct}%
              </span>
            </div>
            <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-black/30' : 'bg-black/10'}`}>
              <div
                style={{ width: `${challengeProgress.pct}%` }}
                className={`h-full rounded-full ${
                  challengeProgress.completed
                    ? 'bg-gradient-to-r from-amber-400 to-emerald-400'
                    : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400'
                }`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Metadata Badges: Time, Created Date & Streak */}
      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${tagClass}`}>
            ⏰ {timeDisplay}
          </span>
          {createdDisplay && (
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${tagClass}`} title={`Tracking started ${rawCreated}`}>
              📅 Created {createdDisplay}
            </span>
          )}
          {kind === 'habit' && (
            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border flex items-center gap-1 ${tagClass}`}>
              <span className="inline-flex">
                <Flame className={`w-3 h-3 ${streak > 0 ? 'text-orange-500 fill-orange-500' : 'opacity-40'}`} />
              </span>
              {streak}d · {rate}%
            </span>
          )}
        </div>
      </div>

      {/* Always-Tappable Footer Actions (Mobile-friendly >=36-44px targets) */}
      <div className={`pt-2 border-t flex items-center justify-between gap-1.5 flex-wrap ${isDark ? 'border-white/10' : 'border-black/10'}`}>
        <div className="flex items-center gap-1">
          {onEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              aria-label={`Edit ${title}`}
              className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors ${subTextClass} hover:bg-black/5 dark:hover:bg-white/10`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleReminder && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleReminder();
              }}
              aria-label={reminderActive ? 'Mute reminder' : 'Enable reminder'}
              title={reminderActive ? 'In-app reminder ON' : 'In-app reminder muted'}
              className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors ${
                reminderActive
                  ? isDark
                    ? 'text-indigo-300'
                    : 'text-indigo-700'
                  : `${subTextClass} opacity-50`
              } hover:bg-black/5 dark:hover:bg-white/10`}
            >
              {reminderActive ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              aria-label={`Delete ${title}`}
              className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors text-rose-500 hover:bg-rose-500/15`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Touch-friendly 1-tap column move action */}
        {onMoveColumn && (
          <div className="flex items-center gap-1">
            {!done && !inProgress && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveColumn('in_progress');
                }}
                className={`h-8 px-2.5 rounded-xl text-[11px] font-bold border transition-colors ${tagClass} hover:opacity-85`}
              >
                Start
              </button>
            )}
            {!done ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fireNoteConfetti(cardRef.current);
                  onMoveColumn('done', cardRef.current);
                }}
                className="h-8 px-2.5 rounded-xl text-[11px] font-bold bg-emerald-500 text-white shadow-sm flex items-center gap-1"
              >
                Done <ArrowRight className="w-3 h-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveColumn('todo');
                }}
                className={`h-8 px-2.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 ${tagClass}`}
              >
                <RotateCcw className="w-3 h-3" /> Re-pin
              </button>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
