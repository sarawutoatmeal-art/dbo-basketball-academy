// ========================================================
// DBO Basketball Academy - Coach Management & Roster Controller
// (Roster Table/Cards, Edit/Add Student, Adjust Quotas, Slip Approval, Assistant Coaches)
// ========================================================

let activeCoachSubTab = 'roster';

function setCoachRosterViewMode(mode) {
  coachRosterViewMode = mode;
  localStorage.setItem('dbo_roster_view_mode_v2', mode);
  const btnCards = document.getElementById('btnViewCards');
  const btnTable = document.getElementById('btnViewTable');
  const cardsEl = document.getElementById('coachRosterMobileCards');
  const tableEl = document.getElementById('coachRosterDesktopTable');

  const showingCards = mode === 'cards';
  cardsEl?.classList.toggle('hidden', !showingCards);
  tableEl?.classList.toggle('hidden', showingCards);
  btnCards?.setAttribute('aria-pressed', String(showingCards));
  btnTable?.setAttribute('aria-pressed', String(!showingCards));
}

function filterCoachCategory(cat) {
  currentCoachFilter = cat;
  const cats = ['all', 'regular', 'monthly', 'saturday', 'low', 'U8', 'U10', 'U12', 'U14', 'U16', 'U18'];
  cats.forEach(c => {
    const btn = document.getElementById(`btn-filter-${c}`);
    btn?.setAttribute('aria-pressed', String(c === cat));
  });
  renderCoachRosterTable();
}

function switchCoachSubTab(subTab) {
  if (subTab === 'finance' && typeof currentStaff !== 'undefined' && currentStaff && currentStaff.isAssistant) {
    subTab = 'roster';
  }
  activeCoachSubTab = subTab;
  const rosterSec = document.getElementById('coachRosterViewSection');
  const recordsSec = document.getElementById('coachRecordsViewSection');
  const financeSec = document.getElementById('coachFinanceViewSection');
  const btnRoster = document.getElementById('coachSubTabRoster');
  const btnRecords = document.getElementById('coachSubTabRecords');
  const btnFinance = document.getElementById('coachSubTabFinance');

  const showingRecords = subTab === 'records';
  const showingFinance = subTab === 'finance';
  const showingRoster = !showingRecords && !showingFinance;

  rosterSec?.classList.toggle('hidden', !showingRoster);
  recordsSec?.classList.toggle('hidden', !showingRecords);
  financeSec?.classList.toggle('hidden', !showingFinance);
  btnRoster?.setAttribute('aria-pressed', String(showingRoster));
  btnRecords?.setAttribute('aria-pressed', String(showingRecords));
  btnFinance?.setAttribute('aria-pressed', String(showingFinance));
  if (showingRecords) {
    if (typeof renderTeachingRecordsList === 'function') renderTeachingRecordsList();
  } else if (showingFinance) {
    if (typeof renderAcademyFinanceView === 'function') renderAcademyFinanceView();
  } else {
    renderCoachRosterTable();
  }
  lucide.createIcons();
}

function buildCoachRosterQuotaBadge(s, isSaturdayFilter = false) {
  if (!s) return '';
  if (s.courseType === 'monthly') {
    const mStatus = getMonthlyCycleStatus(s);
    const mAtt = (typeof getMonthlyAttendanceCount === 'function') ? getMonthlyAttendanceCount(s) : { count: 0 };
    if (mStatus.isDue) {
      return `<span class="px-2.5 py-1 rounded-full text-xs font-mono font-bold border bg-rose-50 text-rose-700 border-rose-300 inline-flex items-center gap-1">มาซ้อม ${mAtt.count} ครั้ง • ครบกำหนด ${mStatus.cutoffThaiShort}</span>`;
    }
    return `<span class="px-2.5 py-1 rounded-full text-xs font-mono font-bold border bg-emerald-50 text-emerald-800 border-emerald-200 inline-flex items-center gap-1">มาซ้อม ${mAtt.count} ครั้ง • ตัดรอบ ${mStatus.cutoffThaiShort}</span>`;
  }
  if (isSaturdayFilter || s.courseType === 'saturday') {
    const satRem = Number(s.saturdayRemaining || 0);
    const colorCls = satRem > 1
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
      : (satRem === 1 ? 'bg-amber-50 text-amber-800 border-amber-300 font-bold' : 'bg-rose-50 text-rose-700 border-rose-300 font-bold');
    const labelText = satRem < 0
      ? `เกินสิทธิ์ (${satRem} เสาร์)`
      : (satRem === 0 ? 'หมดสิทธิ์ (0/4 เสาร์)' : (satRem === 1 ? 'เหลือ 1 ครั้ง (เสาร์)' : `${satRem} / 4 ครั้ง (เสาร์)`));
    return `<span class="px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${colorCls} inline-flex items-center gap-1">${labelText}</span>`;
  }
  if (s.courseType === 'both') {
    const regRem = Number(s.remaining || 0);
    const satRem = Number(s.saturdayRemaining || 0);
    const regColor = regRem > 1 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : (regRem === 1 ? 'bg-amber-50 text-amber-800 border-amber-300 font-bold' : 'bg-rose-50 text-rose-700 border-rose-300 font-bold');
    const satColor = satRem > 1 ? 'bg-indigo-50 text-indigo-800 border-indigo-200' : (satRem === 1 ? 'bg-amber-50 text-amber-800 border-amber-300 font-bold' : 'bg-rose-50 text-rose-700 border-rose-300 font-bold');
    const regText = regRem < 0 ? `ปกติ: เกิน (${regRem})` : (regRem === 0 ? 'ปกติ: หมด (0)' : (regRem === 1 ? 'ปกติ: เหลือ 1' : `ปกติ: ${regRem} ครั้ง`));
    const satText = satRem < 0 ? `เสาร์: เกิน (${satRem})` : (satRem === 0 ? 'เสาร์: หมด (0)' : (satRem === 1 ? 'เสาร์: เหลือ 1' : `เสาร์: ${satRem} ครั้ง`));
    return `
      <div class="flex items-center gap-1.5 flex-wrap justify-end">
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${regColor}">${regText}</span>
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${satColor}">${satText}</span>
      </div>
    `;
  }
  const rem = Number(s.remaining || 0);
  const colorCls = rem > 3
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : (rem >= 1 ? 'bg-amber-50 text-amber-800 border-amber-300 font-bold' : 'bg-rose-50 text-rose-700 border-rose-300 font-bold');
  const labelText = rem <= 0 ? (rem === 0 ? 'หมดสิทธิ์ (0 ครั้ง)' : `เกินสิทธิ์ (${rem} ครั้ง)`) : (rem === 1 ? 'เหลือ 1 ครั้ง' : `${rem} ครั้ง`);
  return `<span class="px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${colorCls} inline-flex items-center gap-1">${labelText}</span>`;
}

