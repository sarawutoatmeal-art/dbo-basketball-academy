const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const TMP_FILE = path.join(os.tmpdir(), 'dbo_cloud_state_v17.json');
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://igbgetsqqshzhhwnjfgm.supabase.co';
const SUPABASE_API_KEY = process.env.SUPABASE_API_KEY || 'sb_publishable_8a6VGS9ItL20guHGSdlzEA_QkuuI3iA';
const AUTH_SECRET = process.env.DBO_AUTH_SECRET || SUPABASE_API_KEY;
const DEFAULT_STAFF_PIN_HASH = '038dc4768d30041f6588933d4760cee7ad0294f224ab8876571ffed2be865481';
const SERVER_UA = 'DBO-Academy-Server/2.1';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function signSessionToken(payload) {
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
  if (!authHeaderOrToken || typeof authHeaderOrToken !== 'string') return null;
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

function sanitizeStateForViewer(state, authPayload = null, requestedScope = '', requestedPhone = '') {
  if (!state || typeof state !== 'object') return state;
  const role = authPayload && authPayload.role;

  // Full staff access (requires verified staff/assistant Bearer token; strip admin-only slips for assistants)
  if (role === 'staff' || role === 'assistant') {
    if (authPayload.isAssistant || role === 'assistant') {
      return {
        ...state,
        pendingSlips: [],
        slipHistory: [],
        staffPins: {}
      };
    }
    return state;
  }

  // Scoped parent view (with verified parent Bearer token or explicit parent scope query)
  const cleanPhone = String((authPayload && authPayload.phone) || requestedPhone || '').replace(/[^\d]/g, '');
  if (role === 'parent' || (requestedScope === 'parent' && cleanPhone)) {
    const matchedStudents = (state.students || []).filter(s => s && String(s.phone || '').replace(/[^\d]/g, '') === cleanPhone);
    const siblingGroups = new Set(matchedStudents.map(s => s.siblingGroupId).filter(Boolean));
    const familyStudents = (state.students || []).filter(s =>
      s && (
        String(s.phone || '').replace(/[^\d]/g, '') === cleanPhone ||
        (s.siblingGroupId && siblingGroups.has(s.siblingGroupId))
      )
    );
    const familyIds = new Set(familyStudents.map(s => String(s.id)));
    const scopedAttendance = {};
    for (const [dk, dayObj] of Object.entries(state.dailyAttendance || {})) {
      if (!dayObj || typeof dayObj !== 'object') continue;
      const filteredDay = {};
      for (const [sid, rec] of Object.entries(dayObj)) {
        if (familyIds.has(String(sid))) filteredDay[sid] = rec;
      }
      if (Object.keys(filteredDay).length > 0) scopedAttendance[dk] = filteredDay;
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
      staffPins: {},
      staffPinConfiguredIds: Object.keys(state.staffPins || {}).filter(k => state.staffPins[k] && state.staffPins[k].hash)
    };
  }

  // Public / unauthenticated client: always redact raw staff PIN hashes
  return {
    ...state,
    staffPins: {},
    staffPinConfiguredIds: Object.keys(state.staffPins || {}).filter(k => state.staffPins[k] && state.staffPins[k].hash)
  };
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
  const objectPath = `slips/${Date.now()}_${safeSlug}.${ext}`;
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/dbo-slips/${objectPath}`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_API_KEY,
        'Authorization': `Bearer ${SUPABASE_API_KEY}`,
        'Content-Type': mime,
        'x-upsert': 'true'
      },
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

function loadLocalTmpState() {
  if (global.__dboCloudState) {
    return global.__dboCloudState;
  }
  try {
    if (fs.existsSync(TMP_FILE)) {
      const raw = fs.readFileSync(TMP_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      global.__dboCloudState = parsed;
      return parsed;
    }
  } catch (e) {
    console.error('Read tmp state error:', e);
  }
  return null;
}

function saveLocalTmpState(state) {
  global.__dboCloudState = state;
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(state), 'utf8');
  } catch (e) {
    console.error('Write tmp state error:', e);
  }
}

async function loadSupabaseState(envId = 'production') {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/dbo_app_state?id=eq.${encodeURIComponent(envId)}&select=state,updated_at`,
      {
        method: 'GET',
        headers: {
          'apikey': SUPABASE_API_KEY,
          'Accept': 'application/json',
          'User-Agent': SERVER_UA
        },
        signal: AbortSignal.timeout(4500)
      }
    );
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0].state) {
        return rows[0].state;
      }
    }
  } catch (e) {
    console.warn('Supabase load state fallback to local tmp:', e.message);
  }
  return null;
}

