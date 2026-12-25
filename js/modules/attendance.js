// ========================================================
// DBO Basketball Academy - Attendance & Teaching Records
// (Roll Call Sessions, History Modal, Daily Attendance Board, DBO Academy Records)
// ========================================================

const attendanceDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'
});

function getTodayDateKey(date = new Date()) {
  const parts = Object.fromEntries(attendanceDateFormatter.formatToParts(date).map(part => [part.type, part.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}

function isAttendanceDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = new Date(key + 'T12:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === key;
}

let activeAttendanceDate = getTodayDateKey();

function ensureHistoricalDatesSeeded() {
  const mapping = [
    { key: '2026-11-05', sheetKey: '5/11/26', time: '17:30 น.' },
    { key: '2026-11-03', sheetKey: '3/11/26', time: '17:30 น.' },
    { key: '2026-10-29', sheetKey: '29/10', time: '17:30 น.' }
  ];

  let modified = false;
  mapping.forEach(m => {
    if (!dailyAttendance[m.key] || Object.keys(dailyAttendance[m.key]).length === 0) {
      dailyAttendance[m.key] = {};
      (students || []).forEach(s => {
        if (s.records && s.records[m.sheetKey]) {
          const val = s.records[m.sheetKey];
          if (val === '/') {
            dailyAttendance[m.key][s.id] = {
              studentId: s.id,
              name: s.name,
              status: 'attending',
              time: m.time,
              updatedBy: 'ประวัติเดิม (บันทึกอคาเดมี่)',
              dateKey: m.key,
              courseType: s.courseType || 'regular'
            };
            modified = true;
          } else if (val === 'ลา') {
            dailyAttendance[m.key][s.id] = {
              studentId: s.id,
              name: s.name,
              status: 'leave',
              time: m.time,
              updatedBy: 'ประวัติเดิม (บันทึกอคาเดมี่)',
              dateKey: m.key,
              leaveReason: 'แจ้งลา'
            };
            modified = true;
          }
        }
      });
    }
  });

  if (modified) {
    localStorage.setItem('dbo_daily_attendance_v14', JSON.stringify(dailyAttendance));
  }
}

function updateSessionDateDisplay() {
  const dateKey = activeAttendanceDate || getTodayDateKey();
  const dateInput = document.getElementById('coachAttendanceDateInput');
  if (dateInput) dateInput.value = dateKey;

  const parts = dateKey.split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const dayW = d.getDay();
  const thaiDays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
  const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const thaiYear = d.getFullYear() + 543;

  const scheduleBadge = document.getElementById('coachSessionScheduleBadge');
  if (scheduleBadge) {
    const session = getTrainingDay(d);
    const className = session.title || 'ไม่มีคลาสประจำ';
    scheduleBadge.textContent = [className, session.time].filter(Boolean).join(' · ');
  }

  const titleEl = document.getElementById('coachSessionDateTitle');
  if (titleEl) {
    titleEl.innerText = `${thaiDays[dayW]}ที่ ${d.getDate()} ${thaiMonthsShort[d.getMonth()]} ${thaiYear}`;
  }

  const records = dailyAttendance[dateKey] || {};
  const attendingList = Object.values(records).filter(r => r && r.status === 'attending');
  const leaveList = Object.values(records).filter(r => r && r.status === 'leave');
  const total = (students || []).length;
  const unchecked = Math.max(0, total - attendingList.length - leaveList.length);

  const elAttending = document.getElementById('sessionAttendingCount');
  const elLeave = document.getElementById('sessionLeaveCount');
  const elUnchecked = document.getElementById('sessionUncheckedCount');
  const elTotal = document.getElementById('sessionTotalCount');

  if (elAttending) elAttending.innerText = attendingList.length;
  if (elLeave) elLeave.innerText = leaveList.length;
  if (elUnchecked) elUnchecked.innerText = unchecked;
  if (elTotal) elTotal.innerText = total;

  const subAtt = document.getElementById('submitPanelAttendingCount');
  const subLeave = document.getElementById('submitPanelLeaveCount');
  const subUnch = document.getElementById('submitPanelUncheckedCount');
  if (subAtt) subAtt.innerText = attendingList.length;
  if (subLeave) subLeave.innerText = leaveList.length;
  if (subUnch) subUnch.innerText = unchecked;

  if (typeof updateSubmitBarUI === 'function') updateSubmitBarUI();
}

function setSessionDateToToday() {
  activeAttendanceDate = getTodayDateKey();
  updateSessionDateDisplay();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
}

function stepSessionDate(daysOffset) {
  const parts = (activeAttendanceDate || getTodayDateKey()).split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  activeAttendanceDate = `${year}-${month}-${day}`;
  updateSessionDateDisplay();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
}

function changeCoachAttendanceDate(val) {
  if (!val) return;
  activeAttendanceDate = val;
  updateSessionDateDisplay();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
}

function openAttendanceHistoryModal() {
  if (!isCoachAuth) return;
  const modal = document.getElementById('attendanceHistoryModal');
  if (!modal) return;
  renderAttendanceHistoryModal();
  modal.classList.remove('hidden');
  if (modal.firstElementChild) modal.firstElementChild.scrollTop = 0;
  lucide.createIcons();
}

function closeAttendanceHistoryModal() {
  const modal = document.getElementById('attendanceHistoryModal');
  if (modal) modal.classList.add('hidden');
}

function renderAttendanceHistoryModal() {
  const listContainer = document.getElementById('attendanceHistoryList');
  if (!listContainer) return;

  ensureHistoricalDatesSeeded();

  const allDateKeys = Object.keys(dailyAttendance).sort((a, b) => b.localeCompare(a));
  
  let totalSessions = allDateKeys.length;
  let totalAttendances = 0;

  allDateKeys.forEach(dk => {
    const recs = dailyAttendance[dk] || {};
    const attCount = Object.values(recs).filter(r => r.status === 'attending').length;
    totalAttendances += attCount;
  });

  const avgPerSession = totalSessions > 0 ? (totalAttendances / totalSessions).toFixed(1) : '0';

  const elTotalSessions = document.getElementById('histTotalSessions');
  const elTotalAtt = document.getElementById('histTotalAttendances');
  const elAvg = document.getElementById('histAvgPerSession');
  if (elTotalSessions) elTotalSessions.innerText = `${totalSessions} รอบ`;
  if (elTotalAtt) elTotalAtt.innerText = `${totalAttendances} ครั้ง`;
  if (elAvg) elAvg.innerText = `${avgPerSession} คน`;

  if (allDateKeys.length === 0) {
    listContainer.innerHTML = `
      <div class="p-8 text-center text-slate-400 space-y-2">
        <i data-lucide="calendar-x-2" class="w-10 h-10 mx-auto text-slate-300"></i>
        <p class="font-bold text-slate-600">ยังไม่มีประวัติเข้าเรียน</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  listContainer.innerHTML = '';
  allDateKeys.forEach(dk => {
    const recs = dailyAttendance[dk] || {};
    const attending = Object.values(recs).filter(r => r.status === 'attending');
    const leave = Object.values(recs).filter(r => r.status === 'leave');

    const parts = dk.split('-');
    const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    const dayW = d.getDay();
    const thaiDays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
    const thaiMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const thaiYear = d.getFullYear() + 543;
    const formattedDate = `${thaiDays[dayW]}ที่ ${d.getDate()} ${thaiMonths[d.getMonth()]} ${thaiYear}`;

    let scheduleNote = (dayW === 6) ? 'คลาสวันเสาร์ Basic Coach Oat (16:00 - 18:00 น.)' : ((dayW === 1 || dayW === 2 || dayW === 4) ? 'คลาสปกติ 17:30 - 19:30 น.' : 'รอบฝึกซ้อม');
    const isToday = (dk === getTodayDateKey());

    const item = document.createElement('div');
    item.className = 'card-clean history-entry';
    item.innerHTML = `
      <div class="history-entry-heading">
        <h4>${formattedDate}${isToday ? ' · วันนี้' : ''}</h4>
        <p>${scheduleNote}</p>
      </div>
      <div class="history-entry-counts">
        <span class="text-emerald-800">มาเรียน <strong>${attending.length}</strong></span>
        <span class="text-amber-800">ลา <strong>${leave.length}</strong></span>
      </div>
      <details>
        <summary>รายชื่อผู้มาเรียน</summary>
        <div class="flex flex-wrap gap-1.5 pt-2">
          ${attending.map(a => `
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-900 border border-emerald-200">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              น้อง ${a.name}
              ${a.time ? `<span class="text-[10px] text-emerald-600 font-mono">(${a.time})</span>` : ''}
            </span>
          `).join('') || '<span class="text-xs text-slate-400 italic">ไม่มีข้อมูลผู้มาเรียน</span>'}
        </div>
      </details>
      <div class="history-entry-actions">
        <button type="button" onclick="jumpToDateForRollCall('${dk}')" class="btn-touch bg-nike-ink text-white">
          <i data-lucide="calendar"></i><span>เปิดรอบ</span>
        </button>
        <button type="button" onclick="copyDailyAttendanceLineSummary('${dk}')" class="btn-touch bg-nike-cloud text-nike-ink" title="คัดลอกสรุปสำหรับส่ง LINE">
          <i data-lucide="copy"></i><span>คัดลอกสรุป</span>
        </button>
      </div>
    `;
    listContainer.appendChild(item);
  });
  lucide.createIcons();
}

function jumpToDateForRollCall(dateKey) {
  activeAttendanceDate = dateKey;
  updateSessionDateDisplay();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  closeAttendanceHistoryModal();
  switchTab('coach-roster');
  showToast(`สลับไปยังรอบเช็คชื่อวันที่ ${dateKey} เรียบร้อยแล้ว`);
}

async function copyTeachingRecordSummary(recordId) {
  if (!isCoachAuth) return;
  const record = teachingRecords.find(item => item.id === recordId);
  if (!record || !isAttendanceDateKey(record.date)) return;
  const date = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'long' }).format(new Date(record.date + 'T12:00:00Z'));
  const walkInList = record.walkInStudents || [];
  const asstList = record.assistantCoachesPresent || [];
  const totalAttending = (record.attendingStudents?.length || 0) + walkInList.length;
  const text = [
    'สรุปหลังซ้อม DBO · ' + date,
    record.slot,
    'มาเรียน ' + totalAttending + ' คน' + (walkInList.length ? ' (คอร์ส ' + (record.attendingStudents?.length || 0) + ' + รายครั้ง ' + walkInList.length + ')' : '') + ' · ลา ' + (record.leaveStudents?.length || 0) + ' คน',
    walkInList.length ? 'รายครั้ง (Walk-in): ' + walkInList.map(w => w.name + (w.note ? ` (${w.note})` : '')).join(', ') : '',
    asstList.length ? 'ผู้ช่วยโค้ชที่เข้าสอน: ' + asstList.map(a => a.name).join(', ') : '',
    record.topic ? 'หัวข้อซ้อม: ' + record.topic : ''
  ].filter(Boolean).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    showToast('คัดลอกสรุปหลังซ้อมแล้ว');
  } catch {
    window.prompt('คัดลอกสรุปหลังซ้อม', text);
  }
}

function copyDailyAttendanceLineSummary(dateKey) {
  const recs = dailyAttendance[dateKey] || {};
  const attending = Object.values(recs).filter(r => r.status === 'attending');
  const leave = Object.values(recs).filter(r => r.status === 'leave');

  const parts = dateKey.split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const thaiDays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
  const thaiMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const thaiYear = d.getFullYear() + 543;
  const formattedDate = `${thaiDays[d.getDay()]}ที่ ${d.getDate()} ${thaiMonths[d.getMonth()]} ${thaiYear}`;

  let text = `สรุปเช็คชื่อการฝึกซ้อม DBO Basketball Academy\n`;
  text += `ประจำ${formattedDate}\n`;
  text += `------------------------------------\n`;
  text += `มาเรียน (${attending.length} คน):\n`;
  if (attending.length === 0) {
    text += `- ไม่มีข้อมูลผู้มาเรียน\n`;
  } else {
    attending.forEach((a, idx) => {
      text += `${idx + 1}. น้อง ${a.name} ${a.time ? `(${a.time})` : ''}\n`;
    });
  }

  text += `\nแจ้งลา (${leave.length} คน):\n`;
  if (leave.length === 0) {
    text += `- ไม่มี\n`;
  } else {
    leave.forEach((l, idx) => {
      text += `${idx + 1}. น้อง ${l.name} (${l.leaveReason || 'ลาเรียน'})\n`;
    });
  }

  text += `------------------------------------\n`;
  text += `สถาบัน DBO Basketball Academy`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`คัดลอกสรุปเช็คชื่อวันที่ ${dateKey} สำหรับส่งไลน์กลุ่มเรียบร้อยแล้ว!`);
    }).catch(() => {
      prompt('คัดลอกข้อความสรุปด้านล่างนี้ได้เลยครับ:', text);
    });
  } else {
    prompt('คัดลอกข้อความสรุปด้านล่างนี้ได้เลยครับ:', text);
  }
}

// Daily Attendance Board
function buildAttendanceWeeks(recordsByDate, today) {
  const shortDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
  const anchor = new Date(getTodayDateKey(today) + 'T12:00:00Z');
  const dateAt = offset => new Date(anchor.valueOf() + offset * 86400000);
  const trByDate = new Map();
  if (typeof teachingRecords !== 'undefined' && Array.isArray(teachingRecords)) {
    for (const rec of teachingRecords) {
      if (!isAttendanceDateKey(rec?.date)) continue;
      const prev = trByDate.get(rec.date) || { att: 0, has: false };
      const attCount = (rec.attendingStudents?.length || 0) + (rec.walkInStudents?.length || 0);
      const leaveCount = (rec.leaveStudents?.length || 0);
      trByDate.set(rec.date, {
        att: Math.max(prev.att, attCount),
        has: prev.has || attCount > 0 || leaveCount > 0
      });
    }
  }
  return Array.from({ length: 4 }, (_, index) => {
    const firstDay = -27 + index * 7;
    const start = dateAt(firstDay);
    const end = dateAt(firstDay + 6);
    let attendance = 0;
    let recorded = false;
    for (let offset = 0; offset < 7; offset++) {
      const date = dateAt(firstDay + offset);
      const key = getTodayDateKey(date);
      const entries = Object.values(recordsByDate[key] || {});
      const dailyAtt = entries.filter(entry => entry?.status === 'attending').length;
      const dailyHas = entries.some(entry => entry?.status === 'attending' || entry?.status === 'leave');
      const trInfo = trByDate.get(key);
      recorded ||= dailyHas || Boolean(trInfo?.has);
      attendance += Math.max(dailyAtt, trInfo?.att || 0);
    }
    return { label: shortDate.format(start), period: shortDate.format(start) + ' – ' + shortDate.format(end), attendance, recorded };
  });
}

function renderAttendanceTrend() {
  const bars = document.getElementById('attendanceTrendBars');
  const empty = document.getElementById('attendanceTrendEmpty');
  if (!bars || !empty) return;

  const weeks = buildAttendanceWeeks(dailyAttendance, new Date());
  const hasRecords = weeks.some(week => week.recorded);
  bars.classList.toggle('hidden', !hasRecords);
  empty.classList.toggle('hidden', hasRecords);
  bars.replaceChildren();
  if (!hasRecords) return;

  const maxAttendance = Math.max(1, ...weeks.map(week => week.attendance));
  for (const week of weeks) {
    const item = document.createElement('li');
    item.setAttribute('aria-label', week.period + (week.recorded ? ' · ' + week.attendance + ' ครั้ง' : ' · ยังไม่มีบันทึก'));
    const value = document.createElement('strong');
    value.textContent = week.recorded ? week.attendance : '–';
    const track = document.createElement('span');
    track.className = 'attendance-trend-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.style.setProperty('--attendance-share', (week.attendance / maxAttendance) * 100 + '%');
    track.appendChild(fill);
    const label = document.createElement('span');
    label.textContent = week.label;
    item.append(value, track, label);
    bars.appendChild(item);
  }
}

function renderDailyClassSummary(todayKey) {
  const dateLabel = document.getElementById('dailyBoardDateLabel');
  if (!dateLabel) return;

  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  const date = new Date(todayKey + 'T12:00:00');
  const session = getTrainingDay(date);
  const hasClass = Boolean(session.kind && session.kind !== 'canceled');
  const englishTitles = { regular: 'Regular class', saturday: 'Saturday class', canceled: 'Class canceled' };
  const title = (isEn && englishTitles[session.kind]) || session.title || (isEn ? 'No class today' : 'วันนี้ไม่มีสอน');
  const location = hasClass ? calendarDayOverrides[todayKey]?.location || (isEn ? 'Techawit Gym' : 'ยิมเตชะวิทย์') : '';
  const topic = hasClass ? getDayCurriculumDetails(todayKey, session.weekday).topic : '';

  dateLabel.textContent = new Intl.DateTimeFormat(isEn ? 'en-GB' : 'th-TH', { dateStyle: 'long' }).format(date);
  document.getElementById('dailyBoardSessionLabel').textContent = [title, session.time, location].filter(Boolean).join(' · ');
  document.getElementById('dailyBoardTopic').classList.toggle('hidden', !topic || topic === title);
  document.getElementById('dailyBoardTopicText').textContent = topic || '';

  const isParent = !isCoachAuth && Boolean(loggedInStudent);
  const isFamily = isParent && getLinkedStudents(loggedInStudent).length > 1;
  document.getElementById('dailyBoardCoachActions').classList.toggle('hidden', !isCoachAuth);
  document.getElementById('dailyBoardParentActions').classList.toggle('hidden', !hasClass || !isParent || isFamily);
  document.getElementById('dailyBoardFamilyActions').classList.add('hidden');
}

function renderDailyAttendanceBoard() {
  const todayKey = getTodayDateKey();
  renderDailyClassSummary(todayKey);
  const records = dailyAttendance[todayKey] || {};

  const attendingListEl = document.getElementById('boardAttendingList');
  const leaveListEl = document.getElementById('boardLeaveList');
  const unconfirmedListEl = document.getElementById('boardUnconfirmedList');

  const attendingCountEl = document.getElementById('boardAttendingCount');
  const leaveCountEl = document.getElementById('boardLeaveCount');
  const unconfirmedCountEl = document.getElementById('boardUnconfirmedCount');

  const attendingBadge = document.getElementById('boardAttendingBadge');
  const leaveBadge = document.getElementById('boardLeaveBadge');
  const unconfirmedBadge = document.getElementById('boardUnconfirmedBadge');

  if (!attendingListEl || !leaveListEl || !unconfirmedListEl) return;

  const attending = [];
  const leave = [];
  const unconfirmed = [];

  students.forEach(st => {
    const att = records[st.id];
    if (att && att.status === 'attending') {
      attending.push({ ...st, time: att.time });
    } else if (att && att.status === 'leave') {
      leave.push({ ...st, reason: att.leaveReason, time: att.time });
    } else {
      unconfirmed.push(st);
    }
  });

  if (attendingCountEl) attendingCountEl.innerText = attending.length;
  if (leaveCountEl) leaveCountEl.innerText = leave.length;
  if (unconfirmedCountEl) unconfirmedCountEl.innerText = unconfirmed.length;
  const homeAttEl = document.getElementById('homeAttendingCount');
  const homeLeaveEl = document.getElementById('homeLeaveCount');
  const homeUnconfEl = document.getElementById('homeUnconfirmedCount');
  if (homeAttEl) homeAttEl.textContent = attending.length;
  if (homeLeaveEl) homeLeaveEl.textContent = leave.length;
  if (homeUnconfEl) homeUnconfEl.textContent = unconfirmed.length;

  const showFullRoster = Boolean(typeof isCoachAuth !== 'undefined' && isCoachAuth);
  if (showFullRoster) renderAttendanceTrend();

  document.getElementById('dailyStatLeaveBox')?.classList.toggle('hidden', !showFullRoster);
  document.getElementById('dailyStatUnconfirmedBox')?.classList.toggle('hidden', !showFullRoster);
  document.getElementById('dailyRosterStaffSection')?.classList.toggle('hidden', !showFullRoster);
  const ownCardEl = document.getElementById('dailyParentOwnSummaryCard');

  if (!showFullRoster) {
    attendingListEl.innerHTML = '';
    leaveListEl.innerHTML = '';
    unconfirmedListEl.innerHTML = '';
    if (ownCardEl && typeof loggedInStudent !== 'undefined' && loggedInStudent) {
      const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
      const myStudents = (typeof getLinkedStudents === 'function') ? getLinkedStudents(loggedInStudent) : [loggedInStudent];
      const todaySession = (typeof getTrainingDay === 'function') ? getTrainingDay(new Date(todayKey + 'T12:00:00')) : { kind: 'regular' };
      const hasClassToday = Boolean(todaySession && todaySession.kind && todaySession.kind !== 'canceled');
      const isMultiChild = myStudents.length > 1;
      const rowsHtml = myStudents.map(child => {
        const rec = records[child.id];
        const cleanNick = String(child.name || '').replace(/^น้อง\s*/, '').trim();
        const dispName = (typeof getStudentDisplayName === 'function')
          ? getStudentDisplayName(child.name, isEn)
          : (isEn ? cleanNick : `น้อง ${cleanNick}`);
        const esc = s => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s));
        let badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-nike-cloud text-nike-ash border border-nike-hairlineSoft whitespace-nowrap">${isEn ? 'Not responded' : 'ยังไม่แจ้ง'}</span>`;
        if (rec && rec.status === 'attending') {
          badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">${isEn ? 'Attending' : 'มาเรียนแล้ว'}${rec.time ? ` · ${esc(rec.time)}` : ''}</span>`;
        } else if (rec && rec.status === 'leave') {
          badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">${isEn ? 'On leave' : 'แจ้งลาแล้ว'}${rec.leaveReason ? ` · ${esc(rec.leaveReason)}` : ''}</span>`;
        }
        const siblingActionsHtml = (isMultiChild && hasClassToday) ? `
          <div class="grid grid-cols-2 gap-2 pt-2 border-t border-nike-hairlineSoft/70">
            <button type="button" onclick="setTodayAttendanceForSibling(${Number(child.id)}, 'attending')" class="hit-44 h-9 px-3 rounded-xl text-xs font-semibold ${rec && rec.status === 'attending' ? 'bg-emerald-700 text-white' : 'bg-nike-ink hover:bg-black text-white'} flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              <i data-lucide="check" class="w-3.5 h-3.5"></i>
              <span>${isEn ? 'Attending' : 'แจ้งเข้าเรียน'}</span>
            </button>
            <button type="button" onclick="openLeaveModalForSibling(${Number(child.id)})" class="hit-44 h-9 px-3 rounded-xl text-xs font-semibold ${rec && rec.status === 'leave' ? 'bg-amber-100 text-amber-900 border-amber-300' : 'bg-white hover:bg-nike-cloud text-nike-ink border-nike-hairlineSoft'} border flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              <i data-lucide="calendar-x" class="w-3.5 h-3.5"></i>
              <span>${isEn ? 'Leave' : 'แจ้งลา'}</span>
            </button>
          </div>
        ` : '';
        return `
          <div class="p-3 rounded-xl bg-nike-cloud/60 border border-nike-hairlineSoft space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-8 h-8 rounded-full bg-nike-ink text-white text-xs font-bold flex items-center justify-center flex-shrink-0">${esc(cleanNick.charAt(0) || 'D')}</span>
                <strong class="text-xs sm:text-sm font-bold text-nike-ink">${esc(dispName)}</strong>
              </div>
              <div class="flex-shrink-0">${badgeHtml}</div>
            </div>
            ${siblingActionsHtml}
          </div>
        `;
      }).join('');

      ownCardEl.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-nike-hairlineSoft">
          <h3 class="text-xs sm:text-sm font-bold text-nike-ink">${isEn ? "Your Student's Status Today" : 'สถานะบุตรหลานของคุณวันนี้'}</h3>
          <span class="text-[11px] text-nike-mute">${isEn ? 'Private view' : 'ข้อมูลส่วนตัว'}</span>
        </div>
        <div class="space-y-2">${rowsHtml}</div>
        <p class="text-[11px] text-nike-mute leading-relaxed pt-1">
          ${isEn
            ? 'For student privacy (PDPA), other students’ names and leave details are visible only to coaching staff.'
            : 'สงวนรายชื่อนักเรียนท่านอื่นและรายละเอียดการลาเฉพาะทีมโค้ชผู้สอน เพื่อคุ้มครองความเป็นส่วนตัวของนักเรียนทุกคน'}
        </p>
      `;
      ownCardEl.classList.remove('hidden');
    } else if (ownCardEl) {
      ownCardEl.classList.add('hidden');
      ownCardEl.innerHTML = '';
    }
    lucide.createIcons();
    return;
  }

  if (ownCardEl) {
    ownCardEl.classList.add('hidden');
    ownCardEl.innerHTML = '';
  }

  if (attendingBadge) attendingBadge.innerText = attending.length;
  if (leaveBadge) leaveBadge.innerText = leave.length;
  if (unconfirmedBadge) unconfirmedBadge.innerText = unconfirmed.length;

  attendingListEl.innerHTML = '';
  if (attending.length === 0) {
    attendingListEl.innerHTML = `
      <div class="col-span-full p-4 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        ยังไม่มีผู้ยืนยันเข้าเรียนวันนี้ แตะ "ยืนยันเข้าเรียนวันนี้" ด้านบนได้เลยครับ
      </div>
    `;
  } else {
    attending.forEach(st => {
      const div = document.createElement('div');
      div.className = "p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2.5 shadow-2xs hover:bg-emerald-100/60 transition";
      div.innerHTML = `
        <div class="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0 shadow-2xs">
          ${st.name.charAt(0)}
        </div>
        <div class="min-w-0 flex-1">
          <strong class="text-xs sm:text-sm font-bold text-slate-900 block truncate">น้อง ${st.name}</strong>
          <span class="text-[10px] text-emerald-700 font-medium block">
            ${st.time ? `ยืนยัน: ${st.time}` : 'ยืนยันแล้ว'}
          </span>
        </div>
      `;
      attendingListEl.appendChild(div);
    });
  }

  leaveListEl.innerHTML = '';
  if (leave.length === 0) {
    leaveListEl.innerHTML = `
      <div class="col-span-full p-3 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
        ไม่มีรายการแจ้งลาในวันนี้
      </div>
    `;
  } else {
    leave.forEach(st => {
      const div = document.createElement('div');
      div.className = "p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2 shadow-2xs";
      div.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-6 h-6 rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0">
            ${st.name.charAt(0)}
          </span>
          <div class="min-w-0">
            <span class="text-xs font-bold text-slate-800 block truncate">น้อง ${st.name}</span>
            <span class="text-[10px] text-amber-700 block truncate">${st.reason || 'ลาหยุด'}</span>
          </div>
        </div>
        <span class="text-[10px] font-mono text-slate-400 flex-shrink-0">${st.time || ''}</span>
      `;
      leaveListEl.appendChild(div);
    });
  }

  unconfirmedListEl.innerHTML = '';
  unconfirmed.forEach(st => {
    const span = document.createElement('span');
    span.className = "px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200";
    span.innerText = `น้อง ${st.name}`;
    unconfirmedListEl.appendChild(span);
  });

  if (typeof renderParentClassmatesList === 'function') renderParentClassmatesList();
  lucide.createIcons();
}

