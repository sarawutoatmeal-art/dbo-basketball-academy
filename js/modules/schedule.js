// ========================================================
// DBO Basketball Academy - Schedule & Calendar Module
// (Weekly Timetable, Master Monthly Calendar Grid, Day Schedule Modal)
// ========================================================

let currentCalendarMode = 'monthly';

function setCalendarMode(mode) {
  currentCalendarMode = mode;
  const wView = document.getElementById('calWeeklyView');
  const mView = document.getElementById('calMonthlyView');
  const btnW = document.getElementById('btnCalWeekly');
  const btnM = document.getElementById('btnCalMonthly');

  if (mode === 'weekly') {
    if (wView) wView.classList.remove('hidden');
    if (mView) mView.classList.add('hidden');
    if (btnW) btnW.className = 'px-3 py-1 rounded-lg text-xs font-semibold bg-white text-dbo-navy shadow-xs transition-all';
    if (btnM) btnM.className = 'px-3 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition-all';
    renderWeeklyScheduleView();
  } else {
    if (wView) wView.classList.add('hidden');
    if (mView) mView.classList.remove('hidden');
    if (btnM) btnM.className = 'px-3 py-1 rounded-lg text-xs font-semibold bg-white text-dbo-navy shadow-xs transition-all';
    if (btnW) btnW.className = 'px-3 py-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition-all';
    renderMasterCalendarGrid();
  }
  lucide.createIcons();
}

function renderMasterCalendar() {
  setCalendarMode(currentCalendarMode);
  renderWeeklyScheduleView();
}

function getDefaultDayCurriculum(dayOfWeek) {
  const ws = (typeof weeklySchedule !== 'undefined' && weeklySchedule) ? weeklySchedule : {};
  const def = (typeof defaultWeeklySchedule !== 'undefined' && defaultWeeklySchedule) ? defaultWeeklySchedule : {
    mon: { coaches: 'โค้ชโอ๊ต & โค้ชโอ๊ค', topic: 'Fundamental Dribbling & Sports Science Movement — การทรงตัว (Balance & Core), สปีดการเลี้ยงบอลสองมือ, Footwork การเปลี่ยนทิศทาง และเสริมสร้างกล้ามเนื้อมัดเล็ก' },
    tue: { coaches: 'โค้ชโอ๊ค & โค้ชโอ๊ต', topic: 'Passing Vision, Basketball IQ & Defensive Footwork — วิสัยทัศน์การส่งบอล, การอ่านพื้นที่ในสนาม (Spacing), ฟุตเวิร์กเกมรับ (Defensive slides) และการตัดสินใจ 2 on 1' },
    thu: { coaches: 'โค้ชโอ๊ต & โค้ชโอ๊ค', topic: 'Shooting Mechanics & Game Simulation — ฟอร์มการยิงบาส (Arc & Release Point), การเข้าทำแต้ม Finishing under pressure และจำลองสถานการณ์แข่งจริง Scrimmage' },
    sat: { coaches: 'โค้ชโอ๊ต (Head Coach)', topic: 'Sports Science Motor Skills & Agility — วิทยาศาสตร์การกีฬาสำหรับเด็ก ฝึกระบบประสาทสัมพันธ์ (Coordination), ความคล่องตัวด้วย Speed Ladders & Cones และสร้างความมั่นใจ' }
  };
  let cur;
  if (dayOfWeek === 1) cur = ws.mon || def.mon;
  else if (dayOfWeek === 2) cur = ws.tue || def.tue;
  else if (dayOfWeek === 4) cur = ws.thu || def.thu;
  else if (dayOfWeek === 6) cur = ws.sat || def.sat;
  else cur = { coaches: 'โค้ชโอ๊ต & โค้ชโอ๊ค', topic: 'ฝึกซ้อมทักษะบาสเกตบอลและทีมเวิร์ค DBO' };

  if (cur && cur.topic && cur.topic.includes('???')) {
    if (dayOfWeek === 1) cur = def.mon;
    else if (dayOfWeek === 2) cur = def.tue;
    else if (dayOfWeek === 4) cur = def.thu;
    else if (dayOfWeek === 6) cur = def.sat;
  }
  return cur;
}