function renderCoachRosterTable() {
  const tbody = document.getElementById('coachRosterTbody');
  const cardsContainer = document.getElementById('coachRosterMobileCards');
  if (!tbody && !cardsContainer) return;
  const search = (document.getElementById('coachSearchInput').value || '').trim().toLowerCase();
  
  if (tbody) tbody.innerHTML = '';
  if (cardsContainer) cardsContainer.innerHTML = '';

  const cAll = students.length;
  const cReg = students.filter(s => s.courseType === 'regular' || s.courseType === 'both' || !s.courseType).length;
  const cSat = students.filter(s => s.courseType === 'saturday' || s.courseType === 'both').length;
  const cMon = students.filter(s => s.courseType === 'monthly').length;
  const cLow = students.filter(s => {
    if (s.courseType === 'monthly') {
      // Monthly course: only alerts when reaching the next month's cutoff date!
      return getMonthlyCycleStatus(s).isDue;
    }
    if (s.courseType === 'saturday') {
      return (s.saturdayRemaining !== undefined ? s.saturdayRemaining : 0) <= 1;
    }
    if (s.courseType === 'both') {
      return (s.remaining !== undefined ? s.remaining : 0) <= 1 || (s.saturdayRemaining !== undefined ? s.saturdayRemaining : 0) <= 1;
    }
    return (s.remaining !== undefined ? s.remaining : 0) <= 1;
  }).length;

  const cntAll = document.getElementById('count-all');
  const cntReg = document.getElementById('count-regular');
  const cntMon = document.getElementById('count-monthly');
  const cntSat = document.getElementById('count-saturday');
  const cntLow = document.getElementById('count-low');
  const subTabRosterBadge = document.getElementById('subTabRosterCountBadge');
  const subTabRecordsBadge = document.getElementById('subTabRecordsCountBadge');
  if (cntAll) cntAll.innerText = cAll;
  if (subTabRosterBadge) subTabRosterBadge.innerText = cAll;
  if (subTabRecordsBadge && typeof teachingRecords !== 'undefined') subTabRecordsBadge.innerText = teachingRecords.length;
  if (cntReg) cntReg.innerText = cReg;
  if (cntMon) cntMon.innerText = cMon;
  if (cntSat) cntSat.innerText = cSat;
  if (cntLow) cntLow.innerText = cLow;

  // Compute U-Age competition category counts (U8, U10, U12, U14, U16, U18)
  const uBrackets = ['U8', 'U10', 'U12', 'U14', 'U16', 'U18'];
  uBrackets.forEach(uCode => {
    const cntEl = document.getElementById(`count-${uCode}`);
    if (cntEl && typeof calculateAthleteAgeAndUCategory === 'function') {
      cntEl.innerText = students.filter(s => calculateAthleteAgeAndUCategory(s).uCategory === uCode).length;
    }
  });

  const rawSearch = (search || '').trim().toLowerCase();
  const cleanSearch = rawSearch.replace(/^น้อง\s*/, '').trim();

  let filtered = students.filter(s => {
    const sName = (s.name || '').toLowerCase();
    const cleanSName = sName.replace(/^น้อง\s*/, '').trim();
    const sFullName = (s.fullName || '').toLowerCase();
    const sPhone = (s.phone || '').replace(/[^\d]/g, '');
    const sId = String(s.id || '');

    const matchSearch = !rawSearch || 
      cleanSName.includes(cleanSearch) || 
      sName.includes(rawSearch) || 
      sFullName.includes(cleanSearch) || 
      sFullName.includes(rawSearch) || 
      sPhone.includes(cleanSearch) || 
      sId === rawSearch ||
      sId === cleanSearch;

    if (!matchSearch) return false;

    // If searching by keyword, show across all categories so search is never silently blocked
    if (rawSearch.length > 0) return true;

    if (currentCoachFilter === 'all') return true;
    if (uBrackets.includes(currentCoachFilter)) {
      if (typeof calculateAthleteAgeAndUCategory === 'function') {
        return calculateAthleteAgeAndUCategory(s).uCategory === currentCoachFilter;
      }
      return false;
    }
    if (currentCoachFilter === 'regular') return s.courseType === 'regular' || s.courseType === 'both' || !s.courseType;
    if (currentCoachFilter === 'saturday') return s.courseType === 'saturday' || s.courseType === 'both';
    if (currentCoachFilter === 'monthly') return s.courseType === 'monthly';
    if (currentCoachFilter === 'low') {
      if (s.courseType === 'monthly') {
        return getMonthlyCycleStatus(s).isDue;
      }
      if (s.courseType === 'saturday') {
        return (s.saturdayRemaining !== undefined ? s.saturdayRemaining : 0) <= 1;
      }
      if (s.courseType === 'both') {
        return (s.remaining !== undefined ? s.remaining : 0) <= 1 || (s.saturdayRemaining !== undefined ? s.saturdayRemaining : 0) <= 1;
      }
      return (s.remaining !== undefined ? s.remaining : 0) <= 1;
    }
    return true;
  });

  if (currentCoachFilter === 'low') {
    // Sort lowest/most overdue quota first so coach sees urgency immediately
    filtered.sort((a, b) => {
      const remA = a.courseType === 'monthly' ? (getMonthlyCycleStatus(a).daysLeft) : (a.courseType === 'saturday' ? (a.saturdayRemaining || 0) : (a.remaining || 0));
      const remB = b.courseType === 'monthly' ? (getMonthlyCycleStatus(b).daysLeft) : (b.courseType === 'saturday' ? (b.saturdayRemaining || 0) : (b.remaining || 0));
      return remA - remB;
    });
  }

  const isAsst = currentStaff && currentStaff.isAssistant;

  filtered.forEach(s => {
    const isSaturdayFilter = (currentCoachFilter === 'saturday');
    const cleanName = (s.name || '').replace(/^น้อง\s*/, '').trim();
    const remBadge = buildCoachRosterQuotaBadge(s, isSaturdayFilter);

    let typeBadge = '';
    if (s.courseType === 'both') typeBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200">ปกติ + เสาร์</span>`;
    else if (s.courseType === 'monthly') typeBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">รายเดือน</span>`;
    else if (s.courseType === 'saturday') typeBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">วันเสาร์ (4 ครั้ง)</span>`;
    else if (s.courseType === 'single') typeBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">รายครั้ง (Walk-in)</span>`;
    else typeBadge = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">ปกติ 10 ครั้ง</span>`;

    const dateCycleColHtml = s.courseType === 'monthly'
      ? (() => {
          const mSt = getMonthlyCycleStatus(s);
          return `<span class="text-xs text-slate-600 block">เริ่ม: ${mSt.startThaiShort}</span><span class="text-[10px] ${mSt.isDue ? 'text-rose-600 font-bold' : 'text-emerald-700 font-semibold'}">ตัดรอบ: ${mSt.cutoffThaiShort}</span>`;
        })()
      : `<span class="text-[11px] text-slate-400">ไม่มีวันตัดรอบ (นับตามครั้ง)</span>`;

    const uInfo = (typeof calculateAthleteAgeAndUCategory === 'function') ? calculateAthleteAgeAndUCategory(s) : { uCategory: 'ไม่ระบุ', ageText: '' };
    const uBadgeLabel = uInfo.age != null && uInfo.ageText ? `${uInfo.uCategory} (${uInfo.ageText})` : uInfo.uCategory;
    const uBadgeHtml = uInfo.uCategory && uInfo.uCategory !== 'ไม่ระบุ'
      ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#241044] text-[#DEB95B] border border-[#DEB95B]/60">${uBadgeLabel}</span>`
      : '';
    const pdpaBadgeHtml = s.pdpaConsentAccepted
      ? `<span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200" title="ผู้ปกครองยินยอม PDPA แล้ว">✓ PDPA</span>`
      : '';

    // 1. Desktop Table
    if (tbody) {
      const tr = document.createElement('tr');
      tr.className = "hover:bg-slate-50 transition";
      
      tr.innerHTML = `
        <td data-label="เลขที่" class="py-2.5 px-3 text-center text-xs text-slate-400 font-mono font-medium">${s.id}</td>
        <td data-label="นักเรียน" class="py-2.5 px-3">
          <div class="flex items-center gap-1.5 flex-wrap">
            <strong onclick="openEditStudentModal(${s.id})" class="text-xs sm:text-sm font-bold text-dbo-navy hover:text-indigo-600 cursor-pointer" title="คลิกเพื่อแก้ไข">น้อง ${cleanName}</strong>
            ${uBadgeHtml}
            ${pdpaBadgeHtml}
          </div>
          ${s.fullName ? `<div class="text-[11px] text-slate-500">${s.fullName}</div>` : ''}
          ${s.phone ? `<span class="font-mono text-slate-500 text-xs flex items-center gap-1 pt-0.5"><i data-lucide="phone" class="w-3 h-3 text-slate-400"></i> ${maskPhone(s.phone)}</span>` : `<span class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200 mt-0.5"><span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> รอผูกเบอร์</span>`}
        </td>
        <td data-label="คอร์ส" class="py-2.5 px-3 hidden sm:table-cell">${typeBadge}</td>
        <td data-label="รอบตัดยอด" class="py-2.5 px-3 hidden md:table-cell">
          ${dateCycleColHtml}
        </td>
        <td data-label="สิทธิ์คงเหลือ" class="py-2.5 px-3 text-center whitespace-nowrap">
          ${remBadge}
        </td>
        <td data-label="จัดการ" class="py-2.5 px-3 text-center">
          <div class="inline-flex items-center gap-1">
            <button type="button" onclick="openAthleteProfileModal(${s.id})" aria-label="ข้อมูลนักกีฬา/รุ่น U" title="ข้อมูลนักกีฬา / วันเกิด / รุ่น U" class="roster-athlete-button">
              <i data-lucide="contact-round" aria-hidden="true"></i><span>นักกีฬา</span>
            </button>
            <button type="button" onclick="openEditStudentModal(${s.id})" aria-label="แก้ไขชื่อ สิทธิ์ หรือข้อมูล" title="แก้ไขชื่อ / สิทธิ์ / ข้อมูล" class="roster-edit-button px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 inline-flex items-center gap-1 transition-colors cursor-pointer">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
              <span>แก้ไข</span>
            </button>
            ${!isAsst ? `
            <button type="button" onclick="coachDeleteStudent(${s.id})" aria-label="ลบชื่อ" title="ลบชื่อ" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>` : ''}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    }

    if (cardsContainer) {
      const card = document.createElement('div');
      card.className = 'card-clean roster-card';
      card.innerHTML = `
        <div class="roster-card-heading">
          <div class="roster-card-identity">
            <h4><button type="button" onclick="openEditStudentModal(${s.id})" class="min-h-[44px] inline-flex items-center py-1 text-start hover:underline">น้อง ${cleanName}</button></h4>
            <div class="roster-card-meta flex-wrap">
              <span class="tabular-nums">#${s.id}</span>
              ${typeBadge}
              ${uBadgeHtml}
              ${pdpaBadgeHtml}
            </div>
          </div>
          <div class="roster-card-actions">
            <button type="button" onclick="openAthleteProfileModal(${s.id})" class="roster-athlete-button" title="ข้อมูลนักกีฬาและรุ่น U">
              <i data-lucide="contact-round" aria-hidden="true"></i><span>นักกีฬา</span>
            </button>
            <button type="button" onclick="openEditStudentModal(${s.id})" class="roster-edit-button" title="แก้ไขข้อมูลและปรับสิทธิ์">
              <i data-lucide="pencil"></i><span>แก้ไข</span>
            </button>
            ${!isAsst ? `
            <button type="button" onclick="coachDeleteStudent(${s.id})" aria-label="ลบชื่อ" title="ลบชื่อ" class="roster-delete-button">
              <i data-lucide="trash-2"></i>
            </button>` : ''}
          </div>
        </div>
        <div class="roster-card-details">
          <div class="roster-card-contact">
            <i data-lucide="phone"></i>
            <span>${s.phone ? maskPhone(s.phone) : 'รอผูกเบอร์'}</span>
          </div>
          <div class="roster-card-quota">${remBadge}</div>
        </div>
      `;
      cardsContainer.appendChild(card);
    }
  });
  lucide.createIcons();
}