function toggleUnconfirmedList() {
  const el = document.getElementById('boardUnconfirmedList');
  const btn = document.getElementById('btnToggleUnconfirmed');
  if (!el || !btn) return;
  if (el.classList.contains('hidden')) {
    el.classList.remove('hidden');
    btn.innerText = 'ซ่อนรายชื่อ';
  } else {
    el.classList.add('hidden');
    btn.innerText = 'แสดงรายชื่อทั้งหมด';
  }
}

// DBO Basketball Academy - Post-Training & Attendance Records
function renderTeachingRecordsList(filterMonth = null) {
  const container = document.getElementById('teachingRecordsList');
  const countEl = document.getElementById('totalTeachingRecordsCount');
  if (!container) return;

  filterMonth ??= document.getElementById('filterRecordMonth')?.value;
  let records = [...teachingRecords];
  if (filterMonth) {
    records = records.filter(r => r.date && r.date.startsWith(filterMonth));
  }

  if (countEl) countEl.innerText = records.length;

  if (records.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center text-slate-400 space-y-3 bg-white rounded-2xl border border-slate-200">
        <i data-lucide="clipboard-list" class="w-12 h-12 mx-auto text-slate-300"></i>
        <div>
          <p class="font-bold text-slate-700 text-sm">ยังไม่มีรายการบันทึกการสอน (No Training Records)</p>
          <p class="text-xs text-slate-500 mt-1">กดปุ่ม "+ บันทึกเช็คชื่อใหม่ (New Record)" ด้านบน เพื่อบันทึกการฝึกซ้อมและเช็คชื่อนักเรียน</p>
        </div>
        <button type="button" onclick="openNewTeachingRecordModal()" class="btn-touch px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="plus-circle" class="w-4 h-4"></i>
          <span>+ สร้าง New Record แรก</span>
        </button>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = '';
  records.forEach((rec) => {
    const card = document.createElement('div');
    card.className = "card-clean compact-record";

    const parts = (rec.date || '').split('-');
    let dateStr = rec.date;
    let dayOfWeekName = '';
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      const thaiDays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
      const thaiMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
      dayOfWeekName = thaiDays[d.getDay()] || '';
      dateStr = `${dayOfWeekName}ที่ ${d.getDate()} ${thaiMonths[d.getMonth()]} ${d.getFullYear() + 543}`;
    }

    const attendingStudents = rec.attendingStudents || [];
    const leaveStudents = rec.leaveStudents || [];
    const walkInStudents = rec.walkInStudents || [];
    const asstPresent = rec.assistantCoachesPresent || [];

    const getCleanStudentName = (st) => {
      if (!st) return 'นักเรียน';
      const match = students.find(s => s && Number(s.id) === Number(st.id));
      if (match && match.name && !match.name.includes('?')) return match.name;
      if (st.name && !st.name.includes('?')) return st.name;
      return match ? match.name : (st.name || 'นักเรียน');
    };

    const cleanSlot = (!rec.slot || rec.slot.includes('?') || rec.slot.includes('17:00 - 18:30')) ? 'คลาสปกติ 17:30 - 19:30 น.' : rec.slot;
    const cleanCoach = (!rec.coach || rec.coach.includes('?')) ? 'โค้ชโอ๊ต (Head Coach)' : rec.coach;

    const attendingChips = attendingStudents.map(st => `
      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        <span>น้อง ${escapeHtml(getCleanStudentName(st))}</span>
      </span>
    `).join('') || (walkInStudents.length === 0 ? '<span class="text-xs text-slate-400 italic">ไม่มีนักเรียนมาเรียน</span>' : '');

    const walkInChips = walkInStudents.map(w => `
      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-50 text-sky-900 border border-sky-200">
        <span class="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
        <span>${escapeHtml(w.name)} (รายครั้ง${w.note ? ' · ' + escapeHtml(w.note) : ''})</span>
      </span>
    `).join('');

    const leaveChips = leaveStudents.map(st => `
      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
        <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
        <span>น้อง ${escapeHtml(getCleanStudentName(st))} (ลา)</span>
      </span>
    `).join('');

    const asstSummaryLine = asstPresent.length > 0
      ? `<div class="flex flex-wrap items-center gap-1.5 mb-2">${asstPresent.map(a => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-nike-cloud text-nike-ink border border-nike-hairlineSoft"><span class="w-1.5 h-1.5 rounded-full bg-[#241044]"></span>ผู้ช่วย: ${escapeHtml(a.name)}</span>`).join('')}</div>`
      : '';

    const totalPresent = attendingStudents.length + walkInStudents.length;

    card.innerHTML = `
      <header class="compact-record-heading">
        <strong>${escapeHtml(dateStr || '')}</strong>
        <p>${escapeHtml(cleanSlot)}</p>
      </header>
      <details class="compact-record-detail">
        <summary>
          <span>มาเรียน <strong>${totalPresent}</strong>${walkInStudents.length ? ` (รายครั้ง <strong>${walkInStudents.length}</strong>)` : ''} · ลา <strong>${leaveStudents.length}</strong>${asstPresent.length ? ` · ผู้ช่วย <strong>${asstPresent.length}</strong>` : ''}</span>
          <i data-lucide="chevron-down" aria-hidden="true"></i>
        </summary>
        <p class="compact-record-note">${escapeHtml(cleanCoach)}${rec.topic ? ' · ' + escapeHtml(rec.topic) : ''}</p>
        ${asstSummaryLine}
        <div class="compact-record-names">${attendingChips} ${walkInChips} ${leaveChips}</div>
      </details>

      <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="openEditTeachingRecordModal('${rec.id}')" class="btn-touch px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5 transition cursor-pointer shadow-2xs">
            <i data-lucide="edit-3" class="w-3.5 h-3.5 text-emerald-400"></i>
            <span>แก้ไข</span>
          </button>
          <button type="button" onclick="copyTeachingRecordSummary('${rec.id}')" class="btn-touch px-3 bg-nike-cloud text-nike-ink flex gap-2">
            <i data-lucide="copy"></i><span>สรุปหลังซ้อม</span>
          </button>
          <button type="button" onclick="resendTeachingRecordNotifications('${rec.id}')" class="btn-touch px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1.5 transition cursor-pointer" title="ส่งการแจ้งเตือนไปยังเครื่องผู้ปกครองอีกครั้ง">
            <i data-lucide="bell-ring" class="w-3.5 h-3.5 text-slate-500"></i>
            <span>แจ้งอีกครั้ง</span>
          </button>
        </div>

        <button type="button" onclick="deleteTeachingRecord('${rec.id}')" class="btn-touch px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 hover:border-rose-300 flex items-center gap-1 transition cursor-pointer" title="ลบ Record นี้ และคืนสิทธิ์ให้นักเรียน">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          <span>ลบและคืนสิทธิ์</span>
        </button>
      </div>
    `;

    container.appendChild(card);
  });
  lucide.createIcons();
}

function filterTeachingRecordsByMonth(monthVal) {
  renderTeachingRecordsList(monthVal);
}

function resetRecordMonthFilter() {
  const el = document.getElementById('filterRecordMonth');
  if (el) el.value = '';
  renderTeachingRecordsList();
}

function openNewTeachingRecordModal(dateKey = activeAttendanceDate || getTodayDateKey()) {
  if (!isCoachAuth) return;
  const modal = document.getElementById('teachingRecordModal');
  if (!modal) return;

  document.getElementById('editingRecordId').value = '';
  document.getElementById('recordModalTitle').innerText = 'เช็กชื่อรอบใหม่';
  
  document.getElementById('recordDateInput').value = dateKey;

  modalCustomLeadCoaches = [];
  const defaultCoach = currentStaff
    ? (currentStaff.role.includes('ผู้ช่วย')
        ? 'ผู้ช่วยโค้ช (Assistant)'
        : (currentStaff.name.includes('โอ๊ค') ? 'โค้ชโอ๊ค (Head Coach)' : 'โค้ชโอ๊ต (Head Coach)'))
    : 'โค้ชโอ๊ต (Head Coach)';
  populateRecordLeadCoaches([defaultCoach]);

  selectTeachingSlot(dateKey);
  if (openExistingTeachingSlot(dateKey)) return;

  document.getElementById('recordTopicInput').value = '';
  document.getElementById('recordStudentSearchInput').value = '';

  modalWalkInStudents = [];
  modalCustomAssistants = [];
  populateRecordAssistantCoaches([]);
  renderRecordWalkInList();
  populateRecordChecklist(getPendingAttendanceForSlot(dateKey));

  modal.classList.remove('hidden');
  modal.firstElementChild.scrollTop = 0;
  lucide.createIcons();
}

function selectTeachingSlot(dateKey) {
  const date = new Date(dateKey + 'T12:00:00Z');
  const slot = document.getElementById('recordSlotSelect');
  slot.selectedIndex = date.getUTCDay() === 6 ? 2 : 0;
}

function getPendingAttendanceForSlot(dateKey) {
  const slot = normalizeTeachingSlot(document.getElementById('recordSlotSelect').value);
  return Object.fromEntries(Object.entries(dailyAttendance[dateKey] || {}).filter(([, entry]) =>
    entry?.updatedBy === 'parent' && (!entry.slot || normalizeTeachingSlot(entry.slot) === slot)
  ));
}

function openExistingTeachingSlot(dateKey) {
  const slot = normalizeTeachingSlot(document.getElementById('recordSlotSelect').value);
  const existing = teachingRecords.find(record => record.date === dateKey && normalizeTeachingSlot(record.slot) === slot);
  if (!existing) return false;
  openEditTeachingRecordModal(existing.id);
  return true;
}

function changeTeachingRecordSlot() {
  if (document.getElementById('editingRecordId').value) return;
  const dateKey = document.getElementById('recordDateInput').value;
  if (!isAttendanceDateKey(dateKey) || openExistingTeachingSlot(dateKey)) return;
  populateRecordChecklist(getPendingAttendanceForSlot(dateKey));
  filterRecordStudents(document.getElementById('recordStudentSearchInput').value);
  lucide.createIcons();
}

function changeTeachingRecordDate() {
  if (document.getElementById('editingRecordId').value) return;
  const dateKey = document.getElementById('recordDateInput').value;
  if (!isAttendanceDateKey(dateKey)) return;
  selectTeachingSlot(dateKey);
  changeTeachingRecordSlot();
}

function openEditTeachingRecordModal(recordId) {
  if (!isCoachAuth) return;
  const modal = document.getElementById('teachingRecordModal');
  if (!modal) return;

  const rec = teachingRecords.find(r => r.id === recordId);
  if (!rec) return;

  document.getElementById('editingRecordId').value = rec.id;
  document.getElementById('recordModalTitle').innerText = `แก้ไขรอบซ้อม (${rec.date})`;
  document.getElementById('recordDateInput').value = rec.date || getTodayDateKey();
  
  const slotSelect = document.getElementById('recordSlotSelect');
  if (slotSelect && rec.slot) {
    if (!Array.from(slotSelect.options).some(option => option.value === rec.slot)) {
      slotSelect.add(new Option(rec.slot, rec.slot));
    }
    slotSelect.value = rec.slot;
  }

  modalCustomLeadCoaches = [];
  populateRecordLeadCoaches(parseLeadCoachesFromRecord(rec.coach, rec.coaches));

  document.getElementById('recordTopicInput').value = rec.topic || '';
  document.getElementById('recordStudentSearchInput').value = '';

  const stateMap = {};
  (rec.attendingStudents || []).forEach(st => {
    stateMap[st.id] = { status: 'attending' };
  });
  (rec.leaveStudents || []).forEach(st => {
    stateMap[st.id] = { status: 'leave' };
  });

  modalWalkInStudents = Array.isArray(rec.walkInStudents) ? rec.walkInStudents.map(w => ({ ...w })) : [];
  modalCustomAssistants = [];
  populateRecordAssistantCoaches(rec.assistantCoachesPresent || []);
  renderRecordWalkInList();
  populateRecordChecklist(stateMap);

  modal.classList.remove('hidden');
  modal.firstElementChild.scrollTop = 0;
  lucide.createIcons();
}

// ========================================================
// Multi-select Lead Coaches, Assistant Coaches Check-in & Walk-in Students
// ========================================================
const PRESET_LEAD_COACHES = ['โค้ชโอ๊ต (Head Coach)', 'โค้ชโอ๊ค (Head Coach)', 'ผู้ช่วยโค้ช (Assistant)'];
let modalSelectedLeadCoaches = ['โค้ชโอ๊ต (Head Coach)'];
let modalCustomLeadCoaches = [];

function normalizeLeadCoachName(name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  if (clean === 'โค้ชโอ๊ต') return 'โค้ชโอ๊ต (Head Coach)';
  if (clean === 'โค้ชโอ๊ค') return 'โค้ชโอ๊ค (Head Coach)';
  return clean;
}

function parseLeadCoachesFromRecord(coachStr, coachesArr) {
  const rawList = Array.isArray(coachesArr) && coachesArr.length > 0
    ? coachesArr
    : String(coachStr || '').split(/\s*(?:,|&|\+)\s*/);
  const seen = new Set();
  const result = [];
  rawList.forEach(item => {
    const norm = normalizeLeadCoachName(item);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
    }
  });
  return result.length > 0 ? result : ['โค้ชโอ๊ต (Head Coach)'];
}

function syncHiddenLeadCoachInput() {
  const coachInput = document.getElementById('recordCoachSelect');
  if (coachInput) {
    coachInput.value = modalSelectedLeadCoaches.join(', ');
  }
}

function populateRecordLeadCoaches(selectedList = ['โค้ชโอ๊ต (Head Coach)']) {
  const seen = new Set();
  modalSelectedLeadCoaches = [];
  (Array.isArray(selectedList) ? selectedList : [selectedList]).forEach(c => {
    const norm = normalizeLeadCoachName(c);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      modalSelectedLeadCoaches.push(norm);
      if (!PRESET_LEAD_COACHES.includes(norm) && !modalCustomLeadCoaches.includes(norm)) {
        modalCustomLeadCoaches.push(norm);
      }
    }
  });
  syncHiddenLeadCoachInput();
  renderRecordLeadCoachesUI();
}

function renderRecordLeadCoachesUI() {
  const container = document.getElementById('recordLeadCoachesContainer');
  const countBadge = document.getElementById('recordModalLeadCoachCount');
  if (countBadge) countBadge.innerText = `${modalSelectedLeadCoaches.length} คน`;
  if (!container) return;

  const allOptions = [...PRESET_LEAD_COACHES, ...modalCustomLeadCoaches.filter(c => !PRESET_LEAD_COACHES.includes(c))];
  container.innerHTML = allOptions.map(coachName => {
    const isSelected = modalSelectedLeadCoaches.includes(coachName);
    const safeName = typeof escapeHtml === 'function' ? escapeHtml(coachName) : coachName;
    const attrName = safeName.replace(/'/g, "\\'");
    return `
      <button type="button" onclick="toggleRecordLeadCoach('${attrName}')" aria-pressed="${isSelected}" class="hit-44 h-9 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${isSelected ? 'bg-[#241044] text-white border-[#241044]' : 'bg-white text-nike-ink border-nike-hairlineSoft hover:bg-nike-cloud'}">
        <span class="w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${isSelected ? 'bg-[#DEB95B] text-[#241044] font-bold' : 'bg-nike-cloud text-nike-mute'}">${isSelected ? '✓' : '+'}</span>
        <span>${safeName}</span>
      </button>
    `;
  }).join('');
}

function toggleRecordLeadCoach(coachName) {
  const norm = normalizeLeadCoachName(coachName);
  if (!norm) return;
  const idx = modalSelectedLeadCoaches.indexOf(norm);
  if (idx >= 0) {
    modalSelectedLeadCoaches.splice(idx, 1);
  } else {
    modalSelectedLeadCoaches.push(norm);
  }
  syncHiddenLeadCoachInput();
  renderRecordLeadCoachesUI();
}

function addCustomLeadCoachToRecord() {
  const input = document.getElementById('recordCustomLeadCoachInput');
  if (!input) return;
  const name = normalizeLeadCoachName(input.value);
  if (!name) {
    input.focus();
    return;
  }
  if (!PRESET_LEAD_COACHES.includes(name) && !modalCustomLeadCoaches.includes(name)) {
    modalCustomLeadCoaches.push(name);
  }
  if (!modalSelectedLeadCoaches.includes(name)) {
    modalSelectedLeadCoaches.push(name);
  }
  input.value = '';
  syncHiddenLeadCoachInput();
  renderRecordLeadCoachesUI();
}

let modalWalkInStudents = [];
let modalSelectedAssistants = [];
let modalCustomAssistants = [];

function getSafeAssistantCount(asst) {
  if (typeof getAssistantSessionCount === 'function') return getAssistantSessionCount(asst);
  if (!asst) return 0;
  if (typeof asst.teachingCount === 'number' && Number.isFinite(asst.teachingCount)) {
    return Math.max(0, Math.round(asst.teachingCount));
  }
  return Array.isArray(asst.workLogs) ? asst.workLogs.length : 0;
}

function adjustAssistantCountFromRecordModal(asstId, delta) {
  if (typeof adjustAssistantSessionCount === 'function') {
    adjustAssistantSessionCount(asstId, delta);
  }
}

function populateRecordAssistantCoaches(selectedList = []) {
  modalSelectedAssistants = Array.isArray(selectedList) ? selectedList.map(a => ({ id: String(a.id || a.name), name: String(a.name || '') })) : [];
  const baseList = (typeof assistantCoaches !== 'undefined' && Array.isArray(assistantCoaches)) ? assistantCoaches : [];

  // Preserve any custom assistant names that aren't in baseList
  modalSelectedAssistants.forEach(sel => {
    const inBase = baseList.some(b => String(b.id) === sel.id || b.name === sel.name);
    const inCustom = modalCustomAssistants.some(c => c.id === sel.id || c.name === sel.name);
    if (!inBase && !inCustom && sel.name) {
      modalCustomAssistants.push({ id: sel.id, name: sel.name });
    }
  });

  renderRecordAssistantCoachesUI();
}

function renderRecordAssistantCoachesUI() {
  const container = document.getElementById('recordAssistantCoachesContainer');
  const countBadge = document.getElementById('recordModalAsstCount');
  const payoutAlertEl = document.getElementById('recordAsstPayoutAlert');
  if (countBadge) countBadge.innerText = `${modalSelectedAssistants.length} คน`;
  if (!container) return;

  const editingId = document.getElementById('editingRecordId')?.value || '';
  const canAdjust = !(typeof currentStaff !== 'undefined' && currentStaff && currentStaff.isAssistant);
  const baseList = (typeof assistantCoaches !== 'undefined' && Array.isArray(assistantCoaches)) ? assistantCoaches : [];

  if (baseList.length === 0 && modalCustomAssistants.length === 0) {
    container.innerHTML = '<span class="text-[11px] text-slate-400 italic">ยังไม่มีรายชื่อผู้ช่วยโค้ช (พิมพ์เพิ่มด้านล่างได้)</span>';
    if (payoutAlertEl) payoutAlertEl.classList.add('hidden');
    return;
  }

  const dueAlerts = [];

  const baseRowsHtml = baseList.map(asst => {
    const isSelected = modalSelectedAssistants.some(s => String(s.id) === String(asst.id) || s.name === asst.name);
    const baseCount = getSafeAssistantCount(asst);
    const hadLogInRec = Boolean(editingId && Array.isArray(asst.workLogs) && asst.workLogs.some(l => l.recordId === editingId));
    let previewCount = baseCount;
    let deltaText = '';
    if (!editingId && isSelected) {
      previewCount = baseCount + 1;
      deltaText = '+1 รอบนี้';
    } else if (editingId && isSelected && !hadLogInRec) {
      previewCount = baseCount + 1;
      deltaText = '+1 รอบนี้';
    } else if (editingId && !isSelected && hadLogInRec) {
      previewCount = Math.max(0, baseCount - 1);
      deltaText = '-1';
    }

    const isDue = previewCount >= 10;
    if (isDue) {
      dueAlerts.push(`${asst.name} (${previewCount}/10 ครั้ง)`);
    }

    const safeName = typeof escapeHtml === 'function' ? escapeHtml(asst.name) : asst.name;
    const safeId = typeof escapeHtml === 'function' ? escapeHtml(String(asst.id)) : String(asst.id);
    const attrId = safeId.replace(/'/g, "\\'");
    const attrName = safeName.replace(/'/g, "\\'");

    const counterBadge = isDue
      ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-300">สอน ${previewCount}/10 ครั้ง${deltaText ? ` (${deltaText})` : ''} 🔔 ครบ 10 ครั้งจ่ายค่าสอน!</span>`
      : `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${isSelected ? 'bg-[#DEB95B]/25 text-[#241044] border border-[#DEB95B]/60' : 'bg-slate-100 text-slate-600 border border-slate-200'}">สอนแล้ว ${previewCount}/10 ครั้ง${deltaText ? ` (${deltaText})` : ''}</span>`;

    const adjustControls = canAdjust ? `
      <div class="inline-flex items-center gap-1 flex-shrink-0 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
        <button type="button" onclick="adjustAssistantCountFromRecordModal('${attrId}', -1)" title="ลด 1 ครั้ง" class="hit-44 w-7 h-7 rounded-md bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer border border-slate-200">-</button>
        <span class="w-6 text-center font-mono text-xs font-bold text-slate-900">${baseCount}</span>
        <button type="button" onclick="adjustAssistantCountFromRecordModal('${attrId}', 1)" title="เพิ่ม 1 ครั้ง" class="hit-44 w-7 h-7 rounded-md bg-white hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer border border-slate-200">+</button>
      </div>
    ` : '';

    return `
      <div class="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl border transition-colors ${isDue ? 'bg-amber-50/70 border-amber-300' : (isSelected ? 'bg-white border-[#241044]/40' : 'bg-white border-slate-200')}">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <button type="button" onclick="toggleRecordAssistantCoach('${attrId}', '${attrName}')" aria-pressed="${isSelected}" class="hit-44 h-8 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${isSelected ? 'bg-[#241044] text-white border-[#241044]' : 'bg-white text-nike-ink border-nike-hairlineSoft hover:bg-nike-cloud'}">
            <span class="w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${isSelected ? 'bg-[#DEB95B] text-[#241044] font-bold' : 'bg-nike-cloud text-nike-mute'}">${isSelected ? '✓' : '+'}</span>
            <span>${safeName}</span>
          </button>
          ${counterBadge}
        </div>
        ${adjustControls}
      </div>
    `;
  }).join('');

  const customPillsHtml = modalCustomAssistants.length > 0 ? `
    <div class="flex flex-wrap gap-1.5 pt-1">
      ${modalCustomAssistants.map(asst => {
        const isSelected = modalSelectedAssistants.some(s => String(s.id) === String(asst.id) || s.name === asst.name);
        const safeName = typeof escapeHtml === 'function' ? escapeHtml(asst.name) : asst.name;
        const safeId = typeof escapeHtml === 'function' ? escapeHtml(String(asst.id)) : String(asst.id);
        return `
          <button type="button" onclick="toggleRecordAssistantCoach('${safeId.replace(/'/g, "\\'")}', '${safeName.replace(/'/g, "\\'")}')" aria-pressed="${isSelected}" class="hit-44 h-8 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${isSelected ? 'bg-[#241044] text-white border-[#241044]' : 'bg-white text-nike-ink border-nike-hairlineSoft hover:bg-nike-cloud'}">
            <span class="w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${isSelected ? 'bg-[#DEB95B] text-[#241044] font-bold' : 'bg-nike-cloud text-nike-mute'}">${isSelected ? '✓' : '+'}</span>
            <span>${safeName}</span>
          </button>
        `;
      }).join('')}
    </div>
  ` : '';

  container.innerHTML = baseRowsHtml + customPillsHtml;

  if (payoutAlertEl) {
    if (dueAlerts.length > 0) {
      const safeAlerts = typeof escapeHtml === 'function' ? escapeHtml(dueAlerts.join(', ')) : dueAlerts.join(', ');
      payoutAlertEl.innerHTML = `
        <span>🔔 <strong>แจ้งเตือนจ่ายค่าสอน (ครบ 10 ครั้ง):</strong> ${safeAlerts}</span>
        ${canAdjust ? `<button type="button" onclick="if(typeof openAssistantCoachModal==='function') openAssistantCoachModal();" class="px-2 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold whitespace-nowrap cursor-pointer">จัดการจ่ายค่าสอน</button>` : ''}
      `;
      payoutAlertEl.classList.remove('hidden');
    } else {
      payoutAlertEl.classList.add('hidden');
      payoutAlertEl.innerHTML = '';
    }
  }
}

