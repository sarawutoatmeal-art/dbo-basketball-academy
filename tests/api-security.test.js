const test = require('node:test');
const assert = require('node:assert/strict');

process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
delete process.env.DBO_AUTH_SECRET;

const DEFAULT_HASH = '038dc4768d30041f6588933d4760cee7ad0294f224ab8876571ffed2be865481';
const OAT_HASH = 'a'.repeat(64);

function seedState() {
  return {
    students: [
      { id: 1, name: 'A', phone: '0811111111', remaining: 5, _updatedAt: 1000 },
      { id: 2, name: 'B', phone: '0822222222', remaining: 8, _updatedAt: 1000 }
    ],
    dailyAttendance: { '2026-12-10': { 1: { status: 'attending', updatedBy: 'โค้ชโอ๊ต', updatedAt: 1000 }, 2: { status: 'leave' } } },
    parentRegistrations: [],
    pendingSlips: [{ id: 'slip-9', amount: 3990 }],
    slipHistory: [{ id: 'hist-1', amount: 3990 }],
    assistantCoaches: [{ id: 'asst_1', name: 'A1', phone: '0900000001' }],
    teachingRecords: [{ id: 'rec_1' }],
    staffPins: { coach_oat: { hash: OAT_HASH, updatedAt: 1000 }, asst_1: { hash: null, updatedAt: Date.now() } }
  };
}

// Stands in for Supabase and the push service; nothing here reaches the network
const db = {};
function resetDb() {
  Object.assign(db, { state: seedState(), subs: [], hits: {}, cronRows: [], down: false, saveFails: false, authHeaders: [] });
}
global.fetch = async (url, options = {}) => {
  const target = String(url);
  db.authHeaders.push(options.headers && options.headers.Authorization);
  const reply = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });
  if (db.down) throw new Error('database unreachable');
  if (target.includes('/rpc/dbo_hit_rate_limit')) {
    const { p_key, p_max } = JSON.parse(options.body);
    db.hits[p_key] = (db.hits[p_key] || 0) + 1;
    return reply(db.hits[p_key] <= p_max);
  }
  if (target.includes('/dbo_app_state')) {
    if (options.method === 'POST') {
      if (db.saveFails) return reply(null, false);
      db.state = JSON.parse(options.body)[0].state;
      return reply(null);
    }
    return reply(db.state ? [{ state: structuredClone(db.state) }] : []);
  }
  if (target.includes('/dbo_cron_logs')) return reply(db.cronRows);
  if (target.includes('/dbo_push_subscriptions')) {
    if (options.method === 'POST') db.subs = JSON.parse(options.body);
    return reply(db.subs);
  }
  return reply(null);
};

const sent = [];
const Module = require('node:module');
const realLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'web-push') return { setVapidDetails() {}, sendNotification: async sub => { sent.push(sub.endpoint); } };
  return realLoad.call(this, request, ...rest);
};

const sync = require('../api/sync.js');
const push = require('../api/push.js');

async function call(handler, { method = 'POST', query = {}, body, token } = {}) {
  const out = { status: 0, body: null };
  await handler({ method, query, body, headers: token ? { authorization: `Bearer ${token}` } : {} }, {
    setHeader() {},
    status(code) { out.status = code; return this; },
    json(value) { out.body = value; return value; },
    end() {}
  });
  return out;
}
const login = async (action, body) => (await call(sync, { query: { action }, body: { action, ...body } }));
const parentToken = async () => (await login('parent_login', { phone: '0811111111' })).body.token;
const headToken = async () => (await login('verify_pin', { staffId: 'coach_oat', pinHash: OAT_HASH })).body.token;

test.beforeEach(() => { resetDb(); sent.length = 0; });

test('A stranger reads nothing, even with a parent phone in the address', async () => {
  for (const query of [{}, { scope: 'parent', phone: '0811111111' }]) {
    const res = await call(sync, { method: 'GET', query });
    assert.equal(res.body.data, null);
    assert.equal(JSON.stringify(res.body).includes('0811111111'), false);
  }
});

test('A token signed with any other key is worthless', async () => {
  const crypto = require('node:crypto');
  const payload = Buffer.from(JSON.stringify({ role: 'staff', staffId: 'coach_oat', iat: Date.now(), exp: Date.now() + 1e6 })).toString('base64url');
  const forged = `${payload}.${crypto.createHmac('sha256', 'some-other-key').update(payload).digest('base64url')}`;
  assert.equal((await call(sync, { method: 'GET', token: forged })).body.data, null);
});

