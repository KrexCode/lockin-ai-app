import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkspacePayload,
  createWorkspaceSyncController,
} from '../src/utils/workspaceSync.js';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('buildWorkspacePayload normalizes uiPrefs safely', () => {
  const payload = buildWorkspacePayload(
    { habits: [{ id: 'h1', name: 'Read' }], logs: {} },
    {
      theme: 'dark',
      themeExplicit: true,
      voicePref: { gender: 'male', autoSpeak: false, wakePhrase: '  Hey LockIn  ' },
      defaultDashPref: { mode: 'preset', days: 7 },
    }
  );

  assert.equal(payload.habits.length, 1);
  assert.deepEqual(payload.uiPrefs, {
    theme: 'dark',
    themeExplicit: true,
    voicePref: { gender: 'male', autoSpeak: false, wakePhrase: 'hey lockin' },
    defaultDashPref: { mode: 'preset', days: 7 },
  });
});

test('markLocalChange immediately triggers saveWorkspace and serializes rapid CRUD edits', async () => {
  const saves = [];
  const firstDef = deferred();
  const secondDef = deferred();
  let callIndex = 0;

  const ctrl = createWorkspaceSyncController({
    saveWorkspace: async (payload) => {
      saves.push(payload);
      callIndex += 1;
      return callIndex === 1 ? firstDef.promise : secondDef.promise;
    },
    getWorkspace: async () => ({}),
  });

  ctrl.initSession({ data: { habits: [], logs: {} }, uiPrefs: { theme: 'light' }, updatedAt: 't0' });

  // Add item immediately triggers first save
  const p1 = ctrl.markLocalChange({ habits: [{ id: 'h1', name: 'Run' }], logs: {} }, { theme: 'light' });
  assert.equal(saves.length, 1);
  assert.equal(saves[0].habits.length, 1);

  // Rapid delete while first PUT is still in flight queues second serialized PUT
  const p2 = ctrl.markLocalChange({ habits: [], logs: {} }, { theme: 'light' });
  assert.equal(saves.length, 1);

  firstDef.resolve({ ok: true, savedAt: 't1' });
  await p1;
  secondDef.resolve({ ok: true, savedAt: 't2' });
  await p2;

  assert.equal(saves.length, 2);
  assert.equal(saves[1].habits.length, 0);
  assert.equal(ctrl.getState().hasPendingChanges, false);
});

test('in-flight background poll does not overwrite newer local CRUD change', async () => {
  const remoteDef = deferred();
  let remoteApplied = 0;
  const savedPayloads = [];

  const ctrl = createWorkspaceSyncController({
    saveWorkspace: async (payload) => {
      savedPayloads.push(payload);
      return { ok: true, savedAt: 't2' };
    },
    getWorkspace: async () => remoteDef.promise,
    onRemoteApply: () => {
      remoteApplied += 1;
    },
    now: () => 10_000,
  });

  ctrl.initSession({ data: { habits: [], logs: {} }, uiPrefs: { theme: 'light' }, updatedAt: 't0' });

  // Start background silent poll
  const pullPromise = ctrl.pull({ silent: true });

  // User adds a habit while poll GET is still in flight
  const savePromise = ctrl.markLocalChange(
    { habits: [{ id: 'h_new', name: 'Meditation' }], logs: {} },
    { theme: 'light' }
  );

  // Stale GET returns older server state while/after local CRUD happened
  remoteDef.resolve({ data: { habits: [], logs: {} }, updatedAt: 't1' });

  const pullResult = await pullPromise;
  await savePromise;

  assert.equal(pullResult.stale, true);
  assert.equal(remoteApplied, 0);
  assert.equal(savedPayloads.length, 1);
  assert.equal(savedPayloads[0].habits[0].name, 'Meditation');
});

test('failed save retains pending state and retries cleanly before next pull', async () => {
  let attempt = 0;
  let pulled = false;

  const ctrl = createWorkspaceSyncController({
    saveWorkspace: async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('Network offline');
      return { ok: true, savedAt: 't2' };
    },
    getWorkspace: async () => {
      pulled = true;
      return { data: { habits: [{ id: 'h1' }], logs: {} }, updatedAt: 't2' };
    },
  });

  ctrl.initSession({ data: { habits: [], logs: {} }, uiPrefs: { theme: 'light' }, updatedAt: 't0' });

  await ctrl.markLocalChange({ habits: [{ id: 'h1' }], logs: {} }, { theme: 'light' });
  assert.equal(ctrl.getState().hasPendingChanges, true);

  await ctrl.pull({ silent: false });
  assert.equal(attempt, 2);
  assert.equal(ctrl.getState().hasPendingChanges, false);
  assert.equal(pulled, true);
});

test('refreshAfterSave automatically re-fetches committed DB state after every CRUD transaction', async () => {
  const events = [];
  let appliedSnapshot = null;

  const ctrl = createWorkspaceSyncController({
    refreshAfterSave: true,
    saveWorkspace: async () => {
      events.push('PUT');
      return { ok: true, savedAt: 't2' };
    },
    getWorkspace: async () => {
      events.push('GET');
      return {
        data: { habits: [{ id: 'h_db', name: 'Synced From DB' }], logs: {} },
        updatedAt: 't2',
      };
    },
    onRemoteApply: (data, updatedAt) => {
      events.push(`APPLY:${updatedAt}`);
      appliedSnapshot = data;
    },
  });

  ctrl.initSession({ data: { habits: [], logs: {} }, uiPrefs: { theme: 'light' }, updatedAt: 't0' });
  const result = await ctrl.markLocalChange(
    { habits: [{ id: 'h_local', name: 'Local Draft' }], logs: {} },
    { theme: 'light' }
  );

  assert.equal(result.pushed, true);
  assert.equal(result.refreshed, true);
  assert.deepEqual(events, ['PUT', 'GET', 'APPLY:t2']);
  assert.equal(appliedSnapshot.habits[0].id, 'h_db');
});