function toggleRecordAssistantCoach(asstId, asstName) {
  const idx = modalSelectedAssistants.findIndex(s => String(s.id) === String(asstId) || s.name === asstName);
  if (idx >= 0) {
    modalSelectedAssistants.splice(idx, 1);
  } else {
    modalSelectedAssistants.push({ id: String(asstId), name: asstName });
  }
  renderRecordAssistantCoachesUI();
}

function addCustomAssistantToRecord() {
  const input = document.getElementById('recordCustomAsstInput');
  if (!input) return;
  const name = input.value.trim().replace(/\s+/g, ' ');
  if (!name) {
    input.focus();
    return;
  }
  const customId = 'asst_custom_' + Date.now().toString(36);
  const existsInCustom = modalCustomAssistants.some(c => c.name.toLowerCase() === name.toLowerCase());
  const baseList = (typeof assistantCoaches !== 'undefined' && Array.isArray(assistantCoaches)) ? assistantCoaches : [];
  const existingBase = baseList.find(b => (b.name || '').toLowerCase() === name.toLowerCase());
  if (existingBase) {
    if (!modalSelectedAssistants.some(s => String(s.id) === String(existingBase.id))) {
      modalSelectedAssistants.push({ id: String(existingBase.id), name: existingBase.name });
    }
  } else if (!existsInCustom) {
    modalCustomAssistants.push({ id: customId, name });
    modalSelectedAssistants.push({ id: customId, name });
  }
  input.value = '';
  renderRecordAssistantCoachesUI();
}

