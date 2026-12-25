import confetti from 'canvas-confetti';

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function fireNoteConfetti(targetElement) {
  if (prefersReducedMotion()) return;
  try {
    let origin = { x: 0.5, y: 0.55 };
    if (targetElement && typeof targetElement.getBoundingClientRect === 'function') {
      const rect = targetElement.getBoundingClientRect();
      if (window.innerWidth > 0 && window.innerHeight > 0) {
        origin = {
          x: Math.min(0.95, Math.max(0.05, (rect.left + rect.width / 2) / window.innerWidth)),
          y: Math.min(0.92, Math.max(0.08, (rect.top + rect.height / 2) / window.innerHeight)),
        };
      }
    }
    confetti({
      particleCount: 28,
      spread: 58,
      startVelocity: 24,
      scalar: 0.78,
      ticks: 90,
      origin,
      colors: ['#10b981', '#6366f1', '#f59e0b', '#a855f7', '#0ea5e9'],
      disableForReducedMotion: true,
    });
  } catch {
    // ignore confetti errors in non-DOM tests
  }
}

export function fireTrophyConfetti() {
  if (prefersReducedMotion()) return;
  try {
    confetti({
      particleCount: 55,
      spread: 80,
      startVelocity: 32,
      origin: { x: 0.5, y: 0.55 },
      colors: ['#fbbf24', '#f59e0b', '#10b981', '#fef08a', '#8b5cf6'],
      disableForReducedMotion: true,
    });
  } catch {
    // ignore
  }
}
