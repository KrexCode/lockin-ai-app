import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  CheckSquare,
  ListTodo,
  Grid3X3,
  Settings2,
  Flag,
  Bell,
  Trophy,
  Plus,
} from 'lucide-react';
import { authApi, workspaceApi, aiApi, healthApi, setSessionExpiredHandler } from './services/apiClient';
import {
  addDays,
  todayISO,
  currentMonthISO,
  getMonthDateRange,
  listDatesBetween,
  formatShort,
  formatMonthLabel,
  unitToDays,
  formatTime12,
  fromISO,
  isFutureDate,
  clampToToday,
} from './utils/dateUtils';
import {
  isTaskCompletedOnDate,
  isTaskScheduledOnDate,
  getTaskStartDate,
} from './utils/taskUtils';
import {
  CATEGORIES,
  CATEGORY_COLORS,
  POINTS_CONFIG,
  getTier,
  getNextTier,
  isHabitCompleted,
  getDayDoneCount,
  getDayRate,
  getDayStats,
  getHabitCreatedDate,
  getChallengeCreatedDate,
  getChallengeEfficiency,
  getRangeEfficiency,
  calculatePointsSummary,
  getHabitRate,
  getHabitStreak,
  getHabitBestStreak,
  getAvgRate,
} from './utils/habitMetrics';
import { playNotificationChime } from './utils/reminderUtils';
import {
  createSampleData,
  createEmptyData,
  normalizeUserData,
  defaultDashPref,
  defaultVoicePref,
} from './utils/sampleData';
import { createWorkspaceSyncController } from './utils/workspaceSync';
import { buildAiAppContext, executeAiAction } from './ai/aiActionExecutor';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import MobileHeader from './components/MobileHeader';
import MobileDock from './components/MobileDock';
import DashboardView from './components/DashboardView';
import ChecklistView from './components/ChecklistView';
import TasksView from './components/TasksView';
import ChallengesView from './components/ChallengesView';
import RemindersView from './components/RemindersView';
import AchievementsView from './components/AchievementsView';
import MatrixView from './components/MatrixView';
import DataSyncView from './components/DataSyncView';
import AiAssistantModal from './components/AiAssistantModal';
import HabitModal from './components/HabitModal';
import TaskModal from './components/TaskModal';
import ChallengeModal from './components/ChallengeModal';
import ChangePasswordModal from './components/ChangePasswordModal';
import ConfirmModal from './components/ConfirmModal';
import QuickPinModal from './components/QuickPinModal';

const createInitialAiMessages = () => [
  {
    id: 'm_welcome',
    role: 'assistant',
    text: "Hi! I'm LockIn AI. Tell me what you'd like to do — add a habit, schedule a task, create a timed challenge, check your progress, or update reminders.",
    time: 'Now',
  },
];