function renderRecordWalkInList() {
  const container = document.getElementById('recordWalkInListContainer');
  const countBadge = document.getElementById('recordModalWalkInCount');
  const sumBadge = document.getElementById('recordModalWalkInSummaryCount');
  if (countBadge) countBadge.innerText = `${modalWalkInStudents.length} คน`;
  if (sumBadge) sumBadge.innerText = modalWalkInStudents.length;
  if (!container) return;

  if (modalWalkInStudents.length === 0) {
    container.innerHTML = '<span class="text-[11px] text-nike-mute italic">ยังไม่มีนักเรียนรายครั้งในรอบนี้</span>';
    return;
  }

  container.innerHTML = modalWalkInStudents.map(w => {
    const safeName = typeof escapeHtml === 'function' ? escapeHtml(w.name) : w.name;
    const safeNote = w.note ? (typeof escapeHtml === 'function' ? escapeHtml(w.note) : w.note) : '';
    const safeId = typeof escapeHtml === 'function' ? escapeHtml(w.id) : w.id;
    return `
      <span class="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-semibold bg-white text-nike-ink border border-nike-hairlineSoft">
        <span class="w-1.5 h-1.5 rounded-full bg-[#241044]"></span>
        <span>${safeName}${safeNote ? ` <small class="font-normal text-nike-mute">(${safeNote})</small>` : ''}</span>
        <button type="button" onclick="removeWalkInStudentFromRecord('${safeId}')" aria-label="ลบ ${safeName}" class="hit-44 w-6 h-6 rounded-full hover:bg-rose-100 text-nike-mute hover:text-rose-600 inline-flex items-center justify-center cursor-pointer">✕</button>
      </span>
    `;
  }).join('');
}