function getDayCurriculumDetails(dateKey, dayOfWeek) {
  const override = (typeof calendarDayOverrides !== 'undefined' && calendarDayOverrides && calendarDayOverrides[dateKey])
    ? calendarDayOverrides[dateKey]
    : null;
  const base = getDefaultDayCurriculum(dayOfWeek);
  const topic = (override && override.topic && override.topic.trim())
    ? override.topic.trim()
    : ((override && override.title && override.isCustom) ? override.title.trim() : (base ? base.topic : ''));
  const coaches = (override && override.coaches && override.coaches.trim())
    ? override.coaches.trim()
    : (base ? base.coaches : 'โค้ชโอ๊ต & โค้ชโอ๊ค');
  return {
    topic,
    coaches,
    hasDailyCustomTopic: Boolean(override && override.topic && override.topic.trim())
  };
}

function getThisWeeksDatesMap() {
  const todayStr = (typeof getTodayDateKey === 'function') ? getTodayDateKey() : new Date().toISOString().slice(0, 10);
  const parts = todayStr.split('-');
  const refDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  const day = refDate.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  // Anchor to Monday of current week (if Sunday, use upcoming Monday)
  const diffToMon = (day === 0) ? 1 : (1 - day);
  const monDate = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + diffToMon);

  const makeInfo = (offsetDays) => {
    const d = new Date(monDate.getFullYear(), monDate.getMonth(), monDate.getDate() + offsetDays);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { dateObj: d, dateKey };
  };

  return {
    mon: makeInfo(0),
    tue: makeInfo(1),
    thu: makeInfo(3),
    sat: makeInfo(5)
  };
}

function buildWeeklyScheduleHtml() {
  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  const locale = isEn ? 'en-GB' : 'th-TH';
  const todayKey = getTodayDateKey();

  return Object.values(getThisWeeksDatesMap()).map(({ dateObj, dateKey }) => {
    const session = getTrainingDay(dateObj);
    const isOff = session.kind === 'canceled' || session.kind === 'activity';
    const override = calendarDayOverrides[dateKey];
    const cur = getDayCurriculumDetails(dateKey, session.weekday);
    // Topics are written "headline — details"; the details open with the day
    const headline = session.kind === 'canceled' ? (isEn ? 'Class canceled' : 'งดคลาส')
      : session.kind === 'activity' ? session.title
      : cur.topic.split(' — ')[0];
    const time = isEn ? String(session.time || '').replace(/\s*น\.$/, '') : session.time;
    const meta = [time, isOff ? override?.reason : cur.coaches].filter(text => text && text !== headline).join(' · ');
    const dateLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(dateObj);

    return `
      <button type="button" class="week-row" data-class-status="${session.kind}"${dateKey === todayKey ? ' aria-current="date"' : ''}
        onclick="openCalendarDayModal(${dateObj.getDate()}, ${session.weekday}, ${session.isSaturday}, ${session.isNormal}, '${dateKey}', true)">
        <span class="sr-only">${dateLabel}</span>
        <span class="week-row-date" aria-hidden="true">${new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(dateObj)}<strong>${dateObj.getDate()}</strong></span>
        <span class="week-row-info">
          <strong>${escapeHtml(headline)}</strong>
          <span>${escapeHtml(meta)}</span>
        </span>
        <i data-lucide="chevron-right" aria-hidden="true"></i>
      </button>`;
  }).join('');
}

