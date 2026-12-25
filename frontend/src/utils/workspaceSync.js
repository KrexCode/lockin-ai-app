/**
 * Serialized real-time workspace sync controller.
 * Ensures every local CRUD mutation immediately pushes to the backend without
 * debounce loss, while preventing in-flight background polls from overwriting
 * newer local edits.
 */

export function buildWorkspacePayload(data, uiPrefs) {
  const safeUi = uiPrefs || {};
  const vp = safeUi.voicePref || {};
  return {
    ...data,
    uiPrefs: {
      theme: safeUi.theme === 'dark' ? 'dark' : 'light',
      themeExplicit: safeUi.themeExplicit === true,
      voicePref: {
        gender: vp.gender === 'male' ? 'male' : 'female',
        autoSpeak: vp.autoSpeak !== false,
        wakePhrase:
          typeof vp.wakePhrase === 'string' && vp.wakePhrase.trim()
            ? vp.wakePhrase.trim().toLowerCase()
            : 'hey lockin',
      },
      defaultDashPref: safeUi.defaultDashPref,
    },
  };
}

export function createWorkspaceSyncController({
  saveWorkspace,
  getWorkspace,
  onStatusChange,
  onRemoteApply,
  onSaveError,
  refreshAfterSave = false,
  now = () => Date.now(),
  pollCooldownMs = 1500,
}) {
  let sessionActive = false;
  let localRevision = 0;
  let savedRevision = 0;
  let lastLocalEditAt = 0;
  let lastRemoteUpdatedAt = null;
  let saveInFlight = false;
  let saveQueued = false;
  let inFlightPromise = null;
  let latestData = null;
  let latestUiPrefs = null;
  let lastErrorToastAt = 0;

  function initSession({ data, uiPrefs, updatedAt = null }) {
    sessionActive = true;
    localRevision = 0;
    savedRevision = 0;
    saveQueued = false;
    lastLocalEditAt = 0;
    lastRemoteUpdatedAt = updatedAt || null;
    latestData = data;
    latestUiPrefs = uiPrefs;
  }

  function clearSession() {
    sessionActive = false;
    localRevision = 0;
    savedRevision = 0;
    saveQueued = false;
    saveInFlight = false;
    inFlightPromise = null;
    lastLocalEditAt = 0;
    lastRemoteUpdatedAt = null;
  }

  function setSnapshots({ data, uiPrefs, updatedAt }) {
    if (data !== undefined) latestData = data;
    if (uiPrefs !== undefined) latestUiPrefs = uiPrefs;
    if (updatedAt) lastRemoteUpdatedAt = updatedAt;
  }

  async function flush() {
    if (!sessionActive || localRevision <= savedRevision) {
      return { pushed: false };
    }
    if (saveInFlight && inFlightPromise) {
      saveQueued = true;
      return inFlightPromise;
    }

    saveInFlight = true;
    inFlightPromise = (async () => {
      try {
        while (sessionActive && localRevision > savedRevision) {
          const targetRevision = localRevision;
          const payload = buildWorkspacePayload(latestData, latestUiPrefs);
          onStatusChange?.('syncing', '');
          const res = await saveWorkspace(payload);
          if (!sessionActive) return { pushed: false };
          if (res?.savedAt) {
            lastRemoteUpdatedAt = res.savedAt;
          }
          savedRevision = targetRevision;
          saveQueued = false;
        }

        if (refreshAfterSave && sessionActive && localRevision === savedRevision) {
          const revAtRefresh = localRevision;
          try {
            const json = await getWorkspace();
            if (
              sessionActive &&
              localRevision === revAtRefresh &&
              localRevision === savedRevision &&
              json?.data &&
              typeof json.data === 'object'
            ) {
              lastRemoteUpdatedAt = json.updatedAt || lastRemoteUpdatedAt;
              onRemoteApply?.(json.data, json.updatedAt);
            }
          } catch (refreshErr) {
            if (refreshErr?.status === 401) {
              return { pushed: false, unauthorized: true };
            }
          }
        }

        if (sessionActive) {
          onStatusChange?.('synced', '');
        }
        return { pushed: true, savedRevision, refreshed: refreshAfterSave };
      } catch (err) {
        if (err?.status === 401) {
          return { pushed: false, unauthorized: true };
        }
        if (sessionActive) {
          onStatusChange?.('error', 'Could not save to PostgreSQL. Retrying automatically.');
          const ts = now();
          if (ts - lastErrorToastAt > 4000) {
            lastErrorToastAt = ts;
            onErrorToastSafe(err);
          }
        }
        return { pushed: false, error: err };
      } finally {
        saveInFlight = false;
        inFlightPromise = null;
        if (saveQueued && sessionActive && localRevision > savedRevision) {
          saveQueued = false;
          flush();
        }
      }
    })();

    return inFlightPromise;
  }

  function onErrorToastSafe(err) {
    try {
      onSaveError?.(err);
    } catch {
      // ignore notification errors
    }
  }

  function markLocalChange(nextData, nextUiPrefs) {
    latestData = nextData;
    latestUiPrefs = nextUiPrefs;
    if (!sessionActive) {
      return Promise.resolve({ pushed: false, inactive: true });
    }
    localRevision += 1;
    lastLocalEditAt = now();
    return flush();
  }

  async function pull({ silent = false } = {}) {
    if (!sessionActive) return { pulled: false, inactive: true };

    if (localRevision > savedRevision) {
      const flushResult = await flush();
      if (flushResult?.unauthorized || localRevision > savedRevision) {
        return { pulled: false, flushed: false };
      }
    }

    if (silent && (saveInFlight || localRevision > savedRevision || now() - lastLocalEditAt < pollCooldownMs)) {
      return { pulled: false, skipped: true };
    }

    const revAtStart = localRevision;
    try {
      if (!silent) {
        onStatusChange?.('syncing', '');
      }
      const json = await getWorkspace();
      if (!sessionActive) return { pulled: false, inactive: true };

      // Ignore stale GET responses if a local edit happened while GET was in flight
      if (saveInFlight || localRevision !== revAtStart || localRevision > savedRevision) {
        return { pulled: false, stale: true };
      }

      if (silent && json?.updatedAt && lastRemoteUpdatedAt === json.updatedAt) {
        onStatusChange?.('synced', '');
        return { pulled: false, unchanged: true };
      }

      if (json?.data && typeof json.data === 'object') {
        lastRemoteUpdatedAt = json.updatedAt || lastRemoteUpdatedAt;
        onRemoteApply?.(json.data, json.updatedAt);
      }

      onStatusChange?.('synced', '');
      return { pulled: true };
    } catch (err) {
      if (err?.status === 401) {
        return { pulled: false, unauthorized: true };
      }
      if (sessionActive) {
        onStatusChange?.('error', 'Database connection lost. Changes will retry automatically.');
      }
      return { pulled: false, error: err };
    }
  }

  function getState() {
    return {
      sessionActive,
      localRevision,
      savedRevision,
      saveInFlight,
      hasPendingChanges: localRevision > savedRevision,
      lastRemoteUpdatedAt,
    };
  }

  return {
    initSession,
    clearSession,
    setSnapshots,
    markLocalChange,
    flush,
    pull,
    getState,
  };
}