function addWalkInStudentToRecord() {
  const nameInput = document.getElementById('recordWalkInNameInput');
  const noteInput = document.getElementById('recordWalkInNoteInput');
  if (!nameInput) return;
  const rawName = nameInput.value.trim().replace(/\s+/g, ' ');
  if (!rawName) {
    nameInput.focus();
    if (typeof showToast === 'function') showToast('กรุณาพิมพ์ชื่อนักเรียนรายครั้งก่อนกดเพิ่ม');
    return;
  }
  const note = noteInput ? noteInput.value.trim() : '';
  modalWalkInStudents.push({
    id: 'walkin_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
    name: rawName,
    note
  });
  nameInput.value = '';
  if (noteInput) noteInput.value = '';
  renderRecordWalkInList();
  updateRecordModalCounts();
  nameInput.focus();
}

function removeWalkInStudentFromRecord(walkInId) {
  modalWalkInStudents = modalWalkInStudents.filter(w => w.id !== walkInId);
  renderRecordWalkInList();
  updateRecordModalCounts();
}

function openQuickAddStudentFromCheckin() {
  window.__returnToTeachingRecordModal = true;
  if (typeof openAddNewStudentModal === 'function') {
    openAddNewStudentModal();
  }
}

function closeTeachingRecordModal() {
  const modal = document.getElementById('teachingRecordModal');
  if (modal) modal.classList.add('hidden');
}