test('A stranger cannot change student data', async () => {
  const res = await call(sync, { body: { data: { students: [{ id: 1, name: 'X', remaining: 999, _updatedAt: Date.now() }] } } });
  assert.equal(res.status, 401);
  assert.equal(db.state.students[0].remaining, 5);
});

test('A new applicant can apply, and only that', async () => {
  const res = await call(sync, { body: { data: {
    students: [{ id: 1, remaining: 999, _updatedAt: Date.now() }],
    parentRegistrations: [{ id: 'reg-1', phone: '0833333333', studentName: '<img src=x onerror=alert(1)>', status: 'approved' }],
    pendingSlips: [{ id: 'new-app-1', studentName: 'ใหม่', phone: '0833333333', amount: 3990, slipImage: 'javascript:alert(1)' }]
  } } });
  assert.equal(res.status, 200);
  assert.equal(res.body.data, null);
  assert.equal(db.state.students[0].remaining, 5);
  assert.equal(db.state.parentRegistrations[0].status, 'pending');
  assert.equal(/[<>]/.test(db.state.parentRegistrations[0].studentName), false);
  const slip = db.state.pendingSlips.find(s => s.id === 'new-app-1');
  assert.equal(slip.slipImage.startsWith('javascript'), false);
  assert.equal((await login('parent_login', { phone: '0833333333' })).body.pending, true);
});

test('A parent sees and changes only their own child', async () => {
  const token = await parentToken();
  const view = (await call(sync, { method: 'GET', token })).body.data;
  assert.deepEqual(view.students.map(s => s.id), [1]);
  assert.equal(view.dailyAttendance['2026-12-10']['2'], undefined);
  assert.deepEqual(view.slipHistory, []);

  await call(sync, { token, body: { data: {
    students: [{ id: 1, remaining: 999, fullName: 'ชื่อจริง', _lastCoachActionAt: Date.now() }, { id: 2, fullName: 'แก้ลูกคนอื่น' }],
    dailyAttendance: {
      '2026-12-10': { 1: { status: 'leave', updatedAt: Date.now() } },
      '2026-12-26': { 1: { status: 'leave', leaveReason: 'ป่วย', updatedAt: Date.now() }, 2: { status: 'leave', updatedAt: Date.now() } }
    },
    calendarDayOverrides: { '2026-12-26': { status: 'canceled', updatedAt: Date.now() } },
    deletedStudentIds: { 2: Date.now() }
  } } });
  const [a, b] = db.state.students;
  assert.equal(a.fullName, 'ชื่อจริง');
  assert.equal(a.remaining, 5);
  assert.equal(b.fullName, undefined);
  assert.equal(db.state.dailyAttendance['2026-12-10']['1'].status, 'attending', 'coach record stays');
  assert.equal(db.state.dailyAttendance['2026-12-26']['1'].status, 'leave');
  assert.equal(db.state.dailyAttendance['2026-12-26']['2'], undefined);
  assert.equal((db.state.calendarDayOverrides || {})['2026-12-26'], undefined);
});

test('Logout all devices kills older parent tokens', async () => {
  const token = await parentToken();
  assert.equal((await call(sync, { token, query: { action: 'logout_all' }, body: {} })).status, 200);
  assert.equal((await call(sync, { method: 'GET', token })).body.authenticatedRole, 'guest');
});

test('PIN login: wrong, unset, unknown and guessed PINs fail; nobody claims a higher role', async () => {
  assert.equal((await login('verify_pin', { staffId: 'coach_oat', pinHash: 'b'.repeat(64) })).status, 401);
  assert.equal((await login('verify_pin', { staffId: 'admin_aom', pinHash: DEFAULT_HASH })).status, 403);
  assert.equal((await login('verify_pin', { staffId: 'nobody', pinHash: DEFAULT_HASH })).status, 401);

  // A fresh reset by a head coach allows 0000, and the server decides the role
  const asst = await login('verify_pin', { staffId: 'asst_1', pinHash: DEFAULT_HASH, isAssistant: false });
  assert.equal(asst.body.role, 'assistant');
  db.state.staffPins.asst_1.updatedAt = Date.now() - 25 * 3600 * 1000;
  assert.equal((await login('verify_pin', { staffId: 'asst_1', pinHash: DEFAULT_HASH })).status, 403);

  let last;
  for (let i = 0; i < 6; i++) last = await login('verify_pin', { staffId: 'coach_oat', pinHash: OAT_HASH });
  assert.equal(last.status, 429);
});

