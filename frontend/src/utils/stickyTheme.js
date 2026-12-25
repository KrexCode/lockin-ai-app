// Whiteboard pastel & Midnight Glass sticky note palette system

export const STICKY_PALETTES = {
  yellow: {
    key: 'yellow',
    label: 'Butter Yellow',
    lightBg: 'bg-[#fef08a]',
    lightGradient: 'linear-gradient(135deg, #fefce8 0%, #fef08a 35%, #fde68a 70%, #fed7aa 100%)',
    lightBorder: 'border-amber-300/85',
    lightText: 'text-slate-900',
    lightSub: 'text-slate-700',
    lightTag: 'bg-white/55 text-amber-950 border-amber-900/15',
    darkBg: 'bg-amber-500/15',
    darkGradient: 'linear-gradient(135deg, rgba(245,158,11,0.22) 0%, rgba(234,179,8,0.12) 50%, rgba(249,115,22,0.20) 100%)',
    darkBorder: 'border-amber-400/35',
    darkText: 'text-amber-50',
    darkSub: 'text-amber-200/85',
    darkTag: 'bg-amber-400/15 text-amber-200 border-amber-400/30',
    pinColor: '#f59e0b',
    pinHighlight: '#fde68a',
  },
  mint: {
    key: 'mint',
    label: 'Mint',
    lightBg: 'bg-[#bbf7d0]',
    lightGradient: 'linear-gradient(135deg, #ecfdf5 0%, #bbf7d0 35%, #a7f3d0 68%, #bae6fd 100%)',
    lightBorder: 'border-emerald-300/85',
    lightText: 'text-slate-900',
    lightSub: 'text-slate-700',
    lightTag: 'bg-white/55 text-emerald-950 border-emerald-900/15',
    darkBg: 'bg-emerald-500/15',
    darkGradient: 'linear-gradient(135deg, rgba(16,185,129,0.22) 0%, rgba(20,184,166,0.12) 50%, rgba(14,165,233,0.18) 100%)',
    darkBorder: 'border-emerald-400/35',
    darkText: 'text-emerald-50',
    darkSub: 'text-emerald-200/85',
    darkTag: 'bg-emerald-400/15 text-emerald-200 border-emerald-400/30',
    pinColor: '#10b981',
    pinHighlight: '#a7f3d0',
  },
  sky: {
    key: 'sky',
    label: 'Sky',
    lightBg: 'bg-[#bae6fd]',
    lightGradient: 'linear-gradient(135deg, #f0f9ff 0%, #bae6fd 35%, #a5f3fc 68%, #ddd6fe 100%)',
    lightBorder: 'border-sky-300/85',
    lightText: 'text-slate-900',
    lightSub: 'text-slate-700',
    lightTag: 'bg-white/55 text-sky-950 border-sky-900/15',
    darkBg: 'bg-sky-500/15',
    darkGradient: 'linear-gradient(135deg, rgba(14,165,233,0.22) 0%, rgba(6,182,212,0.12) 50%, rgba(99,102,241,0.20) 100%)',
    darkBorder: 'border-sky-400/35',
    darkText: 'text-sky-50',
    darkSub: 'text-sky-200/85',
    darkTag: 'bg-sky-400/15 text-sky-200 border-sky-400/30',
    pinColor: '#0ea5e9',
    pinHighlight: '#bae6fd',
  },
  lavender: {
    key: 'lavender',
    label: 'Lavender',
    lightBg: 'bg-[#e9d5ff]',
    lightGradient: 'linear-gradient(135deg, #faf5ff 0%, #e9d5ff 36%, #ddd6fe 70%, #fbcfe8 100%)',
    lightBorder: 'border-purple-300/85',
    lightText: 'text-slate-900',
    lightSub: 'text-slate-700',
    lightTag: 'bg-white/55 text-purple-950 border-purple-900/15',
    darkBg: 'bg-violet-500/15',
    darkGradient: 'linear-gradient(135deg, rgba(139,92,246,0.24) 0%, rgba(99,102,241,0.14) 50%, rgba(217,70,239,0.20) 100%)',
    darkBorder: 'border-violet-400/35',
    darkText: 'text-violet-50',
    darkSub: 'text-violet-200/85',
    darkTag: 'bg-violet-400/15 text-violet-200 border-violet-400/30',
    pinColor: '#8b5cf6',
    pinHighlight: '#ddd6fe',
  },
  peach: {
    key: 'peach',
    label: 'Peach',
    lightBg: 'bg-[#fed7aa]',
    lightGradient: 'linear-gradient(135deg, #fff7ed 0%, #fed7aa 36%, #fde68a 70%, #fecdd3 100%)',
    lightBorder: 'border-orange-300/85',
    lightText: 'text-slate-900',
    lightSub: 'text-slate-700',
    lightTag: 'bg-white/55 text-orange-950 border-orange-900/15',
    darkBg: 'bg-orange-500/15',
    darkGradient: 'linear-gradient(135deg, rgba(249,115,22,0.22) 0%, rgba(245,158,11,0.12) 50%, rgba(244,63,94,0.20) 100%)',
    darkBorder: 'border-orange-400/35',
    darkText: 'text-orange-50',
    darkSub: 'text-orange-200/85',
    darkTag: 'bg-orange-400/15 text-orange-200 border-orange-400/30',
    pinColor: '#f97316',
    pinHighlight: '#fed7aa',
  },
  rose: {
    key: 'rose',
    label: 'Rose',
    lightBg: 'bg-[#fecdd3]',
    lightGradient: 'linear-gradient(135deg, #fff1f2 0%, #fecdd3 36%, #fbcfe8 70%, #e9d5ff 100%)',
    lightBorder: 'border-rose-300/85',
    lightText: 'text-slate-900',
    lightSub: 'text-slate-700',
    lightTag: 'bg-white/55 text-rose-950 border-rose-900/15',
    darkBg: 'bg-rose-500/15',
    darkGradient: 'linear-gradient(135deg, rgba(244,63,94,0.22) 0%, rgba(236,72,153,0.12) 50%, rgba(168,85,247,0.20) 100%)',
    darkBorder: 'border-rose-400/35',
    darkText: 'text-rose-50',
    darkSub: 'text-rose-200/85',
    darkTag: 'bg-rose-400/15 text-rose-200 border-rose-400/30',
    pinColor: '#f43f5e',
    pinHighlight: '#fecdd3',
  },
};