function populateRecordChecklist(stateMap = {}) {
  const container = document.getElementById('recordStudentChecklistContainer');
  if (!container) return;

  container.innerHTML = '';
  const sorted = [...students].sort((a, b) => {
    const nameA = (a.name || '').replace(/^น้อง\s*/, '').trim();
    const nameB = (b.name || '').replace(/^น้อง\s*/, '').trim();
    return nameA.localeCompare(nameB, 'th');
  });

  sorted.forEach(s => {
    const cleanName = (s.name || '').replace(/^น้อง\s*/, '').trim();
    const row = document.createElement('div');
    row.className = "record-student-row flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition border-b border-slate-50";
    row.setAttribute('data-student-id', s.id);
    row.setAttribute('data-student-name', cleanName.toLowerCase());

    const currentStatus = (stateMap[s.id] && stateMap[s.id].status) || 'absent';
    row.dataset.status = ['attending', 'leave'].includes(currentStatus) ? currentStatus : 'absent';
    let quotaSubtextHtml = '';
    if (s.courseType === 'monthly') {
      const mStatus = (typeof getMonthlyCycleStatus === 'function') ? getMonthlyCycleStatus(s) : null;
      const mAtt = (typeof getMonthlyAttendanceCount === 'function') ? getMonthlyAttendanceCount(s) : { count: 0 };
      const mColor = mStatus && mStatus.isDue ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold';
      quotaSubtextHtml = `<span class="${mColor}">รายเดือน • มาซ้อมรอบนี้ ${mAtt.count} ครั้ง</span>${mStatus ? ` • ตัดรอบ ${mStatus.cutoffThaiShort}` : ''}`;
    } else if (s.courseType === 'saturday') {
      const satRem = s.saturdayRemaining !== undefined ? s.saturdayRemaining : 0;
      const satColor = satRem > 1 ? 'text-indigo-700 font-bold' : (satRem === 1 ? 'text-amber-700 font-bold' : 'text-rose-700 font-bold');
      quotaSubtextHtml = `เสาร์คงเหลือ: <span class="${satColor}">${satRem} ครั้ง</span>`;
    } else {
      const rem = s.remaining !== undefined ? s.remaining : 0;
      const satRem = Number(s.saturdayRemaining || 0);
      const quotaColor = rem > 3 ? 'text-emerald-700' : (rem >= 1 ? 'text-amber-700' : 'text-rose-700 font-bold');
      const satColor = satRem >= 1 ? 'text-indigo-700' : 'text-rose-700 font-bold';
      const showSat = s.courseType === 'both' || satRem !== 0;
      quotaSubtextHtml = `คงเหลือ: <span class="${quotaColor}">${rem} ครั้ง</span>${showSat ? ` • <span class="${satColor}">เสาร์: ${satRem}</span>` : ''}`;
    }

    row.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0 pr-2">
        <span class="w-6 h-6 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-bold flex items-center justify-center flex-shrink-0">
          ${s.id}
        </span>
        <div class="min-w-0">
          <strong class="text-xs sm:text-sm font-bold text-slate-900 block truncate">น้อง ${cleanName}</strong>
          <span class="text-[10px] text-slate-500 font-mono">
            ${quotaSubtextHtml}
          </span>
        </div>
      </div>

      <div class="inline-flex rounded-lg p-0.5 bg-slate-100 border border-slate-200 text-xs flex-shrink-0">
        <button type="button" onclick="toggleRecordStudentStatus(${s.id}, 'attending')" data-record-status="attending" aria-pressed="${row.dataset.status === 'attending'}" class="btn-touch record-status-button">
          มาเรียน
        </button>
        <button type="button" onclick="toggleRecordStudentStatus(${s.id}, 'leave')" data-record-status="leave" aria-pressed="${row.dataset.status === 'leave'}" class="btn-touch record-status-button">
          ลา
        </button>
      </div>
    `;

    container.appendChild(row);
  });

  updateRecordModalCounts();
}

function toggleRecordStudentStatus(studentId, status) {
  const row = document.querySelector(`.record-student-row[data-student-id="${studentId}"]`);
  if (!row) return;
  const nextStatus = row.dataset.status === status ? 'absent' : status;
  setRecordStudentStatus(studentId, nextStatus, true);
}

function setRecordStudentStatus(studentId, status, updateCounts = true) {
  const row = document.querySelector(`.record-student-row[data-student-id="${studentId}"]`);
  if (!row) return;
  row.dataset.status = status;
  for (const button of row.querySelectorAll('[data-record-status]')) {
    button.setAttribute('aria-pressed', String(button.dataset.recordStatus === status));
  }
  if (updateCounts) updateRecordModalCounts();
}

function filterRecordStudents(query) {
  const rawQ = (query || '').trim().toLowerCase();
  const cleanQ = rawQ.replace(/^น้อง\s*/, '').trim();
  const rows = document.querySelectorAll('.record-student-row');
  rows.forEach(r => {
    const sName = (r.getAttribute('data-student-name') || '').toLowerCase();
    const cleanSName = sName.replace(/^น้อง\s*/, '').trim();
    const sId = r.getAttribute('data-student-id') || '';
    if (!rawQ || cleanSName.includes(cleanQ) || sName.includes(rawQ) || sId === rawQ || sId === cleanQ) {
      r.classList.remove('hidden');
    } else {
      r.classList.add('hidden');
    }
  });
}

function recordSelectAllAttending() {
  students.forEach(s => setRecordStudentStatus(s.id, 'attending', false));
  updateRecordModalCounts();
}

function recordClearAllAttendance() {
  students.forEach(s => setRecordStudentStatus(s.id, 'absent', false));
  updateRecordModalCounts();
}

function updateRecordModalCounts() {
  let attending = 0;
  let leave = 0;
  let absent = 0;

  for (const row of document.querySelectorAll('.record-student-row')) {
    if (row.dataset.status === 'attending') attending++;
    else if (row.dataset.status === 'leave') leave++;
    else absent++;
  }

  const elAtt = document.getElementById('recordModalAttendingCount');
  const elLeave = document.getElementById('recordModalLeaveCount');
  const elAbsent = document.getElementById('recordModalAbsentCount');
  if (elAtt) elAtt.innerText = attending;
  if (elLeave) elLeave.innerText = leave;
  if (elAbsent) elAbsent.innerText = absent;
}

function getRecordQuotaField(slot) {
  return (slot || '').includes('วันเสาร์') ? 'saturday' : 'regular';
}

function normalizeTeachingSlot(slot) {
  if (['คลาสปกติ 17:00 - 18:30 น.', '17:30 - 19:30 น. (คลาสปกติ)'].includes(slot)) return 'คลาสปกติ 17:30 - 19:30 น.';
  if (slot === '16:00 - 17:30 น. (คลาสวันเสาร์ Coach Oat)') return 'คลาสวันเสาร์ Team DBO 16:00 - 17:30 น.';
  return slot || '';
}

function getRecordQuotaChanges(previous, next) {
  const changes = new Map();
  for (const [record, delta] of [[previous, 1], [next, -1]]) {
    if (!record) continue;
    const course = getRecordQuotaField(record.slot);
    for (const studentId of new Set((record.attendingStudents || []).map(entry => String(entry.id)))) {
      const key = studentId + ':' + course;
      const change = changes.get(key) || { studentId, course, delta: 0 };
      change.delta += delta;
      changes.set(key, change);
    }
  }
  return [...changes.values()].filter(change => change.delta !== 0);
}

function updateRecordedAttendance(previous, next, time) {
  if (previous) {
    const entries = dailyAttendance[previous.date] || {};
    for (const person of [...(previous.attendingStudents || []), ...(previous.leaveStudents || [])]) {
      const entry = entries[person.id];
      if (entry?.recordId === previous.id || (entry && !entry.recordId && entry.updatedBy === previous.coach)) {
        const other = teachingRecords.find(record => record.id !== previous.id && record.date === previous.date &&
          [...(record.attendingStudents || []), ...(record.leaveStudents || [])].some(student => String(student.id) === String(person.id)));
        if (other) {
          const present = (other.attendingStudents || []).some(student => String(student.id) === String(person.id));
          entries[person.id] = { ...entry, status: present ? 'attending' : 'leave', recordId: other.id, updatedBy: other.coach, slot: other.slot };
        } else {
          delete entries[person.id];
        }
      }
    }
  }
  if (!next) return;
  dailyAttendance[next.date] ||= {};
  for (const [status, people] of [['attending', next.attendingStudents], ['leave', next.leaveStudents]]) {
    for (const person of people) {
      dailyAttendance[next.date][person.id] = {
        studentId: person.id, name: person.name, status, time,
        recordId: next.id, dateKey: next.date, slot: next.slot,
        updatedBy: next.coach, updatedAt: next.updatedAt
      };
    }
  }
}

async function saveTeachingRecordFromModal() {
  if (!isCoachAuth || document.getElementById('teachingRecordModal').classList.contains('hidden')) return;
  const editingId = document.getElementById('editingRecordId').value;
  const dateVal = document.getElementById('recordDateInput').value;
  const slotVal = document.getElementById('recordSlotSelect').value;
  const coachVal = (document.getElementById('recordCoachSelect')?.value || '').trim();
  const topicVal = document.getElementById('recordTopicInput').value.trim();
  const sendPushCheckbox = document.getElementById('recordSendPushCheckbox');
  const sendPush = sendPushCheckbox ? sendPushCheckbox.checked : true;

  if (!isAttendanceDateKey(dateVal) || !slotVal) {
    showToast('เลือกวันที่และรอบซ้อม');
    return;
  }
  if (!coachVal) {
    showToast('กรุณาเลือกโค้ชผู้สอนอย่างน้อย 1 คน');
    return;
  }

  const targetField = getRecordQuotaField(slotVal);
  const nowTs = Date.now();
  const existing = teachingRecords.find(record => record.date === dateVal && normalizeTeachingSlot(record.slot) === normalizeTeachingSlot(slotVal));
  const previousRecord = editingId ? teachingRecords.find(record => record.id === editingId) : null;
  if ((editingId && !previousRecord) || (existing && existing.id !== editingId)) {
    showToast('รอบนี้มีบันทึกอยู่แล้ว เปิดรายการเดิมเพื่อแก้ไข');
    return;
  }

  const studentById = new Map(students.map(student => [String(student.id), student]));
  const attending = [];
  const leave = [];
  for (const row of document.querySelectorAll('.record-student-row')) {
    const student = studentById.get(row.dataset.studentId);
    if (!student) continue;
    const entry = { id: student.id, name: student.name };
    if (row.dataset.status === 'attending') attending.push(entry);
    else if (row.dataset.status === 'leave') leave.push(entry);
  }

  const coachList = coachVal.split(/\s*,\s*/).map(c => c.trim()).filter(Boolean);
  const savedRecord = {
    id: previousRecord?.id || ('rec_' + dateVal.replace(/-/g, '') + '_' + nowTs.toString(36)),
    createdAt: previousRecord?.createdAt || nowTs,
    date: dateVal,
    slot: slotVal,
    coach: coachVal,
    coaches: coachList,
    topic: topicVal,
    attendingCount: attending.length,
    leaveCount: leave.length,
    attendingStudents: attending,
    leaveStudents: leave,
    walkInStudents: Array.isArray(modalWalkInStudents) ? modalWalkInStudents.map(w => ({ ...w })) : [],
    walkInCount: Array.isArray(modalWalkInStudents) ? modalWalkInStudents.length : 0,
    assistantCoachesPresent: Array.isArray(modalSelectedAssistants) ? modalSelectedAssistants.map(a => ({ ...a })) : [],
    updatedAt: nowTs
  };

  // Sync checked-in assistant coaches into assistantCoaches[].workLogs + increment teachingCount (+1 per session, alert at 10)
  const newlyDueAssistants = [];
  if (typeof assistantCoaches !== 'undefined' && Array.isArray(assistantCoaches)) {
    const dateStrThai = (typeof formatThaiDateShort === 'function') ? formatThaiDateShort(dateVal) : dateVal;
    const slotTimeMatch = (slotVal || '').match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
    const startT = slotTimeMatch ? (slotTimeMatch[1] + ' น.') : '17:30 น.';
    const endT = slotTimeMatch ? (slotTimeMatch[2] + ' น.') : '19:30 น.';
    assistantCoaches.forEach(asst => {
      if (!asst) return;
      if (!Array.isArray(asst.workLogs)) asst.workLogs = [];
      const hadLogBefore = asst.workLogs.some(l => l.recordId === savedRecord.id);
      const currentCount = getSafeAssistantCount(asst);
      asst.workLogs = asst.workLogs.filter(l => l.recordId !== savedRecord.id);
      const isCheckedIn = savedRecord.assistantCoachesPresent.some(p => String(p.id) === String(asst.id) || p.name === asst.name);
      if (isCheckedIn) {
        asst.workLogs.unshift({
          id: 'log_rec_' + savedRecord.id,
          recordId: savedRecord.id,
          dateKey: dateVal,
          dateStr: dateStrThai,
          startTime: startT,
          endTime: endT,
          status: 'completed',
          checkedByCoach: coachVal
        });
        if (!hadLogBefore) {
          asst.teachingCount = currentCount + 1;
          if (asst.teachingCount >= 10) {
            newlyDueAssistants.push({ name: asst.name, count: asst.teachingCount });
          }
        } else if (typeof asst.teachingCount !== 'number') {
          asst.teachingCount = currentCount;
        }
        asst.updatedAt = nowTs;
      } else if (hadLogBefore) {
        asst.teachingCount = Math.max(0, currentCount - 1);
        asst.updatedAt = nowTs;
      }
    });
  }

  for (const change of getRecordQuotaChanges(previousRecord, savedRecord)) {
    const student = studentById.get(change.studentId);
    if (!student) continue;
    // Monthly and walk-in (single) students do not deduct per-session quota
    if (student.courseType !== 'monthly' && student.courseType !== 'single') {
      const field = change.course === 'saturday' ? 'saturdayRemaining' : 'remaining';
      const beforeQuota = Number(student[field]) || 0;
      const afterQuota = beforeQuota + change.delta;
      student[field] = afterQuota;
      if (change.delta !== 0 && typeof appendStudentQuotaLog === 'function') {
        appendStudentQuotaLog(student, {
          delta: change.delta,
          course: change.course,
          action: change.delta < 0 ? 'เช็คชื่อเข้าเรียน' : 'คืนสิทธิ์ (แก้ไขบันทึก)',
          before: beforeQuota,
          after: afterQuota,
          actor: coachVal,
          note: dateVal
        });
      }
      syncSharedSiblingQuota(student, change.course);
    }
    student._updatedAt = nowTs;
    student._lastCoachActionAt = nowTs;
    student._isCoachAuthoritative = true;
  }

  if (previousRecord) teachingRecords = teachingRecords.map(record => record.id === previousRecord.id ? savedRecord : record);
  else teachingRecords.unshift(savedRecord);
  const nowTimeStr = new Date(nowTs).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.';
  updateRecordedAttendance(previousRecord, savedRecord, nowTimeStr);

  if (sendPush) {
    attending.forEach((a, i) => {
      const st = students.find(s => s.id === a.id);
      const remAfter = st ? (targetField === 'saturday' ? st.saturdayRemaining : st.remaining) : 0;
      setTimeout(() => {
        notifyAttendanceCheckIn(a.name, coachVal, nowTimeStr, remAfter, a.id);
      }, i * 200);
    });

    leave.forEach((l, i) => {
      setTimeout(() => {
        if (typeof notifyAttendanceLeave === 'function') {
          notifyAttendanceLeave(l.name, coachVal, nowTimeStr, l.id);
        }
      }, (attending.length + i) * 200);
    });

    const checkinPayload = {
      senderId: window.dboClientId,
      type: 'COACH_CHECKIN_EVENT',
      coachName: coachVal,
      dateKey: dateVal,
      attendingStudents: attending.map(a => {
        const st = students.find(s => s.id === a.id);
        const remAfter = st ? (targetField === 'saturday' ? st.saturdayRemaining : st.remaining) : 0;
        return { id: a.id, name: a.name, remaining: remAfter };
      }),
      leaveStudents: leave.map(l => ({ id: l.id, name: l.name })),
      timeStr: nowTimeStr
    };

    // 1. Cross-tab instant BroadcastChannel
    if (window.dboRealtimeBC) {
      try { window.dboRealtimeBC.postMessage(checkinPayload); } catch (e) {}
    }

    // 2. Real-time broadcast to Parent devices via MQTT
    if (typeof publishToMqttBrokers === 'function') {
      publishToMqttBrokers(REALTIME_SYNC_TOPIC, checkinPayload);
    }
  }

  saveState(true, `บันทึกการสอน & เช็คชื่อ (${dateVal}): มาเรียน ${attending.length} คน`, true);
  closeTeachingRecordModal();
  renderTeachingRecordsList();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderAssistantPayoutBanner === 'function') renderAssistantPayoutBanner();
  if (typeof updateAssistantDutyUI === 'function') updateAssistantDutyUI();
  updateSessionDateDisplay();
  renderDailyAttendanceBoard();
  if (loggedInStudent && typeof renderParentView === 'function') {
    renderParentView();
  }

  if (newlyDueAssistants.length > 0) {
    const dueMsg = newlyDueAssistants.map(d => `${d.name} (${d.count} ครั้ง)`).join(', ');
    if (typeof triggerTelegramPush === 'function') {
      triggerTelegramPush(`🔔 แจ้งเตือนจ่ายเงินค่าสอนผู้ช่วยโค้ช (ครบ 10 ครั้ง): ${dueMsg}`, 'Assistant Coach Payout Alert');
    }
    showToast(`🔔 แจ้งเตือนจ่ายค่าสอน: ${dueMsg} สอนครบ 10 ครั้งแล้ว!`);
  } else {
    showToast(`บันทึกแล้ว · มาเรียน ${attending.length} คน · ลา ${leave.length} คน`);
  }
}

function deleteTeachingRecord(recordId) {
  if (!isCoachAuth) return;
  const rec = teachingRecords.find(r => r.id === recordId);
  if (!rec) return;

  const count = (rec.attendingStudents || []).length;
  if (!confirm(`คุณต้องการลบ Record การสอนวันที่ "${rec.date}" (${rec.slot}) ใช่หรือไม่?\n\n* ระบบจะคืนสิทธิ์ (+1 ครั้ง) ให้กับนักเรียนที่มาเรียนในรอบนี้ทั้งหมด ${count} คนอัตโนมัติ`)) {
    return;
  }

  const nowTs = Date.now();
  for (const change of getRecordQuotaChanges(rec, null)) {
    const student = students.find(item => String(item.id) === change.studentId);
    if (!student) continue;
    if (student.courseType !== 'monthly' && student.courseType !== 'single') {
      const field = change.course === 'saturday' ? 'saturdayRemaining' : 'remaining';
      const beforeQuota = Number(student[field]) || 0;
      const afterQuota = beforeQuota + change.delta;
      student[field] = afterQuota;
      if (change.delta !== 0 && typeof appendStudentQuotaLog === 'function') {
        appendStudentQuotaLog(student, {
          delta: change.delta,
          course: change.course,
          action: 'ลบบันทึกการสอน (คืนสิทธิ์)',
          before: beforeQuota,
          after: afterQuota,
          note: rec.date
        });
      }
      syncSharedSiblingQuota(student, change.course);
    }
    student._updatedAt = nowTs;
    student._lastCoachActionAt = nowTs;
    student._isCoachAuthoritative = true;
  }

  // Clean up any auto-logged assistant coach workLogs linked to this deleted record
  if (typeof assistantCoaches !== 'undefined' && Array.isArray(assistantCoaches)) {
    assistantCoaches.forEach(asst => {
      if (asst && Array.isArray(asst.workLogs)) {
        const hadLog = asst.workLogs.some(l => l.recordId === rec.id);
        if (hadLog) {
          const prevCount = getSafeAssistantCount(asst);
          asst.workLogs = asst.workLogs.filter(l => l.recordId !== rec.id);
          asst.teachingCount = Math.max(0, prevCount - 1);
          asst.updatedAt = nowTs;
        }
      }
    });
  }

  teachingRecords = teachingRecords.filter(r => r.id !== recordId);
  updateRecordedAttendance(rec, null);
  saveState(true, `ลบ Record การสอนวันที่ ${rec.date} และคืนสิทธิ์นักเรียน`, true);
  renderTeachingRecordsList();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderAssistantPayoutBanner === 'function') renderAssistantPayoutBanner();
  if (typeof updateAssistantDutyUI === 'function') updateAssistantDutyUI();
  updateSessionDateDisplay();
  renderDailyAttendanceBoard();

  showToast(`ลบ Record วันที่ ${rec.date} และคืนสิทธิ์ให้นักเรียนเรียบร้อยแล้ว`);
}

function resendTeachingRecordNotifications(recordId) {
  const rec = teachingRecords.find(r => r.id === recordId);
  if (!rec) return;

  const attendees = rec.attendingStudents || [];
  if (attendees.length === 0) {
    showToast('ไม่มีรายชื่อนักเรียนที่เช็คชื่อเข้าเรียนใน Record นี้');
    return;
  }

  attendees.forEach((a, i) => {
    const st = students.find(s => s.id === a.id);
    const rem = st ? st.remaining : 0;
    setTimeout(() => {
      notifyAttendanceCheckIn(a.name, rec.coach || 'โค้ชโอ๊ต', '17:00 น.', rem, a.id);
    }, i * 250);
  });

  // Real-time broadcast to Parent devices via MQTT
  if (typeof publishToMqttBrokers === 'function') {
    publishToMqttBrokers(REALTIME_SYNC_TOPIC, {
      senderId: window.dboClientId,
      type: 'COACH_CHECKIN_EVENT',
      coachName: rec.coach || 'โค้ชโอ๊ต',
      dateKey: rec.date,
      attendingStudents: attendees.map(a => {
        const st = students.find(s => s.id === a.id);
        return { id: a.id, name: a.name, remaining: st ? st.remaining : 0 };
      }),
      leaveStudents: (rec.leaveStudents || []).map(l => ({ id: l.id, name: l.name })),
      timeStr: '17:00 น.'
    });
  }

  showToast(`ส่งการแจ้งเตือนไปยังเครื่อง ผปค ของนักเรียนทั้ง ${attendees.length} คน เรียบร้อยแล้ว`);
}