function coachCheckInAction(studentId, delta, target = 'regular') {
  const student = students.find(s => s.id === studentId);
  if (!student) return;

  const staffName = currentStaff ? currentStaff.name : 'โค้ชโอ๊ต';
  const sessionDateKey = activeAttendanceDate || getTodayDateKey();
  const isToday = (sessionDateKey === getTodayDateKey());
  const now = new Date();
  const timeStr = isToday ? (now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.') : 'บันทึกในรอบ';

  const parts = sessionDateKey.split('-');
  const sessionD = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const thaiMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const formattedSessionThai = `${sessionD.getDate()} ${thaiMonthsShort[sessionD.getMonth()]} ${sessionD.getFullYear() + 543}`;

  if (target === 'saturday') {
    student.saturdayRemaining = (student.saturdayRemaining || 0) + delta;
  } else {
    student.remaining = (student.remaining || 0) + delta;
  }
  student._updatedAt = Date.now();
  student._lastCoachActionAt = Date.now();
  student._isCoachAuthoritative = true;

  if (!student.checkInHistory) student.checkInHistory = [];
  student.checkInHistory.unshift({
    date: `${formattedSessionThai} (${timeStr})`,
    sessionDate: sessionDateKey,
    type: target === 'saturday' ? 'คลาสวันเสาร์ Basic Coach Oat' : 'คลาสปกติ 2 ชม. (จ./อ./พฤ.)',
    coach: staffName,
    status: 'เช็คชื่อเข้าฝึกซ้อมเรียบร้อย',
    remaining: target === 'saturday' ? student.saturdayRemaining : student.remaining,
    action: delta < 0 ? 'ตัดโควต้า -1 ครั้ง' : `ปรับโควต้า +${delta}`
  });

  if (!dailyAttendance[sessionDateKey]) dailyAttendance[sessionDateKey] = {};
  dailyAttendance[sessionDateKey][student.id] = {
    studentId: student.id,
    name: student.name,
    status: 'attending',
    time: timeStr,
    updatedBy: staffName,
    dateKey: sessionDateKey,
    courseType: target,
    note: `เช็คชื่อโดย ${staffName}`,
    updatedAt: Date.now()
  };

  const curRemAfter = (target === 'saturday') ? student.saturdayRemaining : student.remaining;
  saveState(true, `เช็คชื่อน้อง ${student.name} (เหลือ ${curRemAfter} ครั้ง)`);
  if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
  renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();

  if (loggedInStudent && loggedInStudent.id === studentId) {
    loggedInStudent = student;
    if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderParentView === 'function') renderParentView();
  }

  const courseName = (target === 'saturday') ? 'คลาสวันเสาร์ Basic Coach Oat' : 'คลาสปกติ';
  const curRem = (target === 'saturday') ? student.saturdayRemaining : student.remaining;
  const msg = `น้อง ${student.name} เช็คชื่อเข้าฝึกซ้อม${courseName}เรียบร้อยแล้วครับ! (โควต้าคงเหลือ: ${curRem} ครั้ง)`;
  
  // Real-time broadcast to Parent devices via MQTT
  if (typeof publishToMqttBrokers === 'function') {
    publishToMqttBrokers(REALTIME_SYNC_TOPIC, {
      senderId: window.dboClientId,
      type: 'COACH_CHECKIN_EVENT',
      coachName: staffName,
      dateKey: sessionDateKey,
      attendingStudents: [{ id: student.id, name: student.name, remaining: curRemAfter }],
      leaveStudents: [],
      timeStr: timeStr
    });
  }

  // Real Native Web Push to Parent device outside app (Lock screen / App closed)
  if (typeof sendCloudWebPush === 'function') {
    sendCloudWebPush({
      targetStudentId: student.id,
      targetStudentName: student.name,
      title: `น้อง ${student.name} เช็คชื่อเข้าเรียนแล้ว`,
      body: `น้อง ${student.name} เข้าฝึกซ้อมเรียบร้อยแล้ว (${timeStr}) โดย ${staffName} • โควต้าคงเหลือ: ${curRemAfter} ครั้ง`,
      tag: `dbo-checkin-${student.id}-${Date.now()}`
    });
  }

  if (isToday) {
    triggerTelegramPush(`${msg}`, 'การเช็คชื่อเข้าฝึกซ้อม (Live Push)');
    sendSystemNotification('DBO Academy เช็คชื่อเข้าเรียน', {
      body: msg,
      icon: 'assets/images/app-icon-192.png'
    });
  }
  showToast(`เช็คชื่อน้อง ${student.name} (${formattedSessionThai}) สำเร็จ`);
}

function appendStudentQuotaLog(student, entry = {}) {
  if (!student || typeof student !== 'object') return;
  if (!Array.isArray(student.quotaLogs)) student.quotaLogs = [];
  const nowTs = Date.now();
  const dateKey = (typeof getTodayDateKey === 'function')
    ? getTodayDateKey(new Date(nowTs))
    : new Date(nowTs).toISOString().slice(0, 10);
  let timeStr = '';
  try {
    timeStr = new Date(nowTs).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.';
  } catch (e) {
    timeStr = new Date(nowTs).toISOString().slice(11, 16);
  }
  student.quotaLogs.unshift({
    ts: nowTs,
    dateKey,
    timeStr,
    course: entry.course || 'regular',
    action: entry.action || 'ปรับสิทธิ์',
    delta: Number(entry.delta || 0),
    before: Number(entry.before ?? 0),
    after: Number(entry.after ?? 0),
    by: entry.actor || ((typeof currentStaff !== 'undefined' && currentStaff && currentStaff.name) ? currentStaff.name : 'ทีมงาน'),
    note: entry.note || ''
  });
  if (student.quotaLogs.length > 20) {
    student.quotaLogs = student.quotaLogs.slice(0, 20);
  }
}

function renderStudentQuotaAuditList(student, containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const logs = student && Array.isArray(student.quotaLogs) ? student.quotaLogs : [];
  if (logs.length === 0) {
    el.innerHTML = '<div class="text-[11px] text-slate-400 italic py-1">ยังไม่มีประวัติการปรับโควต้า (นับจากอัปเดตล่าสุด)</div>';
    return;
  }
  el.innerHTML = logs.slice(0, 10).map(l => {
    const safeAction = typeof escapeHtml === 'function' ? escapeHtml(l.action || 'ปรับสิทธิ์') : (l.action || 'ปรับสิทธิ์');
    const safeBy = typeof escapeHtml === 'function' ? escapeHtml(l.by || 'ทีมงาน') : (l.by || 'ทีมงาน');
    const safeNote = l.note ? (typeof escapeHtml === 'function' ? escapeHtml(l.note) : l.note) : '';
    const dNum = Number(l.delta || 0);
    const dBadge = dNum > 0
      ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px]">+${dNum}</span>`
      : (dNum < 0
          ? `<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-mono font-bold text-[10px]">${dNum}</span>`
          : `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[10px]">แก้ไข</span>`);
    const courseLabel = l.course === 'saturday' ? 'เสาร์' : 'ปกติ';
    return `
      <div class="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-b-0 text-[11px]">
        <div class="min-w-0">
          <div class="font-semibold text-slate-800 flex items-center gap-1.5 flex-wrap">
            ${dBadge}
            <span>${safeAction} (${courseLabel})</span>
            <span class="font-mono text-slate-500">${l.before} → ${l.after}</span>
          </div>
          <div class="text-[10px] text-slate-500 truncate">${l.dateKey || ''} ${l.timeStr || ''} · โดย ${safeBy}${safeNote ? ` · ${safeNote}` : ''}</div>
        </div>
      </div>
    `;
  }).join('');
}

function coachAdjustQuota(studentId, delta, target = 'regular') {
  const student = students.find(s => s.id === studentId);
  if (!student) return;

  const staffName = currentStaff ? currentStaff.name : 'ทีมงาน';
  const now = new Date();
  const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
  const dateStr = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const beforeQuota = target === 'saturday' ? (student.saturdayRemaining || 0) : (student.remaining || 0);

  if (target === 'saturday') {
    student.saturdayRemaining = beforeQuota + delta;
    showToast(`ปรับโควตาวันเสาร์น้อง ${student.name} เป็น ${student.saturdayRemaining} ครั้ง`);
  } else {
    student.remaining = beforeQuota + delta;
    showToast(`ปรับโควตาปกติน้อง ${student.name} เป็น ${student.remaining} ครั้ง`);
  }
  const afterQuota = target === 'saturday' ? student.saturdayRemaining : student.remaining;

  appendStudentQuotaLog(student, {
    delta,
    course: target,
    action: delta >= 0 ? 'เพิ่มสิทธิ์ด่วน' : 'ตัดสิทธิ์ด่วน',
    before: beforeQuota,
    after: afterQuota,
    actor: staffName
  });

  if (!student.checkInHistory) student.checkInHistory = [];
  student.checkInHistory.unshift({
    date: `${dateStr} (${timeStr})`,
    type: target === 'saturday' ? 'คลาสวันเสาร์' : 'คลาสปกติ',
    coach: staffName,
    status: `ปรับโควต้า (${delta > 0 ? '+' + delta : delta})`,
    remaining: afterQuota,
    action: `${delta > 0 ? '+' + delta : delta} ครั้ง`
  });

  student._updatedAt = Date.now();
  student._lastCoachActionAt = Date.now();
  student._isCoachAuthoritative = true;
  const newQuota = target === 'saturday' ? student.saturdayRemaining : student.remaining;
  saveState(true, `ปรับโควตาน้อง ${student.name} (เหลือ ${newQuota} ครั้ง)`);
  renderCoachRosterTable();
  if (loggedInStudent && loggedInStudent.id === studentId) {
    loggedInStudent = student;
    if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderParentView === 'function') renderParentView();
  }
}

function coachDeleteStudent(studentId) {
  const student = students.find(s => s.id === studentId);
  if (!student) return;
  if (!confirm(`คุณต้องการลบชื่อ "น้อง ${student.name}" (${student.phone || 'ยังไม่ได้ผูกเบอร์'}) ออกจากระบบใช่หรือไม่?\n* ผู้ปกครองจะไม่สามารถล็อกอินเข้าดูข้อมูลได้อีกต่อไป`)) {
    return;
  }

  deletedStudentIds[String(studentId)] = Date.now();
  students = students.filter(s => s.id !== studentId);
  saveState(true, `ลบข้อมูลน้อง ${student.name}`);
  renderCoachRosterTable();

  if (loggedInStudent && loggedInStudent.id === studentId) {
    appLogout();
  }
  showToast(`ลบข้อมูลน้อง ${student.name} ออกจากระบบเรียบร้อยแล้ว`);
}

function coachUndoCheckIn(studentId, target = 'regular') {
  const student = students.find(s => s.id === studentId);
  if (!student) return;

  const nowTs = Date.now();
  const sessionDateKey = activeAttendanceDate || getTodayDateKey();
  const beforeUndo = target === 'saturday' ? (student.saturdayRemaining || 0) : (student.remaining || 0);
  if (target === 'saturday') {
    student.saturdayRemaining = beforeUndo + 1;
  } else {
    student.remaining = beforeUndo + 1;
  }
  const afterUndo = target === 'saturday' ? student.saturdayRemaining : student.remaining;
  appendStudentQuotaLog(student, {
    delta: 1,
    course: target,
    action: 'ยกเลิกเช็คชื่อ (คืนสิทธิ์)',
    before: beforeUndo,
    after: afterUndo
  });
  student._updatedAt = nowTs;
  syncSharedSiblingQuota(student, target);

  if (!dailyAttendance[sessionDateKey]) dailyAttendance[sessionDateKey] = {};
  dailyAttendance[sessionDateKey][student.id] = {
    studentId: student.id,
    name: student.name,
    status: 'unchecked',
    updatedAt: nowTs
  };

  if (student.checkInHistory) {
    const idx = student.checkInHistory.findIndex(h => h.sessionDate === sessionDateKey || (h.date && h.date.includes(sessionDateKey)));
    if (idx !== -1) {
      student.checkInHistory.splice(idx, 1);
    }
  }

  saveState(true, `คืนสิทธิ์น้อง ${student.name} (+1 ครั้ง)`);
  if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
  renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  if (loggedInStudent && loggedInStudent.id === studentId) {
    loggedInStudent = student;
    if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderParentView === 'function') renderParentView();
  }
  showToast(`คืนสิทธิ์น้อง ${student.name} (+1 ครั้ง) เรียบร้อยแล้ว`);
}

