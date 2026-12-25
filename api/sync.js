const crypto = require('crypto');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://igbgetsqqshzhhwnjfgm.supabase.co';
// Server-only key, with no fallback on purpose.
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const AUTH_SECRET = process.env.DBO_AUTH_SECRET || SERVICE_KEY;
const DEFAULT_STAFF_PIN_HASH = '038dc4768d30041f6588933d4760cee7ad0294f224ab8876571ffed2be865481';
// Same people as AUTHORIZED_STAFF in js/config/constants.js
const HEAD_STAFF_IDS = ['coach_oat', 'coach_oak', 'admin_iris', 'admin_aom'];
const SERVER_UA = 'DBO-Academy-Server/2.1';
const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 7 * DAY_MS;

class HttpError extends Error {
  constructor(status, message, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function supabaseHeaders(extra = {}) {
  if (!SERVICE_KEY) throw new HttpError(503, 'Server is missing SUPABASE_SERVICE_ROLE_KEY');
  return { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}`, 'User-Agent': SERVER_UA, ...extra };
}

function signSessionToken(payload) {
  if (!AUTH_SECRET) throw new HttpError(503, 'Server is missing its session secret');
  const fullPayload = {
    ...payload,
    iat: Date.now(),
    exp: payload.exp || (Date.now() + SESSION_TTL_MS)
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(authHeaderOrToken) {
  if (!AUTH_SECRET || !authHeaderOrToken || typeof authHeaderOrToken !== 'string') return null;
  const token = authHeaderOrToken.startsWith('Bearer ')
    ? authHeaderOrToken.slice(7).trim()
    : authHeaderOrToken.trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(encoded).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.exp && Date.now() > Number(parsed.exp)) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function mergeQuotaLogs(curLogs = [], incLogs = []) {
  const combined = [...(Array.isArray(curLogs) ? curLogs : []), ...(Array.isArray(incLogs) ? incLogs : [])];
  if (combined.length === 0) return [];
  const seen = new Set();
  const deduped = [];
  combined
    .filter(Boolean)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .forEach(item => {
      const key = `${item.ts || 0}|${item.course || ''}|${item.delta || 0}|${item.after ?? ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    });
  return deduped.slice(0, 20);
}

const digits = value => String(value || '').replace(/[^\d]/g, '');

function getFamilyStudents(state, phone) {
  const cleanPhone = digits(phone);
  if (!cleanPhone) return [];
  const all = (state.students || []).filter(Boolean);
  const own = all.filter(s => digits(s.phone) === cleanPhone);
  const groups = new Set(own.map(s => s.siblingGroupId).filter(Boolean));
  return all.filter(s => own.includes(s) || (s.siblingGroupId && groups.has(s.siblingGroupId)));
}

// A signed token still has to match today's data: removed assistants and revoked parents lose access
function checkViewer(state, auth) {
  if (!auth || !state) return null;
  if (auth.role === 'staff') return HEAD_STAFF_IDS.includes(auth.staffId) ? auth : null;
  if (auth.role === 'assistant') {
    return (state.assistantCoaches || []).some(a => a && a.id === auth.staffId) ? auth : null;
  }
  if (auth.role === 'parent') {
    const family = getFamilyStudents(state, auth.phone);
    return family.length > 0 && !family.some(s => (s.sessionRevokedAt || 0) >= auth.iat) ? auth : null;
  }
  return null;
}

function sanitizeStateForViewer(state, auth = null) {
  if (!state || typeof state !== 'object' || !auth) return null;
  const pinInfo = {
    staffPins: {},
    staffPinConfiguredIds: Object.keys(state.staffPins || {}).filter(k => state.staffPins[k] && state.staffPins[k].hash)
  };
  if (auth.role === 'staff') return { ...state, ...pinInfo, pushSubscriptions: [] };
  if (auth.role === 'assistant') {
    return { ...state, ...pinInfo, pushSubscriptions: [], pendingSlips: [], slipHistory: [] };
  }
  if (auth.role !== 'parent') return null;

  const familyStudents = getFamilyStudents(state, auth.phone);
  const familyIds = new Set(familyStudents.map(s => String(s.id)));
  const scopedAttendance = {};
  for (const [dk, dayObj] of Object.entries(state.dailyAttendance || {})) {
    if (!dayObj || typeof dayObj !== 'object') continue;
    const own = Object.entries(dayObj).filter(([sid]) => familyIds.has(String(sid)));
    if (own.length > 0) scopedAttendance[dk] = Object.fromEntries(own);
  }
  return {
    updatedAt: state.updatedAt || 0,
    lastSubmittedAt: state.lastSubmittedAt || 0,
    lastSubmittedBy: state.lastSubmittedBy || '',
    students: familyStudents,
    dailyAttendance: scopedAttendance,
    weeklySchedule: state.weeklySchedule || null,
    calendarDayOverrides: state.calendarDayOverrides || {},
    teachingRecords: [],
    pendingSlips: [],
    slipHistory: [],
    parentRegistrations: [],
    assistantCoaches: [],
    staffPins: {}
  };
}

// Text from parents and applicants is shown on coach screens, so it can never carry markup
function cleanText(value, max = 200) {
  return String(value ?? '').replace(/[<>"'`\\]/g, '').slice(0, max);
}

function cleanSlipImage(value) {
  const src = String(value || '');
  if (src.length < 3000000 && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) return src;
  if (src.startsWith(`${SUPABASE_URL}/storage/v1/object/public/dbo-slips/`) && !/[<>"'`\s]/.test(src)) return src;
  return 'assets/images/kbank-qr.jpg';
}

const isPlainId = id => typeof id === 'string' && /^[\w-]{1,60}$/.test(id);

function newSlips(existing, incoming, idPattern, forcedPhone = '') {
  const known = new Set((existing.pendingSlips || []).concat(existing.slipHistory || []).map(s => s && s.id));
  return (Array.isArray(incoming.pendingSlips) ? incoming.pendingSlips : [])
    .filter(s => s && isPlainId(s.id) && idPattern.test(s.id) && !known.has(s.id) && !(existing.processedSlipIds || {})[s.id])
    .slice(0, 3)
    .map(s => ({
      id: s.id,
      ...(s.refCode ? { refCode: cleanText(s.refCode, 40) } : {}),
      studentName: cleanText(s.studentName, 80),
      fullName: cleanText(s.fullName, 120),
      parentName: cleanText(s.parentName, 120),
      phone: s.id.startsWith('slip-') && forcedPhone ? forcedPhone : digits(s.phone).slice(0, 15),
      school: cleanText(s.school, 120),
      courseType: cleanText(s.courseType, 20),
      startDate: cleanText(s.startDate, 10),
      amount: Math.max(0, Number(s.amount) || 0),
      slipImage: cleanSlipImage(s.slipImage),
      date: cleanText(s.date, 400),
      status: 'รอตรวจสอบ',
      updatedAt: Date.now()
    }));
}

function newRegistrations(existing, incoming) {
  const known = new Set((existing.parentRegistrations || []).map(r => r && r.id));
  return (Array.isArray(incoming.parentRegistrations) ? incoming.parentRegistrations : [])
    .filter(r => r && isPlainId(r.id) && !known.has(r.id) && digits(r.phone).length >= 9)
    .slice(0, 3)
    .map(r => ({
      id: r.id,
      phone: digits(r.phone).slice(0, 15),
      parentName: cleanText(r.parentName, 120),
      relation: cleanText(r.relation, 40),
      studentId: Number.isInteger(r.studentId) ? r.studentId : null,
      studentName: cleanText(r.studentName, 80),
      status: 'pending',
      note: cleanText(r.note, 300),
      updatedAt: Date.now(),
      createdAt: new Date().toISOString(),
      createdDateStr: cleanText(r.createdDateStr, 40)
    }));
}

function addRequests(state, registrations, slips) {
  return {
    ...state,
    updatedAt: Date.now(),
    parentRegistrations: registrations.concat(state.parentRegistrations || []),
    pendingSlips: slips.concat(state.pendingSlips || [])
  };
}

const PARENT_TEXT_FIELDS = {
  fullName: 120, birthDate: 10, citizenId: 13, school: 120,
  pdpaConsentAcceptedAt: 30, pdpaConsentVersion: 40
};

// Parents may report attendance, edit the athlete profile and send slips, for their own children only
function applyParentChanges(existing, incoming, auth) {
  const now = Date.now();
  const familyIds = new Set(getFamilyStudents(existing, auth.phone).map(s => String(s.id)));
  const incomingById = new Map((Array.isArray(incoming.students) ? incoming.students : [])
    .filter(s => s && familyIds.has(String(s.id))).map(s => [String(s.id), s]));

  const students = (existing.students || []).map(cur => {
    const inc = cur && incomingById.get(String(cur.id));
    if (!inc) return cur;
    const changes = {};
    for (const [field, max] of Object.entries(PARENT_TEXT_FIELDS)) {
      const value = cleanText(inc[field], max);
      if (value && value !== cur[field]) changes[field] = value;
    }
    if (inc.pdpaConsentAccepted === true && !cur.pdpaConsentAccepted) changes.pdpaConsentAccepted = true;
    if (Number(inc.pdpaConsentTimestamp) > 0 && !cur.pdpaConsentTimestamp) changes.pdpaConsentTimestamp = Number(inc.pdpaConsentTimestamp);
    if (Number(inc.age) > 0 && Number(inc.age) < 100 && inc.age !== cur.age) changes.age = Number(inc.age);
    if (Array.isArray(inc.enrolledDays)) {
      const days = ['mon', 'tue', 'thu', 'sat'].filter(d => inc.enrolledDays.includes(d));
      if (days.length > 0 && days.join() !== (cur.enrolledDays || []).join()) changes.enrolledDays = days;
    }
    return Object.keys(changes).length > 0 ? { ...cur, ...changes, _updatedAt: now } : cur;
  });

  const dailyAttendance = { ...(existing.dailyAttendance || {}) };
  for (const [dateKey, day] of Object.entries(incoming.dailyAttendance || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !day || typeof day !== 'object') continue;
    for (const [sid, rec] of Object.entries(day)) {
      if (!familyIds.has(sid) || !rec || !['attending', 'leave'].includes(rec.status)) continue;
      const cur = (dailyAttendance[dateKey] || {})[sid];
      if (cur && cur.updatedBy !== 'parent') continue;
      const updatedAt = Math.min(Number(rec.updatedAt) || 0, now);
      if (updatedAt <= ((cur && cur.updatedAt) || 0)) continue;
      dailyAttendance[dateKey] = {
        ...(dailyAttendance[dateKey] || {}),
        [sid]: {
          studentId: Number(sid),
          name: cleanText(rec.name, 80),
          status: rec.status,
          dateKey,
          slot: cleanText(rec.slot, 80),
          leaveReason: cleanText(rec.leaveReason, 300),
          time: cleanText(rec.time, 20),
          updatedBy: 'parent',
          updatedAt
        }
      };
    }
  }

  return addRequests(
    { ...existing, students, dailyAttendance },
    newRegistrations(existing, incoming),
    newSlips(existing, incoming, /^(slip|new-app)-/, digits(auth.phone))
  );
}

// Staff send whole snapshots; keep the parts their role may not decide
function limitStaffChanges(existing, incoming, auth) {
  const isHead = auth.role === 'staff';
  const now = Date.now();
  const staffPins = Object.fromEntries(Object.entries(incoming.staffPins || {})
    .filter(([id, pin]) => pin && typeof pin === 'object' && pin.hash !== DEFAULT_STAFF_PIN_HASH && (isHead || id === auth.staffId))
    .map(([id, pin]) => [id, { hash: pin.hash, updatedAt: Math.min(Number(pin.updatedAt) || 0, now) }]));
  const limited = { ...incoming, staffPins, pushSubscriptions: [] };
  return isHead ? limited : { ...limited, processedSlipIds: {}, pendingSlips: [], slipHistory: [] };
}

async function uploadSlipToSupabaseStorage(dataUrl, fileName = '') {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return null;
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext = mime.includes('png') ? 'png' : (mime.includes('webp') ? 'webp' : 'jpg');
  const buf = Buffer.from(match[2], 'base64');
  const safeSlug = String(fileName || 'slip').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'slip';
  const objectPath = `slips/${Date.now()}_${crypto.randomBytes(12).toString('hex')}_${safeSlug}.${ext}`;
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/dbo-slips/${objectPath}`, {
      method: 'POST',
      headers: supabaseHeaders({ 'Content-Type': mime }),
      body: buf,
      signal: AbortSignal.timeout(5000)
    });
    if (res.ok) {
      return `${SUPABASE_URL}/storage/v1/object/public/dbo-slips/${objectPath}`;
    }
  } catch (e) {
    console.warn('Supabase Storage upload fallback:', e.message);
  }
  return null;
}

async function loadSupabaseState(envId = 'production') {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/dbo_app_state?id=eq.${encodeURIComponent(envId)}&select=state,updated_at`,
    {
      method: 'GET',
      headers: supabaseHeaders({ 'Accept': 'application/json' }),
      signal: AbortSignal.timeout(4500)
    }
  );
  if (!res.ok) throw new Error(`load failed (${res.status})`);
  const rows = await res.json();
  return (Array.isArray(rows) && rows[0] && rows[0].state) || null;
}

// An unreachable database must stop the request: merging into "nothing" would erase everyone's data
async function requireState() {
  try {
    const state = await loadSupabaseState('production');
    if (state) return state;
  } catch (e) {
    console.error('Supabase load state error:', e.message);
  }
  throw new HttpError(503, 'Database unavailable');
}

async function allowAttempt(key, max, windowSeconds) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/dbo_hit_rate_limit`, {
    method: 'POST',
    headers: supabaseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ p_key: key, p_max: max, p_window_seconds: windowSeconds }),
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) throw new HttpError(503, 'Rate limit unavailable');
  return (await res.json()) === true;
}

async function requireAttempt(key, max, windowSeconds) {
  if (!(await allowAttempt(key, max, windowSeconds))) {
    throw new HttpError(429, 'Too many attempts', 'TOO_MANY_ATTEMPTS');
  }
}

async function saveSupabaseState(state, envId = 'production') {
  const nowIso = new Date().toISOString();

  // 1. Upsert full state snapshot into dbo_app_state
  let saved = false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/dbo_app_state?on_conflict=id`, {
      method: 'POST',
      headers: supabaseHeaders({
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify([{ id: envId, state, updated_at: nowIso }]),
      signal: AbortSignal.timeout(5000)
    });
    saved = res.ok;
  } catch (e) {
    console.error('Supabase dbo_app_state upsert error:', e.message);
  }
  if (!saved) throw new HttpError(503, 'Save failed');

  // 2. Sync normalized students table when saving production state
  if (envId === 'production' && Array.isArray(state.students) && state.students.length > 0) {
    try {
      const studentRows = state.students
        .filter(s => s && s.id != null)
        .map(s => ({
          id: Number(s.id),
          name: String(s.name || ''),
          course: String(s.course || ''),
          course_type: String(s.courseType || 'regular'),
          remaining: Number(s.remaining || 0),
          next_renewal: String(s.nextRenewal || '-'),
          phone: String(s.phone || ''),
          data: s,
          updated_at: nowIso
        }));

      await fetch(`${SUPABASE_URL}/rest/v1/dbo_students?on_conflict=id`, {
        method: 'POST',
        headers: supabaseHeaders({
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=minimal'
        }),
        body: JSON.stringify(studentRows),
        signal: AbortSignal.timeout(5000)
      });
    } catch (e) {
      console.warn('Supabase dbo_students sync error:', e.message);
    }
  }
}

function mergeStates(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;

  const result = {
    updatedAt: Math.max(existing.updatedAt || 0, incoming.updatedAt || 0, Date.now()),
    lastSubmittedAt: Math.max(existing.lastSubmittedAt || 0, incoming.lastSubmittedAt || 0),
    lastSubmittedBy: (incoming.lastSubmittedAt || 0) >= (existing.lastSubmittedAt || 0)
      ? (incoming.lastSubmittedBy || existing.lastSubmittedBy || '')
      : (existing.lastSubmittedBy || ''),
    deletedStudentIds: { ...(existing.deletedStudentIds || {}), ...(incoming.deletedStudentIds || {}) },
    processedSlipIds: { ...(existing.processedSlipIds || {}), ...(incoming.processedSlipIds || {}) },
    students: [],
    dailyAttendance: {},
    teachingRecords: [],
    parentRegistrations: [],
    pendingSlips: [],
    slipHistory: [],
    assistantCoaches: [],
    weeklySchedule: null,
    calendarDayOverrides: {},
    pushSubscriptions: []
  };

  const isIncomingWsCorrupted = incoming.weeklySchedule && JSON.stringify(incoming.weeklySchedule).includes('???');
  const isExistingWsCorrupted = existing.weeklySchedule && JSON.stringify(existing.weeklySchedule).includes('???');
  if (isIncomingWsCorrupted && !isExistingWsCorrupted) {
    result.weeklySchedule = existing.weeklySchedule;
  } else if (!isIncomingWsCorrupted && incoming.weeklySchedule) {
    result.weeklySchedule = incoming.weeklySchedule;
  } else {
    result.weeklySchedule = existing.weeklySchedule || incoming.weeklySchedule || null;
  }

  const calOverrides = { ...(existing.calendarDayOverrides || {}) };
  for (const [k, v] of Object.entries(incoming.calendarDayOverrides || {})) {
    if (v && v.topic && v.topic.includes('???')) continue; // Reject corrupted override topic
    if (!calOverrides[k] || (v && (v.updatedAt || 0) >= (calOverrides[k].updatedAt || 0))) {
      calOverrides[k] = v;
    }
  }
  result.calendarDayOverrides = calOverrides;

  const delMap = {};
  for (const [k, v] of Object.entries(existing.deletedStudentIds || {})) delMap[k] = v;
  for (const [k, v] of Object.entries(incoming.deletedStudentIds || {})) {
    if (!delMap[k] || v > delMap[k]) delMap[k] = v;
  }
  // Active approved students must never be deleted
  delete delMap['58'];
  delete delMap['59'];
  result.deletedStudentIds = delMap;

  const nowTs = Date.now();
  const studentMap = new Map();
  (existing.students || []).forEach(s => {
    if (s && s.id != null) {
      if ((s._updatedAt || 0) > nowTs + 5000) {
        s._updatedAt = nowTs - 10000;
      }
      studentMap.set(String(s.id), s);
    }
  });
  (incoming.students || []).forEach(inc => {
    if (!inc || inc.id == null) return;
    const key = String(inc.id);
    const cur = studentMap.get(key);
    if (!cur) {
      studentMap.set(key, inc);
    } else {
      // A device that has not loaded the family details yet must not blank the saved ones
      for (const field of ['phone', 'fullName', 'parentName', 'parentRelation']) {
        if (!inc[field] && cur[field]) inc[field] = cur[field];
      }
      if ((cur.sessionRevokedAt || 0) > (inc.sessionRevokedAt || 0)) inc.sessionRevokedAt = cur.sessionRevokedAt;
      let curAction = cur._lastCoachActionAt || 0;
      let incAction = inc._lastCoachActionAt || 0;
      let incTime = inc._updatedAt || 0;
      let curTime = cur._updatedAt || 0;
      if (curTime > nowTs + 5000) curTime = nowTs - 10000;

      if (curAction > 0 && incAction < curAction) {
        if (inc.phone && !cur.phone) cur.phone = inc.phone;
        cur.quotaLogs = mergeQuotaLogs(cur.quotaLogs, inc.quotaLogs);
        studentMap.set(key, cur);
      } else if (incAction > curAction || (curAction === 0 && incTime >= curTime)) {
        inc.quotaLogs = mergeQuotaLogs(cur.quotaLogs, inc.quotaLogs);
        studentMap.set(key, inc);
      } else {
        if (inc.phone && !cur.phone) cur.phone = inc.phone;
        cur.quotaLogs = mergeQuotaLogs(cur.quotaLogs, inc.quotaLogs);
      }
    }
  });
  result.students = Array.from(studentMap.values()).filter(s => {
    const delTime = delMap[String(s.id)];
    if (!delTime) return true;
    return (s._updatedAt || 0) > delTime;
  });

  const allDates = new Set([
    ...Object.keys(existing.dailyAttendance || {}),
    ...Object.keys(incoming.dailyAttendance || {})
  ]);
  allDates.forEach(dk => {
    const exDay = (existing.dailyAttendance && existing.dailyAttendance[dk]) || {};
    const inDay = (incoming.dailyAttendance && incoming.dailyAttendance[dk]) || {};
    const mergedDay = { ...exDay };
    for (const [sid, rec] of Object.entries(inDay)) {
      const curRec = mergedDay[sid];
      if (!curRec || (rec.updatedAt || 0) >= (curRec.updatedAt || 0)) {
        mergedDay[sid] = rec;
      }
    }
    result.dailyAttendance[dk] = mergedDay;
  });

  const regMap = new Map();
  (existing.parentRegistrations || []).forEach(r => {
    if (r && r.id) regMap.set(r.id, r);
  });
  (incoming.parentRegistrations || []).forEach(r => {
    if (!r || !r.id) return;
    const cur = regMap.get(r.id);
    if (!cur || (r.updatedAt || 0) >= (cur.updatedAt || 0)) {
      regMap.set(r.id, r);
    }
  });
  result.parentRegistrations = Array.from(regMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  const procMap = result.processedSlipIds;
  const slipMap = new Map();
  (existing.pendingSlips || []).forEach(s => {
    if (s && s.id && !procMap[s.id]) slipMap.set(s.id, s);
  });
  (incoming.pendingSlips || []).forEach(s => {
    if (s && s.id && !procMap[s.id]) {
      const cur = slipMap.get(s.id);
      if (!cur || (s.updatedAt || 0) >= (cur.updatedAt || 0)) {
        slipMap.set(s.id, s);
      }
    }
  });
  result.pendingSlips = Array.from(slipMap.values());

  const slipHistMap = new Map();
  (existing.slipHistory || []).forEach(s => {
    if (s && s.id) slipHistMap.set(s.id, s);
  });
  (incoming.slipHistory || []).forEach(s => {
    if (!s || !s.id) return;
    const cur = slipHistMap.get(s.id);
    if (!cur || (s.approvedAt || s.updatedAt || 0) >= (cur.approvedAt || cur.updatedAt || 0)) {
      slipHistMap.set(s.id, s);
    }
  });
  result.slipHistory = Array.from(slipHistMap.values())
    .sort((a, b) => (b.approvedAt || b.updatedAt || 0) - (a.approvedAt || a.updatedAt || 0))
    .slice(0, 300);

  const asstMap = new Map();
  (existing.assistantCoaches || []).forEach(a => {
    if (a && a.id) asstMap.set(a.id, a);
  });
  (incoming.assistantCoaches || []).forEach(a => {
    if (!a || !a.id) return;
    const cur = asstMap.get(a.id);
    if (!cur || (a.updatedAt || 0) >= (cur.updatedAt || 0)) {
      asstMap.set(a.id, a);
    }
  });
  result.assistantCoaches = Array.from(asstMap.values());

  const recMap = new Map();
  (existing.teachingRecords || []).forEach(r => {
    if (r && r.id) recMap.set(r.id, r);
  });
  (incoming.teachingRecords || []).forEach(r => {
    if (!r || !r.id) return;
    const cur = recMap.get(r.id);
    if (!cur || (r.updatedAt || 0) >= (cur.updatedAt || 0)) {
      recMap.set(r.id, r);
    }
  });
  result.teachingRecords = Array.from(recMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const subMap = new Map();
  (existing.pushSubscriptions || []).forEach(s => {
    if (s && s.endpoint) subMap.set(s.endpoint, s);
  });
  (incoming.pushSubscriptions || []).forEach(s => {
    if (s && s.endpoint) subMap.set(s.endpoint, s);
  });
  result.pushSubscriptions = Array.from(subMap.values());

  const mergedPins = { ...(existing.staffPins || {}) };
  for (const [k, v] of Object.entries(incoming.staffPins || {})) {
    if (!v || typeof v !== 'object') continue;
    const isValidHash = typeof v.hash === 'string' || v.hash === null;
    if (!isValidHash) continue;
    const cur = mergedPins[k];
    if (!cur || (v.updatedAt || 0) >= (cur.updatedAt || 0)) {
      mergedPins[k] = { hash: v.hash, updatedAt: v.updatedAt || 0 };
    }
  }
  result.staffPins = mergedPins;

  return result;
}

function clientIp(req) {
  return String((req.headers && req.headers['x-real-ip']) || 'unknown');
}

async function getViewer(req, state) {
  const auth = verifySessionToken(req.headers && (req.headers.authorization || req.headers.Authorization));
  return checkViewer(state, auth);
}

async function verifyPin(req, body) {
  const staffId = String(body.staffId || '');
  const pinHash = String(body.pinHash || '');
  if (!staffId || !pinHash) throw new HttpError(400, 'Missing staffId or pinHash');

  const state = await requireState();
  const isHead = HEAD_STAFF_IDS.includes(staffId);
  if (!isHead && !(state.assistantCoaches || []).some(a => a && a.id === staffId)) {
    throw new HttpError(401, 'Invalid staff PIN');
  }
  // Counted before the check, so parallel guesses cannot slip through
  await requireAttempt(`pin:${staffId}:${clientIp(req)}`, 5, 15 * 60);
  await requireAttempt(`pin-day:${staffId}`, 40, 24 * 60 * 60);

  const entry = (state.staffPins || {})[staffId];
  const ownHash = entry && typeof entry.hash === 'string' && entry.hash !== DEFAULT_STAFF_PIN_HASH ? entry.hash : '';
  if (!ownHash) {
    // 0000 only works for a day after a head coach resets that account
    const justReset = entry && entry.hash === null && Date.now() - (entry.updatedAt || 0) < DAY_MS;
    if (!justReset) throw new HttpError(403, 'PIN not set', 'PIN_NOT_SET');
  }
  if (pinHash !== (ownHash || DEFAULT_STAFF_PIN_HASH)) throw new HttpError(401, 'Invalid staff PIN');

  const role = isHead ? 'staff' : 'assistant';
  return { ok: true, token: signSessionToken({ role, staffId }), role };
}

async function parentLogin(req, body) {
  const phone = digits(body.phone);
  if (!phone) throw new HttpError(400, 'Missing phone');
  await requireAttempt(`phone:${clientIp(req)}`, 15, 15 * 60);

  const state = await requireState();
  const own = (state.students || []).filter(s => s && digits(s.phone) === phone);
  if (own.length > 0) {
    const auth = { role: 'parent', phone };
    return {
      ok: true,
      token: signSessionToken(auth),
      role: 'parent',
      studentIds: getFamilyStudents(state, phone).map(s => s.id),
      data: sanitizeStateForViewer(state, auth)
    };
  }
  const assistant = (state.assistantCoaches || []).find(a => a && digits(a.phone) === phone);
  if (assistant) return { ok: true, role: 'assistant', assistant: { id: assistant.id, name: assistant.name } };
  const pending = (state.parentRegistrations || []).some(r => r && r.status === 'pending' && digits(r.phone) === phone);
  return { ok: false, notFound: true, pending };
}

async function handlePost(req, body) {
  const action = (req.query && req.query.action) || body.action || '';
  if (action === 'verify_pin') return verifyPin(req, body);
  if (action === 'parent_login') return parentLogin(req, body);

  const state = await requireState();
  const viewer = await getViewer(req, state);

  if (action === 'upload_slip') {
    if (!viewer) throw new HttpError(401, 'Login required');
    const publicUrl = await uploadSlipToSupabaseStorage(body.dataUrl, body.fileName || body.refCode || 'slip');
    return {
      ok: true,
      storage: publicUrl ? 'supabase-storage' : 'inline-fallback',
      url: publicUrl || body.dataUrl || ''
    };
  }

  if (action === 'logout_all') {
    if (!viewer || viewer.role !== 'parent') throw new HttpError(401, 'Login required');
    const familyIds = new Set(getFamilyStudents(state, viewer.phone).map(s => s.id));
    const now = Date.now();
    await saveSupabaseState({
      ...state,
      students: state.students.map(s => (s && familyIds.has(s.id) ? { ...s, sessionRevokedAt: now } : s))
    });
    return { ok: true };
  }

  const incoming = (body.data && typeof body.data === 'object') ? body.data : body;

  if (body.overwrite) {
    if (!viewer || viewer.role !== 'staff') {
      throw new HttpError(403, 'Overwrite requires verified Head Coach / Admin session token');
    }
    const next = { ...incoming, staffPins: state.staffPins || {}, pushSubscriptions: state.pushSubscriptions || [] };
    await saveSupabaseState(next);
    return { ok: true, storage: 'supabase', authenticatedRole: viewer.role, data: sanitizeStateForViewer(next, viewer) };
  }

  if (!viewer) {
    // New applicants have no account yet: they may leave a request, and nothing else
    const registrations = newRegistrations(state, incoming);
    const slips = newSlips(state, incoming, /^new-app-/);
    if (registrations.length + slips.length === 0) throw new HttpError(401, 'Login required');
    await requireAttempt(`apply:${clientIp(req)}`, 10, 60 * 60);
    await saveSupabaseState(addRequests(state, registrations, slips));
    return { ok: true, storage: 'supabase', authenticatedRole: 'guest', data: null };
  }

  const next = viewer.role === 'parent'
    ? applyParentChanges(state, incoming, viewer)
    : mergeStates(state, limitStaffChanges(state, incoming, viewer));
  await saveSupabaseState(next);
  return { ok: true, storage: 'supabase', authenticatedRole: viewer.role, data: sanitizeStateForViewer(next, viewer) };
}

async function handleGet(req) {
  const hasToken = verifySessionToken(req.headers && (req.headers.authorization || req.headers.Authorization));
  const state = hasToken ? await requireState() : null;
  const viewer = state ? await getViewer(req, state) : null;
  if (!viewer) return { ok: true, authenticatedRole: 'guest', hasState: false, state: null, data: null };

  const data = sanitizeStateForViewer(state, viewer);
  // People who use the app at least weekly never have to log in again
  const { iat, exp, ...claims } = viewer;
  const renewed = Date.now() - iat > DAY_MS ? { token: signSessionToken(claims) } : {};
  return { ok: true, storage: 'supabase', authenticatedRole: viewer.role, hasState: true, state: data, data, ...renewed };
}

const handler = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    if (req.method === 'GET') return res.status(200).json(await handleGet(req));
    if (req.method === 'POST') {
      const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) || {};
      return res.status(200).json(await handlePost(req, body));
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ ok: false, error: err.message, code: err.code });
    }
    console.error('api/sync error:', err);
    return res.status(503).json({ ok: false, error: 'Service unavailable' });
  }
};

handler.mergeStates = mergeStates;
handler.mergeQuotaLogs = mergeQuotaLogs;
handler.sanitizeStateForViewer = sanitizeStateForViewer;
handler.signSessionToken = signSessionToken;
handler.verifySessionToken = verifySessionToken;
handler.HttpError = HttpError;
handler.supabaseHeaders = supabaseHeaders;
handler.requireState = requireState;
handler.requireAttempt = requireAttempt;
handler.allowAttempt = allowAttempt;
handler.getViewer = getViewer;
handler.getFamilyStudents = getFamilyStudents;

module.exports = handler;
