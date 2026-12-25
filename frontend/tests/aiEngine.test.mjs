import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTimeDetails,
  extractActivityName,
  inferCategoryAndIcon,
} from '../src/ai/aiEngine.js';
import { getNoteTilt, resolveNotePalette } from '../src/utils/stickyTheme.js';

test('extractTimeDetails detects ambiguous bare hour and explicit AM/PM across languages', () => {
  const amb = extractTimeDetails('Set activity at 10');
  assert.deepEqual(amb, { hhmm: null, hour12: 10, minute: 0, ambiguous: true });

  const hinglishAmb = extractTimeDetails('10 baje activity set karo');
  assert.deepEqual(hinglishAmb, { hhmm: null, hour12: 10, minute: 0, ambiguous: true });

  const gujMorning = extractTimeDetails('સવારે 8 વાગ્યે પાણી પીવાનું યાદ કરાવો');
  assert.equal(gujMorning.hhmm, '08:00');
  assert.equal(gujMorning.ambiguous, false);

  const spanishNight = extractTimeDetails('Programar leer a las 9 de la noche');
  assert.equal(spanishNight.hhmm, '21:00');
  assert.equal(spanishNight.ambiguous, false);
});

test('extractActivityName extracts clean activity names and leaves generic prompts null', () => {
  assert.equal(extractActivityName('Set activity at 10'), null);
  assert.equal(extractActivityName('10 baje activity set karo'), null);
  assert.equal(extractActivityName('Remind me to drink water at 10 PM'), 'Drink water');
});

test('inferCategoryAndIcon maps common habits accurately', () => {
  assert.deepEqual(inferCategoryAndIcon('Drink Water'), { icon: '💧', category: 'Health' });
  assert.deepEqual(inferCategoryAndIcon('Deep Study Sprint'), { icon: '📚', category: 'Learning' });
});

test('stickyTheme assigns deterministic tilt within [-2, 2] and resolves pastel palettes', () => {
  const tilt = getNoteTilt('habit_123');
  assert.equal(tilt, getNoteTilt('habit_123'));
  assert.ok(tilt >= -2 && tilt <= 2);

  const mint = resolveNotePalette({ category: 'Health', color: '#10b981' });
  assert.equal(mint.key, 'mint');
  assert.ok(mint.lightBg.includes('#bbf7d0'));
  assert.ok(mint.lightGradient.startsWith('linear-gradient('));
  assert.ok(mint.darkGradient.startsWith('linear-gradient('));
});