function coachClearAttendanceRecord(studentId) {
  const sessionDateKey = activeAttendanceDate || getTodayDateKey();
  if (dailyAttendance[sessionDateKey] && dailyAttendance[sessionDateKey][studentId]) {
    dailyAttendance[sessionDateKey][studentId] = {
      studentId: studentId,
      status: 'unchecked',
      updatedAt: Date.now()
    };
    saveState(true, 'ล้างสถานะเช็คชื่อ');
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    renderCoachRosterTable();
    if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
    showToast(`ล้างสถานะเช็คชื่อรอบนี้เรียบร้อยแล้ว`);
  }
}

// Student Modal Edit / Add
function stepModalQuota(inputId, delta) {
  const el = document.getElementById(inputId);
  if (!el) return;
  const cur = parseInt(el.value, 10) || 0;
  el.value = cur + delta;
}

function setModalQuotaExact(inputId, val) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.value = parseInt(val, 10) || 0;
}

function handleModalCourseTypeChange(isUserSwitch = false) {
  const courseTypeEl = document.getElementById('modalStudentCourseType');
  const startDateEl = document.getElementById('modalStudentStartDate');
  const noticeBox = document.getElementById('modalCourseCycleNoticeBox');
  const startContainer = document.getElementById('modalStartDateContainer');
  const quotaControlBox = document.getElementById('modalQuotaControlBox');
  const quotaGrid = document.getElementById('modalQuotaGrid');
  const regQuotaBox = document.getElementById('modalRegularQuotaBox');
  const satQuotaBox = document.getElementById('modalSaturdayQuotaBox');
  const remInput = document.getElementById('modalStudentRemaining');
  const satInput = document.getElementById('modalStudentSaturdayRemaining');
  if (!courseTypeEl || !noticeBox) return;

  const courseType = courseTypeEl.value;
  const origType = courseTypeEl.dataset.originalCourseType || '';
  const todayStr = (typeof getTodayDateKey === 'function')
    ? getTodayDateKey()
    : (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; })();

  if (courseType === 'monthly') {
    if (startContainer) {
      startContainer.classList.remove('hidden', 'opacity-60');
    }
    // If coach switches a student from non-monthly -> monthly (or startDate empty), anchor to today's date!
    if (startDateEl && (!startDateEl.value || (isUserSwitch && origType !== 'monthly'))) {
      startDateEl.value = todayStr;
    }
    if (quotaControlBox) quotaControlBox.classList.add('hidden');
    if (remInput) remInput.removeAttribute('required');

    const startVal = (startDateEl && startDateEl.value) ? startDateEl.value : todayStr;
    const cutoffStr = calculateMonthlyNextRenewal(startVal);
    const startThai = formatThaiDateFull(startVal);
    const cutoffThai = formatThaiDateFull(cutoffStr);

    const editingId = document.getElementById('modalStudentId')?.value;
    let attendedCount = 0;
    if (editingId) {
      const st = students.find(s => String(s.id) === String(editingId));
      if (st && typeof getMonthlyAttendanceCount === 'function') {
        attendedCount = getMonthlyAttendanceCount({ ...st, courseType: 'monthly', startDate: startVal, nextRenewal: cutoffStr }).count;
      }
    }

    noticeBox.className = 'p-3 rounded-xl border border-emerald-300 bg-emerald-50/90 text-xs text-emerald-950 space-y-1.5';
    noticeBox.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="font-bold text-emerald-900">แพ็กเกจรายเดือน (ไม่จำกัดครั้ง • นับจำนวนเช็คชื่อในรอบนี้)</span>
        <button type="button" onclick="setModalMonthlyStartToday()" class="hit-44 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition cursor-pointer">
          ตั้งเริ่มรอบวันนี้
        </button>
      </div>
      <div class="text-[11px] text-emerald-800">
        เริ่มรอบ: <strong>${startThai}</strong> ➔ หมดคอร์ส/ตัดรอบ: <strong class="underline text-emerald-950">${cutoffThai}</strong>
      </div>
      <div class="text-[11px] font-bold text-emerald-900">
        เช็คชื่อมาซ้อมในรอบนี้แล้ว: <span class="px-2 py-0.5 rounded-full bg-white border border-emerald-300 font-mono">${attendedCount} ครั้ง</span>
      </div>
      <div class="text-[10px] text-emerald-700">
        * ไม่หักจำนวนครั้งคงเหลือ ระบบจะตัดรอบวันเดียวกันของเดือนถัดไป (${cutoffThai}) อัตโนมัติ
      </div>
    `;
  } else if (courseType === 'single') {
    if (startContainer) startContainer.classList.add('hidden');
    if (quotaControlBox) quotaControlBox.classList.add('hidden');
    if (remInput) remInput.removeAttribute('required');
    noticeBox.className = 'p-2.5 rounded-xl border border-nike-hairlineSoft bg-nike-cloud text-xs text-nike-ink flex items-center justify-between gap-2';
    noticeBox.innerHTML = `
      <span><strong>นักเรียนรายครั้ง (Walk-in)</strong> — ไม่หักโควตารายคอร์ส สามารถเช็กชื่อเข้าซ้อมในแต่ละรอบได้ทันที</span>
    `;
  } else {
    if (startContainer) startContainer.classList.add('hidden');
    if (quotaControlBox) quotaControlBox.classList.remove('hidden');
    const showReg = (courseType === 'regular' || courseType === 'both' || !courseType);
    const showSat = (courseType === 'saturday' || courseType === 'both');
    if (regQuotaBox) regQuotaBox.classList.toggle('hidden', !showReg);
    if (satQuotaBox) satQuotaBox.classList.toggle('hidden', !showSat);
    if (quotaGrid) {
      quotaGrid.className = (showReg && showSat)
        ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
        : 'grid grid-cols-1 gap-2.5';
    }
    if (remInput) {
      if (showReg) remInput.setAttribute('required', 'required');
      else remInput.removeAttribute('required');
    }
    if (isUserSwitch && courseType === 'saturday' && satInput && (parseInt(satInput.value, 10) || 0) === 0 && origType !== 'saturday') {
      satInput.value = 4;
    }
    if (isUserSwitch && courseType === 'both' && satInput && (parseInt(satInput.value, 10) || 0) === 0 && origType !== 'both') {
      satInput.value = 4;
    }
    noticeBox.className = 'p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600 flex items-center justify-between gap-2';
    noticeBox.innerHTML = `
      <span><strong>ไม่มีวันตัดรอบ</strong> — เรียนให้ครบตามจำนวนครั้งคงเหลือ</span>
    `;
  }
}

function handleModalStartDateChange() {
  handleModalCourseTypeChange();
}

function setModalMonthlyStartToday() {
  const startDateEl = document.getElementById('modalStudentStartDate');
  if (startDateEl) {
    const now = new Date();
    startDateEl.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  handleModalCourseTypeChange();
}

function openAddNewStudentModal() {
  document.getElementById('studentFormModalTitle').innerText = 'เพิ่มนักเรียนใหม่เข้าสู่ระบบ';
  document.getElementById('modalStudentId').value = '';
  document.getElementById('modalStudentName').value = '';
  document.getElementById('modalStudentPhone').value = '';
  const courseTypeEl = document.getElementById('modalStudentCourseType');
  courseTypeEl.value = 'regular';
  courseTypeEl.dataset.originalCourseType = 'regular';
  const todayStr = (typeof getTodayDateKey === 'function')
    ? getTodayDateKey()
    : (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; })();
  document.getElementById('modalStudentStartDate').value = todayStr;
  document.getElementById('modalStudentRemaining').value = 10;
  const satRemEl = document.getElementById('modalStudentSaturdayRemaining');
  if (satRemEl) satRemEl.value = 0;
  document.getElementById('modalStudentRemark').value = 'นักเรียนใหม่';
  const rOat = document.getElementById('modalStudentRemarkOat');
  const rOak = document.getElementById('modalStudentRemarkOak');
  const vJ = document.getElementById('modalStudentVJump');
  const lJ = document.getElementById('modalStudentLongJump');
  if (rOat) rOat.value = '';
  if (rOak) rOak.value = '';
  if (vJ) vJ.value = '';
  if (lJ) lJ.value = '';
  const auditBox = document.getElementById('modalStudentQuotaAuditBox');
  if (auditBox) auditBox.classList.add('hidden');
  handleModalCourseTypeChange(false);
  document.getElementById('studentFormModal').classList.remove('hidden');
  lucide.createIcons();
}

function openEditStudentModal(studentId) {
  const student = students.find(s => s.id === studentId);
  if (!student) return;

  document.getElementById('studentFormModalTitle').innerText = `แก้ไขชื่อ & ปรับสิทธิ์น้อง ${student.name}`;
  document.getElementById('modalStudentId').value = student.id;
  document.getElementById('modalStudentName').value = student.name;
  document.getElementById('modalStudentPhone').value = student.phone || '';
  const courseTypeEl = document.getElementById('modalStudentCourseType');
  courseTypeEl.value = student.courseType || 'regular';
  courseTypeEl.dataset.originalCourseType = student.courseType || 'regular';
  document.getElementById('modalStudentStartDate').value = student.startDate || '';
  document.getElementById('modalStudentRemaining').value = student.remaining !== undefined ? student.remaining : 0;
  const satRemEl = document.getElementById('modalStudentSaturdayRemaining');
  if (satRemEl) {
    satRemEl.value = student.saturdayRemaining !== undefined ? student.saturdayRemaining : 0;
  }
  document.getElementById('modalStudentRemark').value = student.remark || '';
  
  const rOat = document.getElementById('modalStudentRemarkOat');
  const rOak = document.getElementById('modalStudentRemarkOak');
  const vJ = document.getElementById('modalStudentVJump');
  const lJ = document.getElementById('modalStudentLongJump');
  if (rOat) rOat.value = student.remarkOat || '';
  if (rOak) rOak.value = student.remarkOak || '';
  if (vJ) vJ.value = student.vJump || '';
  if (lJ) lJ.value = student.longJump || '';

  const auditBox = document.getElementById('modalStudentQuotaAuditBox');
  if (auditBox) {
    auditBox.classList.remove('hidden');
    renderStudentQuotaAuditList(student, 'modalStudentQuotaAuditList');
  }
  handleModalCourseTypeChange(false);
  document.getElementById('studentFormModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeStudentModal() {
  document.getElementById('studentFormModal').classList.add('hidden');
}

function handleSaveStudent(e) {
  e.preventDefault();
  const idVal = document.getElementById('modalStudentId').value;
  const nameInput = document.getElementById('modalStudentName');
  const name = nameInput.value.trim().replace(/^น้อง\s*/, '').replace(/\s+/g, ' ').trim();
  if (!name) {
    nameInput.focus();
    showToast('กรอกชื่อนักเรียนก่อนบันทึก');
    return;
  }
  const current = idVal ? students.find(student => String(student.id) === idVal) : null;
  if (idVal && !current) {
    showToast('ไม่พบข้อมูลนักเรียน กรุณาเปิดฟอร์มอีกครั้ง');
    return;
  }
  if (!current || current.name.trim().replace(/\s+/g, ' ') !== name) {
    const duplicate = students.some(student =>
      student !== current && student.name.trim().replace(/\s+/g, ' ').toLowerCase() === name.toLowerCase()
    );
    const message = current ? `เปลี่ยนชื่อ #${current.id} จาก “${current.name}” เป็น “${name}” ใช่ไหม?` : 'มีนักเรียนชื่อนี้แล้ว เพิ่มอีกคนใช่ไหม?';
    const duplicateNote = duplicate && current ? '\nมีนักเรียนคนอื่นใช้ชื่อนี้อยู่' : '';
    if ((current || duplicate) && !confirm(message + duplicateNote)) return;
  }
  const phone = document.getElementById('modalStudentPhone').value.trim();
  const courseType = document.getElementById('modalStudentCourseType').value;
  const startDate = document.getElementById('modalStudentStartDate').value;
  const remaining = parseInt(document.getElementById('modalStudentRemaining').value, 10) || 0;
  const satRemInput = document.getElementById('modalStudentSaturdayRemaining');
  const saturdayRemaining = satRemInput ? (parseInt(satRemInput.value, 10) || 0) : 0;
  const remark = document.getElementById('modalStudentRemark').value.trim();
  
  const rOat = (document.getElementById('modalStudentRemarkOat').value || '').trim();
  const rOak = (document.getElementById('modalStudentRemarkOak').value || '').trim();
  const vJVal = parseInt(document.getElementById('modalStudentVJump').value, 10) || 0;
  const lJVal = parseInt(document.getElementById('modalStudentLongJump').value, 10) || 0;

  const staffName = currentStaff ? currentStaff.name : 'ทีมโค้ช';
  let quotaDeducted = false;

  if (idVal) {
    const student = students.find(s => s.id === parseInt(idVal, 10));
    if (student) {
      const oldRem = student.remaining || 0;
      const oldSatRem = student.saturdayRemaining || 0;
      if (courseType !== 'monthly' && (remaining < oldRem || saturdayRemaining < oldSatRem)) {
        quotaDeducted = true;
      }

      student.name = name;
      student.phone = phone;
      student.courseType = courseType;
      student.startDate = startDate;
      if (courseType !== 'monthly') {
        student.remaining = remaining;
        student.saturdayRemaining = saturdayRemaining;
      }
      student.remark = remark;
      student.remarkOat = rOat;
      student.remarkOak = rOak;
      student.isRealSportsMetrics = !!(rOat || rOak || vJVal > 0 || lJVal > 0);

      Object.keys(dailyAttendance).forEach(dk => {
        if (dailyAttendance[dk] && dailyAttendance[dk][student.id]) {
          dailyAttendance[dk][student.id].name = name;
        }
      });

      if (remaining !== oldRem || saturdayRemaining !== oldSatRem) {
        if (courseType !== 'monthly') {
          if (remaining !== oldRem) {
            appendStudentQuotaLog(student, {
              delta: remaining - oldRem,
              course: 'regular',
              action: 'แก้ไขในฟอร์มข้อมูลเด็ก',
              before: oldRem,
              after: remaining,
              actor: staffName
            });
          }
          if (saturdayRemaining !== oldSatRem) {
            appendStudentQuotaLog(student, {
              delta: saturdayRemaining - oldSatRem,
              course: 'saturday',
              action: 'แก้ไขในฟอร์มข้อมูลเด็ก',
              before: oldSatRem,
              after: saturdayRemaining,
              actor: staffName
            });
          }
        }
        const now = new Date();
        const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
        const dateStr = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
        if (!student.checkInHistory) student.checkInHistory = [];
        student.checkInHistory.unshift({
          date: `${dateStr} (${timeStr})`,
          type: courseType === 'saturday' ? 'คลาสวันเสาร์' : 'คลาสปกติ',
          coach: staffName,
          status: `ปรับสิทธิ์โดย ${staffName}`,
          remaining: courseType === 'saturday' ? saturdayRemaining : remaining,
          action: `ตั้งค่าสิทธิ์: ปกติ ${remaining} ครั้ง${courseType === 'both' || courseType === 'saturday' ? `, เสาร์ ${saturdayRemaining} ครั้ง` : ''}`
        });
      }

      if (vJVal > 0) {
        if (!student.vJumpHistory) student.vJumpHistory = [];
        if (vJVal !== student.vJump) {
          const nowD = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
          student.vJumpHistory.push({ date: nowD, dateKey: getTodayDateKey(), val: vJVal });
        }
        student.vJump = vJVal;
      } else {
        student.vJump = null;
        student.vJumpHistory = [];
      }

      if (lJVal > 0) {
        if (!student.longJumpHistory) student.longJumpHistory = [];
        if (lJVal !== student.longJump) {
          const nowD = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
          student.longJumpHistory.push({ date: nowD, dateKey: getTodayDateKey(), val: lJVal });
        }
        student.longJump = lJVal;
      } else {
        student.longJump = null;
        student.longJumpHistory = [];
      }

      if (courseType === 'monthly') {
        const effStart = startDate || getTodayDateKey();
        student.startDate = effStart;
        student.nextRenewal = calculateMonthlyNextRenewal(effStart);
      } else {
        student.nextRenewal = '-';
      }
      student._updatedAt = Date.now();
      student._lastCoachActionAt = Date.now();
      student._isCoachAuthoritative = true;
    }
    showToast(`บันทึกการแก้ไขข้อมูลน้อง ${name} เรียบร้อย`);
  } else {
    const maxId = students.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
    const effStart = startDate || getTodayDateKey();
    const newStudent = {
      id: maxId + 1,
      name: name,
      phone: phone,
      courseType: courseType,
      startDate: effStart,
      nextRenewal: courseType === 'monthly' ? calculateMonthlyNextRenewal(effStart) : '-',
      remaining: remaining,
      saturdayRemaining: saturdayRemaining,
      records: {},
      remark: remark || 'เพิ่มโดยทีมโค้ช',
      remarkOat: rOat || '',
      remarkOak: rOak || '',
      vJump: vJVal > 0 ? vJVal : null,
      vJumpHistory: vJVal > 0 ? [{ date: 'แรกเข้า', dateKey: getTodayDateKey(), val: vJVal }] : [],
      longJump: lJVal > 0 ? lJVal : null,
      longJumpHistory: lJVal > 0 ? [{ date: 'แรกเข้า', dateKey: getTodayDateKey(), val: lJVal }] : [],
      isRealSportsMetrics: !!(rOat || rOak || vJVal > 0 || lJVal > 0),
      _updatedAt: Date.now(),
      _lastCoachActionAt: Date.now(),
      _isCoachAuthoritative: true
    };
    students.unshift(newStudent);
    showToast(`เพิ่มนักเรียนน้อง ${name} เข้าสู่ระบบสำเร็จ`);
  }

  saveState(true, `บันทึกการแก้ไขข้อมูลน้อง ${name}`);

  if (quotaDeducted) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    const dateKey = (typeof getTodayDateKey === 'function') ? getTodayDateKey() : now.toISOString().split('T')[0];
    const remAfter = (courseType === 'saturday') ? saturdayRemaining : remaining;
    const checkinPayload = {
      senderId: window.dboClientId,
      type: 'COACH_CHECKIN_EVENT',
      coachName: staffName,
      dateKey: dateKey,
      timeStr: timeStr,
      attendingStudents: [{
        id: parseInt(idVal, 10),
        name: name,
        remaining: remAfter
      }],
      leaveStudents: []
    };
    if (window.dboRealtimeBC) {
      try { window.dboRealtimeBC.postMessage(checkinPayload); } catch (e) {}
    }
    if (typeof publishToMqttBrokers === 'function') {
      publishToMqttBrokers(REALTIME_SYNC_TOPIC, checkinPayload);
    }

    // Trigger Real Cloud Web Push to Parent's locked phone outside app
    if (typeof sendCloudWebPush === 'function') {
      sendCloudWebPush({
        targetStudentId: parseInt(idVal, 10),
        targetStudentName: name,
        title: `น้อง ${name} เช็คชื่อเข้าเรียนแล้ว`,
        body: `น้อง ${name} เข้าฝึกซ้อมเรียบร้อยแล้ว (${timeStr}) โดย ${staffName} • โควต้าคงเหลือ: ${remAfter} ครั้ง`,
        tag: `dbo-checkin-${idVal}-${Date.now()}`
      });
    }
  }

  closeStudentModal();
  renderCoachRosterTable();

  // If coach added a new student directly from inside the Teaching Record Check-in Modal,
  // refresh the checklist while preserving all current selections and auto-mark the new student as attending!
  if (window.__returnToTeachingRecordModal) {
    window.__returnToTeachingRecordModal = false;
    const trModal = document.getElementById('teachingRecordModal');
    if (trModal && !trModal.classList.contains('hidden') && typeof populateRecordChecklist === 'function') {
      const preserved = {};
      document.querySelectorAll('.record-student-row').forEach(r => {
        if (r.dataset.studentId && r.dataset.status && r.dataset.status !== 'absent') {
          preserved[r.dataset.studentId] = { status: r.dataset.status };
        }
      });
      if (!idVal && students.length > 0) {
        preserved[students[0].id] = { status: 'attending' };
      }
      populateRecordChecklist(preserved);
      const q = document.getElementById('recordStudentSearchInput')?.value || '';
      if (q && typeof filterRecordStudents === 'function') filterRecordStudents(q);
      lucide.createIcons();
    }
  }
  if (loggedInStudent && loggedInStudent.id === parseInt(idVal, 10)) {
    loggedInStudent = students.find(s => s.id === loggedInStudent.id);
    if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderParentView === 'function') renderParentView();
  }
}