async function saveSupabaseState(state, envId = 'production') {
  if (!state) return;
  const nowIso = new Date().toISOString();

  // 1. Upsert full state snapshot into dbo_app_state
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/dbo_app_state?on_conflict=id`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_API_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal',
        'User-Agent': SERVER_UA
      },
      body: JSON.stringify([
        {
          id: envId,
          state: state,
          updated_at: nowIso
        }
      ]),
      signal: AbortSignal.timeout(5000)
    });
  } catch (e) {
    console.warn('Supabase dbo_app_state upsert error:', e.message);
  }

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
        headers: {
          'apikey': SUPABASE_API_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=minimal',
          'User-Agent': SERVER_UA
        },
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

const handler = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  const authPayload = verifySessionToken(authHeader);

  if (req.method === 'GET') {
    const supaState = await loadSupabaseState('production');
    const localState = loadLocalTmpState();
    const rawState = supaState && localState
      ? mergeStates(supaState, localState)
      : (supaState || localState || null);

    if (rawState) {
      saveLocalTmpState(rawState);
    }

    const queryObj = req.query || {};
    const safeState = sanitizeStateForViewer(rawState, authPayload, queryObj.scope || '', queryObj.phone || '');

    return res.status(200).json({
      ok: true,
      storage: supaState ? 'supabase' : 'tmp',
      authenticatedRole: authPayload ? authPayload.role : 'guest',
      hasState: !!safeState,
      state: safeState || null,
      data: safeState || null
    });
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const action = (req.query && req.query.action) || (body && body.action) || '';

      if (action === 'verify_pin') {
        const staffId = String(body?.staffId || '');
        const pinHash = String(body?.pinHash || '');
        const cleanPhone = String(body?.phone || '').replace(/[^\d]/g, '');
        const isAssistant = Boolean(body?.isAssistant);
        if (!staffId || !pinHash) {
          return res.status(400).json({ ok: false, error: 'Missing staffId or pinHash' });
        }
        const supaState = await loadSupabaseState('production');
        const baseState = supaState || loadLocalTmpState() || {};
        const pinEntry = baseState.staffPins && baseState.staffPins[staffId];
        const expectedHash = (pinEntry && typeof pinEntry.hash === 'string' && pinEntry.hash.length > 0)
          ? pinEntry.hash
          : DEFAULT_STAFF_PIN_HASH;
        if (pinHash !== expectedHash) {
          return res.status(401).json({ ok: false, error: 'Invalid staff PIN' });
        }
        const token = signSessionToken({
          role: isAssistant ? 'assistant' : 'staff',
          staffId,
          phone: cleanPhone,
          isAssistant
        });
        return res.status(200).json({
          ok: true,
          token,
          role: isAssistant ? 'assistant' : 'staff',
          staffPins: baseState.staffPins || {}
        });
      }

      if (action === 'parent_login') {
        const cleanPhone = String(body?.phone || '').replace(/[^\d]/g, '');
        if (!cleanPhone) {
          return res.status(400).json({ ok: false, error: 'Missing phone' });
        }
        const supaState = await loadSupabaseState('production');
        const baseState = supaState || loadLocalTmpState() || {};
        const matched = (baseState.students || []).filter(s => s && String(s.phone || '').replace(/[^\d]/g, '') === cleanPhone);
        if (matched.length === 0) {
          return res.status(404).json({ ok: false, error: 'Parent phone not found' });
        }
        const token = signSessionToken({
          role: 'parent',
          phone: cleanPhone,
          studentIds: matched.map(s => s.id)
        });
        return res.status(200).json({
          ok: true,
          token,
          role: 'parent',
          data: sanitizeStateForViewer(baseState, { role: 'parent', phone: cleanPhone })
        });
      }

      if (action === 'upload_slip') {
        const publicUrl = await uploadSlipToSupabaseStorage(body?.dataUrl, body?.fileName || body?.refCode || 'slip');
        return res.status(200).json({
          ok: true,
          storage: publicUrl ? 'supabase-storage' : 'inline-fallback',
          url: publicUrl || body?.dataUrl || ''
        });
      }

      const incoming = body && body.data ? body.data : body;
      if (body && body.overwrite) {
        if (!authPayload || authPayload.role !== 'staff' || authPayload.isAssistant) {
          return res.status(403).json({
            ok: false,
            error: 'Overwrite requires verified Head Coach / Admin session token'
          });
        }
        saveLocalTmpState(incoming);
        await saveSupabaseState(incoming, 'production');
        return res.status(200).json({
          ok: true,
          storage: 'supabase',
          data: sanitizeStateForViewer(incoming, authPayload)
        });
      }

      const supaExisting = await loadSupabaseState('production');
      const localExisting = loadLocalTmpState();
      const baseExisting = supaExisting && localExisting
        ? mergeStates(supaExisting, localExisting)
        : (supaExisting || localExisting);

      const merged = mergeStates(baseExisting, incoming);
      saveLocalTmpState(merged);
      await saveSupabaseState(merged, 'production');
      return res.status(200).json({
        ok: true,
        storage: 'supabase',
        data: sanitizeStateForViewer(merged, authPayload)
      });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err.message
      });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};

handler.mergeStates = mergeStates;
handler.mergeQuotaLogs = mergeQuotaLogs;
handler.sanitizeStateForViewer = sanitizeStateForViewer;
handler.signSessionToken = signSessionToken;
handler.verifySessionToken = verifySessionToken;

module.exports = handler;