function selectVoice(gender) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const english = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
  const pool = english.length ? english : voices;
  const femaleHints = [
    'samantha', 'victoria', 'karen', 'moira', 'tessa', 'fiona', 'zira', 'aria',
    'jenny', 'nova', 'google us english', 'google uk english female', 'female', 'susan', 'eva', 'heera', 'veena',
  ];
  const maleHints = [
    'daniel', 'alex', 'fred', 'david', 'mark', 'guy', 'george', 'oliver',
    'ryan', 'google uk english male', 'male', 'arthur', 'ravi', 'rishi',
  ];
  const hints = gender === 'male' ? maleHints : femaleHints;
  return pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h))) || pool[0];
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState('');

  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [changePwdForm, setChangePwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [changePwdError, setChangePwdError] = useState('');
  const [changePwdSuccess, setChangePwdSuccess] = useState('');
  const [changePwdBusy, setChangePwdBusy] = useState(false);

  const [syncStatus, setSyncStatus] = useState('syncing'); // 'synced' | 'syncing' | 'error'
  const [syncErrorMsg, setSyncErrorMsg] = useState('');
  const hasAppliedInitialDashRef = useRef(false);

  const [data, setDataState] = useState(() => createEmptyData());
  const [theme, setThemeState] = useState('light');
  const [themeExplicit, setThemeExplicit] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Dashboard Range / Default View (strictly persisted in PostgreSQL uiPrefs)
  const [savedDashPref, setSavedDashPref] = useState(() => defaultDashPref());
  const [rangeMode, setRangeMode] = useState(() => defaultDashPref().mode);
  const [presetDays, setPresetDays] = useState(() => defaultDashPref().days);
  const [selectedMonth, setSelectedMonth] = useState(() => defaultDashPref().month);
  const [customStart, setCustomStart] = useState(() => defaultDashPref().start);
  const [customEnd, setCustomEnd] = useState(() => defaultDashPref().end);

  const [matrixDays, setMatrixDays] = useState(14);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [eraseDayDate, setEraseDayDate] = useState(todayISO());

  const [notifPerm, setNotifPerm] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  // Modals
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [formState, setFormState] = useState({
    name: '',
    category: 'Health',
    time: 'Morning',
    icon: '💧',
    color: '#6366f1',
    reminderTime: '08:00',
    note: '',
    createdDate: todayISO(),
  });

  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [challengeForm, setChallengeForm] = useState({
    title: '',
    category: 'Health',
    icon: '🔥',
    durationCount: 7,
    durationUnit: 'day',
    reminderTime: '09:00',
    note: '',
    createdDate: todayISO(),
  });

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState(() => {
    const t = todayISO();
    const d = fromISO(t);
    return {
      title: '',
      category: 'Work',
      icon: '💼',
      color: '#3b82f6',
      frequency: 'once',
      dueDate: t,
      startDate: t,
      endDate: addDays(t, 6),
      customDates: [t],
      weekDays: [d.getDay()],
      monthDay: d.getDate(),
      reminderTime: '10:00',
      note: '',
    };
  });

  const [confirmState, setConfirmState] = useState(null);
  const [quickPinOpen, setQuickPinOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [pasteCodeOpen, setPasteCodeOpen] = useState(false);
  const [pasteCodeValue, setPasteCodeValue] = useState('');
  const fileInputRef = useRef(null);
  const mainScrollRef = useRef(null);

  // LockIn AI Assistant state
  const [aiOpen, setAiOpen] = useState(false);
  const [voicePref, setVoicePrefState] = useState(() => defaultVoicePref());

  const latestDataRef = useRef(data);
  const latestUiPrefsRef = useRef({
    theme: 'light',
    themeExplicit: false,
    voicePref: defaultVoicePref(),
    defaultDashPref: defaultDashPref(),
  });
  const onRemoteApplyRef = useRef(null);
  const showToastRef = useRef(null);
  const syncControllerRef = useRef(null);

  if (!syncControllerRef.current) {
    syncControllerRef.current = createWorkspaceSyncController({
      saveWorkspace: (payload) => workspaceApi.saveWorkspace(payload),
      getWorkspace: () => workspaceApi.getWorkspace(),
      refreshAfterSave: true,
      onStatusChange: (status, msg) => {
        setSyncStatus(status);
        setSyncErrorMsg(msg || '');
      },
      onRemoteApply: (payload, updatedAt) => {
        onRemoteApplyRef.current?.(payload, updatedAt);
      },
      onSaveError: () => {
        showToastRef.current?.('Could not save changes to database. Retrying automatically.', 'warning');
      },
    });
  }
  const [aiInput, setAiInput] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [wakeDraft, setWakeDraft] = useState(() => defaultVoicePref().wakePhrase);
  const [showWakeSettings, setShowWakeSettings] = useState(false);
  const recognitionRef = useRef(null);
  const wakeRecRef = useRef(null);
  const processAIRef = useRef(null);
  const aiInFlightRef = useRef(false);
  const chatEndRef = useRef(null);
  const [messages, setMessages] = useState(() => createInitialAiMessages());
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const isDark = theme === 'dark';

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3200);
  }, []);
  showToastRef.current = showToast;

  const setData = useCallback((updaterOrValue) => {
    const prev = latestDataRef.current;
    const nextData = typeof updaterOrValue === 'function' ? updaterOrValue(prev) : updaterOrValue;
    if (!nextData || typeof nextData !== 'object' || nextData === prev) return;
    latestDataRef.current = nextData;
    setDataState(nextData);
    syncControllerRef.current?.markLocalChange(nextData, latestUiPrefsRef.current);
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const resolved = nextTheme === 'dark' ? 'dark' : 'light';
    setThemeExplicit(true);
    setThemeState(resolved);
    const nextUiPrefs = {
      ...latestUiPrefsRef.current,
      theme: resolved,
      themeExplicit: true,
    };
    latestUiPrefsRef.current = nextUiPrefs;
    syncControllerRef.current?.markLocalChange(latestDataRef.current, nextUiPrefs);
  }, []);

  const setVoicePref = useCallback((updaterOrValue) => {
    const prev = latestUiPrefsRef.current.voicePref;
    const next = typeof updaterOrValue === 'function' ? updaterOrValue(prev) : updaterOrValue;
    if (!next || typeof next !== 'object' || next === prev) return;
    setVoicePrefState(next);
    const nextUiPrefs = {
      ...latestUiPrefsRef.current,
      voicePref: next,
    };
    latestUiPrefsRef.current = nextUiPrefs;
    syncControllerRef.current?.markLocalChange(latestDataRef.current, nextUiPrefs);
  }, []);

  const clearAuthAndRedirect = useCallback((message = 'Your 24-hour session has expired. Please sign in again.') => {
    syncControllerRef.current?.clearSession();
    hasAppliedInitialDashRef.current = false;
    const empty = createEmptyData();
    latestDataRef.current = empty;
    setSession(null);
    setDataState(empty);
    setChangePwdOpen(false);
    setHabitModalOpen(false);
    setTaskModalOpen(false);
    setChallengeModalOpen(false);
    setConfirmState(null);
    setAiOpen(false);
    setAiThinking(false);
    aiInFlightRef.current = false;
    setMessages(createInitialAiMessages());
    setSessionExpiredMessage(message);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler((msg) => {
      clearAuthAndRedirect(msg || 'Your 24-hour session has expired. Please sign in again.');
    });
    return () => setSessionExpiredHandler(null);
  }, [clearAuthAndRedirect]);

  const applyRemoteData = useCallback((payload, updatedAt) => {
    if (!payload || typeof payload !== 'object') return null;

    const normalized = normalizeUserData(payload);
    latestDataRef.current = normalized;
    setDataState(normalized);

    let nextUiPrefs = { ...latestUiPrefsRef.current };
    if (normalized.uiPrefs) {
      if (normalized.uiPrefs.themeExplicit === true && (normalized.uiPrefs.theme === 'light' || normalized.uiPrefs.theme === 'dark')) {
        setThemeExplicit(true);
        setThemeState(normalized.uiPrefs.theme);
        nextUiPrefs.themeExplicit = true;
        nextUiPrefs.theme = normalized.uiPrefs.theme;
      } else {
        setThemeExplicit(false);
        setThemeState('light');
        nextUiPrefs.themeExplicit = false;
        nextUiPrefs.theme = 'light';
      }
      if (normalized.uiPrefs.voicePref && typeof normalized.uiPrefs.voicePref === 'object') {
        const cleanedPhrase =
          typeof normalized.uiPrefs.voicePref.wakePhrase === 'string' && normalized.uiPrefs.voicePref.wakePhrase.trim()
            ? normalized.uiPrefs.voicePref.wakePhrase.trim().toLowerCase()
            : 'hey lockin';
        const nextVoice = {
          ...latestUiPrefsRef.current.voicePref,
          gender: normalized.uiPrefs.voicePref.gender === 'male' ? 'male' : 'female',
          autoSpeak: normalized.uiPrefs.voicePref.autoSpeak !== false,
          wakePhrase: cleanedPhrase,
        };
        setVoicePrefState(nextVoice);
        setWakeDraft(cleanedPhrase);
        nextUiPrefs.voicePref = nextVoice;
      }
      if (normalized.uiPrefs.defaultDashPref && typeof normalized.uiPrefs.defaultDashPref === 'object') {
        const dp = normalized.uiPrefs.defaultDashPref;
        setSavedDashPref(dp);
        nextUiPrefs.defaultDashPref = dp;
        if (!hasAppliedInitialDashRef.current) {
          hasAppliedInitialDashRef.current = true;
          if (dp.mode) setRangeMode(dp.mode);
          if (dp.days) setPresetDays(dp.days);
          if (dp.month) setSelectedMonth(dp.month);
          if (dp.start) setCustomStart(dp.start);
          if (dp.end) setCustomEnd(dp.end);
        }
      }
    }
    latestUiPrefsRef.current = nextUiPrefs;
    syncControllerRef.current?.setSnapshots({ data: normalized, uiPrefs: nextUiPrefs, updatedAt });
    return { normalized, nextUiPrefs };
  }, []);
  onRemoteApplyRef.current = applyRemoteData;

  const handleAuthenticatedSuccess = useCallback(
    (res) => {
      setSessionExpiredMessage('');
      hasAppliedInitialDashRef.current = false;
      setSession({ user: res.user, expiresAt: res.expiresAt || null });

      let initialData = createEmptyData();
      let initialUiPrefs = { ...latestUiPrefsRef.current };
      if (res?.data && typeof res.data === 'object') {
        const applied = applyRemoteData(res.data, res.updatedAt);
        if (applied) {
          initialData = applied.normalized;
          initialUiPrefs = applied.nextUiPrefs;
        }
      } else {
        latestDataRef.current = initialData;
        setDataState(initialData);
      }

      syncControllerRef.current?.initSession({
        data: initialData,
        uiPrefs: initialUiPrefs,
        updatedAt: res?.updatedAt || null,
      });
      setSyncStatus('synced');
      setSyncErrorMsg('');
    },
    [applyRemoteData]
  );

  // Restore DB session on page reload via HttpOnly cookie (zero localStorage)
  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      try {
        const res = await authApi.me();
        if (!active) return;
        if (res?.user?.email) {
          handleAuthenticatedSuccess(res);
        }
      } catch {
        // Not signed in or session expired
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    checkSession();
    return () => {
      active = false;
    };
  }, [handleAuthenticatedSuccess]);

  // Keep-alive / health ping every 2 minutes while the app tab is visible
  useEffect(() => {
    const HEALTH_PING_MS = 2 * 60 * 1000;
    const pingHealth = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      healthApi.ping().catch(() => {});
    };
    pingHealth();
    const timer = setInterval(pingHealth, HEALTH_PING_MS);
    return () => clearInterval(timer);
  }, []);

  // Strict client-side 24-hour expiration timer (never extends session)
  useEffect(() => {
    if (!session?.expiresAt) return;
    const expiryMs = new Date(session.expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) return;

    const checkExpiry = () => {
      if (Date.now() >= expiryMs) {
        clearAuthAndRedirect('Your 24-hour session has expired. Please sign in again.');
      }
    };
    checkExpiry();

    const remaining = Math.max(0, expiryMs - Date.now());
    const exactTimeout = setTimeout(checkExpiry, remaining);
    const periodic = setInterval(checkExpiry, 15000);
    return () => {
      clearTimeout(exactTimeout);
      clearInterval(periodic);
    };
  }, [session?.expiresAt, clearAuthAndRedirect]);

  // Pull latest workspace from PostgreSQL (flushes any pending edits first)
  const pullFromCloud = useCallback(
    async (silent = false) => {
      if (!session?.user?.email) return;
      const result = await syncControllerRef.current?.pull({ silent });
      if (!silent && result?.pulled) {
        showToast('Synced latest data from PostgreSQL!', 'success');
      }
    },
    [session?.user?.email, showToast]
  );

  // Event-driven SSE push sync (fallback polling ONLY runs if SSE disconnects)
  useEffect(() => {
    if (!session?.user?.email) {
      syncControllerRef.current?.clearSession();
      return;
    }

    let sseConnected = false;
    let wasDisconnected = false;
    let lastSyncAt = Date.now();
    const FOCUS_COOLDOWN_MS = 30000;
    const FALLBACK_POLL_MS = 30000;

    const triggerPullIfNeeded = (force = false) => {
      const nowMs = Date.now();
      if (!force && sseConnected && nowMs - lastSyncAt < FOCUS_COOLDOWN_MS) {
        return;
      }
      lastSyncAt = nowMs;
      pullFromCloud(true);
    };

    const source = workspaceApi.openSyncStream({
      onConnected: () => {
        sseConnected = true;
        if (wasDisconnected) {
          wasDisconnected = false;
          triggerPullIfNeeded(true);
        }
      },
      onUpdate: (payload) => {
        const remoteAt = payload?.updatedAt;
        const knownAt = syncControllerRef.current?.getState()?.lastRemoteUpdatedAt;
        if (remoteAt && knownAt && remoteAt === knownAt) {
          return;
        }
        triggerPullIfNeeded(true);
      },
      onError: () => {
        sseConnected = false;
        wasDisconnected = true;
      },
    });

    const onFocus = () => triggerPullIfNeeded(false);
    const onOnline = () => triggerPullIfNeeded(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') triggerPullIfNeeded(false);
    };
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (sseConnected && source && source.readyState === EventSource.OPEN) return;
      triggerPullIfNeeded(true);
    }, FALLBACK_POLL_MS);

    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (source) source.close();
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session?.user?.email, pullFromCloud]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setChangePwdError('');
    setChangePwdSuccess('');
    const { currentPassword, newPassword, confirmPassword } = changePwdForm;
    if (!currentPassword || !newPassword || !confirmPassword) {
      setChangePwdError('Please fill in all three password fields.');
      return;
    }
    if (newPassword.length < 6) {
      setChangePwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setChangePwdError('New passwords do not match.');
      return;
    }
    setChangePwdBusy(true);
    try {
      const json = await authApi.changePassword({ currentPassword, newPassword });
      if (json?.expiresAt) {
        setSession((prev) => (prev ? { ...prev, expiresAt: json.expiresAt } : prev));
      }
      setChangePwdSuccess('Password updated! Other devices were signed out for security.');
      setChangePwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password changed successfully!', 'success');
      setTimeout(() => {
        setChangePwdOpen(false);
        setChangePwdSuccess('');
      }, 1200);
    } catch (err) {
      setChangePwdError(err?.message || 'Could not change password.');
    } finally {
      setChangePwdBusy(false);
    }
  };

  const handleLogout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network error during logout
    }
    clearAuthAndRedirect('');
    showToast('Signed out securely.', 'info');
  }, [clearAuthAndRedirect, showToast]);

  const requestLogout = useCallback(() => {
    setConfirmState({
      title: 'Sign Out of LockIn?',
      message: 'All your habits, tasks, and challenges are synced in PostgreSQL. Are you sure you want to log out?',
      confirmLabel: 'Logout',
      onConfirm: () => {
        handleLogout();
      },
    });
  }, [handleLogout]);

  const selectChecklistDate = useCallback(
    (iso) => {
      if (!iso) return;
      const t = todayISO();
      if (isFutureDate(iso, t)) {
        showToast('Future dates are locked — you can log today or past dates.', 'warning');
        setSelectedDate(t);
        return;
      }
      setSelectedDate(iso);
    },
    [showToast]
  );

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (typeof window !== 'undefined' && window.scrollTo) {
      window.scrollTo(0, 0);
    }
  }, [activeTab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiOpen, aiThinking]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setHabitModalOpen(false);
        setTaskModalOpen(false);
        setChallengeModalOpen(false);
        setChangePwdOpen(false);
        setConfirmState(null);
        setQuickPinOpen(false);
        setAiOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const triggerNotification = useCallback(
    (title, body) => {
      playNotificationChime();
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body });
        } catch {
          // ignore native notification errors
        }
      }
      showToast(`🔔 ${title}: ${body}`, 'info');
    },
    [showToast]
  );

  // Live In-App Reminder Checker (runs every 30s while app is open)
  useEffect(() => {
    if (!session?.user?.email || !data.reminderSettings?.enabled) return;
    const interval = setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      const t = todayISO();
      const fired = data.reminderSettings?.lastFiredMap || {};

      const dailyKey = `daily_${t}_${hhmm}`;
      if (data.reminderSettings.dailyCheckInTime === hhmm && !fired[dailyKey]) {
        const done = getDayDoneCount(data, t);
        if (done < data.habits.length) {
          triggerNotification('LockIn Daily Check-In', `You have ${data.habits.length - done} habit(s) left today!`);
          setData((prev) => ({
            ...prev,
            reminderSettings: {
              ...prev.reminderSettings,
              lastFiredMap: { ...(prev.reminderSettings?.lastFiredMap || {}), [dailyKey]: true },
            },
          }));
        }
      }

      data.habits.forEach((h) => {
        if (h.reminderEnabled === false) return;
        const key = `h_${h.id}_${t}_${hhmm}`;
        if (h.reminderTime === hhmm && !isHabitCompleted(data, h.id, t) && !fired[key]) {
          triggerNotification(`Habit Reminder: ${h.icon} ${h.name}`, h.note || 'Time to complete this habit!');
          setData((prev) => ({
            ...prev,
            reminderSettings: {
              ...prev.reminderSettings,
              lastFiredMap: { ...(prev.reminderSettings?.lastFiredMap || {}), [key]: true },
            },
          }));
        }
      });

      (data.challenges || []).forEach((c) => {
        if (c.status === 'completed' || c.reminderEnabled === false) return;
        const key = `c_${c.id}_${t}_${hhmm}`;
        if (c.reminderTime === hhmm && !(c.completedDates || []).includes(t) && !fired[key]) {
          triggerNotification(`Challenge Reminder: ${c.icon} ${c.title}`, 'Keep your challenge streak alive today!');
          setData((prev) => ({
            ...prev,
            reminderSettings: {
              ...prev.reminderSettings,
              lastFiredMap: { ...(prev.reminderSettings?.lastFiredMap || {}), [key]: true },
            },
          }));
        }
      });

      (data.tasks || []).forEach((task) => {
        if (task.reminderEnabled === false) return;
        if (!isTaskScheduledOnDate(task, t) || isTaskCompletedOnDate(task, t)) return;
        const key = `t_${task.id}_${t}_${hhmm}`;
        if (task.reminderTime === hhmm && !fired[key]) {
          triggerNotification(`Task Reminder: ${task.icon || '📌'} ${task.title}`, task.note || 'Scheduled task reminder!');
          setData((prev) => ({
            ...prev,
            reminderSettings: {
              ...prev.reminderSettings,
              lastFiredMap: { ...(prev.reminderSettings?.lastFiredMap || {}), [key]: true },
            },
          }));
        }
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [session?.user?.email, data, triggerNotification]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported');
      showToast('Browser notifications are not supported here. In-app toast + chimes still work!', 'warning');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
      if (res === 'granted') {
        showToast('Browser notifications enabled!', 'success');
        triggerNotification('LockIn Reminders Active', 'You will receive alerts at your scheduled times.');
      } else {
        showToast('Permission denied — in-app toast & chimes remain active.', 'warning');
      }
    } catch {
      showToast('Could not request permission.', 'warning');
    }
  };

  // Voice Output
  const speakText = useCallback(
    (text) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}]/gu, ''));
        const voice = selectVoice(voicePref.gender);
        if (voice) utter.voice = voice;
        utter.rate = voicePref.gender === 'female' ? 1.02 : 0.96;
        utter.pitch = voicePref.gender === 'female' ? 1.08 : 0.92;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [voicePref.gender]
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  // Theme tokens (Studio Whiteboard Light vs Midnight Glass Board Dark)
  const ui = useMemo(
    () => ({
      shell: isDark ? 'wb-dark-dotgrid text-slate-100' : 'wb-light-dotgrid text-slate-900',
      sidebar: isDark
        ? 'bg-[#0b0e18]/90 border-white/[0.06] backdrop-blur-2xl'
        : 'bg-white/90 border-slate-200/80 backdrop-blur-2xl',
      card: isDark
        ? 'bg-[#0f1320]/88 border-white/[0.08] shadow-[0_12px_36px_-18px_rgba(0,0,0,0.85)] backdrop-blur-xl'
        : 'bg-white/95 border-slate-200/85 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.1)] backdrop-blur-xl',
      cardSoft: isDark ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-slate-100/80 border-slate-200/80',
      textMuted: isDark ? 'text-slate-400' : 'text-slate-500',
      input: isDark
        ? 'bg-[#090c14] border-white/10 text-slate-100 placeholder-slate-500 focus:border-indigo-400'
        : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500',
      border: isDark ? 'border-white/[0.07]' : 'border-slate-200/80',
      hoverRow: isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-slate-50/80',
      chartGrid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)',
      chartText: isDark ? '#94a3b8' : '#64748b',
      tooltipBg: isDark ? '#0f172a' : '#ffffff',
      tooltipBorder: isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
    }),
    [isDark]
  );

  // Dashboard Active Range Dates (clamped so future dates are never included)
  const activeDates = useMemo(() => {
    const t = todayISO();
    if (rangeMode === 'month') {
      const { start, end } = getMonthDateRange(selectedMonth, { capEndToToday: true, today: t });
      return listDatesBetween(start, end, { maxDate: t });
    }
    if (rangeMode === 'custom') {
      return listDatesBetween(clampToToday(customStart, t), clampToToday(customEnd, t), { maxDate: t });
    }
    return listDatesBetween(addDays(t, -(presetDays - 1)), t, { maxDate: t });
  }, [rangeMode, presetDays, selectedMonth, customStart, customEnd]);

  const activeRangeLabel = useMemo(() => {
    const t = todayISO();
    if (rangeMode === 'month') return formatMonthLabel(selectedMonth);
    if (rangeMode === 'custom') {
      const cs = clampToToday(customStart, t);
      const ce = clampToToday(customEnd, t);
      const s = cs <= ce ? cs : ce;
      const e = cs <= ce ? ce : cs;
      return `${formatShort(s)} – ${formatShort(e)}`;
    }
    return `Last ${presetDays} days`;
  }, [rangeMode, presetDays, selectedMonth, customStart, customEnd]);

  const saveCurrentAsDefault = () => {
    const t = todayISO();
    const nextPref = {
      mode: rangeMode,
      days: presetDays,
      month: selectedMonth > currentMonthISO() ? currentMonthISO() : selectedMonth,
      start: clampToToday(customStart, t),
      end: clampToToday(customEnd, t),
    };
    setSavedDashPref(nextPref);
    const nextUiPrefs = {
      ...latestUiPrefsRef.current,
      defaultDashPref: nextPref,
    };
    latestUiPrefsRef.current = nextUiPrefs;
    syncControllerRef.current?.markLocalChange(latestDataRef.current, nextUiPrefs);
    showToast(`Default dashboard view saved (${activeRangeLabel})`, 'success');
  };

  const resetToDefaultView = () => {
    setRangeMode(savedDashPref.mode || 'preset');
    setPresetDays(savedDashPref.days || 14);
    setSelectedMonth(savedDashPref.month || currentMonthISO());
    setCustomStart(savedDashPref.start || addDays(todayISO(), -13));
    setCustomEnd(clampToToday(savedDashPref.end || todayISO(), todayISO()));
    showToast('Restored your saved default view', 'info');
  };

  // Core Actions (enforcing: allow past date entries from createdDate..today, block future date entries)
  const toggleHabit = (habitId, iso) => {
    const t = todayISO();
    if (isFutureDate(iso, t)) {
      showToast('Future day entries are locked until that day arrives.', 'warning');
      return;
    }
    setData((prev) => {
      const habit = (prev.habits || []).find((h) => h.id === habitId);
      const current = Array.isArray(prev.logs[iso]) ? [...prev.logs[iso]] : [];
      const idx = current.indexOf(habitId);
      const adding = idx === -1;

      if (adding && habit) {
        const created = getHabitCreatedDate(habit, prev.logs, t);
        if (iso < created) {
          showToast(
            `"${habit.name}" was created on ${formatShort(created)}. Past entries apply from its created date onward.`,
            'warning'
          );
          return prev;
        }
      }

      if (adding) current.push(habitId);
      else current.splice(idx, 1);

      const nextLogs = { ...prev.logs, [iso]: current };
      const nextInProgress = { ...(prev.inProgressMap || {}) };
      if (adding && Array.isArray(nextInProgress[iso])) {
        nextInProgress[iso] = nextInProgress[iso].filter((uid) => uid !== `habit:${habitId}`);
      }

      const eligibleOnDay = (prev.habits || []).filter(
        (h) => getHabitCreatedDate(h, nextLogs, t) <= iso
      );
      const doneAfter = eligibleOnDay.filter((h) => current.includes(h.id)).length;
      if (adding && eligibleOnDay.length > 0 && doneAfter === eligibleOnDay.length) {
        showToast(
          `Perfect day (+${POINTS_CONFIG.PERFECT_DAY_BONUS} bonus pts)! 100% locked in for ${iso === t ? 'today' : formatShort(iso)} 🎉`,
          'success'
        );
      }
      return { ...prev, logs: nextLogs, inProgressMap: nextInProgress };
    });
  };

  const toggleHabitReminder = (habitId) => {
    setData((prev) => {
      let enabledNow = true;
      const habits = prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        enabledNow = h.reminderEnabled === false;
        return { ...h, reminderEnabled: enabledNow };
      });
      showToast(enabledNow ? 'In-app reminder enabled 🔔' : 'In-app reminder muted 🔕', 'info');
      return { ...prev, habits };
    });
  };

  const toggleChallengeReminder = (challengeId) => {
    setData((prev) => {
      let enabledNow = true;
      const challenges = (prev.challenges || []).map((c) => {
        if (c.id !== challengeId) return c;
        enabledNow = c.reminderEnabled === false;
        return { ...c, reminderEnabled: enabledNow };
      });
      showToast(enabledNow ? 'Challenge reminder enabled 🔔' : 'Challenge reminder muted 🔕', 'info');
      return { ...prev, challenges };
    });
  };

  const moveItemColumn = (entry, targetCol, iso) => {
    const t = todayISO();
    if (isFutureDate(iso, t)) {
      showToast('Future day entries are locked until that day arrives.', 'warning');
      return;
    }
    setData((prev) => {
      const uid = entry.uid;
      if (entry.kind === 'habit') {
        const habitObj = (prev.habits || []).find((h) => h.id === entry.id) || entry.raw;
        const created = getHabitCreatedDate(habitObj, prev.logs, t);
        if (iso < created) {
          showToast(`"${habitObj.name}" starts on ${formatShort(created)}.`, 'warning');
          return prev;
        }
      } else {
        const chObj = (prev.challenges || []).find((c) => c.id === entry.id) || entry.raw;
        const created = getChallengeCreatedDate(chObj, t);
        if (iso < created) {
          showToast(`"${chObj.title}" starts on ${formatShort(created)}.`, 'warning');
          return prev;
        }
      }

      const currentProgress = Array.isArray(prev.inProgressMap?.[iso]) ? [...prev.inProgressMap[iso]] : [];
      const filteredProgress = currentProgress.filter((x) => x !== uid);
      if (targetCol === 'in_progress') {
        filteredProgress.push(uid);
      }
      const nextInProgressMap = { ...(prev.inProgressMap || {}), [iso]: filteredProgress };

      if (entry.kind === 'habit') {
        const currentLog = Array.isArray(prev.logs?.[iso]) ? [...prev.logs[iso]] : [];
        const isCurrentlyDone = currentLog.includes(entry.id);
        let nextLog = currentLog;
        if (targetCol === 'done' && !isCurrentlyDone) {
          nextLog = [...currentLog, entry.id];
        } else if (targetCol !== 'done' && isCurrentlyDone) {
          nextLog = currentLog.filter((id) => id !== entry.id);
        }
        return {
          ...prev,
          inProgressMap: nextInProgressMap,
          logs: { ...(prev.logs || {}), [iso]: nextLog },
        };
      }

      const nextChallenges = (prev.challenges || []).map((c) => {
        if (c.id !== entry.id) return c;
        const dates = Array.isArray(c.completedDates) ? [...c.completedDates] : [];
        const isCurrentlyDone = dates.includes(iso);
        let nextDates = dates;
        if (targetCol === 'done' && !isCurrentlyDone) {
          nextDates = [...dates, iso];
        } else if (targetCol !== 'done' && isCurrentlyDone) {
          nextDates = dates.filter((d) => d !== iso);
        }
        const doneNow = nextDates.length >= Math.max(1, c.totalDays || 1);
        if (doneNow && c.status !== 'completed') {
          showToast(`🏆 Achievement unlocked (+${POINTS_CONFIG.TROPHY_BONUS} bonus pts): "${c.title}"!`, 'success');
        }
        return {
          ...c,
          completedDates: nextDates,
          status: doneNow ? 'completed' : 'active',
          completedAt: doneNow ? iso : null,
        };
      });

      return {
        ...prev,
        inProgressMap: nextInProgressMap,
        challenges: nextChallenges,
      };
    });
  };

  const markAllForDate = (iso) => {
    const t = todayISO();
    if (isFutureDate(iso, t)) {
      showToast('Future day entries are locked until that day arrives.', 'warning');
      return;
    }
    setData((prev) => {
      const eligibleIds = prev.habits
        .filter((h) => getHabitCreatedDate(h, prev.logs, t) <= iso)
        .map((h) => h.id);
      if (eligibleIds.length === 0) {
        showToast(`No tasks were active on ${formatShort(iso)} yet.`, 'warning');
        return prev;
      }
      const nextInProgress = { ...(prev.inProgressMap || {}) };
      if (Array.isArray(nextInProgress[iso])) {
        nextInProgress[iso] = nextInProgress[iso].filter(
          (uid) => !uid.startsWith('habit:') || !eligibleIds.includes(uid.slice(6))
        );
      }
      showToast(`All ${eligibleIds.length} active task(s) locked in!`, 'success');
      return {
        ...prev,
        logs: { ...prev.logs, [iso]: eligibleIds },
        inProgressMap: nextInProgress,
      };
    });
  };

  const eraseSingleDayData = (iso) => {
    const t = todayISO();
    if (isFutureDate(iso, t)) {
      showToast('Cannot edit future dates.', 'warning');
      return;
    }
    setData((prev) => {
      const nextLogs = { ...prev.logs };
      delete nextLogs[iso];
      const nextChallenges = (prev.challenges || []).map((c) => {
        const filteredDates = (c.completedDates || []).filter((d) => d !== iso);
        const stillDone = filteredDates.length >= c.totalDays;
        return {
          ...c,
          completedDates: filteredDates,
          status: stillDone ? 'completed' : 'active',
          completedAt: stillDone ? c.completedAt : null,
        };
      });
      return { ...prev, logs: nextLogs, challenges: nextChallenges };
    });
    showToast(`Erased data for ${formatShort(iso)}`, 'info');
  };

  const toggleChallengeCheckIn = (challengeId, iso = todayISO()) => {
    const t = todayISO();
    if (isFutureDate(iso, t)) {
      showToast('Future day entries are locked until that day arrives.', 'warning');
      return;
    }
    setData((prev) => {
      const challenges = (prev.challenges || []).map((c) => {
        if (c.id !== challengeId) return c;
        const created = getChallengeCreatedDate(c, t);
        const dates = Array.isArray(c.completedDates) ? [...c.completedDates] : [];
        const idx = dates.indexOf(iso);
        if (idx === -1 && iso < created) {
          showToast(`"${c.title}" was created on ${formatShort(created)}.`, 'warning');
          return c;
        }
        if (idx === -1) dates.push(iso);
        else dates.splice(idx, 1);
        const doneNow = dates.length >= c.totalDays;
        if (doneNow && c.status !== 'completed') {
          showToast(`🏆 Achievement unlocked (+${POINTS_CONFIG.TROPHY_BONUS} bonus pts): "${c.title}"!`, 'success');
        }
        return {
          ...c,
          completedDates: dates,
          status: doneNow ? 'completed' : 'active',
          completedAt: doneNow ? iso : null,
        };
      });
      return { ...prev, challenges };
    });
  };

  const addChallengeDirect = ({
    title,
    category = 'Health',
    icon = '🔥',
    durationCount = 7,
    durationUnit = 'day',
    reminderTime = '09:00',
    note = '',
    createdDate,
  }) => {
    const t = todayISO();
    const safeCreated = clampToToday(createdDate || t, t);
    const totalDays = unitToDays(durationCount, durationUnit);
    const newChallenge = {
      id: 'c_' + Date.now(),
      title: title.trim(),
      category,
      icon,
      durationCount: Math.max(1, Number(durationCount) || 1),
      durationUnit,
      totalDays,
      createdDate: safeCreated,
      startDate: safeCreated,
      completedDates: [],
      status: 'active',
      completedAt: null,
      reminderTime: reminderTime || '09:00',
      note: note.trim(),
    };
    setData((prev) => ({ ...prev, challenges: [newChallenge, ...(prev.challenges || [])] }));
    if (selectedDate < safeCreated || selectedDate > t) {
      setSelectedDate(safeCreated);
    }
    if (categoryFilter !== 'all' && categoryFilter !== category) {
      setCategoryFilter('all');
    }
    showToast(`Challenge created: ${newChallenge.title} (${totalDays}d)`, 'success');
    return newChallenge;
  };

  const handleSaveChallengeModal = (e) => {
    e.preventDefault();
    if (!challengeForm.title.trim()) return;
    addChallengeDirect(challengeForm);
    setChallengeModalOpen(false);
    setChallengeForm({
      title: '',
      category: 'Health',
      icon: '🔥',
      durationCount: 7,
      durationUnit: 'day',
      reminderTime: '09:00',
      note: '',
      createdDate: todayISO(),
    });
  };

  const requestDeleteChallenge = (challenge) => {
    setConfirmState({
      title: 'Delete Challenge',
      message: `Remove "${challenge.title}" permanently from PostgreSQL?`,
      onConfirm: () => {
        setData((prev) => {
          const nextInProgress = {};
          Object.keys(prev.inProgressMap || {}).forEach((k) => {
            nextInProgress[k] = (prev.inProgressMap[k] || []).filter((uid) => uid !== `challenge:${challenge.id}`);
          });
          return {
            ...prev,
            challenges: (prev.challenges || []).filter((c) => c.id !== challenge.id),
            inProgressMap: nextInProgress,
          };
        });
        showToast('Challenge deleted', 'info');
      },
    });
  };

  const openAddModal = () => {
    setEditingHabit(null);
    setFormState({
      name: '',
      category: 'Health',
      time: 'Morning',
      icon: '💧',
      color: '#6366f1',
      reminderTime: '08:00',
      note: '',
      createdDate: todayISO(),
    });
    setHabitModalOpen(true);
  };

  const openEditModal = (habit) => {
    const t = todayISO();
    setEditingHabit(habit);
    setFormState({
      name: habit.name,
      category: habit.category,
      time: habit.time,
      icon: habit.icon,
      color: habit.color,
      reminderTime: habit.reminderTime || '08:00',
      note: habit.note || '',
      createdDate: getHabitCreatedDate(habit, data.logs, t),
    });
    setHabitModalOpen(true);
  };

  const handleSaveHabit = (e) => {
    e.preventDefault();
    const trimmed = formState.name.trim();
    if (!trimmed) return;
    const t = todayISO();
    const safeCreated = clampToToday(formState.createdDate || t, t);
    if (editingHabit) {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === editingHabit.id
            ? {
                ...h,
                ...formState,
                name: trimmed,
                createdDate: safeCreated,
              }
            : h
        ),
      }));
      if (selectedDate < safeCreated || selectedDate > t) {
        setSelectedDate(safeCreated);
      }
      showToast('Habit updated', 'success');
    } else {
      setData((prev) => ({
        ...prev,
        habits: [
          ...prev.habits,
          { id: 'h_' + Date.now(), ...formState, name: trimmed, createdDate: safeCreated },
        ],
      }));
      if (selectedDate < safeCreated || selectedDate > t) {
        setSelectedDate(safeCreated);
      }
      if (categoryFilter !== 'all' && categoryFilter !== formState.category) {
        setCategoryFilter('all');
      }
      showToast('New habit created!', 'success');
    }
    setHabitModalOpen(false);
  };

  const openAddTaskModal = () => {
    const t = todayISO();
    const anchor = selectedDate <= t ? selectedDate : t;
    const d = fromISO(anchor);
    setEditingTask(null);
    setTaskForm({
      title: '',
      category: 'Work',
      icon: '💼',
      color: '#3b82f6',
      frequency: 'once',
      dueDate: anchor,
      startDate: anchor,
      endDate: addDays(anchor, 6),
      customDates: [anchor],
      weekDays: [d.getDay()],
      monthDay: d.getDate(),
      reminderTime: '10:00',
      note: '',
    });
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task) => {
    const t = todayISO();
    const baseStart = getTaskStartDate(task, t);
    const d = fromISO(baseStart);
    setEditingTask(task);
    setTaskForm({
      title: task.title || '',
      category: task.category || 'Work',
      icon: task.icon || '💼',
      color: task.color || '#3b82f6',
      frequency: task.frequency || 'once',
      dueDate: task.dueDate || t,
      startDate: task.startDate || t,
      endDate: task.endDate || task.startDate || t,
      customDates:
        Array.isArray(task.customDates) && task.customDates.length > 0
          ? [...task.customDates].sort()
          : [task.dueDate || baseStart],
      weekDays: Array.isArray(task.weekDays) && task.weekDays.length ? task.weekDays : [d.getDay()],
      monthDay: task.monthDay || d.getDate(),
      reminderTime: task.reminderTime || '10:00',
      note: task.note || '',
    });
    setTaskModalOpen(true);
  };

  const handleSaveTask = (e) => {
    e.preventDefault();
    const trimmed = taskForm.title.trim();
    if (!trimmed) return;
    const t = todayISO();
    const freq = taskForm.frequency || 'once';
    const dueDate = taskForm.dueDate || t;
    let startDate = freq === 'once' ? dueDate : (taskForm.startDate || t);
    let endDate = freq === 'range' ? (taskForm.endDate || startDate) : startDate;
    if (freq === 'range' && startDate > endDate) {
      const tmp = startDate;
      startDate = endDate;
      endDate = tmp;
    }
    const customDates =
      Array.isArray(taskForm.customDates) && taskForm.customDates.length > 0
        ? [...new Set(taskForm.customDates)].sort()
        : [dueDate];
    const d = fromISO(startDate);
    const weekDays =
      Array.isArray(taskForm.weekDays) && taskForm.weekDays.length
        ? taskForm.weekDays
        : [d.getDay()];
    const monthDay = Math.min(31, Math.max(1, Number(taskForm.monthDay) || d.getDate()));

    if (editingTask) {
      setData((prev) => ({
        ...prev,
        tasks: (prev.tasks || []).map((tk) =>
          tk.id === editingTask.id
            ? {
                ...tk,
                ...taskForm,
                title: trimmed,
                frequency: freq,
                dueDate,
                startDate,
                endDate,
                customDates,
                weekDays,
                monthDay,
              }
            : tk
        ),
      }));
      showToast('Task updated!', 'success');
    } else {
      const createdTask = {
        id: 't_' + Date.now(),
        ...taskForm,
        title: trimmed,
        frequency: freq,
        dueDate,
        startDate,
        endDate,
        customDates,
        weekDays,
        monthDay,
        completedDates: [],
        reminderEnabled: true,
        createdDate: t,
      };
      setData((prev) => ({
        ...prev,
        tasks: [createdTask, ...(prev.tasks || [])],
      }));
      if (freq === 'once' && dueDate <= t) {
        setSelectedDate(dueDate);
      } else if (freq === 'dates') {
        const pastOrToday = customDates.filter((x) => x <= t);
        if (pastOrToday.length > 0 && !customDates.includes(selectedDate)) {
          setSelectedDate(pastOrToday[pastOrToday.length - 1]);
        }
      } else if (freq === 'range' && !isTaskScheduledOnDate(createdTask, selectedDate)) {
        if (startDate <= t) {
          setSelectedDate(endDate <= t ? endDate : t);
        }
      } else if (startDate <= t && selectedDate < startDate) {
        setSelectedDate(startDate);
      }
      showToast('Task added!', 'success');
    }
    setTaskModalOpen(false);
  };

  const toggleTask = (taskId, iso) => {
    const t = todayISO();
    if (isFutureDate(iso, t)) {
      showToast('Future day task completions are locked until that day arrives.', 'warning');
      return;
    }
    setData((prev) => {
      const nextTasks = (prev.tasks || []).map((tk) => {
        if (tk.id !== taskId) return tk;
        const dates = Array.isArray(tk.completedDates) ? [...tk.completedDates] : [];
        const target = tk.frequency === 'once' && tk.dueDate ? tk.dueDate : iso;
        if (target > t) {
          showToast('Future day task completions are locked until that day arrives.', 'warning');
          return tk;
        }
        const idx = dates.indexOf(target);
        if (idx === -1) dates.push(target);
        else dates.splice(idx, 1);
        return { ...tk, completedDates: dates };
      });
      return { ...prev, tasks: nextTasks };
    });
  };

  const toggleTaskReminder = (taskId) => {
    setData((prev) => {
      let enabledNow = true;
      const tasks = (prev.tasks || []).map((tk) => {
        if (tk.id !== taskId) return tk;
        enabledNow = tk.reminderEnabled === false;
        return { ...tk, reminderEnabled: enabledNow };
      });
      showToast(enabledNow ? 'Task reminder enabled 🔔' : 'Task reminder muted 🔕', 'info');
      return { ...prev, tasks };
    });
  };

  const requestDeleteTask = (task) => {
    setConfirmState({
      title: 'Delete Task',
      message: `Remove task "${task.title}" permanently from PostgreSQL?`,
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          tasks: (prev.tasks || []).filter((tk) => tk.id !== task.id),
        }));
        showToast('Task deleted', 'info');
      },
    });
  };

  const requestDeleteHabit = (habit) => {
    setConfirmState({
      title: 'Delete Habit',
      message: `Remove "${habit.name}" and its check-in history from PostgreSQL across all devices?`,
      onConfirm: () => {
        setData((prev) => {
          const nextLogs = {};
          Object.keys(prev.logs || {}).forEach((k) => {
            nextLogs[k] = (prev.logs[k] || []).filter((id) => id !== habit.id);
          });
          const nextInProgress = {};
          Object.keys(prev.inProgressMap || {}).forEach((k) => {
            nextInProgress[k] = (prev.inProgressMap[k] || []).filter((uid) => uid !== `habit:${habit.id}`);
          });
          return {
            ...prev,
            habits: prev.habits.filter((h) => h.id !== habit.id),
            logs: nextLogs,
            inProgressMap: nextInProgress,
          };
        });
        showToast('Habit deleted', 'info');
      },
    });
  };

  const requestEraseAllData = () => {
    setConfirmState({
      title: 'Erase ALL Data',
      message: 'This permanently clears all habits, logs, challenges, and trophies from PostgreSQL across all devices. Export JSON first if you want a backup.',
      onConfirm: () => {
        setData(createEmptyData());
        showToast('All user data erased', 'info');
      },
    });
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lockin-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded', 'success');
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        if (!Array.isArray(parsed.habits) || !parsed.logs) throw new Error('Invalid format');
        setData(normalizeUserData(parsed));
        showToast('JSON backup restored and synced!', 'success');
      } catch {
        showToast('Invalid JSON backup file', 'warning');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopySyncCode = () => {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = encoded;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(encoded).catch(fallback);
    else fallback();
    setCopiedCode(true);
    showToast('Sync code copied!', 'success');
    setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleApplySyncCode = () => {
    try {
      const parsed = JSON.parse(decodeURIComponent(escape(atob(pasteCodeValue.trim()))));
      if (!Array.isArray(parsed.habits) || !parsed.logs) throw new Error('Invalid');
      setData(normalizeUserData(parsed));
      setPasteCodeOpen(false);
      setPasteCodeValue('');
      showToast('Snapshot restored and synced!', 'success');
    } catch {
      showToast('Invalid sync code', 'warning');
    }
  };

  const requestResetDemo = () => {
    setConfirmState({
      title: 'Restore Demo Data',
      message: 'Warning: Restoring demo data will permanently erase all your current habits, tasks, logs, challenges, and trophies and replace them with starter demo data.',
      confirmLabel: 'Erase & Restore Demo',
      onConfirm: () => {
        setData(createSampleData());
        showToast('Demo data restored', 'success');
      },
    });
  };

  // Derived Analytics (strictly bound to [createdDate .. today]; future dates excluded)
  const today = todayISO();
  const todayStats = useMemo(() => getDayStats(data, today, today), [data, today]);
  const todayDone = todayStats.done;
  const todayTotal = todayStats.scheduled;
  const todayPct = todayStats.rate ?? 0;
  const consistency30 = getAvgRate(data, 30, 0, today);
  const currentTier = getTier(consistency30);
  const nextTier = getNextTier(consistency30);
  const weeklyNow = getAvgRate(data, 7, 0, today);
  const weeklyPrev = getAvgRate(data, 7, 7, today);
  const weeklyDelta = weeklyNow - weeklyPrev;

  const rangeEfficiency = useMemo(
    () => getRangeEfficiency(data, activeDates, today),
    [data, activeDates, today]
  );
  const consistencyRange = rangeEfficiency.efficiencyPct;
  const totalCheckInsRange = rangeEfficiency.done;
  const totalScheduledRange = rangeEfficiency.scheduled;
  const activeRangeDaysCount = rangeEfficiency.activeDays;

  const pointsSummary = useMemo(
    () => calculatePointsSummary(data, activeDates, today),
    [data, activeDates, today]
  );

  const trendData = useMemo(
    () =>
      activeDates.map((iso) => {
        const s = getDayStats(data, iso, today);
        return {
          iso,
          label: formatShort(iso),
          rate: s.hasScheduled ? s.rate : null,
          done: s.done,
          scheduled: s.scheduled,
        };
      }),
    [data, activeDates, today]
  );

  const categoryData = useMemo(() => {
    const counts = {};
    CATEGORIES.forEach((c) => (counts[c] = 0));
    activeDates.forEach((iso) => {
      data.habits.forEach((h) => {
        if (
          getHabitCreatedDate(h, data.logs, today) <= iso &&
          isHabitCompleted(data, h.id, iso)
        ) {
          counts[h.category] = (counts[h.category] || 0) + 1;
        }
      });
    });
    return CATEGORIES.map((name) => ({ name, value: counts[name], color: CATEGORY_COLORS[name] }));
  }, [data, activeDates, today]);

  const activeChallenges = useMemo(
    () => (data.challenges || []).filter((c) => c.status !== 'completed'),
    [data.challenges]
  );
  const completedChallenges = useMemo(
    () => (data.challenges || []).filter((c) => c.status === 'completed'),
    [data.challenges]
  );
  const totalChallengesCount = (data.challenges || []).length;
  const challengeAvgPct = useMemo(() => {
    const all = data.challenges || [];
    if (all.length === 0) return 0;
    const sum = all.reduce((acc, c) => acc + getChallengeEfficiency(c, today).completionPct, 0);
    return Math.round(sum / all.length);
  }, [data.challenges, today]);

  const combinedProgressPct = useMemo(() => {
    if (totalChallengesCount === 0 && todayTotal === 0) return 0;
    if (totalChallengesCount === 0) return todayPct;
    if (todayTotal === 0) return challengeAvgPct;
    return Math.round((todayPct + challengeAvgPct) / 2);
  }, [todayPct, challengeAvgPct, totalChallengesCount, todayTotal]);

  const { topStreak, topStreakHabit, bestEver } = useMemo(() => {
    let ts = 0;
    let th = '—';
    let be = 0;
    data.habits.forEach((h) => {
      const s = getHabitStreak(data, h.id, today);
      const b = getHabitBestStreak(data, h.id, today);
      if (s > ts) {
        ts = s;
        th = h.name;
      }
      if (b > be) be = b;
    });
    return { topStreak: ts, topStreakHabit: th, bestEver: be };
  }, [data, today]);

  const heatmapDays = useMemo(() => {
    const list = [];
    for (let i = 83; i >= 0; i--) {
      const iso = addDays(today, -i);
      const s = getDayStats(data, iso, today);
      list.push({
        iso,
        rate: s.rate ?? 0,
        done: s.done,
        total: s.scheduled,
        hasScheduled: s.hasScheduled,
      });
    }
    return list;
  }, [data, today]);

  const tierProgressPct = useMemo(() => {
    if (!nextTier) return 100;
    const span = nextTier.min - currentTier.min;
    if (span <= 0) return 100;
    return Math.min(100, Math.max(0, Math.round(((consistency30 - currentTier.min) / span) * 100)));
  }, [consistency30, currentTier, nextTier]);

  // AI Assistant Handlers (Backend API-powered)
  const pushAIMessage = useCallback(
    (text, actions = null, actionBadge = null) => {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const botMsg = {
        id: 'a_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        role: 'assistant',
        text,
        time: nowTime,
        actions,
        actionBadge,
      };
      setMessages((prev) => [...prev, botMsg]);
      if (voicePref.autoSpeak) speakText(text.replace(/\*\*/g, ''));
    },
    [voicePref.autoSpeak, speakText]
  );

  const resetAIChat = useCallback(() => {
    stopSpeaking();
    aiInFlightRef.current = false;
    setAiThinking(false);
    setAiInput('');
    setMessages(createInitialAiMessages());
  }, [stopSpeaking]);

  const processAICommand = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || aiInFlightRef.current) return;

    const historySnapshot = messagesRef.current
      .filter((m) => m.id !== 'm_welcome')
      .slice(-10)
      .map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', text: String(m.text || '').slice(0, 950) }));

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { id: 'u_' + Date.now(), role: 'user', text, time: nowTime }]);

    aiInFlightRef.current = true;
    setAiThinking(true);

    try {
      const appContext = buildAiAppContext({
        messageText: text,
        history: historySnapshot,
        data: latestDataRef.current,
        todayISOVal: today,
        todayDone,
        todayTotal,
        todayPct,
        completedChallengesCount: completedChallenges.length,
        challengeAvgPct,
        combinedProgressPct,
        activeTab,
        totalPoints: pointsSummary.totalPoints,
        todayPoints: pointsSummary.todayPoints,
      });

      const res = await aiApi.chat({
        message: text,
        history: historySnapshot,
        appContext,
        localDate: today,
      });

      const execResult = executeAiAction({
        actionType: res?.actionType,
        actionPayload: res?.actionPayload,
        data: latestDataRef.current,
        setData,
        setTheme,
        setVoicePref,
        setActiveTab,
        setSelectedDate,
        todayISOVal: today,
        toggleHabit,
        markAllForDate,
        addChallengeDirect,
        toggleChallengeCheckIn,
        toggleTask,
        pullFromCloud,
        restoreDemoDataDirect: () => {
          setData(createSampleData());
          showToast('Demo data restored', 'success');
        },
        requestResetDemo,
        requestLogout,
        showToast,
      });

      const finalReply =
        execResult.overrideReply ||
        res?.reply ||
        'I can help you add habits, schedule tasks, create challenges, manage reminders, or review your progress.';
      const quickActions =
        Array.isArray(execResult.quickReplies) && execResult.quickReplies.length > 0
          ? execResult.quickReplies
          : Array.isArray(res?.quickReplies) && res.quickReplies.length > 0
          ? res.quickReplies
          : null;

      pushAIMessage(finalReply, quickActions, execResult.badge);
    } catch (err) {
      if (err?.status !== 401) {
        pushAIMessage(err?.message || 'Unable to reach LockIn AI right now. Please try again in a moment.');
      }
    } finally {
      aiInFlightRef.current = false;
      setAiThinking(false);
    }
  };

  useEffect(() => {
    processAIRef.current = processAICommand;
  });

  const handleAIActionClick = (action) => {
    if (!action || aiInFlightRef.current) return;
    if (action.prompt) {
      processAICommand(action.prompt);
      return;
    }
    if (action.value) {
      processAICommand(action.value);
    }
  };

  // Wake-word listener (pauses cleanly while listening manually OR speaking to prevent mic collisions/echo)
  useEffect(() => {
    if (!session?.user?.email || !voicePref.wakeEnabled || isListening || isSpeaking) {
      try {
        wakeRecRef.current?.stop();
      } catch {
        // ignore
      }
      wakeRecRef.current = null;
      return;
    }

    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      showToast('Wake-word listening requires Chrome, Edge, or Safari.', 'warning');
      return;
    }

    let cancelled = false;
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';

    rec.onend = () => {
      if (!cancelled && voicePref.wakeEnabled && !isListening && !isSpeaking) {
        try {
          setTimeout(() => {
            if (!cancelled) rec.start();
          }, 500);
        } catch {
          // ignore
        }
      }
    };
    rec.onresult = (event) => {
      const idx = event.results.length - 1;
      const transcript = (event.results[idx]?.[0]?.transcript || '').trim();
      const lower = transcript.toLowerCase();
      const phrase = (voicePref.wakePhrase || 'hey lockin').trim().toLowerCase();
      if (!phrase || !lower.includes(phrase)) return;

      const afterPhrase = lower.slice(lower.indexOf(phrase) + phrase.length).replace(/^[,.\s]+/, '').trim();
      setAiOpen(true);

      if (afterPhrase.length > 2) {
        processAIRef.current?.(afterPhrase);
      } else {
        const greet = "Yes, I'm listening! What would you like me to do?";
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setMessages((prev) => [...prev, { id: 'a_wake_' + Date.now(), role: 'assistant', text: greet, time: nowTime }]);
        speakText(greet);
      }
    };

    try {
      rec.start();
      wakeRecRef.current = rec;
    } catch {
      // ignore startup error
    }

    return () => {
      cancelled = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
      wakeRecRef.current = null;
    };
  }, [session?.user?.email, voicePref.wakeEnabled, voicePref.wakePhrase, isListening, isSpeaking, speakText, showToast]);

  const saveWakePhrase = () => {
    const cleaned = wakeDraft.trim().toLowerCase() || 'hey lockin';
    setWakeDraft(cleaned);
    setVoicePref((p) => ({ ...p, wakePhrase: cleaned }));
    showToast(`Wake command updated to "${cleaned}"`, 'success');
  };

  const handleSendAI = (e) => {
    e?.preventDefault();
    if (!aiInput.trim()) return;
    processAICommand(aiInput);
    setAiInput('');
  };

  const toggleVoiceListen = () => {
    const SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      const msg = 'Voice input requires Chrome, Edge, or Safari.';
      setMessages((prev) => [
        ...prev,
        { id: 'a_err_' + Date.now(), role: 'assistant', text: msg, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
      ]);
      showToast(msg, 'warning');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    try {
      wakeRecRef.current?.stop();
    } catch {
      // ignore
    }
    stopSpeaking();
    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (ev) => {
        setIsListening(false);
        const msg =
          ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed'
            ? 'Microphone permission was denied. Please allow mic access in your browser settings, or type your command below.'
            : ev?.error === 'no-speech'
            ? 'No speech detected. Tap the mic and speak clearly.'
            : 'Microphone unavailable right now. You can type your command below instead.';
        setMessages((prev) => [
          ...prev,
          { id: 'a_err_' + Date.now(), role: 'assistant', text: msg, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
        ]);
        showToast(msg, 'warning');
      };
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) processAICommand(transcript);
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      showToast('Could not start microphone. Type your command below instead.', 'warning');
    }
  };

  const pendingTasksTodayCount = useMemo(
    () =>
      (data.tasks || []).filter(
        (tk) => isTaskScheduledOnDate(tk, today) && !isTaskCompletedOnDate(tk, today)
      ).length,
    [data.tasks, today]
  );

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'checklist', label: 'Checklist', icon: CheckSquare },
    { id: 'tasks', label: 'Tasks', icon: ListTodo },
    { id: 'challenges', label: 'Challenges', icon: Flag },
    { id: 'reminders', label: 'Reminders', icon: Bell },
    { id: 'achievements', label: 'Trophies', icon: Trophy },
    { id: 'matrix', label: 'Habit Grid', icon: Grid3X3 },
    { id: 'habits', label: 'Data & Sync', icon: Settings2 },
  ];

  const matrixDates = useMemo(() => {
    const list = [];
    for (let i = matrixDays - 1; i >= 0; i--) list.push(addDays(today, -i));
    return list;
  }, [matrixDays, today]);

  const stripDates = useMemo(() => {
    const endCandidate = addDays(selectedDate, 3);
    const clampedEnd = endCandidate > today ? today : endCandidate;
    const start = addDays(clampedEnd, -6);
    const list = [];
    for (let i = 0; i < 7; i++) list.push(addDays(start, i));
    return list;
  }, [selectedDate, today]);

  const last7Dates = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) arr.push(addDays(today, -i));
    return arr;
  }, [today]);

  if (authChecking) {
    return (
      <MotionConfig reducedMotion="user">
        <div className={`min-h-dvh flex items-center justify-center p-4 ${ui.shell}`}>
          <div
            role="status"
            aria-label="Loading"
            className={`rounded-2xl border p-5 flex items-center justify-center shadow-xl ${ui.card}`}
          >
            <div className="w-7 h-7 rounded-full border-[3px] border-indigo-500 border-t-transparent animate-spin" />
          </div>
        </div>
      </MotionConfig>
    );
  }

  if (!session) {
    return (
      <MotionConfig reducedMotion="user">
        <AuthScreen
          ui={ui}
          isDark={isDark}
          theme={theme}
          setTheme={setTheme}
          initialError={sessionExpiredMessage}
          onAuthenticated={handleAuthenticatedSuccess}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={`min-h-dvh lg:h-[100dvh] lg:overflow-hidden relative overflow-x-clip flex flex-col transition-colors duration-300 ${ui.shell}`}>
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          {isDark ? (
            <>
              <div className="absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full blur-[120px] animate-float-slow bg-indigo-600/20" />
              <div className="absolute top-12 -right-32 w-[460px] h-[460px] rounded-full blur-[120px] animate-float-slow bg-fuchsia-600/15" />
              <div className="hidden sm:block absolute bottom-0 left-1/3 w-[520px] h-[420px] rounded-full blur-[130px] bg-emerald-600/12" />
            </>
          ) : (
            <>
              <div className="absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full blur-[120px] animate-float-slow bg-amber-200/35" />
              <div className="absolute top-10 -right-24 w-[420px] h-[420px] rounded-full blur-[120px] animate-float-slow bg-sky-200/35" />
              <div className="hidden sm:block absolute bottom-0 left-1/3 w-[480px] h-[380px] rounded-full blur-[130px] bg-violet-200/25" />
            </>
          )}
        </div>

        <div className="relative z-10 flex flex-1 min-h-0 lg:h-full lg:overflow-hidden">
          <Sidebar
            open={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            ui={ui}
            isDark={isDark}
            navItems={navItems}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            activeChallengesCount={activeChallenges.length}
            completedChallengesCount={completedChallenges.length}
            pendingTasksTodayCount={pendingTasksTodayCount}
            voicePref={voicePref}
            setAiOpen={setAiOpen}
            session={session}
            onOpenChangePassword={() => {
              setChangePwdError('');
              setChangePwdSuccess('');
              setChangePwdOpen(true);
            }}
            onLogout={requestLogout}
          />

          <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
            <MobileHeader
              ui={ui}
              isDark={isDark}
              theme={theme}
              setTheme={setTheme}
              today={today}
              activeTab={activeTab}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((v) => !v)}
              setAiOpen={setAiOpen}
              onOpenChangePassword={() => {
                setChangePwdError('');
                setChangePwdSuccess('');
                setChangePwdOpen(true);
              }}
              onLogout={requestLogout}
              onNewHabit={openAddModal}
              onNewTask={openAddTaskModal}
              onNewChallenge={() => setChallengeModalOpen(true)}
            />

            <main ref={mainScrollRef} className="flex-1 min-h-0 lg:overflow-y-auto overflow-x-clip app-scrollbar">
              <div className="max-w-6xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6 pb-32 lg:pb-12">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="space-y-6"
                  >
                    {activeTab === 'dashboard' && (
                      <DashboardView
                        ui={ui}
                        isDark={isDark}
                        data={data}
                        today={today}
                        rangeMode={rangeMode}
                        setRangeMode={setRangeMode}
                        presetDays={presetDays}
                        setPresetDays={setPresetDays}
                        selectedMonth={selectedMonth}
                        setSelectedMonth={setSelectedMonth}
                        customStart={customStart}
                        setCustomStart={setCustomStart}
                        customEnd={customEnd}
                        setCustomEnd={setCustomEnd}
                        activeDates={activeDates}
                        activeRangeLabel={activeRangeLabel}
                        saveCurrentAsDefault={saveCurrentAsDefault}
                        resetToDefaultView={resetToDefaultView}
                        todayDone={todayDone}
                        todayTotal={todayTotal}
                        todayPct={todayPct}
                        currentTier={currentTier}
                        consistency30={consistency30}
                        tierProgressPct={tierProgressPct}
                        consistencyRange={consistencyRange}
                        totalScheduledRange={totalScheduledRange}
                        activeRangeDaysCount={activeRangeDaysCount}
                        pointsSummary={pointsSummary}
                        topStreak={topStreak}
                        bestEver={bestEver}
                        topStreakHabit={topStreakHabit}
                        weeklyNow={weeklyNow}
                        weeklyDelta={weeklyDelta}
                        totalCheckInsRange={totalCheckInsRange}
                        syncStatus={syncStatus}
                        syncErrorMsg={syncErrorMsg}
                        pullFromCloud={pullFromCloud}
                        challengeAvgPct={challengeAvgPct}
                        completedChallenges={completedChallenges}
                        totalChallengesCount={totalChallengesCount}
                        activeChallengesCount={activeChallenges.length}
                        combinedProgressPct={combinedProgressPct}
                        trendData={trendData}
                        categoryData={categoryData}
                        last7Dates={last7Dates}
                        heatmapDays={heatmapDays}
                        toggleHabit={toggleHabit}
                        setActiveTab={setActiveTab}
                        setSelectedDate={selectChecklistDate}
                      />
                    )}

                    {activeTab === 'checklist' && (
                      <ChecklistView
                        ui={ui}
                        isDark={isDark}
                        data={data}
                        today={today}
                        selectedDate={selectedDate}
                        setSelectedDate={selectChecklistDate}
                        stripDates={stripDates}
                        categoryFilter={categoryFilter}
                        setCategoryFilter={setCategoryFilter}
                        toggleHabit={toggleHabit}
                        toggleChallengeCheckIn={toggleChallengeCheckIn}
                        onToggleHabitReminder={toggleHabitReminder}
                        onToggleChallengeReminder={toggleChallengeReminder}
                        onMoveItemColumn={moveItemColumn}
                        markAllForDate={markAllForDate}
                        eraseSingleDayData={eraseSingleDayData}
                        setConfirmState={setConfirmState}
                        openEditModal={openEditModal}
                        requestDeleteHabit={requestDeleteHabit}
                        requestDeleteChallenge={requestDeleteChallenge}
                        onOpenQuickPin={() => setQuickPinOpen(true)}
                      />
                    )}

                    {activeTab === 'tasks' && (
                      <TasksView
                        ui={ui}
                        isDark={isDark}
                        tasks={data.tasks || []}
                        today={today}
                        selectedDate={selectedDate}
                        setSelectedDate={selectChecklistDate}
                        onOpenNewTask={openAddTaskModal}
                        onOpenEditTask={openEditTaskModal}
                        onToggleTask={toggleTask}
                        onToggleTaskReminder={toggleTaskReminder}
                        onDeleteTask={requestDeleteTask}
                      />
                    )}

                    {activeTab === 'challenges' && (
                      <ChallengesView
                        ui={ui}
                        isDark={isDark}
                        today={today}
                        activeChallenges={activeChallenges}
                        setAiOpen={setAiOpen}
                        setChallengeModalOpen={setChallengeModalOpen}
                        requestDeleteChallenge={requestDeleteChallenge}
                        toggleChallengeCheckIn={toggleChallengeCheckIn}
                        onToggleChallengeReminder={toggleChallengeReminder}
                      />
                    )}

                    {activeTab === 'reminders' && (
                      <RemindersView
                        ui={ui}
                        data={data}
                        setData={setData}
                        activeChallenges={activeChallenges}
                        notifPerm={notifPerm}
                        requestNotificationPermission={requestNotificationPermission}
                        triggerNotification={triggerNotification}
                      />
                    )}

                    {activeTab === 'achievements' && (
                      <AchievementsView ui={ui} isDark={isDark} completedChallenges={completedChallenges} />
                    )}

                    {activeTab === 'matrix' && (
                      <MatrixView
                        ui={ui}
                        isDark={isDark}
                        data={data}
                        today={today}
                        matrixDays={matrixDays}
                        setMatrixDays={setMatrixDays}
                        matrixDates={matrixDates}
                        toggleHabit={toggleHabit}
                      />
                    )}

                    {activeTab === 'habits' && (
                      <DataSyncView
                        ui={ui}
                        isDark={isDark}
                        data={data}
                        today={today}
                        handleExportJSON={handleExportJSON}
                        fileInputRef={fileInputRef}
                        handleImportFile={handleImportFile}
                        handleCopySyncCode={handleCopySyncCode}
                        copiedCode={copiedCode}
                        pasteCodeOpen={pasteCodeOpen}
                        setPasteCodeOpen={setPasteCodeOpen}
                        pasteCodeValue={pasteCodeValue}
                        setPasteCodeValue={setPasteCodeValue}
                        handleApplySyncCode={handleApplySyncCode}
                        eraseDayDate={eraseDayDate}
                        setEraseDayDate={setEraseDayDate}
                        setConfirmState={setConfirmState}
                        eraseSingleDayData={eraseSingleDayData}
                        requestResetDemo={requestResetDemo}
                        requestEraseAllData={requestEraseAllData}
                        openEditModal={openEditModal}
                        requestDeleteHabit={requestDeleteHabit}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
          </div>
        </div>

        {/* Floating Quick-Pin '+' Button on Phones */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            if (activeTab === 'challenges') setChallengeModalOpen(true);
            else if (activeTab === 'tasks') openAddTaskModal();
            else setQuickPinOpen(true);
          }}
          aria-label="Pin new habit, task, or challenge"
          className="sm:hidden fixed right-4 bottom-24 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-[0_12px_28px_-6px_rgba(99,102,241,0.7)] flex items-center justify-center"
        >
          <Plus className="w-6 h-6" />
        </motion.button>

        <MobileDock isDark={isDark} ui={ui} navItems={navItems} activeTab={activeTab} setActiveTab={setActiveTab} />

        <QuickPinModal
          ui={ui}
          isDark={isDark}
          open={quickPinOpen}
          onClose={() => setQuickPinOpen(false)}
          onPickHabit={openAddModal}
          onPickTask={openAddTaskModal}
          onPickChallenge={() => setChallengeModalOpen(true)}
        />

        <AiAssistantModal
          ui={ui}
          isDark={isDark}
          aiOpen={aiOpen}
          setAiOpen={setAiOpen}
          isListening={isListening}
          isSpeaking={isSpeaking}
          isThinking={aiThinking}
          stopSpeaking={stopSpeaking}
          voicePref={voicePref}
          setVoicePref={setVoicePref}
          showWakeSettings={showWakeSettings}
          setShowWakeSettings={setShowWakeSettings}
          wakeDraft={wakeDraft}
          setWakeDraft={setWakeDraft}
          saveWakePhrase={saveWakePhrase}
          messages={messages}
          speakText={speakText}
          handleAIActionClick={handleAIActionClick}
          onResetChat={resetAIChat}
          chatEndRef={chatEndRef}
          processAICommand={processAICommand}
          aiInput={aiInput}
          setAiInput={setAiInput}
          handleSendAI={handleSendAI}
          toggleVoiceListen={toggleVoiceListen}
        />

        <ChangePasswordModal
          ui={ui}
          open={changePwdOpen}
          onClose={() => setChangePwdOpen(false)}
          form={changePwdForm}
          setForm={setChangePwdForm}
          error={changePwdError}
          success={changePwdSuccess}
          busy={changePwdBusy}
          onSubmit={handleChangePassword}
        />

        <ChallengeModal
          ui={ui}
          open={challengeModalOpen}
          onClose={() => setChallengeModalOpen(false)}
          today={today}
          challengeForm={challengeForm}
          setChallengeForm={setChallengeForm}
          onSubmit={handleSaveChallengeModal}
        />

        <HabitModal
          ui={ui}
          open={habitModalOpen}
          onClose={() => setHabitModalOpen(false)}
          today={today}
          editingHabit={editingHabit}
          formState={formState}
          setFormState={setFormState}
          onSubmit={handleSaveHabit}
        />

        <TaskModal
          ui={ui}
          isDark={isDark}
          open={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          today={today}
          editingTask={editingTask}
          taskForm={taskForm}
          setTaskForm={setTaskForm}
          onSubmit={handleSaveTask}
        />

        <ConfirmModal ui={ui} confirmState={confirmState} onClose={() => setConfirmState(null)} />

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              className="fixed bottom-24 lg:bottom-6 right-4 z-50 pointer-events-none"
            >
              <div
                className={`px-4 py-2.5 rounded-full shadow-2xl text-xs font-bold ${
                  toast.tone === 'success'
                    ? 'bg-emerald-500 text-white'
                    : toast.tone === 'warning'
                    ? 'bg-amber-500 text-white'
                    : isDark
                    ? 'bg-white text-slate-900'
                    : 'bg-slate-900 text-white'
                }`}
              >
                {toast.message}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