// Slip verification queue
function renderPendingSlips() {
  const sec = document.getElementById('pendingSlipSection');
  const container = document.getElementById('pendingSlipList');
  const badgeCount = document.getElementById('pendingCount');
  if (!container || !badgeCount) return;

  badgeCount.innerText = pendingSlips.length;
  if (pendingSlips.length === 0) {
    if (sec) sec.classList.add('hidden');
    return;
  }
  if (sec) sec.classList.remove('hidden');

  container.innerHTML = '';
  pendingSlips.forEach(item => {
    const div = document.createElement('div');
    div.className = "p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs";
    
    let typeText = item.courseType === 'monthly' ? 'รายเดือน (2,790 บ.)' : (item.courseType === 'saturday' ? 'วันเสาร์ (1,500/1,690 บ.)' : '10 ครั้ง (3,990 บ.)');

    div.innerHTML = `
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-lg bg-slate-50 text-slate-700 flex items-center justify-center font-mono text-xs border border-slate-200 flex-shrink-0">
          ฿
        </div>
        <div>
          <div class="flex items-center gap-2">
            <strong class="text-xs sm:text-sm font-semibold text-slate-900">น้อง ${item.studentName}</strong>
            <span class="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">${typeText}</span>
          </div>
          <p class="text-[11px] text-slate-500 mt-0.5">
            ผปค: ${item.parentName} (${item.phone}) • ยอดโอน: <strong class="font-semibold text-slate-800">${item.amount.toLocaleString()} บาท</strong> • ${item.date}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 w-full sm:w-auto justify-end">
        <a href="${item.slipImage}" target="_blank" class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center gap-1 transition-colors">
          <i data-lucide="eye" class="w-3.5 h-3.5 text-slate-500"></i> <span>ตรวจสลิป</span>
        </a>
        <button onclick="approveSlip('${item.id}')" class="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 shadow-2xs flex items-center gap-1.5 transition-colors">
          <i data-lucide="check" class="w-3.5 h-3.5"></i> <span>อนุมัติ & เพิ่มสิทธิ์</span>
        </button>
        <button onclick="rejectSlip('${item.id}')" class="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors">
          ปฏิเสธ
        </button>
      </div>
    `;
    container.appendChild(div);
  });
  lucide.createIcons();
}