test('A head coach saves everything and never receives PIN hashes', async () => {
  const token = await headToken();
  const res = await call(sync, { token, body: { data: { students: [{ id: 1, name: 'A', phone: '', remaining: 4, _lastCoachActionAt: Date.now(), _updatedAt: Date.now() }] } } });
  assert.equal(res.status, 200);
  assert.equal(db.state.students[0].remaining, 4);
  assert.equal(db.state.students[0].phone, '0811111111', 'a blank phone never erases a saved one');
  assert.equal(JSON.stringify(res.body).includes(OAT_HASH), false);
  assert.deepEqual(res.body.data.staffPinConfiguredIds, ['coach_oat']);
  assert.ok(db.authHeaders.every(h => h === 'Bearer test-service-key'));
});

test('An assistant cannot change money or another PIN', async () => {
  const token = (await login('verify_pin', { staffId: 'asst_1', pinHash: DEFAULT_HASH })).body.token;
  await call(sync, { token, body: { data: {
    staffPins: { coach_oat: { hash: 'c'.repeat(64), updatedAt: Date.now() }, asst_1: { hash: 'd'.repeat(64), updatedAt: Date.now() } },
    processedSlipIds: { 'slip-9': Date.now() },
    slipHistory: [{ id: 'hist-1', amount: 1, updatedAt: Date.now() }]
  } } });
  assert.equal(db.state.staffPins.coach_oat.hash, OAT_HASH);
  assert.equal(db.state.staffPins.asst_1.hash, 'd'.repeat(64));
  assert.equal(db.state.pendingSlips.length, 1);
  assert.equal(db.state.slipHistory[0].amount, 3990);
});

test('A database outage never overwrites or fakes a save', async () => {
  const token = await headToken();
  const before = JSON.stringify(db.state);
  db.down = true;
  assert.equal((await call(sync, { token, body: { data: { students: [] } } })).status, 503);
  db.down = false;
  db.saveFails = true;
  assert.equal((await call(sync, { token, body: { data: { students: [] } } })).status, 503);
  assert.equal(JSON.stringify(db.state), before);
});

test('Push: strangers send, list and subscribe to nothing; parents reach only coaches', async () => {
  db.subs = [
    { endpoint: 'https://push.example/coach', keys: {}, role: 'coach' },
    { endpoint: 'https://push.example/b', keys: {}, role: 'parent', student_id: 2, student_name: 'B' }
  ];
  assert.equal((await call(push, { body: { action: 'send', title: 'x' } })).status, 401);
  assert.equal((await call(push, { method: 'GET', query: { action: 'status' } })).status, 401);
  assert.equal((await call(push, { body: { action: 'subscribe', subscription: { endpoint: 'https://push.example/x', keys: {} } } })).status, 401);
  assert.equal((await call(push, { method: 'GET', query: { action: 'cron_reminder_30m' } })).status, 401);
  assert.deepEqual(sent, []);

  const token = await parentToken();
  await call(push, { token, body: { action: 'send', targetStudentId: 2, title: 'x' } });
  assert.deepEqual(sent, []);
  await call(push, { token, body: { action: 'send', targetRole: 'coach', title: 'x' } });
  assert.deepEqual(sent, ['https://push.example/coach']);

  await call(push, { token, body: { action: 'subscribe', role: 'coach', studentId: 2, subscription: { endpoint: 'https://push.example/me', keys: {} } } });
  const mine = db.subs.find(s => s.endpoint === 'https://push.example/me');
  assert.equal(mine.role, 'parent');
  assert.equal(mine.student_id, 1);
});

test('The timed reminder runs once per database trigger', async () => {
  db.cronRows = [{ id: 1 }];
  const run = () => call(push, { method: 'GET', query: { action: 'cron_reminder_30m' } });
  assert.equal((await run()).status, 200);
  assert.equal((await run()).status, 401);
});

test('A new coach device without family names never erases the saved ones', () => {
  const saved = { id: 1, name: 'A', phone: '0811111111', fullName: 'Full A', parentName: 'Parent A', parentRelation: 'แม่', remaining: 5 };
  const fresh = { id: 1, name: 'A', phone: '', parentName: '', parentRelation: '', remaining: 4, _lastCoachActionAt: Date.now(), _updatedAt: Date.now() };
  const [merged] = sync.mergeStates({ students: [saved] }, { students: [fresh] }).students;
  assert.equal(merged.remaining, 4);
  for (const field of ['phone', 'fullName', 'parentName', 'parentRelation']) assert.equal(merged[field], saved[field]);
});
