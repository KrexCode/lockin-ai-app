import React, { useEffect, useState } from 'react';
import { animate } from 'framer-motion';

export default function AnimatedNumber({ value = 0, suffix = '', prefix = '', duration = 0.65 }) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(numericTarget);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(numericTarget);
      return;
    }

    const controls = animate(display, numericTarget, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericTarget, duration]);

  return (
    <span>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}