function approveSlip(slipId) {
  const itemIndex = pendingSlips.findIndex(s => s.id === slipId);
  if (itemIndex === -1) return;
  const item = pendingSlips[itemIndex];

  let existing = students.find(s => s.phone.replace(/[-\s]/g, '') === item.phone.replace(/[-\s]/g, '') || s.name.toLowerCase() === item.studentName.toLowerCase());
  const isMonthlySlip = item.courseType === 'monthly';
  const quotaAdd = item.courseType === 'saturday' ? 4 : (isMonthlySlip ? 0 : 10);

  if (existing) {
    const prevRem = existing.remaining || 0;
    if (!isMonthlySlip) {
      existing.remaining = prevRem + quotaAdd;
      appendStudentQuotaLog(existing, {
        delta: quotaAdd,
        course: item.courseType === 'saturday' ? 'saturday' : 'regular',
        action: `อนุมัติสลิป (${Number(item.amount || 0).toLocaleString()} บ.)`,
        before: prevRem,
        after: existing.remaining,
        note: item.refCode || ''
      });
    } else {
      appendStudentQuotaLog(existing, {
        delta: 0,
        course: 'monthly',
        action: `อนุมัติสลิปรายเดือน (${Number(item.amount || 0).toLocaleString()} บ.)`,
        before: prevRem,
        after: prevRem,
        note: item.refCode || ''
      });
    }
    existing.courseType = item.courseType;
    existing._updatedAt = Date.now();
    existing._lastCoachActionAt = Date.now();
    existing._isCoachAuthoritative = true;
    if (isMonthlySlip) {
      const effStart = item.startDate || getTodayDateKey();
      existing.startDate = effStart;
      existing.nextRenewal = calculateMonthlyNextRenewal(effStart);
    } else {
      existing.nextRenewal = '-';
    }
  } else {
    const maxId = students.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
    const effStart = item.startDate || getTodayDateKey();
    const newStudent = {
      id: maxId + 1,
      name: item.studentName,
      fullName: item.fullName || `ด.ช. ${item.studentName}`,
      phone: item.phone,
      school: item.school || 'โรงเรียนทั่วไป',
      courseType: item.courseType,
      startDate: effStart,
      nextRenewal: isMonthlySlip ? calculateMonthlyNextRenewal(effStart) : '-',
      remaining: quotaAdd,
      records: {},
      remark: `อนุมัติผ่านสลิป ${item.amount} บาท เข้าสู่ระบบอย่างเป็นทางการ`,
      _updatedAt: Date.now(),
      _lastCoachActionAt: Date.now(),
      _isCoachAuthoritative: true
    };
    appendStudentQuotaLog(newStudent, {
      delta: quotaAdd,
      course: item.courseType === 'saturday' ? 'saturday' : 'regular',
      action: `เปิดคอร์สใหม่ผ่านสลิป (${Number(item.amount || 0).toLocaleString()} บ.)`,
      before: 0,
      after: quotaAdd,
      note: item.refCode || ''
    });
    students.unshift(newStudent);
  }

  const approvedNowTs = Date.now();
  const approvedDateKey = (typeof getTodayDateKey === 'function')
    ? getTodayDateKey(new Date(approvedNowTs))
    : new Date(approvedNowTs).toISOString().slice(0, 10);
  if (typeof slipHistory !== 'undefined' && Array.isArray(slipHistory)) {
    slipHistory.unshift({
      id: item.id || ('hist_' + approvedNowTs),
      refCode: item.refCode || '',
      studentName: item.studentName || '',
      courseType: item.courseType || 'regular',
      amount: Number(item.amount || 0),
      dateKey: approvedDateKey,
      monthKey: approvedDateKey.slice(0, 7),
      approvedAt: approvedNowTs,
      approvedBy: (typeof currentStaff !== 'undefined' && currentStaff && currentStaff.name) ? currentStaff.name : 'ทีมงาน'
    });
    if (slipHistory.length > 300) slipHistory = slipHistory.slice(0, 300);
  }

  processedSlipIds[String(slipId)] = approvedNowTs;
  pendingSlips.splice(itemIndex, 1);
  saveState(true, `อนุมัติสลิปและเพิ่มสิทธิ์น้อง ${item.studentName}`);
  renderPendingSlips();
  renderCoachRosterTable();
  if (typeof renderAcademyFinanceView === 'function') renderAcademyFinanceView();
  showToast(`อนุมัติสลิปและเพิ่มสิทธิ์ให้ "น้อง ${item.studentName}" เรียบร้อย!`);
}

function rejectSlip(slipId) {
  if (!confirm('ต้องการปฏิเสธสลิปนี้ใช่หรือไม่?')) return;
  processedSlipIds[String(slipId)] = Date.now();
  pendingSlips = pendingSlips.filter(s => s.id !== slipId);
  saveState(true, 'ปฏิเสธสลิปโอนเงิน');
  renderPendingSlips();
  showToast('ปฏิเสธสลิปแล้ว');
}

function selectRenewPackage(name, price) {
  document.getElementById('selectedPackageName').value = name;
  document.getElementById('selectedPackagePrice').value = price;
  document.querySelectorAll('[data-package-price]').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.packagePrice) === Number(price)));
  });
  if (typeof updateDynamicPromptPayQrDisplay === 'function') {
    updateDynamicPromptPayQrDisplay(price, name);
  }
  const el = document.getElementById('renewCheckoutSection');
  if (el) {
    el.scrollIntoView({ behavior: 'smooth' });
    showToast(`เลือกแพ็กเกจ ${name} (${Number(price).toLocaleString()}.-) สแกน QR และแนบสลิปด้านล่าง`);
  }
}

function updateDynamicPromptPayQrDisplay(price, pkgName) {
  const amountBadge = document.getElementById('qrExactAmountBadge');
  const pkgBadge = document.getElementById('qrSelectedPackageNameLabel');
  if (amountBadge) {
    amountBadge.innerText = `ยอดชำระ ${Number(price || 0).toLocaleString()} บาท`;
  }
  if (pkgBadge && pkgName) {
    pkgBadge.innerText = pkgName;
  }
}

function copyAccountNum() {
  navigator.clipboard.writeText('1502795631');
  showToast('คัดลอกเลขบัญชี 150-2-79563-1 แล้ว');
}