export function resolveNotePalette(item) {
  const color = (item?.color || '').toLowerCase();
  const category = (item?.category || '').toLowerCase();
  if (color === '#10b981') return STICKY_PALETTES.mint;
  if (color === '#0ea5e9') return STICKY_PALETTES.sky;
  if (color === '#f43f5e') return STICKY_PALETTES.rose;
  if (color === '#f59e0b') return STICKY_PALETTES.yellow;
  if (color === '#8b5cf6' || color === '#6366f1') return STICKY_PALETTES.lavender;

  if (category === 'health') return STICKY_PALETTES.mint;
  if (category === 'work') return STICKY_PALETTES.yellow;
  if (category === 'learning') return STICKY_PALETTES.sky;
  if (category === 'mindfulness') return STICKY_PALETTES.rose;
  if (category === 'lifestyle') return STICKY_PALETTES.peach;
  if (category === 'focus') return STICKY_PALETTES.lavender;
  return STICKY_PALETTES.yellow;
}

const TILTS = [-1.8, 1.3, -1.1, 1.7, -0.7, 1.1, -1.5, 0.8];

export function getNoteTilt(id) {
  if (!id) return -1;
  let hash = 0;
  const str = String(id);
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 997;
  }
  return TILTS[Math.abs(hash) % TILTS.length];
}