function renderWeeklyScheduleView() {
  const isCoach = Boolean((typeof isCoachAuth !== 'undefined' && isCoachAuth) || (typeof currentStaff !== 'undefined' && currentStaff));
  const editBtn = document.getElementById('btnEditWeeklySchedule');
  if (editBtn) {
    editBtn.classList.toggle('hidden', !isCoach);
  }

  const themeBox = document.getElementById('weeklyThemeDisplayBanner');
  if (themeBox) {
    const themeText = (weeklySchedule && weeklySchedule.weekTheme) ? weeklySchedule.weekTheme.trim() : '';
    if (themeText) {
      themeBox.classList.remove('hidden');
      const span = document.getElementById('weeklyThemeDisplayText');
      if (span) span.textContent = themeText;
    } else {
      themeBox.classList.add('hidden');
    }
  }

  const container = document.getElementById('weeklyScheduleCardsContainer');
  if (container) {
    container.innerHTML = buildWeeklyScheduleHtml();
  }

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function openEditScheduleModal() {
  const modal = document.getElementById('editScheduleModal');
  if (!modal) return;
  const def = (typeof defaultWeeklySchedule !== 'undefined' && defaultWeeklySchedule) ? defaultWeeklySchedule : {
    mon: { coaches: 'โค้ชโอ๊ต & โค้ชโอ๊ค', topic: 'Fundamental Dribbling & Sports Science Movement — การทรงตัว (Balance & Core), สปีดการเลี้ยงบอลสองมือ, Footwork การเปลี่ยนทิศทาง และเสริมสร้างกล้ามเนื้อมัดเล็ก' },
    tue: { coaches: 'โค้ชโอ๊ค & โค้ชโอ๊ต', topic: 'Passing Vision, Basketball IQ & Defensive Footwork — วิสัยทัศน์การส่งบอล, การอ่านพื้นที่ในสนาม (Spacing), ฟุตเวิร์กเกมรับ (Defensive slides) และการตัดสินใจ 2 on 1' },
    thu: { coaches: 'โค้ชโอ๊ต & โค้ชโอ๊ค', topic: 'Shooting Mechanics & Game Simulation — ฟอร์มการยิงบาส (Arc & Release Point), การเข้าทำแต้ม Finishing under pressure และจำลองสถานการณ์แข่งจริง Scrimmage' },
    sat: { coaches: 'โค้ชโอ๊ต (Head Coach)', topic: 'Sports Science Motor Skills & Agility — วิทยาศาสตร์การกีฬาสำหรับเด็ก ฝึกระบบประสาทสัมพันธ์ (Coordination), ความคล่องตัวด้วย Speed Ladders & Cones และสร้างความมั่นใจ' }
  };
  let mon = (weeklySchedule && weeklySchedule.mon) || def.mon;
  let tue = (weeklySchedule && weeklySchedule.tue) || def.tue;
  let thu = (weeklySchedule && weeklySchedule.thu) || def.thu;
  let sat = (weeklySchedule && weeklySchedule.sat) || def.sat;

  if (mon.topic && mon.topic.includes('???')) mon = def.mon;
  if (tue.topic && tue.topic.includes('???')) tue = def.tue;
  if (thu.topic && thu.topic.includes('???')) thu = def.thu;
  if (sat.topic && sat.topic.includes('???')) sat = def.sat;

  const wTheme = document.getElementById('schWeekTheme');
  const cM = document.getElementById('schCoachMon');
  const tM = document.getElementById('schTopicMon');
  const cT = document.getElementById('schCoachTue');
  const tT = document.getElementById('schTopicTue');
  const cTh = document.getElementById('schCoachThu');
  const tTh = document.getElementById('schTopicThu');
  const cS = document.getElementById('schCoachSat');
  const tS = document.getElementById('schTopicSat');

  if (wTheme) wTheme.value = (weeklySchedule && weeklySchedule.weekTheme) || 'Fundamental Skills, Dribbling Mechanics & Basketball IQ';
  if (cM) cM.value = mon.coaches;
  if (tM) tM.value = mon.topic;
  if (cT) cT.value = tue.coaches;
  if (tT) tT.value = tue.topic;
  if (cTh) cTh.value = thu.coaches;
  if (tTh) tTh.value = thu.topic;
  if (cS) cS.value = sat.coaches;
  if (tS) tS.value = sat.topic;

  modal.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeEditScheduleModal() {
  const modal = document.getElementById('editScheduleModal');
  if (modal) modal.classList.add('hidden');
}

function saveWeeklyScheduleData() {
  weeklySchedule = {
    weekTheme: (document.getElementById('schWeekTheme')?.value || '').trim(),
    mon: {
      coaches: (document.getElementById('schCoachMon')?.value || '').trim() || defaultWeeklySchedule.mon.coaches,
      topic: (document.getElementById('schTopicMon')?.value || '').trim() || defaultWeeklySchedule.mon.topic
    },
    tue: {
      coaches: (document.getElementById('schCoachTue')?.value || '').trim() || defaultWeeklySchedule.tue.coaches,
      topic: (document.getElementById('schTopicTue')?.value || '').trim() || defaultWeeklySchedule.tue.topic
    },
    thu: {
      coaches: (document.getElementById('schCoachThu')?.value || '').trim() || defaultWeeklySchedule.thu.coaches,
      topic: (document.getElementById('schTopicThu')?.value || '').trim() || defaultWeeklySchedule.thu.topic
    },
    sat: {
      coaches: (document.getElementById('schCoachSat')?.value || '').trim() || defaultWeeklySchedule.sat.coaches,
      topic: (document.getElementById('schTopicSat')?.value || '').trim() || defaultWeeklySchedule.sat.topic
    }
  };

  localStorage.setItem('dbo_weekly_schedule_v16', JSON.stringify(weeklySchedule));
  if (typeof saveState === 'function') {
    saveState(true, 'แก้ไขเนื้อหาการสอนและโค้ชประจำสัปดาห์');
  }
  renderWeeklyScheduleView();
  if (typeof renderNextTraining === 'function') renderNextTraining();
  if (typeof renderParentView === 'function') renderParentView();
  closeEditScheduleModal();
  if (typeof showToast === 'function') showToast('บันทึกเนื้อหาการสอนประจำสัปดาห์สำเร็จ (ซิงค์ทุกเครื่องแล้ว)');
}

let currentCalModalDateKey = '';
let currentCalModalChoice = 'normal';
let [currentMasterCalYear, currentMasterCalMonth] = getTodayDateKey().split('-').map(Number);

function stepMasterCalendarMonth(step) {
  currentMasterCalMonth += step;
  if (currentMasterCalMonth > 12) {
    currentMasterCalMonth = 1;
    currentMasterCalYear += 1;
  } else if (currentMasterCalMonth < 1) {
    currentMasterCalMonth = 12;
    currentMasterCalYear -= 1;
  }
  renderMasterCalendarGrid();
}

function changeMasterCalendarMonth(value) {
  [currentMasterCalYear, currentMasterCalMonth] = value.split('-').map(Number);
  renderMasterCalendarGrid();
}

function jumpToCurrentMasterCalendarMonth() {
  [currentMasterCalYear, currentMasterCalMonth] = getTodayDateKey().split('-').map(Number);
  renderMasterCalendarGrid();
}

async function syncGoogleCalendarData() {
  const icon = document.getElementById('iconSyncGCal');
  const btn = document.getElementById('btnSyncGCal');
  if (btn) btn.disabled = true;
  if (icon) icon.classList.add('animate-spin');

  try {
    if (typeof pullStateFromCloudApi === 'function') {
      await pullStateFromCloudApi();
    }
  } catch (err) {
    console.error('Error syncing Google Calendar state:', err);
  } finally {
    renderMasterCalendarGrid();
    if (typeof renderCourtExpenseStatement === 'function') renderCourtExpenseStatement();
    if (typeof showToast === 'function') showToast('ซิงค์ข้อมูลกับ Google Calendar เรียบร้อย');
    setTimeout(() => {
      const activeIcon = document.getElementById('iconSyncGCal');
      if (activeIcon) activeIcon.classList.remove('animate-spin');
      if (btn) btn.disabled = false;
    }, 600);
  }
}

function getTrainingDay(date) {
  const weekday = date.getDay();
  const dateKey = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const override = calendarDayOverrides[dateKey];
  const isNormal = [1, 2, 4].includes(weekday) || override?.status === 'normal';
  const isSaturday = weekday === 6;
  const identity = { dateKey, weekday, isNormal, isSaturday };
  if (override?.status === 'canceled') return { ...identity, kind: 'canceled', title: 'งดคลาส' };
  if (override?.status === 'activity') return { ...identity, isNormal: false, isSaturday: false, kind: 'activity', title: override.title || override.reason || 'กิจกรรมภายในอคาเดมี', time: override.time || '' };
  if (override?.isCustom) return { ...identity, kind: 'special', title: override.title || override.topic || 'คลาสพิเศษ', time: override.time };
  if (isSaturday) return { ...identity, kind: 'saturday', title: 'คลาสวันเสาร์', time: '16:00–17:30 น.' };
  if (isNormal) return { ...identity, kind: 'regular', title: 'คลาสปกติ', time: override?.time || '17:30–19:30 น.' };
  return identity;
}

function renderNextTraining() {
  const card = document.getElementById('nextTrainingCard');
  if (!card) return;
  const locale = typeof currentAppLang !== 'undefined' && currentAppLang === 'en' ? 'en-GB' : 'th-TH';
  const today = new Date(getTodayDateKey() + 'T12:00:00');
  for (let offset = 1; offset <= 31; offset++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const session = getTrainingDay(date);
    if (!session.kind || session.kind === 'canceled') continue;

    document.getElementById('nextTrainingDay').textContent = date.getDate();
    document.getElementById('nextTrainingMonth').textContent = new Intl.DateTimeFormat(locale, { month: 'short' }).format(date);
    document.getElementById('nextTrainingTitle').textContent = session.title;
    document.getElementById('nextTrainingTime').textContent = session.time || '';
    const dateLabel = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
    card.setAttribute('aria-label', ['รอบซ้อมถัดไป', dateLabel, session.title, session.time].filter(Boolean).join(' · '));
    card.onclick = () => openCalendarDayModal(date.getDate(), session.weekday, session.isSaturday, session.isNormal, session.dateKey, true);
    card.classList.remove('hidden');
    return;
  }
  card.classList.add('hidden');
}

function renderTrainingWeek() {
  const week = document.getElementById('trainingWeek');
  if (!week) return;
  const today = new Date(getTodayDateKey() + 'T12:00:00');
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 6) % 7);
  const weekdays = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const dateLabel = new Intl.DateTimeFormat('th-TH', { dateStyle: 'full' });
  week.replaceChildren();
  for (let offset = 0; offset < 7; offset++) {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + offset);
    const session = getTrainingDay(date);
    const control = document.createElement('button');
    control.type = 'button';
    control.setAttribute('aria-label', [dateLabel.format(date), session.title, session.time].filter(Boolean).join(' · '));
    if (session.kind) control.dataset.classStatus = session.kind;
    const isToday = date.toDateString() === today.toDateString();
    if (isToday) control.setAttribute('aria-current', 'date');

    const weekday = document.createElement('span');
    weekday.textContent = weekdays[session.weekday];
    const number = document.createElement('strong');
    number.textContent = date.getDate();
    control.append(weekday, number);
    control.onclick = () => openCalendarDayModal(date.getDate(), session.weekday, session.isSaturday, session.isNormal, session.dateKey, session.dateKey >= getTodayDateKey());
    week.appendChild(control);
  }
}