let renewSlipDataUrl = 'assets/images/kbank-qr.jpg';
function compressSlipDataUrl(rawDataUrl, maxWidth = 900, quality = 0.78) {
  return new Promise(resolve => {
    if (!rawDataUrl || typeof Image === 'undefined') return resolve(rawDataUrl);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? (maxWidth / img.width) : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(rawDataUrl);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed && compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch (e) {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function previewSlip(input) {
  if (input.files && input.files[0]) {
    const file = input.files[0];
    const lbl = document.getElementById('slipFileLabel');
    if (lbl) lbl.innerText = `กำลังบีบอัดรูปสลิป: ${file.name}...`;
    const reader = new FileReader();
    reader.onload = async function(evt) {
      if (evt && evt.target && evt.target.result) {
        renewSlipDataUrl = await compressSlipDataUrl(evt.target.result, 900, 0.78);
        if (lbl) lbl.innerText = `✓ แนบไฟล์แล้ว: ${file.name}`;
      }
    };
    reader.readAsDataURL(file);
  }
}

async function handleSlipSubmit(e) {
  e.preventDefault();
  const pkg = document.getElementById('selectedPackageName').value;
  const price = parseInt(document.getElementById('selectedPackagePrice').value, 10) || 0;
  const sName = document.getElementById('slipStudentName').value.trim();
  const refId = 'DBO-' + Date.now().toString().slice(-6);
  const submittedAt = new Date().toLocaleString('th-TH');

  let finalSlipImage = renewSlipDataUrl || 'assets/images/kbank-qr.jpg';
  if (
    finalSlipImage.startsWith('data:image/') &&
    !(typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) &&
    typeof fetch === 'function'
  ) {
    try {
      const upRes = await fetch('/api/sync?action=upload_slip', {
        method: 'POST',
        headers: (typeof getCloudSyncHeaders === 'function')
          ? getCloudSyncHeaders({ 'Content-Type': 'application/json' })
          : { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload_slip', dataUrl: finalSlipImage, refCode: refId, fileName: refId })
      });
      if (upRes.ok) {
        const upJson = await upRes.json();
        if (upJson && upJson.url && upJson.url.startsWith('http')) {
          finalSlipImage = upJson.url;
        }
      }
    } catch (err) {}
  }

  const newSlip = {
    id: 'slip-' + Date.now(),
    refCode: refId,
    studentName: sName,
    parentName: `ผู้ปกครองน้อง ${sName}`,
    phone: loggedInStudent ? loggedInStudent.phone : '-',
    courseType: pkg.includes('รายเดือน') ? 'monthly' : (pkg.includes('เสาร์') ? 'saturday' : 'regular'),
    startDate: (typeof getTodayDateKey === 'function') ? getTodayDateKey() : new Date().toISOString().slice(0, 10),
    amount: price,
    slipImage: finalSlipImage,
    date: new Date().toLocaleDateString('th-TH') + ' (ต่อคอร์ส)',
    school: loggedInStudent ? loggedInStudent.school : 'ทั่วไป',
    status: 'รอตรวจสอบ'
  };

  pendingSlips.unshift(newSlip);
  saveState(true, `ส่งสลิปต่อคอร์สน้อง ${sName} (${price.toLocaleString()} บาท)`);
  renderPendingSlips();

  playNotificationChime();
  triggerTelegramPush(`มีสลิปต่อคอร์สใหม่ [${refId}]: น้อง ${sName} • ${pkg} (${price.toLocaleString()} บาท)`, 'DBO Slip Confirmation');
  showToast(`ส่งหลักฐานชำระเงิน ${price.toLocaleString()} บาท สำเร็จ! อยู่ระหว่างรอทีมงานตรวจสลิป`);
  switchTab('parent-portal');

  if (typeof showSlipSubmissionReceiptModal === 'function') {
    showSlipSubmissionReceiptModal({
      refId: refId,
      studentName: sName,
      packageName: pkg,
      amount: price,
      slipImage: finalSlipImage,
      submittedAt: submittedAt
    });
  }
}

// Assistant Coach Management
const ASSISTANT_PAYOUT_TARGET = 10;

function getAssistantSessionCount(asst) {
  if (!asst) return 0;
  if (typeof asst.teachingCount === 'number' && Number.isFinite(asst.teachingCount)) {
    return Math.max(0, Math.round(asst.teachingCount));
  }
  return Array.isArray(asst.workLogs) ? asst.workLogs.length : 0;
}

function renderAssistantPayoutBanner() {
  const section = document.getElementById('assistantPayoutAlertSection');
  const listEl = document.getElementById('assistantPayoutAlertList');
  if (!section || !listEl) return;

  if (!isCoachAuth || (currentStaff && currentStaff.isAssistant) || !Array.isArray(assistantCoaches)) {
    section.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  const dueCoaches = assistantCoaches.filter(a => a && getAssistantSessionCount(a) >= ASSISTANT_PAYOUT_TARGET);
  if (dueCoaches.length === 0) {
    section.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');
  listEl.innerHTML = dueCoaches.map(asst => {
    const count = getAssistantSessionCount(asst);
    const safeName = typeof escapeHtml === 'function' ? escapeHtml(asst.name || 'ผู้ช่วยโค้ช') : (asst.name || 'ผู้ช่วยโค้ช');
    const safeId = typeof escapeHtml === 'function' ? escapeHtml(String(asst.id)) : String(asst.id);
    const attrId = safeId.replace(/'/g, "\\'");
    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-amber-200">
        <div class="text-xs text-slate-800">
          <strong class="font-bold text-slate-900">${safeName}</strong>
          <span class="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-950 border border-amber-300">
            สอนครบ ${count}/${ASSISTANT_PAYOUT_TARGET} ครั้งแล้ว • แจ้งเตือนจ่ายเงินค่าสอน
          </span>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button type="button" onclick="adjustAssistantSessionCount('${attrId}', -1)" class="hit-44 h-7 px-2 rounded-lg text-xs font-bold bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 cursor-pointer">-1</button>
          <button type="button" onclick="adjustAssistantSessionCount('${attrId}', 1)" class="hit-44 h-7 px-2 rounded-lg text-xs font-bold bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 cursor-pointer">+1</button>
          <button type="button" onclick="settleAssistantCoachPayout('${attrId}', 'deduct10')" class="hit-44 h-8 px-3 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer">
            จ่ายค่าสอนแล้ว (-10)
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function adjustAssistantSessionCount(asstId, delta) {
  if (!isCoachAuth || (currentStaff && currentStaff.isAssistant)) {
    if (typeof showToast === 'function') showToast('จำกัดสิทธิ์เฉพาะ Head Coach หรือแอดมินในการปรับยอดสอน');
    return;
  }
  const asst = Array.isArray(assistantCoaches) ? assistantCoaches.find(a => String(a.id) === String(asstId)) : null;
  if (!asst) return;

  const prevCount = getAssistantSessionCount(asst);
  const nextCount = Math.max(0, prevCount + Number(delta || 0));
  asst.teachingCount = nextCount;
  asst.updatedAt = Date.now();

  saveState(true, `ปรับจำนวนสอนผู้ช่วย ${asst.name}: ${prevCount} → ${nextCount} ครั้ง`);
  renderAssistantCoachModalDetails();
  renderAssistantPayoutBanner();
  updateAssistantDutyUI();
  if (typeof renderRecordAssistantCoachesUI === 'function') renderRecordAssistantCoachesUI();

  if (delta > 0 && nextCount >= ASSISTANT_PAYOUT_TARGET) {
    if (prevCount < ASSISTANT_PAYOUT_TARGET && typeof triggerTelegramPush === 'function') {
      triggerTelegramPush(`🔔 ${asst.name} สอนครบ ${nextCount} ครั้งแล้ว กรุณาตรวจสอบจ่ายเงินค่าสอน`, 'Assistant Coach Payout Alert');
    }
    if (typeof showToast === 'function') showToast(`🔔 แจ้งเตือนจ่ายค่าสอน: ${asst.name} สอนครบ ${nextCount} ครั้งแล้ว!`);
  } else if (typeof showToast === 'function') {
    showToast(`${asst.name}: สอนแล้ว ${nextCount}/${ASSISTANT_PAYOUT_TARGET} ครั้ง`);
  }
}

function settleAssistantCoachPayout(asstId, mode = 'deduct10') {
  if (!isCoachAuth || (currentStaff && currentStaff.isAssistant)) {
    if (typeof showToast === 'function') showToast('จำกัดสิทธิ์เฉพาะ Head Coach หรือแอดมิน');
    return;
  }
  const asst = Array.isArray(assistantCoaches) ? assistantCoaches.find(a => String(a.id) === String(asstId)) : null;
  if (!asst) return;

  const prevCount = getAssistantSessionCount(asst);
  const nextCount = mode === 'reset' ? 0 : Math.max(0, prevCount - ASSISTANT_PAYOUT_TARGET);
  const confirmMsg = mode === 'reset'
    ? `ยืนยันรีเซ็ตจำนวนการสอนของ "${asst.name}" จาก ${prevCount} เป็น 0 ครั้ง ใช่หรือไม่?`
    : `ยืนยันบันทึกจ่ายค่าสอนให้ "${asst.name}" และหักยอด 10 ครั้ง (${prevCount} → ${nextCount} ครั้ง) ใช่หรือไม่?`;
  if (!confirm(confirmMsg)) return;

  if (!Array.isArray(asst.payoutHistory)) asst.payoutHistory = [];
  const todayKey = typeof getTodayDateKey === 'function' ? getTodayDateKey() : '';
  const dateStr = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  asst.payoutHistory.unshift({
    dateKey: todayKey,
    dateStr,
    mode,
    previousCount: prevCount,
    newCount: nextCount,
    by: currentStaff?.name || 'Head Coach',
    settledAt: Date.now()
  });

  asst.teachingCount = nextCount;
  asst.updatedAt = Date.now();

  saveState(true, `จ่ายค่าสอนผู้ช่วย ${asst.name} (${prevCount} → ${nextCount} ครั้ง)`);
  renderAssistantCoachModalDetails();
  renderAssistantPayoutBanner();
  updateAssistantDutyUI();
  if (typeof renderRecordAssistantCoachesUI === 'function') renderRecordAssistantCoachesUI();

  if (typeof triggerTelegramPush === 'function') {
    triggerTelegramPush(`บันทึกจ่ายค่าสอน ${asst.name} (${prevCount} → ${nextCount} ครั้ง) โดย ${currentStaff?.name || 'โค้ช'}`, 'Assistant Payout Settled');
  }
  if (typeof showToast === 'function') {
    showToast(mode === 'reset'
      ? `รีเซ็ตยอดสอนของ ${asst.name} เป็น 0 ครั้งแล้ว`
      : `บันทึกจ่ายค่าสอน ${asst.name} แล้ว (คงเหลือรอบใหม่ ${nextCount} ครั้ง)`
    );
  }
}

function updateAssistantDutyUI() {
  if (!currentStaff || !currentStaff.isAssistant) return;
  const asst = assistantCoaches.find(a => a.id === currentStaff.id) || assistantCoaches[0];
  const countEl = document.getElementById('asstDutyCountThisMonth');
  const payoutBadge = document.getElementById('asstDutyPayoutReadyBadge');
  const statusEl = document.getElementById('asstTodayDutyStatus');
  const btnStart = document.getElementById('btnAsstStartDuty');
  const btnEnd = document.getElementById('btnAsstEndDuty');

  const count = getAssistantSessionCount(asst);
  if (countEl) countEl.innerText = count;
  if (payoutBadge) payoutBadge.classList.toggle('hidden', count < ASSISTANT_PAYOUT_TARGET);

  const todayKey = getTodayDateKey();
  const todayLog = (asst.workLogs || []).find(l => l.dateKey === todayKey);

  if (statusEl) {
    if (!todayLog) {
      statusEl.innerHTML = 'สถานะวันนี้: <span class="inline-flex items-center gap-1.5 font-medium text-slate-500"><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span> ยังไม่ได้ลงชื่อเริ่มสอน</span>';
      if (btnStart) btnStart.disabled = false;
      if (btnEnd) btnEnd.disabled = true;
    } else if (todayLog.status === 'in_progress') {
      statusEl.innerHTML = `สถานะวันนี้: <span class="inline-flex items-center gap-1.5 font-medium text-emerald-700"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> ลงชื่อเริ่มสอนแล้ว (${todayLog.startTime})</span>`;
      if (btnStart) btnStart.disabled = true;
      if (btnEnd) btnEnd.disabled = false;
    } else {
      statusEl.innerHTML = `สถานะวันนี้: <span class="inline-flex items-center gap-1.5 font-medium text-slate-700"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span> สิ้นสุดการสอนแล้ว (${todayLog.startTime} - ${todayLog.endTime})</span>`;
      if (btnStart) btnStart.disabled = true;
      if (btnEnd) btnEnd.disabled = true;
    }
  }
}

function handleAssistantDutyAction(action) {
  if (!currentStaff || !currentStaff.isAssistant) return;
  const now = new Date();
  const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
  const dateStr = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  const todayKey = getTodayDateKey();

  const asst = assistantCoaches.find(a => a.id === currentStaff.id) || assistantCoaches[0];
  if (!asst.workLogs) asst.workLogs = [];

  let todayLog = asst.workLogs.find(l => l.dateKey === todayKey);

  if (action === 'start') {
    if (!todayLog) {
      const prevCount = getAssistantSessionCount(asst);
      todayLog = {
        id: 'duty_' + Date.now(),
        dateKey: todayKey,
        dateStr: dateStr,
        startTime: timeStr,
        endTime: '',
        status: 'in_progress',
        className: 'คลาสซ้อม DBO Academy'
      };
      asst.workLogs.unshift(todayLog);
      asst.teachingCount = prevCount + 1;
      if (asst.teachingCount >= ASSISTANT_PAYOUT_TARGET && prevCount < ASSISTANT_PAYOUT_TARGET) {
        triggerTelegramPush(`🔔 ${asst.name} สอนครบ ${asst.teachingCount} ครั้งแล้ว ถึงรอบจ่ายเงินค่าสอน`, 'Assistant Coach Payout Alert');
      }
    } else {
      todayLog.startTime = timeStr;
      todayLog.status = 'in_progress';
    }
    showToast(`${asst.name} ลงชื่อเริ่มสอนเวลา ${timeStr} (สอนแล้ว ${getAssistantSessionCount(asst)}/${ASSISTANT_PAYOUT_TARGET} ครั้ง)`);
    triggerTelegramPush(`${asst.name} ลงชื่อเข้าสอนในสนาม เวลา ${timeStr}`, 'Assistant Coach Duty Check-in');
  } else if (action === 'end') {
    if (!todayLog) {
      const prevCount = getAssistantSessionCount(asst);
      todayLog = {
        id: 'duty_' + Date.now(),
        dateKey: todayKey,
        dateStr: dateStr,
        startTime: timeStr,
        endTime: timeStr,
        status: 'completed',
        className: 'คลาสซ้อม DBO Academy'
      };
      asst.workLogs.unshift(todayLog);
      asst.teachingCount = prevCount + 1;
      if (asst.teachingCount >= ASSISTANT_PAYOUT_TARGET && prevCount < ASSISTANT_PAYOUT_TARGET) {
        triggerTelegramPush(`🔔 ${asst.name} สอนครบ ${asst.teachingCount} ครั้งแล้ว ถึงรอบจ่ายเงินค่าสอน`, 'Assistant Coach Payout Alert');
      }
    } else {
      todayLog.endTime = timeStr;
      todayLog.status = 'completed';
    }
    showToast(`บันทึกสิ้นสุดการสอนเวลา ${timeStr} เรียบร้อยแล้ว`);
    triggerTelegramPush(`${asst.name} บันทึกสิ้นสุดการสอน เวลา ${timeStr}`, 'Assistant Coach Duty Completed');
  }

  asst.updatedAt = Date.now();
  saveState(true, `ผู้ช่วยโค้ช ${asst.name} บันทึกเวลาสอน`);
  updateCoachStateUI();
}

function renderAssistantCoachModalDetails() {
  const list = [
    { asst: assistantCoaches[0] || { id: 'asst_1', name: 'ผู้ช่วยโค้ชคนที่ 1', phone: '0900000001', workLogs: [] }, idx: 1 },
    { asst: assistantCoaches[1] || { id: 'asst_2', name: 'ผู้ช่วยโค้ชคนที่ 2', phone: '0900000002', workLogs: [] }, idx: 2 }
  ];

  list.forEach(({ asst, idx }) => {
    const count = getAssistantSessionCount(asst);
    const isDue = count >= ASSISTANT_PAYOUT_TARGET;

    const badge = document.getElementById(`asstSummary${idx}Badge`);
    if (badge) {
      badge.innerText = isDue ? `🔔 ครบ ${count}/${ASSISTANT_PAYOUT_TARGET} ครั้ง จ่ายค่าสอน!` : `สอนไปแล้ว ${count}/${ASSISTANT_PAYOUT_TARGET} ครั้ง`;
      badge.className = isDue
        ? 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-300'
        : 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-nike-cloud text-nike-ink border border-nike-hairlineSoft';
    }

    const counterVal = document.getElementById(`asstCounter${idx}Value`);
    if (counterVal) counterVal.innerText = count;

    const payBtn = document.getElementById(`asstPay${idx}Btn`);
    const noticeEl = document.getElementById(`asstPayoutNotice${idx}`);
    if (payBtn) payBtn.classList.toggle('hidden', !isDue);
    if (noticeEl) noticeEl.classList.toggle('hidden', !isDue);

    const card = document.getElementById(`asstCard${idx}`);
    if (card) {
      card.className = isDue
        ? 'p-4 rounded-2xl bg-amber-50/60 border border-amber-300 space-y-2.5'
        : 'p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5';
    }

    const prev = document.getElementById(`asstLog${idx}Preview`);
    if (prev) {
      const logs = Array.isArray(asst.workLogs) ? asst.workLogs : [];
      const lastPay = Array.isArray(asst.payoutHistory) && asst.payoutHistory.length > 0 ? asst.payoutHistory[0] : null;
      const payHtml = lastPay
        ? `<div class="mb-1 pb-1 border-b border-slate-100 text-[10px] font-semibold text-emerald-700">✓ จ่ายค่าสอนล่าสุด: ${lastPay.dateStr} (${lastPay.previousCount} → ${lastPay.newCount} ครั้ง)</div>`
        : '';
      if (logs.length === 0) {
        prev.innerHTML = payHtml + 'ยังไม่มีประวัติการลงชื่อเข้าสอนในรอบเดือนนี้';
      } else {
        prev.innerHTML = payHtml + logs.slice(0, 4).map(l => `<div class="py-0.5">• ${l.dateStr}: ${l.startTime} - ${l.endTime || 'กำลังสอน'} (${l.status === 'completed' ? 'สิ้นสุดการสอน' : 'กำลังสอน'})</div>`).join('');
      }
    }
  });
}

function openAssistantCoachModal() {
  const asst1 = assistantCoaches[0] || { name: 'ผู้ช่วยโค้ชคนที่ 1', phone: '0900000001', workLogs: [] };
  const asst2 = assistantCoaches[1] || { name: 'ผู้ช่วยโค้ชคนที่ 2', phone: '0900000002', workLogs: [] };

  const n1 = document.getElementById('asstName1');
  const p1 = document.getElementById('asstPhone1');
  const n2 = document.getElementById('asstName2');
  const p2 = document.getElementById('asstPhone2');
  if (n1) n1.value = asst1.name;
  if (p1) p1.value = asst1.phone;
  if (n2) n2.value = asst2.name;
  if (p2) p2.value = asst2.phone;

  renderAssistantCoachModalDetails();

  document.getElementById('assistantCoachModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeAssistantCoachModal() {
  document.getElementById('assistantCoachModal').classList.add('hidden');
}

function saveAssistantCoachesData() {
  const n1 = (document.getElementById('asstName1').value || '').trim() || 'ผู้ช่วยโค้ชคนที่ 1';
  const p1 = (document.getElementById('asstPhone1').value || '').trim();
  const n2 = (document.getElementById('asstName2').value || '').trim() || 'ผู้ช่วยโค้ชคนที่ 2';
  const p2 = (document.getElementById('asstPhone2').value || '').trim();

  if (!assistantCoaches[0]) assistantCoaches[0] = { id: 'asst_1', role: 'ผู้ช่วยโค้ช', teachingCount: 0, payoutHistory: [], workLogs: [] };
  if (!assistantCoaches[1]) assistantCoaches[1] = { id: 'asst_2', role: 'ผู้ช่วยโค้ช', teachingCount: 0, payoutHistory: [], workLogs: [] };

  assistantCoaches[0].name = n1;
  assistantCoaches[0].phone = p1;
  assistantCoaches[0].updatedAt = Date.now();
  assistantCoaches[1].name = n2;
  assistantCoaches[1].phone = p2;
  assistantCoaches[1].updatedAt = Date.now();

  saveState(true, 'อัปเดตข้อมูลผู้ช่วยโค้ช');
  renderAssistantPayoutBanner();
  closeAssistantCoachModal();
  showToast('บันทึกข้อมูลผู้ช่วยโค้ชเรียบร้อยแล้ว');
}
