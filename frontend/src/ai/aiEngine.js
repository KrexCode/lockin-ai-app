import { formatTime12, todayISO } from '../utils/dateUtils.js';

const AM_REGEX =
  /\b(am|a\.m\.|morning|subah|savare|savar|mañana|manana)\b|સવારે|સુબહ|सुबह/i;
const PM_REGEX =
  /\b(pm|p\.m\.|evening|night|afternoon|shaam|sham|raat|rat|saanj|sanj|tarde|noche)\b|સાંજે|રાત્રે|रात|शाम/i;

export function extractTimeDetails(text) {
  const lower = text.toLowerCase();
  const isAM = AM_REGEX.test(lower);
  const isPM = PM_REGEX.test(lower);

  const colonMatch = lower.match(/\b(\d{1,2})\s*:\s*(\d{2})\b/);
  if (colonMatch) {
    const h = Number(colonMatch[1]);
    const m = Math.min(59, Number(colonMatch[2]));
    const mm = String(m).padStart(2, '0');
    if (h > 12 && h <= 23) {
      return { hhmm: `${String(h).padStart(2, '0')}:${mm}`, hour12: h % 12 || 12, minute: m, ambiguous: false };
    }
    if (h === 0 || h === 24) {
      return { hhmm: `00:${mm}`, hour12: 12, minute: m, ambiguous: false };
    }
    if (isAM) {
      const hh = String(h === 12 ? 0 : h).padStart(2, '0');
      return { hhmm: `${hh}:${mm}`, hour12: h, minute: m, ambiguous: false };
    }
    if (isPM) {
      const hh = String(h === 12 ? 12 : h + 12).padStart(2, '0');
      return { hhmm: `${hh}:${mm}`, hour12: h, minute: m, ambiguous: false };
    }
    return { hhmm: null, hour12: h === 12 ? 12 : h, minute: m, ambiguous: true };
  }

  const bareMatch = lower.match(
    /(?:\b(?:at|@|for|around|on|to|by|a las|las|en)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:am|pm|a\.m\.|p\.m\.|baje|bje|vage|vaje|hrs|hours|o'clock|oclock|de la mañana|de la manana|de la tarde|de la noche|વાગ્યે|बजे))/i
  );
  if (bareMatch) {
    const h = Number(bareMatch[1] || bareMatch[2]);
    if (h >= 0 && h <= 24) {
      if (h === 24 || h === 0) return { hhmm: '00:00', hour12: 12, minute: 0, ambiguous: false };
      if (h > 12) return { hhmm: `${String(h).padStart(2, '0')}:00`, hour12: h % 12 || 12, minute: 0, ambiguous: false };
      if (isAM) {
        const hh = String(h === 12 ? 0 : h).padStart(2, '0');
        return { hhmm: `${hh}:00`, hour12: h, minute: 0, ambiguous: false };
      }
      if (isPM) {
        const hh = String(h === 12 ? 12 : h + 12).padStart(2, '0');
        return { hhmm: `${hh}:00`, hour12: h, minute: 0, ambiguous: false };
      }
      return { hhmm: null, hour12: h, minute: 0, ambiguous: true };
    }
  }
  return null;
}

export function extractActivityName(text) {
  const cleaned = text
    .replace(
      /\b(please|pls|plz|hey|hi|hello|lockin|cadence|can you|could you|i want to|i need to|set|add|create|make|schedule|remind|me|reminder|alarm|alert|activity|habit|task|daily|routine|at|for|around|on|to|by|the|a|an|my|this|is|called|named|thing|want|am|pm|morning|evening|night|afternoon|subah|savare|savar|shaam|raat|saanj|baje|bje|vage|vaje|yaad|dilao|dila|karo|karna|rakhna|lagao|ka|ki|ke|ek|naya|recordar|recordatorio|agregar|crear|programar|actividad|hábito|habito|para|a|las|de|la|mañana|manana|tarde|noche|por)\b/gi,
      ' '
    )
    .replace(/\b\d{1,2}\s*(:\s*\d{2})?\b/g, ' ')
    .replace(/[વાગ્યેયાદકરોસવારેસાંજેરાત્રેઉમેરોબનાવોबजेयादसुबहशामरातकरोजोड़ें]/g, ' ')
    .replace(/[,?.!@:;¿¡]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length < 2) return null;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function inferCategoryAndIcon(title) {
  const lower = title.toLowerCase();
  let icon = '🎯';
  let category = 'Health';

  if (/(water|pani|paani|hydrat|agua|પાણી|पानी)/.test(lower)) {
    icon = '💧';
    category = 'Health';
  } else if (/(read|book|study|learn|padhai|leer|libro|વાંચ|पढ़)/.test(lower)) {
    icon = '📚';
    category = 'Learning';
  } else if (/(run|walk|gym|workout|yoga|exerc|correr|caminar|દોડ|व्यायाम)/.test(lower)) {
    icon = '🏃';
    category = 'Health';
  } else if (/(medit|breath|mindful|dhyan|meditar|ધ્યાન|ध्यान)/.test(lower)) {
    icon = '🧘';
    category = 'Mindfulness';
  } else if (/(journal|write|diary|escribir|લખ)/.test(lower)) {
    icon = '✍️';
    category = 'Mindfulness';
  } else if (/(work|office|meeting|project|client|kaam|trabaj|કામ|काम)/.test(lower)) {
    icon = '💼';
    category = 'Work';
  } else if (/(code|focus|deep|sprint)/.test(lower)) {
    icon = '🎯';
    category = 'Focus';
  } else if (/(sleep|night|screen|detox|dormir|ઊંઘ|नींद)/.test(lower)) {
    icon = '🌙';
    category = 'Lifestyle';
  }

  return { icon, category };
}

export function runAICommand({
  rawText,
  pendingAIFlow,
  setPendingAIFlow,
  data,
  setData,
  setTheme,
  setVoicePref,
  setActiveTab,
  todayISOVal,
  todayDone,
  todayTotal,
  todayPct,
  completedChallengesCount,
  challengeAvgPct,
  combinedProgressPct,
  consistencyRange,
  activeRangeLabel,
  totalPoints = 0,
  todayPoints = 0,
  userFirstName,
  markAllForDate,
  toggleHabit,
  addChallengeDirect,
  pullFromCloud,
  handleLogout,
  pushAIMessage,
  showToast,
}) {
  const text = rawText.trim();
  if (!text) return;
  const lower = text.toLowerCase();

  const isCancel = /^(no|cancel|stop|nevermind|never mind|nahi|mat|na|nah|નો|ના|રદ|नहीं|मत|cancelar)\b/.test(lower);
  const isConfirm =
    /^(yes|yeah|yep|ok|okay|confirm|save|sure|do it|done|haa|ha|haan|theek|thik|sahi|done karo|save karo|હા|કરો|si|sí|confirmar|guardar)\b/.test(
      lower
    );

  // 1. Multi-turn pending clarification flow
  if (pendingAIFlow) {
    if (isCancel) {
      setPendingAIFlow(null);
      pushAIMessage('Cancelled! Tell me anytime when you want to add an activity or set a reminder.');
      return;
    }

    if (isConfirm && pendingAIFlow.name && pendingAIFlow.timeHHMM) {
      confirmPendingFlow({
        flow: pendingAIFlow,
        setPendingAIFlow,
        setData,
        showToast,
        pushAIMessage,
      });
      return;
    }

    const timeInfo = extractTimeDetails(text);
    const updated = { ...pendingAIFlow };
    let resolvedTime = false;

    if (timeInfo) {
      if (timeInfo.hhmm) {
        updated.timeHHMM = timeInfo.hhmm;
        updated.hour12 = timeInfo.hour12;
        updated.minute = timeInfo.minute;
        resolvedTime = true;
      } else if (timeInfo.ambiguous) {
        updated.hour12 = timeInfo.hour12;
        updated.minute = timeInfo.minute;
      }
    } else if (AM_REGEX.test(lower) && updated.hour12) {
      const hh = String(updated.hour12 === 12 ? 0 : updated.hour12).padStart(2, '0');
      updated.timeHHMM = `${hh}:${String(updated.minute || 0).padStart(2, '0')}`;
      resolvedTime = true;
    } else if (PM_REGEX.test(lower) && updated.hour12) {
      const hh = String(updated.hour12 === 12 ? 12 : updated.hour12 + 12).padStart(2, '0');
      updated.timeHHMM = `${hh}:${String(updated.minute || 0).padStart(2, '0')}`;
      resolvedTime = true;
    }

    const possibleName = extractActivityName(text);
    if (possibleName && (!updated.name || (resolvedTime && possibleName.length > 2))) {
      updated.name = possibleName;
    }

    setPendingAIFlow(updated);

    if (!updated.timeHHMM && updated.hour12) {
      const h = updated.hour12;
      const mm = String(updated.minute || 0).padStart(2, '0');
      const amVal = `${String(h === 12 ? 0 : h).padStart(2, '0')}:${mm}`;
      const pmVal = `${String(h === 12 ? 12 : h + 12).padStart(2, '0')}:${mm}`;
      pushAIMessage(
        updated.name
          ? `Almost ready! Is "${updated.name}" at ${h}:${mm} AM (${amVal}) or ${h}:${mm} PM (${pmVal})?`
          : `Got it! Two quick questions: 1) What activity/habit should I add? And 2) Is ${h}:${mm} morning (${h}:${mm} AM / ${amVal}) or night (${h}:${mm} PM / ${pmVal})?`,
        [
          { label: `${h}:${mm} AM (${amVal})`, kind: 'set_time', value: amVal, style: 'secondary' },
          { label: `${h}:${mm} PM (${pmVal})`, kind: 'set_time', value: pmVal, style: 'secondary' },
          { label: 'Cancel', kind: 'cancel', style: 'ghost' },
        ]
      );
      return;
    }

    if (!updated.name) {
      pushAIMessage(
        `Time locked in for ${formatTime12(updated.timeHHMM)}! What activity or habit should I add for that time?`,
        [{ label: 'Cancel', kind: 'cancel', style: 'ghost' }]
      );
      return;
    }

    pushAIMessage(
      `Ready to save "${updated.name}" with a default in-app reminder at ${formatTime12(updated.timeHHMM)}? (Saves straight to PostgreSQL — no Google Alerts redirect.)`,
      [
        { label: 'Confirm & Save', kind: 'confirm', style: 'primary' },
        { label: 'Change Time', kind: 'ask_ampm', style: 'secondary' },
        { label: 'Cancel', kind: 'cancel', style: 'ghost' },
      ]
    );
    return;
  }

  // 2. Direct single-turn multilingual intents
  const isReminderOrSchedule =
    /\b(remind|alarm|alert|activity|schedule|timer|yaad|notification|baje|vage|set|add|create|recordar|recordatorio|agregar|programar)\b|યાદ|વાગ્યે|ઉમેરો|याद|बजे|जोड़ें/.test(
      lower
    );
  const isChallenge =
    /\b(challenge|challange|reto|desafío|desafio|goal for)\b|ચેલેન્જ|चुनौती/.test(lower);
  const isDelete =
    /\b(delete|remove|hata|hatao|drop|erase|eliminar|borrar|quitar)\b|કાઢો|हटाओ/.test(lower);
  const isProgress =
    /\b(score|progress|status|summary|report|stats|how am i|kitna|progreso|estado|resumen)\b|પ્રગતિ|प्रगति/.test(
      lower
    );
  const isSync = /\b(sync|refresh|reload|sincronizar|actualizar)\b/.test(lower);
  const isLogout = /\b(logout|log out|sign out|exit account|cerrar sesión|cerrar sesion|salir)\b/.test(lower);

  if (isDelete) {
    const matchedHabit = data.habits.find((h) => lower.includes(h.name.toLowerCase()));
    const matchedChallenge = (data.challenges || []).find((c) => lower.includes(c.title.toLowerCase()));
    if (matchedChallenge && (isChallenge || !matchedHabit)) {
      setData((prev) => ({
        ...prev,
        challenges: (prev.challenges || []).filter((c) => c.id !== matchedChallenge.id),
      }));
      pushAIMessage(`Deleted challenge "${matchedChallenge.title}" and synced to PostgreSQL.`);
    } else if (matchedHabit) {
      setData((prev) => {
        const nextLogs = {};
        Object.entries(prev.logs || {}).forEach(([k, v]) => {
          nextLogs[k] = Array.isArray(v) ? v.filter((id) => id !== matchedHabit.id) : [];
        });
        return {
          ...prev,
          habits: prev.habits.filter((h) => h.id !== matchedHabit.id),
          logs: nextLogs,
        };
      });
      pushAIMessage(`Deleted habit "${matchedHabit.name}" across all your devices.`);
    } else {
      pushAIMessage('Which habit or challenge should I delete? Mention its exact name (e.g., "Delete Read 25 Pages").');
    }
    return;
  }

  if (isChallenge) {
    const numMatch = lower.match(/(\d+)\s*(day|days|week|weeks|month|months|din|hafta|mahina|día|días|dia|dias|semana|semanas|mes|meses)/);
    const count = numMatch ? Number(numMatch[1]) : 7;
    const rawUnit = numMatch ? numMatch[2] : 'day';
    const unit =
      rawUnit.startsWith('week') || rawUnit.startsWith('hafta') || rawUnit.startsWith('semana')
        ? 'week'
        : rawUnit.startsWith('month') || rawUnit.startsWith('mahina') || rawUnit.startsWith('mes')
        ? 'month'
        : 'day';
    let title = text
      .replace(
        /\b(create|add|make|start|set|me|a|an|new|one|please|challenge|challange|reto|desafío|desafio|goal|for|of|to|karo|banao|ka|crear|un|de)\b/gi,
        ' '
      )
      .replace(/\d+\s*(day|days|week|weeks|month|months|din|hafta|mahina|día|días|dia|dias|semana|semanas|mes|meses)/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!title || title.length < 2) title = `${count}-${unit} Consistency Sprint`;
    else title = title.charAt(0).toUpperCase() + title.slice(1);
    const { icon } = inferCategoryAndIcon(title);
    const created = addChallengeDirect({
      title,
      icon,
      durationCount: count,
      durationUnit: unit,
      note: 'Created via LockIn AI',
    });
    setActiveTab('challenges');
    pushAIMessage(
      `Created your ${created.totalDays}-day challenge: "${created.title}" with a default in-app reminder at 09:00 AM (saved to PostgreSQL — no redirect).`
    );
    return;
  }

  if (
    isReminderOrSchedule &&
    !isProgress &&
    !lower.includes('achievement') &&
    !lower.includes('trophy') &&
    !lower.includes('dashboard') &&
    !lower.includes('dark mode') &&
    !lower.includes('light mode') &&
    !lower.includes('modo oscuro') &&
    !lower.includes('modo claro')
  ) {
    const timeInfo = extractTimeDetails(text);
    const activityName = extractActivityName(text);

    if (timeInfo) {
      if (timeInfo.ambiguous) {
        const h = timeInfo.hour12;
        const mm = String(timeInfo.minute || 0).padStart(2, '0');
        const amVal = `${String(h === 12 ? 0 : h).padStart(2, '0')}:${mm}`;
        const pmVal = `${String(h === 12 ? 12 : h + 12).padStart(2, '0')}:${mm}`;
        const isDailyCheckin = /\b(check[- ]?in|daily reminder)\b/.test(lower) && !activityName;
        setPendingAIFlow({
          type: isDailyCheckin ? 'daily_reminder' : 'activity_reminder',
          name: activityName,
          hour12: h,
          minute: timeInfo.minute || 0,
          timeHHMM: null,
        });
        pushAIMessage(
          activityName
            ? `Sure! Before I save "${activityName}", did you mean ${h}:${mm} AM (${amVal}) or ${h}:${mm} PM (${pmVal})?`
            : `Happy to set that! Two quick details: 1) What activity/habit should I add? And 2) Is ${h}:${mm} morning (${h}:${mm} AM / ${amVal}) or night (${h}:${mm} PM / ${pmVal})?`,
          [
            { label: `${h}:${mm} AM (${amVal})`, kind: 'set_time', value: amVal, style: 'secondary' },
            { label: `${h}:${mm} PM (${pmVal})`, kind: 'set_time', value: pmVal, style: 'secondary' },
            { label: 'Cancel', kind: 'cancel', style: 'ghost' },
          ]
        );
        return;
      }

      const isDailyCheckin = /\b(check[- ]?in|daily reminder)\b/.test(lower) && !activityName;
      if (isDailyCheckin) {
        setPendingAIFlow({
          type: 'daily_reminder',
          name: 'Daily Check-In',
          timeHHMM: timeInfo.hhmm,
          hour12: timeInfo.hour12,
          minute: timeInfo.minute,
        });
        pushAIMessage(
          `Confirm setting your default in-app daily check-in reminder to ${formatTime12(timeInfo.hhmm)}? (No Google Alerts redirect.)`,
          [
            { label: 'Confirm & Save', kind: 'confirm', style: 'primary' },
            { label: 'Cancel', kind: 'cancel', style: 'ghost' },
          ]
        );
        return;
      }

      if (!activityName) {
        setPendingAIFlow({
          type: 'activity_reminder',
          name: null,
          timeHHMM: timeInfo.hhmm,
          hour12: timeInfo.hour12,
          minute: timeInfo.minute,
        });
        pushAIMessage(
          `Got the time (${formatTime12(timeInfo.hhmm)})! What activity or habit would you like me to add for that time?`,
          [{ label: 'Cancel', kind: 'cancel', style: 'ghost' }]
        );
        return;
      }

      setPendingAIFlow({
        type: 'activity_reminder',
        name: activityName,
        timeHHMM: timeInfo.hhmm,
        hour12: timeInfo.hour12,
        minute: timeInfo.minute,
      });
      pushAIMessage(
        `Ready to save "${activityName}" with a default in-app reminder at ${formatTime12(timeInfo.hhmm)}? (Saves straight to PostgreSQL — no Google Alerts redirect.)`,
        [
          { label: 'Confirm & Save', kind: 'confirm', style: 'primary' },
          { label: 'Change Time', kind: 'ask_ampm', style: 'secondary' },
          { label: 'Cancel', kind: 'cancel', style: 'ghost' },
        ]
      );
      return;
    }

    if (
      activityName &&
      /\b(add|create|new|habit|activity|agregar|crear|hábito|habito|karo|banao)\b|ઉમેરો|બનાવો|जोड़ें/.test(lower)
    ) {
      setPendingAIFlow({
        type: 'activity_reminder',
        name: activityName,
        timeHHMM: null,
        hour12: null,
        minute: 0,
      });
      pushAIMessage(
        `Great! What time should I set the default in-app reminder for "${activityName}"?`,
        [
          { label: '08:00 AM', kind: 'set_time', value: '08:00', style: 'secondary' },
          { label: '10:00 AM', kind: 'set_time', value: '10:00', style: 'secondary' },
          { label: '09:00 PM (21:00)', kind: 'set_time', value: '21:00', style: 'secondary' },
          { label: 'Cancel', kind: 'cancel', style: 'ghost' },
        ]
      );
      return;
    }

    setActiveTab('reminders');
    pushAIMessage('What activity and time would you like to set a reminder for? Example: "Set activity Drink water at 10 PM".');
    return;
  }

  if (lower.includes('complete all') || lower.includes('mark all') || lower.includes('completar todo') || lower.includes('sab done')) {
    markAllForDate(todayISOVal);
    pushAIMessage(`Done! Marked all ${data.habits.length} habits complete for today.`);
  } else if (lower.includes('dark mode') || lower.includes('modo oscuro')) {
    setTheme('dark');
    pushAIMessage('Switched to dark mode.');
  } else if (lower.includes('light mode') || lower.includes('modo claro')) {
    setTheme('light');
    pushAIMessage('Switched to light mode.');
  } else if (lower.includes('achievement') || lower.includes('trophy') || lower.includes('trofeo') || lower.includes('logro')) {
    setActiveTab('achievements');
    pushAIMessage(`Showing your Trophy Shelf! You've earned ${completedChallengesCount} trophy(s).`);
  } else if (lower.includes('checklist') || lower.includes('lista')) {
    setActiveTab('checklist');
    pushAIMessage('Opening your Daily Habits Checklist.');
  } else if (/\b(tasks|to-?do|todos|tareas)\b/.test(lower)) {
    setActiveTab('tasks');
    pushAIMessage('Opening your Tasks Board (Single-Day, Weekly & Monthly).');
  } else if (lower.includes('reminder') || lower.includes('recordatorio')) {
    setActiveTab('reminders');
    pushAIMessage('Opening your In-App Reminders.');
  } else if (lower.includes('grid') || lower.includes('matrix') || lower.includes('cuadrícula')) {
    setActiveTab('matrix');
    pushAIMessage('Opening the Habit Grid.');
  } else if (lower.includes('dashboard') || lower.includes('overview') || lower.includes('inicio')) {
    setActiveTab('dashboard');
    pushAIMessage('Back on your Dashboard Overview.');
  } else if (lower.includes('data') || lower.includes('backup') || lower.includes('export') || lower.includes('datos')) {
    setActiveTab('habits');
    pushAIMessage('Opening Data & Sync settings.');
  } else if (lower.includes('male voice') || lower.includes('voz masculina')) {
    setVoicePref((p) => ({ ...p, gender: 'male' }));
    pushAIMessage('Switched to male voice.');
  } else if (lower.includes('female voice') || lower.includes('voz femenina')) {
    setVoicePref((p) => ({ ...p, gender: 'female' }));
    pushAIMessage('Switched to female voice.');
  } else if (isSync) {
    pullFromCloud(false);
    pushAIMessage('Syncing the latest data from PostgreSQL right now!');
  } else if (isLogout) {
    pushAIMessage('Signing you out securely.');
    setTimeout(() => handleLogout(), 400);
  } else if (isProgress) {
    const chAll = data.challenges || [];
    pushAIMessage(
      `Habits today: ${todayDone}/${todayTotal} (${todayPct}%). Challenges: ${completedChallengesCount}/${chAll.length} trophies (${challengeAvgPct}% avg). Combined overall: ${combinedProgressPct}%. Range (${activeRangeLabel}) efficiency is ${consistencyRange}%. Points: ${totalPoints} total (+${todayPoints} today).`
    );
  } else {
    const matched = data.habits.find((h) => lower.includes(h.name.toLowerCase()));
    if (matched && /\b(done|mark|complete|check|finish|ho gaya|thai gayu|completar|hecho)\b/.test(lower)) {
      toggleHabit(matched.id, todayISOVal);
      pushAIMessage(`Checked off "${matched.name}" for today and synced to PostgreSQL!`);
    } else if (/\b(hi|hello|hey|namaste|kem cho|hola|buenos días|buenos dias)\b/.test(lower)) {
      pushAIMessage(
        `Hey ${userFirstName || 'there'}! I understand English, Hindi, Hinglish, Gujarati, and Spanish. Try saying "Set activity at 10" or tap a quick action below!`,
        [
          { label: 'Set activity at 10', kind: 'prompt', value: 'Set activity at 10', style: 'secondary' },
          { label: 'My progress', kind: 'prompt', value: 'What is my progress?', style: 'secondary' },
        ]
      );
    } else {
      pushAIMessage(
        'I can control LockIn for you! Try "Set activity at 10", "10 baje activity set karo", "Create 7 day reading challenge", "Delete Read 25 Pages", or "What is my progress?"',
        [
          { label: 'Set activity at 10', kind: 'prompt', value: 'Set activity at 10', style: 'secondary' },
          { label: 'My progress', kind: 'prompt', value: 'What is my progress?', style: 'secondary' },
        ]
      );
    }
  }
}

export function confirmPendingFlow({
  flow,
  setPendingAIFlow,
  setData,
  showToast,
  pushAIMessage,
}) {
  if (!flow) return;
  const hhmm = flow.timeHHMM || '09:00';
  const cleanTitle = (flow.name || 'Daily Activity').trim();
  const { icon, category } = inferCategoryAndIcon(cleanTitle);

  if (flow.type === 'daily_reminder') {
    setData((prev) => ({
      ...prev,
      reminderSettings: { ...(prev.reminderSettings || {}), enabled: true, dailyCheckInTime: hhmm },
    }));
    showToast(`Default in-app daily reminder saved for ${formatTime12(hhmm)}!`, 'success');
    setPendingAIFlow(null);
    pushAIMessage(
      `Done! Your default in-app daily check-in reminder is saved for ${formatTime12(hhmm)} and synced to PostgreSQL. No Google Calendar redirect needed.`
    );
    return;
  }

  const hourNum = Number(hhmm.split(':')[0]);
  const timeOfDay = hourNum < 12 ? 'Morning' : hourNum < 17 ? 'Afternoon' : 'Evening';
  const newHabit = {
    id: 'h_' + Date.now(),
    name: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
    category,
    time: timeOfDay,
    icon,
    color: '#6366f1',
    reminderTime: hhmm,
    note: 'Added via LockIn AI',
    createdDate: todayISO(),
  };

  setData((prev) => ({
    ...prev,
    habits: [...prev.habits, newHabit],
    reminderSettings: { ...(prev.reminderSettings || {}), enabled: true },
  }));
  showToast(`Saved "${newHabit.name}" with in-app reminder at ${formatTime12(hhmm)}!`, 'success');
  setPendingAIFlow(null);
  pushAIMessage(
    `All set! Added "${newHabit.name}" with a default in-app reminder at ${formatTime12(hhmm)}. Saved straight to PostgreSQL across all your devices (no Google Alerts redirect).`
  );
}