function renderMasterCalendarGrid() {
  const grid = document.getElementById('masterCalendarGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  const monthSelect = document.getElementById('calMonthSelect');
  if (monthSelect) populateMonthSelect(monthSelect, currentMasterCalYear, currentMasterCalMonth);
  const shownMonth = `${currentMasterCalYear}-${String(currentMasterCalMonth).padStart(2, '0')}`;
  document.getElementById('btnCalCurrentMonth')?.classList.toggle('hidden', getTodayDateKey().startsWith(shownMonth));

  // Update Weekday Headers (Sun-Sat)
  const weekdayHeaderDivs = document.querySelectorAll('.calendar-weekdays > div');
  if (weekdayHeaderDivs && weekdayHeaderDivs.length === 7) {
    const daysArr = isEn ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
    weekdayHeaderDivs.forEach((div, i) => { div.textContent = daysArr[i]; });
  }


  const totalDays = new Date(currentMasterCalYear, currentMasterCalMonth, 0).getDate();
  const firstDayDateObj = new Date(currentMasterCalYear, currentMasterCalMonth - 1, 1);
  const startDayOfWeek = firstDayDateObj.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  // Check today's date
  const todayKey = getTodayDateKey();

  const slots = Math.ceil((startDayOfWeek + totalDays) / 7) * 7;
  for (let slot = 0; slot < slots; slot++) {
    const day = slot + 1 - startDayOfWeek;
    if (day < 1 || day > totalDays) {
      const neighbor = document.createElement('div');
      neighbor.className = 'calendar-date-placeholder';
      neighbor.setAttribute('aria-hidden', 'true');
      neighbor.textContent = new Date(currentMasterCalYear, currentMasterCalMonth - 1, day).getDate();
      grid.appendChild(neighbor);
      continue;
    }
    const date = new Date(currentMasterCalYear, currentMasterCalMonth - 1, day);
    const session = getTrainingDay(date);
    const isToday = session.dateKey === todayKey;

    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'calendar-date';
    if (isToday) cell.setAttribute('aria-current', 'date');
    cell.setAttribute('aria-label', [session.dateKey, session.title, session.time].filter(Boolean).join(' · '));
    cell.title = session.title;
    const dateNumber = document.createElement('span');
    dateNumber.className = 'calendar-date-number';
    dateNumber.textContent = day;
    cell.appendChild(dateNumber);
    if (session.kind) {
      const dot = document.createElement('span');
      dot.className = 'calendar-date-dot';
      dot.dataset.classStatus = session.kind;
      dot.setAttribute('aria-hidden', 'true');
      cell.appendChild(dot);
    }

    cell.onclick = () => {
      openCalendarDayModal(day, session.weekday, session.isSaturday, session.isNormal, session.dateKey);
    };

    grid.appendChild(cell);
  }
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function openTodayClassEditor() {
  if (!isCoachAuth) return;
  const dateKey = getTodayDateKey();
  const date = new Date(dateKey + 'T12:00:00');
  const session = getTrainingDay(date);
  openCalendarDayModal(date.getDate(), session.weekday, session.isSaturday, session.isNormal, dateKey, false);
}

function openCalendarDayModal(day, dayOfWeek, isSat, isNormal, dateKey, showAttendanceActions = true) {
  const modal = document.getElementById('calendarDayModal');
  if (!modal) return;
  const dKey = dateKey || `${currentMasterCalYear}-${String(currentMasterCalMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  currentCalModalDateKey = dKey;

  const dot = document.getElementById('calModalDayDot');
  const title = document.getElementById('calModalTitle');
  const time = document.getElementById('calModalTime');
  const coach = document.getElementById('calModalCoach');
  const topic = document.getElementById('calModalTopic');
  const cancelAlert = document.getElementById('calModalCancelAlert');
  const cancelReasonText = document.getElementById('calModalCancelReasonText');
  const coachPanel = document.getElementById('calModalCoachPanel');
  const parentActionBox = document.getElementById('calModalParentActionBox');
  const reasonInput = document.getElementById('calModalReasonInput');

  const dayNames = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const dayName = dayNames[dayOfWeek] || '';
  const monthNames = (typeof THAI_MONTHS_NAMES !== 'undefined') ? THAI_MONTHS_NAMES : [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const parts = dKey.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  title.innerText = `วัน${dayName}ที่ ${d} ${monthNames[m - 1]} ${y + 543}`;

  const override = (typeof calendarDayOverrides !== 'undefined' && calendarDayOverrides[dKey]) ? calendarDayOverrides[dKey] : null;
  const isCanceled = (override && override.status === 'canceled');
  const isActivity = (override && override.status === 'activity');
  const activityAlert = document.getElementById('calModalActivityAlert');
  const activityTitleText = document.getElementById('calModalActivityTitleText');
  const activityTitleInput = document.getElementById('calModalActivityTitleInput');
  const activityTimeInput = document.getElementById('calModalActivityTimeInput');
  const dayCurr = getDayCurriculumDetails(dKey, dayOfWeek);

  const safeEscape = (str) => {
    if (!str) return '';
    return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  };

  const isCoach = Boolean((typeof isCoachAuth !== 'undefined' && isCoachAuth) || (typeof currentStaff !== 'undefined' && currentStaff));
  if (isCanceled) {
    if (dot) dot.className = 'w-3 h-3 rounded-full bg-rose-500 flex-shrink-0';
    if (activityAlert) activityAlert.classList.add('hidden');
    if (cancelAlert) {
      cancelAlert.classList.remove('hidden');
      if (cancelReasonText) cancelReasonText.innerText = override.reason ? `เหตุผล: ${override.reason}` : 'ทางอคาเดมี่ของดการฝึกซ้อมในวันนี้ ขอบคุณครับ';
    }
    if (time) time.innerText = 'งดการฝึกซ้อมประจำวัน';
    if (coach) coach.innerText = `แจ้งโดย ${override.updatedBy || 'ทีมโค้ช'}`;
    if (topic) topic.innerHTML = `<span class="text-rose-700 font-bold">งดคลาส:</span> ${safeEscape(override.reason || 'พักฟื้นร่างกายหรือติดภารกิจ')}`;
    if (parentActionBox) parentActionBox.classList.add('hidden');
  } else if (isActivity) {
    if (dot) dot.className = 'w-3 h-3 rounded-full bg-teal-600 flex-shrink-0';
    if (cancelAlert) cancelAlert.classList.add('hidden');
    if (activityAlert) {
      activityAlert.classList.remove('hidden');
      if (activityTitleText) activityTitleText.innerText = override.title || override.reason || 'กิจกรรมภายในอคาเดมี';
    }
    if (time) time.innerText = override.time || 'กิจกรรมภายในอคาเดมี (ไม่มีเรียนปกติ)';
    if (coach) coach.innerText = override.coaches || override.updatedBy || 'ทีมงาน DBO Academy';
    if (topic) topic.innerHTML = `<span class="text-teal-700 font-bold">กิจกรรมพิเศษ:</span> ${safeEscape(override.topic || override.title || override.reason || 'กิจกรรมภายในอคาเดมี')}`;
    if (parentActionBox) parentActionBox.classList.add('hidden');
  } else {
    if (cancelAlert) cancelAlert.classList.add('hidden');
    if (activityAlert) activityAlert.classList.add('hidden');
    if (parentActionBox) parentActionBox.classList.toggle('hidden', isCoach || !showAttendanceActions || dKey < getTodayDateKey());

    if (override?.isCustom) {
      if (dot) dot.className = 'w-3 h-3 rounded-full bg-purple-600';
      if (time) time.innerText = override.time || 'ตามนัด';
      if (coach) coach.innerText = override.coaches || override.updatedBy || 'ทีมโค้ช';
      if (topic) topic.innerText = override.topic || override.title || 'คลาสพิเศษ';
    } else if (isSat) {
      if (dot) dot.className = 'w-3 h-3 rounded-full bg-indigo-600';
      if (time) time.innerText = '16:00 - 17:30 น. (คลาสวันเสาร์)';
      if (coach) coach.innerText = dayCurr.coaches || 'โค้ชโอ๊ต (Head Coach)';
      if (topic) topic.innerHTML = safeEscape(dayCurr.topic);
    } else if (isNormal || (override && override.status === 'normal')) {
      if (dot) dot.className = 'w-3 h-3 rounded-full bg-amber-500';
      if (time) time.innerText = (override?.time && override.time !== 'ปกติ') ? override.time : '17:30 - 19:30 น. (คลาสปกติ)';
      if (coach) coach.innerText = dayCurr.coaches || 'โค้ชโอ๊ต & โค้ชโอ๊ค';
      if (topic) topic.innerHTML = safeEscape(dayCurr.topic);
    } else {
      if (dot) dot.className = 'w-3 h-3 rounded-full bg-slate-300';
      if (time) time.innerText = 'ไม่มีรอบฝึกซ้อมประจำวัน';
      if (coach) coach.innerText = (override && override.coaches) ? override.coaches : 'พักการฝึกซ้อม หรือจอง Private Class';
      if (topic) topic.innerHTML = (override && override.topic) ? safeEscape(override.topic) : 'วันนี้ไม่มีคลาส (โค้ชสามารถเปิดคลาสหรือตั้งเป็นวันกิจกรรมได้)';
    }
  }

  // Coach Controls Setup (Edit Daily Teaching Content + Class Status)
  const topicInput = document.getElementById('calModalTopicInput');
  const coachInput = document.getElementById('calModalCoachInput');
  if (coachPanel) {
    if (isCoach) {
      coachPanel.classList.remove('hidden');
      const initialChoice = isCanceled ? 'canceled' : (isActivity ? 'activity' : 'normal');
      if (reasonInput) reasonInput.value = (override && override.status === 'canceled' && override.reason) || '';
      if (activityTitleInput) activityTitleInput.value = (override && override.status === 'activity' && (override.title || override.reason)) || '';
      if (activityTimeInput) activityTimeInput.value = (override && override.status === 'activity' && override.time) || '';
      if (topicInput) topicInput.value = (override && override.topic) ? override.topic : (dayCurr.topic || '');
      if (coachInput) coachInput.value = (override && override.coaches) ? override.coaches : (dayCurr.coaches || 'โค้ชโอ๊ต & โค้ชโอ๊ค');
      setCalModalStatusChoice(initialChoice);
    } else {
      coachPanel.classList.add('hidden');
    }
  }

  modal.classList.remove('hidden');
  if (modal.firstElementChild) modal.firstElementChild.scrollTop = 0;
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function setCalModalStatusChoice(choice) {
  currentCalModalChoice = choice;
  const btnNormal = document.getElementById('btnCalSetNormal');
  const btnActivity = document.getElementById('btnCalSetActivity');
  const btnCanceled = document.getElementById('btnCalSetCanceled');
  const reasonBox = document.getElementById('calModalReasonBox');
  const activityBox = document.getElementById('calModalActivityBox');
  const curriculumBox = document.getElementById('calModalCurriculumEditBox');
  const isCanceled = choice === 'canceled';
  const isActivity = choice === 'activity';
  const isNormal = !isCanceled && !isActivity;

  btnNormal?.setAttribute('aria-pressed', String(isNormal));
  btnActivity?.setAttribute('aria-pressed', String(isActivity));
  btnCanceled?.setAttribute('aria-pressed', String(isCanceled));
  reasonBox?.classList.toggle('hidden', !isCanceled);
  activityBox?.classList.toggle('hidden', !isActivity);
  curriculumBox?.classList.toggle('hidden', isCanceled);
}

function saveCalModalClassOverride() {
  if (!currentCalModalDateKey) return;
  const reasonInput = document.getElementById('calModalReasonInput');
  const activityTitleInput = document.getElementById('calModalActivityTitleInput');
  const activityTimeInput = document.getElementById('calModalActivityTimeInput');
  const topicInput = document.getElementById('calModalTopicInput');
  const coachInput = document.getElementById('calModalCoachInput');
  const reason = reasonInput ? reasonInput.value.trim() : '';
  const activityTitle = activityTitleInput ? activityTitleInput.value.trim() : '';
  const activityTime = activityTimeInput ? activityTimeInput.value.trim() : '';
  const customTopic = topicInput ? topicInput.value.trim() : '';
  const customCoaches = coachInput ? coachInput.value.trim() : '';
  const status = currentCalModalChoice || 'normal';
  const staffName = (typeof currentStaff !== 'undefined' && currentStaff) ? currentStaff.name : 'ทีมโค้ช';

  if (status === 'activity' && !activityTitle) {
    if (activityTitleInput) activityTitleInput.focus();
    showToast('กรุณาระบุชื่อกิจกรรม เช่น กิจกรรมคริสต์มาส DBO');
    return;
  }

  if (!calendarDayOverrides) calendarDayOverrides = {};
  const prev = calendarDayOverrides[currentCalModalDateKey] || {};
  calendarDayOverrides[currentCalModalDateKey] = {
    ...prev,
    status,
    title: status === 'activity' ? activityTitle : (prev.isCustom ? prev.title : ''),
    reason: status === 'canceled' ? reason : (status === 'activity' ? activityTitle : ''),
    topic: status === 'canceled' ? (prev.topic || '') : (status === 'activity' ? (customTopic || activityTitle) : customTopic),
    coaches: status === 'canceled' ? (prev.coaches || '') : customCoaches,
    time: status === 'canceled' ? '' : (status === 'activity' ? (activityTime || 'กิจกรรมภายในอคาเดมี') : (prev.time && prev.time !== 'ปกติ' ? prev.time : '17:30 - 19:30 น.')),
    updatedBy: staffName,
    updatedAt: Date.now()
  };

  localStorage.setItem('dbo_calendar_overrides_v1', JSON.stringify(calendarDayOverrides));

  const actionText = status === 'canceled'
    ? `โค้ช${staffName} สั่งงดคลาสวันที่ ${currentCalModalDateKey}`
    : status === 'activity'
      ? `โค้ช${staffName} ตั้งวันกิจกรรม "${activityTitle}" วันที่ ${currentCalModalDateKey}`
      : `โค้ช${staffName} อัปเดตเนื้อหาการสอนวันที่ ${currentCalModalDateKey}`;
  if (typeof saveState === 'function') {
    saveState(true, actionText);
  }
  if (typeof broadcastCoachClassStatus === 'function') {
    broadcastCoachClassStatus(currentCalModalDateKey, status, status === 'activity' ? activityTitle : reason);
  }

  showToast(status === 'activity'
    ? `บันทึกกิจกรรม "${activityTitle}" วันที่ ${currentCalModalDateKey} เรียบร้อย`
    : `บันทึกเนื้อหาการสอนและสถานะคลาสวันที่ ${currentCalModalDateKey} เรียบร้อย`);
  renderMasterCalendarGrid();
  renderWeeklyScheduleView();
  if (typeof renderNextTraining === 'function') renderNextTraining();
  if (typeof renderCourtExpenseStatement === 'function') renderCourtExpenseStatement();
  if (typeof renderParentView === 'function') renderParentView();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  closeCalendarDayModal();
}

function closeCalendarDayModal() {
  const modal = document.getElementById('calendarDayModal');
  if (modal) modal.classList.add('hidden');
}
