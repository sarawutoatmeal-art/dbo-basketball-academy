// ========================================================
// DBO Basketball Academy - Authentication & Authorization
// (Coach/Staff Whitelist, Parent Phone Login, Logout, UI Badges)
// ========================================================

function isUserAuthenticated() {
  return Boolean((typeof isCoachAuth !== 'undefined' && isCoachAuth && typeof currentStaff !== 'undefined' && currentStaff) || (typeof loggedInStudent !== 'undefined' && loggedInStudent));
}

function clearApiSessionToken() {
  if (typeof window !== 'undefined') window.dboSessionToken = '';
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem('dbo_session_token_v1');
  } catch (e) {}
}

async function exchangeApiSessionToken(action, payload) {
  if (typeof fetch !== 'function') return;
  if (typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) return;
  try {
    const res = await fetch(`/api/sync?action=${encodeURIComponent(action)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload })
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.token) {
        if (typeof window !== 'undefined') window.dboSessionToken = json.token;
        try { localStorage.setItem('dbo_session_token_v1', json.token); } catch (e) {}
      }
    }
  } catch (e) {
    // Offline or local demo fallback
  }
}

function syncAuthGateState() {
  if (typeof document === 'undefined' || !document.body) return;
  const state = (typeof isCoachAuth !== 'undefined' && isCoachAuth && typeof currentStaff !== 'undefined' && currentStaff)
    ? 'staff'
    : ((typeof loggedInStudent !== 'undefined' && loggedInStudent) ? 'parent' : 'guest');
  if (document.body.dataset) {
    document.body.dataset.authState = state;
  }
  const topNav = document.getElementById('desktopTopNav');
  const botNav = document.getElementById('mobileBottomNav');
  if (state === 'guest') {
    topNav?.classList.add('hidden');
    topNav?.classList.remove('lg:flex');
    botNav?.classList.add('hidden');
  } else {
    topNav?.classList.add('hidden', 'lg:flex');
    botNav?.classList.remove('hidden');
  }
}

function handleParentPhoneLogin(e, forcedInput = null) {
  if (e && e.preventDefault) e.preventDefault();
  const inputEl = document.getElementById('parentPhoneInput');
  const feedbackEl = document.getElementById('loginFeedback');

  let rawVal = forcedInput !== null ? String(forcedInput).trim() : (inputEl ? inputEl.value : '').trim();
  if (!rawVal) {
    showToast('กรุณากรอกเบอร์โทรศัพท์มือถือ 10 หลักครับ');
    return;
  }

  // Replace Thai numerals to Arabic numerals
  const thaiDigits = ['๐','๑','๒','๓','๔','๕','๖','๗','๘','๙'];
  thaiDigits.forEach((td, idx) => {
    rawVal = rawVal.split(td).join(idx.toString());
  });

  // Strip non-digits and normalize country code
  let cleanPhone = rawVal.replace(/[^\d+]/g, '');
  if (cleanPhone.startsWith('+66')) cleanPhone = '0' + cleanPhone.slice(3);
  if (cleanPhone.startsWith('66') && cleanPhone.length === 11) cleanPhone = '0' + cleanPhone.slice(2);

  if (feedbackEl) {
    feedbackEl.classList.add('hidden');
    feedbackEl.innerHTML = '';
  }

  // 1. Check Authorized Staff Whitelist (Requires 4-digit Staff PIN verification)
  if (AUTHORIZED_STAFF[cleanPhone]) {
    const staff = AUTHORIZED_STAFF[cleanPhone];
    openStaffPinModal(staff, cleanPhone);
    return;
  }

  // 1.5 Check Assistant Coaches Whitelist (Only if this phone does NOT belong to a student/parent; requires Staff PIN)
  const isStudentParentPhone = students.some(s => (s.phone || '').replace(/[^\d]/g, '') === cleanPhone);
  const matchedAsst = !isStudentParentPhone && assistantCoaches.find(a => (a.phone || '').replace(/[^\d]/g, '') === cleanPhone && cleanPhone !== '');
  if (matchedAsst) {
    const asstStaff = {
      id: matchedAsst.id,
      name: matchedAsst.name,
      fullName: matchedAsst.name,
      role: 'ผู้ช่วยโค้ช',
      title: matchedAsst.name,
      phone: matchedAsst.phone,
      badge: 'ผู้ช่วยโค้ช',
      desc: matchedAsst.desc || 'ผู้ช่วยฝึกสอนในสนาม บันทึกเวลาสอน เช็คชื่อนักเรียน และวัดสมรรถภาพทางกาย',
      isAssistant: true
    };
    openStaffPinModal(asstStaff, cleanPhone);
    return;
  }

  // 2. Check Linked Student Phone for Parents
  let matched = students.filter(s => (s.phone || '').replace(/[^\d]/g, '') === cleanPhone && cleanPhone !== '');

  if (matched.length > 0) {
    const siblingGroupIds = new Set(matched.map(m => m.siblingGroupId).filter(Boolean));
    if (siblingGroupIds.size > 0) {
      students.forEach(st => {
        if (st.siblingGroupId && siblingGroupIds.has(st.siblingGroupId) && !matched.some(m => m.id === st.id)) {
          if (!st.phone) st.phone = cleanPhone;
          matched.push(st);
        }
      });
    }

    isCoachAuth = false;
    currentStaff = null;
    localStorage.setItem('dbo_is_coach_v14', 'false');
    localStorage.removeItem('dbo_current_staff');

    // MULTI-CHILD POPUP: If linked to 2+ students (siblings), prompt popup modal FIRST before showing any dashboard data!
    if (matched.length > 1) {
      // 1. Clear any prior logged in student from state & storage so no data is visible or preselected
      loggedInStudent = null;
      localStorage.removeItem('dbo_parent_logged_v14');
      sessionStorage.removeItem('dbo_tab_parent_logged');
      sessionStorage.removeItem('dbo_active_tab');

      // 2. Ensure dashboard & nav bars are strictly hidden and parent login box remains behind modal until selection
      syncAuthGateState();
      updateHeaderProfileUI();
      if (typeof renderParentView === 'function') renderParentView();
      const dashBox = document.getElementById('parent-dashboard');
      if (dashBox) dashBox.classList.add('hidden');
      const loginBox = document.getElementById('parent-login-box');
      if (loginBox) loginBox.classList.remove('hidden');

      // 3. Open modal for parent to select which child to view
      openSiblingSelectModal(matched, cleanPhone);
      return;
    }

    loginAsStudent(matched[0]);
    return;
  }

  // 3. Check Pending Registrations
  const pending = parentRegistrations.find(r => r.phone.replace(/[^\d]/g, '') === cleanPhone && r.status === 'pending');
  if (pending) {
    if (feedbackEl) {
      feedbackEl.className = 'text-xs p-3 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 block space-y-1.5';
      feedbackEl.innerHTML = `
        <div class="font-bold flex items-center gap-1.5 text-amber-800">
          <i data-lucide="clock" class="w-4 h-4 text-amber-600"></i>
          <span>อยู่ระหว่างรอโค้ชโอ๊ตอนุมัติ</span>
        </div>
        <p>เบอร์ <strong>${cleanPhone}</strong> ได้ลงทะเบียนผูกกับ <strong>น้อง${pending.studentName}</strong> ไว้แล้ว อยู่ระหว่างรอโค้ชโอ๊ตหรือทีมงานกดยืนยันคำขอครับ</p>
      `;
      feedbackEl.classList.remove('hidden');
      lucide.createIcons();
    }
    showToast(`เบอร์ ${cleanPhone} อยู่ระหว่างรอโค้ชโอ๊ตอนุมัติครับ`);
    return;
  }

  // 4. Phone Not Registered Yet -> Prompt Registration
  if (feedbackEl) {
    feedbackEl.className = 'text-xs p-3.5 rounded-2xl bg-sky-50 text-sky-950 border border-sky-200 block space-y-2';
    feedbackEl.innerHTML = `
      <div class="font-bold flex items-center gap-1.5 text-sky-900 text-xs">
        <i data-lucide="info" class="w-4 h-4 text-sky-600"></i>
        <span>ยังไม่ได้ลงทะเบียนผูกเบอร์เข้าสู่ระบบ</span>
      </div>
      <p class="text-xs text-sky-800">ระบบได้รีเซ็ตเบอร์โทรเก่าเพื่อความปลอดภัย ผู้ปกครองสามารถแตะปุ่มด้านล่างเพื่อเลือกชื่อบุตรหลานและส่งขออนุมัติได้ทันทีครับ</p>
      <button type="button" onclick="openParentLinkModal('${cleanPhone}')" class="w-full mt-1 py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer">
        <i data-lucide="user-plus" class="w-4 h-4"></i>
        <span>แตะตรงนี้เพื่อลงทะเบียนผูกเบอร์กับน้อง</span>
      </button>
    `;
    feedbackEl.classList.remove('hidden');
    lucide.createIcons();
  }
  showToast('ไม่พบข้อมูลเบอร์โทรนี้ในระบบ กรุณาลงทะเบียนผูกเบอร์กับน้องเพื่อส่งให้โค้ชอนุมัติครับ');
  openParentLinkModal(cleanPhone);
}

function appLogout() {
  if (isCoachAuth) {
    const staffName = currentStaff ? currentStaff.name : 'แอดมิน';
    if (!confirm(`คุณต้องการออกจากระบบ ${staffName} ใช่หรือไม่?`)) return;
    isCoachAuth = false;
    currentStaff = null;
    loggedInStudent = null;
    clearApiSessionToken();
    localStorage.setItem('dbo_is_coach_v14', 'false');
    localStorage.removeItem('dbo_current_staff');
    localStorage.removeItem('dbo_parent_logged_v14');
    localStorage.removeItem('dbo_active_sibling_id');
    sessionStorage.removeItem('dbo_tab_parent_logged');
    sessionStorage.removeItem('dbo_active_tab');
    syncAuthGateState();
    updateCoachStateUI();
    updateHeaderProfileUI();
    switchTab('parent-portal');
    showToast('ออกจากระบบเรียบร้อยแล้ว');
  } else if (loggedInStudent) {
    const sName = String(loggedInStudent.name || '').replace(/^น้อง\s*/, '').trim();
    loggedInStudent = null;
    clearApiSessionToken();
    localStorage.removeItem('dbo_parent_logged_v14');
    localStorage.removeItem('dbo_active_sibling_id');
    sessionStorage.removeItem('dbo_tab_parent_logged');
    sessionStorage.removeItem('dbo_active_tab');
    syncAuthGateState();
    updateCoachStateUI();
    updateHeaderProfileUI();
    if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderParentView === 'function') renderParentView();
    switchTab('parent-portal');
    showToast(`ออกจากระบบผู้ปกครองน้อง ${sName} เรียบร้อยแล้ว`);
  }
}

function coachLogout() { appLogout(); }
function parentLogout() { appLogout(); }

function updateHeaderProfileUI() {
  const headerArea = document.getElementById('userHeaderArea');
  if (!headerArea) return;

  if (isCoachAuth && currentStaff) {
    headerArea.className = 'hidden sm:flex items-center';
    headerArea.innerHTML = `
      <div class="app-header-identity" title="${currentStaff.title}">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0"></span>
        <span class="truncate text-[#DEB95B]">${currentStaff.name}</span>
      </div>
    `;
  } else if (loggedInStudent) {
    const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
    const childDisplay = (typeof getStudentDisplayName === 'function')
      ? getStudentDisplayName(loggedInStudent.name, isEn)
      : `น้อง ${loggedInStudent.name}`;
    headerArea.className = 'hidden sm:flex items-center';
    headerArea.innerHTML = `
      <div class="app-header-identity">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0"></span>
        <span class="truncate">${childDisplay}</span>
      </div>
    `;
  } else {
    headerArea.className = 'hidden';
    headerArea.innerHTML = '';
  }
  lucide.createIcons();
}

function updateCoachStateUI() {
  syncAuthGateState();
  if (typeof updateCourtCalendarRoleVisibility === 'function') updateCourtCalendarRoleVisibility();
  const coachTab = document.getElementById('nav-coach-roster');
  const coachMTab = document.getElementById('nav-m-coach-roster');
  const boardTab = document.getElementById('nav-coach-board');
  const boardMTab = document.getElementById('nav-m-coach-board');
  const staffCard = document.getElementById('staffProfileCard');
  const parentApprovalSec = document.getElementById('parentApprovalSection');
  const pendingSlipSec = document.getElementById('pendingSlipSection');
  const asstDutyCard = document.getElementById('assistantDutyCard');
  const btnManageAsst = document.getElementById('btnManageAssistantCoaches');
  const btnCSV = document.getElementById('btnExportCSV');
  const btnAddSt = document.getElementById('btnAddNewStudent');
  const btnEditSch = document.getElementById('btnEditWeeklySchedule');

  if (isCoachAuth && currentStaff) {
    if (typeof updateDefaultPinBannerUI === 'function') updateDefaultPinBannerUI();
    if (coachTab) coachTab.classList.remove('hidden');
    if (coachMTab) coachMTab.classList.remove('hidden');
    if (boardTab) boardTab.classList.remove('hidden');
    if (boardMTab) boardMTab.classList.remove('hidden');
    if (btnEditSch) btnEditSch.classList.remove('hidden');
    if (staffCard) {
      staffCard.classList.remove('hidden');
      const nameEl = document.getElementById('staffCardName');
      const badgeEl = document.getElementById('staffCardBadge');
      const phoneEl = document.getElementById('staffCardPhone');
      const descEl = document.getElementById('staffCardDesc');
      if (nameEl) nameEl.innerText = currentStaff.fullName;
      if (badgeEl) badgeEl.innerText = currentStaff.badge;
      if (phoneEl) phoneEl.innerText = 'ยืนยันตัวตนแล้ว';
      if (descEl) descEl.innerHTML = `${currentStaff.desc}`;
    }

    const btnFinanceSubTab = document.getElementById('coachSubTabFinance');
    if (currentStaff.isAssistant) {
      if (parentApprovalSec) parentApprovalSec.classList.add('hidden');
      if (pendingSlipSec) pendingSlipSec.classList.add('hidden');
      if (btnManageAsst) btnManageAsst.classList.add('hidden');
      if (btnFinanceSubTab) btnFinanceSubTab.classList.add('hidden');
      if (btnCSV) btnCSV.classList.add('hidden');
      if (btnAddSt) btnAddSt.classList.remove('hidden');
      if (asstDutyCard) {
        asstDutyCard.classList.remove('hidden');
        if (typeof updateAssistantDutyUI === 'function') updateAssistantDutyUI();
      }
      if (typeof renderAssistantPayoutBanner === 'function') renderAssistantPayoutBanner();
      const staffCalDesc = document.getElementById('staffHomeCalendarDesc');
      if (staffCalDesc) staffCalDesc.textContent = 'ดูตารางฝึกซ้อมและหัวข้อประจำสัปดาห์';
    } else {
      if (parentApprovalSec) parentApprovalSec.classList.remove('hidden');
      if (pendingSlipSec) pendingSlipSec.classList.remove('hidden');
      if (btnManageAsst) btnManageAsst.classList.remove('hidden');
      if (btnFinanceSubTab) btnFinanceSubTab.classList.remove('hidden');
      if (btnCSV) btnCSV.classList.remove('hidden');
      if (btnAddSt) btnAddSt.classList.remove('hidden');
      if (asstDutyCard) asstDutyCard.classList.add('hidden');
      if (typeof renderAssistantPayoutBanner === 'function') renderAssistantPayoutBanner();
      if (typeof renderAcademyFinanceView === 'function' && typeof activeCoachSubTab !== 'undefined' && activeCoachSubTab === 'finance') {
        renderAcademyFinanceView();
      }
      const staffCalDesc = document.getElementById('staffHomeCalendarDesc');
      if (staffCalDesc) staffCalDesc.textContent = 'ดูตารางฝึกซ้อมและสรุปค่าสนาม';
    }

    const mPortalLabel = document.querySelector('#nav-m-parent-portal span');
    const mPortalIcon = document.querySelector('#nav-m-parent-portal i');
    if (mPortalLabel) mPortalLabel.innerText = 'หน้าหลัก';
    if (mPortalIcon) mPortalIcon.setAttribute('data-lucide', 'home');

    if (window.innerWidth < 768) {
      coachRosterViewMode = 'cards';
    }
    if (typeof setCoachRosterViewMode === 'function') setCoachRosterViewMode(coachRosterViewMode);
    if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
    if (typeof renderPendingSlips === 'function') renderPendingSlips();
    if (typeof renderParentRegistrations === 'function') renderParentRegistrations();
    if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
    if (typeof renderAttendanceTrend === 'function') renderAttendanceTrend();
    if (typeof renderParentView === 'function') renderParentView();
  } else {
    if (typeof updateDefaultPinBannerUI === 'function') updateDefaultPinBannerUI();
    if (coachTab) coachTab.classList.add('hidden');
    if (coachMTab) coachMTab.classList.add('hidden');
    const authedParent = Boolean(typeof loggedInStudent !== 'undefined' && loggedInStudent);
    if (boardTab) boardTab.classList.toggle('hidden', !authedParent);
    if (boardMTab) boardMTab.classList.toggle('hidden', !authedParent);
    if (btnEditSch) btnEditSch.classList.add('hidden');
    if (staffCard) staffCard.classList.add('hidden');
    if (typeof renderParentView === 'function') renderParentView();
  }
  lucide.createIcons();
}

function maskPhone(phone) {
  if (!phone) return '-';
  const clean = String(phone).replace(/[^\d]/g, '');
  if (clean.length === 10) {
    return clean.slice(0, 3) + '-***-' + clean.slice(7);
  }
  if (clean.length === 9) {
    return clean.slice(0, 2) + '-***-' + clean.slice(6);
  }
  return phone;
}

// ========================================================
// SIBLING / MULTI-STUDENT LOGIN POPUP SELECTION LOGIC
// ========================================================
let pendingSiblingMatches = [];
let pendingSiblingPhone = '';

function openSiblingSelectModal(matchedStudents = null, phone = '') {
  if (matchedStudents && Array.isArray(matchedStudents) && matchedStudents.length > 0) {
    pendingSiblingMatches = matchedStudents;
    pendingSiblingPhone = phone;
  } else if (loggedInStudent && typeof getLinkedStudents === 'function') {
    pendingSiblingMatches = getLinkedStudents(loggedInStudent);
    pendingSiblingPhone = loggedInStudent.phone || '';
  }

  if (!pendingSiblingMatches || pendingSiblingMatches.length === 0) return;

  const modal = document.getElementById('siblingSelectModal');
  const container = document.getElementById('siblingSelectCardsContainer');
  const subtitle = document.getElementById('siblingSelectSubtitle');
  if (!modal || !container) return;

  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';

  if (subtitle) {
    subtitle.textContent = isEn
      ? `Phone number linked to ${pendingSiblingMatches.length} students. Please select which student to view:`
      : `เบอร์โทรนี้ผูกข้อมูลนักเรียนไว้ ${pendingSiblingMatches.length} คน กรุณากดเลือกบุตรหลานที่ต้องการเข้าดูข้อมูล:`;
  }

  container.innerHTML = pendingSiblingMatches.map(s => {
    const isCur = loggedInStudent && Number(s.id) === Number(loggedInStudent.id);
    const sName = (typeof getStudentDisplayName === 'function') ? getStudentDisplayName(s.name, isEn) : (isEn ? s.name : `น้อง ${s.name}`);
    const uInfo = (typeof calculateAthleteAgeAndUCategory === 'function') ? calculateAthleteAgeAndUCategory(s) : { uCategory: isEn ? 'Age Pending' : 'รอวันเกิด' };
    const cTypeLabel = s.courseType === 'monthly'
      ? (() => {
          const mSt = typeof getMonthlyCycleStatus === 'function' ? getMonthlyCycleStatus(s) : null;
          const mAt = typeof getMonthlyAttendanceCount === 'function' ? getMonthlyAttendanceCount(s) : { count: 0 };
          return isEn
            ? `Monthly · ${mAt.count} visits`
            : `รายเดือน • มาซ้อม ${mAt.count} ครั้ง${mSt ? ` • ตัดรอบ ${mSt.cutoffThaiShort}` : ''}`;
        })()
      : s.courseType === 'saturday' ? (isEn ? 'Saturday 4' : 'คอร์สวันเสาร์ 4 ครั้ง') : (isEn ? 'Regular 10' : 'คอร์สปกติ 10 ครั้ง');

    const cleanNick = String(s.name || '').replace(/^น้อง\s*/, '').trim();
    const rawFull = String(s.fullName || '').trim();
    const hasDistinctFullName = Boolean(rawFull && rawFull !== cleanNick && rawFull !== `น้อง ${cleanNick}` && rawFull !== s.name);

    return `
      <button type="button" onclick="selectLoginStudent(${s.id})" class="w-full p-4 rounded-2xl transition-all cursor-pointer text-left border flex items-center justify-between gap-3 group active:scale-[0.98] ${isCur ? 'bg-[#241044] text-white border-[#241044]' : 'bg-white hover:bg-nike-cloud text-[#241044] border-nike-hairlineSoft hover:border-[#241044]'}">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-11 h-11 rounded-full flex items-center justify-center text-base font-black font-mono flex-shrink-0 ${isCur ? 'bg-[#DEB95B] text-[#241044]' : 'bg-[#241044] text-[#DEB95B]'}">
            ${typeof escapeHtml === 'function' ? escapeHtml(cleanNick.charAt(0)) : cleanNick.charAt(0)}
          </div>
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-base font-extrabold ${isCur ? 'text-white' : 'text-[#241044]'}">${typeof escapeHtml === 'function' ? escapeHtml(sName) : sName}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isCur ? 'bg-white/15 text-[#DEB95B]' : 'bg-nike-cloud text-[#241044] border border-nike-hairlineSoft'}">${typeof escapeHtml === 'function' ? escapeHtml(cTypeLabel) : cTypeLabel}</span>
            </div>
            <div class="text-xs ${isCur ? 'text-white/80' : 'text-nike-mute'} flex items-center gap-2 flex-wrap">
              ${hasDistinctFullName ? `<span>${typeof escapeHtml === 'function' ? escapeHtml(rawFull) : rawFull}</span><span>•</span>` : ''}
              <span class="font-mono">ID: #${s.id}</span>
              <span>•</span>
              <span class="font-semibold ${isCur ? 'text-[#DEB95B]' : 'text-[#241044]'}">${typeof escapeHtml === 'function' ? escapeHtml(uInfo.uCategory) : uInfo.uCategory}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1 flex-shrink-0">
          <span class="text-xs font-bold ${isCur ? 'text-[#DEB95B]' : 'text-[#241044]'}">${isCur ? (isEn ? 'Viewing' : 'กำลังดู') : (isEn ? 'Select' : 'เลือก')}</span>
          <i data-lucide="chevron-right" class="w-4 h-4 ${isCur ? 'text-[#DEB95B]' : 'text-nike-mute'}"></i>
        </div>
      </button>
    `;
  }).join('');

  modal.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeSiblingSelectModal() {
  const modal = document.getElementById('siblingSelectModal');
  if (modal) modal.classList.add('hidden');
}

function selectLoginStudent(studentId) {
  let target = null;
  if (pendingSiblingMatches && pendingSiblingMatches.length > 0) {
    target = pendingSiblingMatches.find(s => Number(s.id) === Number(studentId));
  }
  if (!target && loggedInStudent && typeof getLinkedStudents === 'function') {
    target = getLinkedStudents(loggedInStudent).find(s => Number(s.id) === Number(studentId));
  }
  if (!target && typeof students !== 'undefined') {
    target = students.find(s => Number(s.id) === Number(studentId));
  }
  if (!target) return;

  closeSiblingSelectModal();
  loginAsStudent(target);
}

function loginAsStudent(student, options = {}) {
  if (!student) return;

  isCoachAuth = false;
  currentStaff = null;
  localStorage.setItem('dbo_is_coach_v14', 'false');
  localStorage.removeItem('dbo_current_staff');

  loggedInStudent = student;
  localStorage.setItem('dbo_parent_logged_v14', JSON.stringify(loggedInStudent));
  localStorage.setItem('dbo_my_device_login_ts', String(Date.now()));
  sessionStorage.setItem('dbo_tab_parent_logged', JSON.stringify(loggedInStudent));

  updateCoachStateUI();
  updateHeaderProfileUI();
  if (typeof renderParentView === 'function') renderParentView();
  if (!options.keepTab) {
    switchTab('parent-portal');
  }
  if (student.phone && (!window.dboSessionToken)) {
    exchangeApiSessionToken('parent_login', { phone: String(student.phone).replace(/[^\d]/g, '') });
  }

  const family = (typeof getLinkedStudents === 'function') ? getLinkedStudents(loggedInStudent) : [loggedInStudent];
  const needsPdpa = !family.some(s => s && s.pdpaConsentAcceptedAt);

  if (!options.silent && typeof checkAndPromptPdpaConsent === 'function' && needsPdpa) {
    setTimeout(checkAndPromptPdpaConsent, 200);
  } else if (!options.silent) {
    const cleanName = String(loggedInStudent.name || '').replace(/^น้อง\s*/, '').trim();
    showToast(`เข้าสู่ระบบสำเร็จ ยินดีต้อนรับผู้ปกครองน้อง ${cleanName}`);
  }

  if (typeof registerWebPushSubscription === 'function' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    registerWebPushSubscription(false);
  }
}

window.openSiblingSelectModal = openSiblingSelectModal;
window.closeSiblingSelectModal = closeSiblingSelectModal;
window.selectLoginStudent = selectLoginStudent;
window.loginAsStudent = loginAsStudent;

// ========================================================
// STAFF / ADMIN 4-DIGIT PIN VERIFICATION & CHANGE PIN (SHA-256)
// ========================================================
let pendingStaffLoginCandidate = null;
let pendingStaffLoginPhone = '';
let staffPinFailedAttempts = 0;
let staffPinLockedUntil = 0;

function sha256Hex(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += '\x80';
  while ((ascii.length % 64) - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length;) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0, 8);
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
        const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      const a = hash[0], b = hash[1], c = hash[2], d = hash[3];
      const e = hash[4], f = hash[5], g = hash[6], h = hash[7];
      const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) | 0;
      const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      hash[7] = g;
      hash[6] = f;
      hash[5] = e;
      hash[4] = (d + temp1) | 0;
      hash[3] = c;
      hash[2] = b;
      hash[1] = a;
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

function normalizeStaffPinDigits(raw) {
  let val = String(raw || '').trim();
  const thaiDigits = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'];
  thaiDigits.forEach((td, idx) => {
    val = val.split(td).join(String(idx));
  });
  return val.replace(/\s+/g, '');
}

function computeStaffPinHash(rawPin) {
  const cleanPin = normalizeStaffPinDigits(rawPin);
  const salt = (typeof STAFF_PIN_SALT !== 'undefined') ? STAFF_PIN_SALT : 'dbo_staff_pin_v1:';
  return sha256Hex(salt + cleanPin);
}

function getExpectedStaffPinHash(staffObj, cleanPhone = '') {
  const fallback = (typeof DEFAULT_STAFF_PIN_HASH !== 'undefined')
    ? DEFAULT_STAFF_PIN_HASH
    : '038dc4768d30041f6588933d4760cee7ad0294f224ab8876571ffed2be865481';
  if (typeof staffPins !== 'undefined' && staffPins && typeof staffPins === 'object') {
    if (staffObj && staffObj.id && staffPins[staffObj.id] && staffPins[staffObj.id].hash) {
      return staffPins[staffObj.id].hash;
    }
    const phoneKey = cleanPhone || (staffObj && staffObj.phone ? String(staffObj.phone).replace(/[^\d]/g, '') : '');
    if (phoneKey && staffPins[phoneKey] && staffPins[phoneKey].hash) {
      return staffPins[phoneKey].hash;
    }
  }
  return fallback;
}

function isUsingDefaultStaffPin(staffObj) {
  if (!staffObj) return false;
  const fallback = (typeof DEFAULT_STAFF_PIN_HASH !== 'undefined')
    ? DEFAULT_STAFF_PIN_HASH
    : '038dc4768d30041f6588933d4760cee7ad0294f224ab8876571ffed2be865481';
  return getExpectedStaffPinHash(staffObj) === fallback;
}

function updateDefaultPinBannerUI() {
  const banner = document.getElementById('defaultPinWarningBanner');
  if (!banner) return;
  const shouldWarn = Boolean(isCoachAuth && currentStaff && isUsingDefaultStaffPin(currentStaff));
  banner.classList.toggle('hidden', !shouldWarn);
}

function openStaffPinModal(staffObj, cleanPhone = '') {
  if (!staffObj) return;
  pendingStaffLoginCandidate = staffObj;
  pendingStaffLoginPhone = cleanPhone;

  // Keep session strictly unauthenticated (guest) until PIN is verified
  isCoachAuth = false;
  currentStaff = null;
  loggedInStudent = null;
  syncAuthGateState();

  const modal = document.getElementById('staffPinModal');
  const titleEl = document.getElementById('staffPinStaffName');
  const inputEl = document.getElementById('staffPinInput');
  const errEl = document.getElementById('staffPinError');

  if (titleEl) titleEl.textContent = staffObj.fullName || staffObj.name || 'ทีมงาน DBO';
  if (inputEl) inputEl.value = '';
  if (errEl) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  }
  renderStaffPinResetList();
  if (modal) modal.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
  if (inputEl && typeof setTimeout === 'function') {
    setTimeout(() => { try { inputEl.focus(); } catch (e) {} }, 60);
  }
}

function closeStaffPinModal() {
  pendingStaffLoginCandidate = null;
  pendingStaffLoginPhone = '';
  const modal = document.getElementById('staffPinModal');
  const inputEl = document.getElementById('staffPinInput');
  const errEl = document.getElementById('staffPinError');
  if (inputEl) inputEl.value = '';
  if (errEl) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  }
  if (modal) modal.classList.add('hidden');
}

function finalizeStaffLogin(staff) {
  isCoachAuth = true;
  currentStaff = staff;
  localStorage.setItem('dbo_is_coach_v14', 'true');
  localStorage.setItem('dbo_current_staff', JSON.stringify(staff));
  loggedInStudent = null;
  localStorage.removeItem('dbo_parent_logged_v14');
  sessionStorage.removeItem('dbo_tab_parent_logged');

  closeStaffPinModal();
  syncAuthGateState();
  updateCoachStateUI();
  updateHeaderProfileUI();
  switchTab('coach-roster');
  const label = staff.isAssistant ? 'ผู้ช่วยโค้ช DBO' : 'แอดมิน DBO';
  showToast(`ยินดีต้อนรับ ${staff.fullName || staff.name} เข้าสู่ระบบ${label}`);
  if (typeof registerWebPushSubscription === 'function' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    registerWebPushSubscription(false);
  }
}

function handleStaffPinSubmit(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  const errEl = document.getElementById('staffPinError');
  const inputEl = document.getElementById('staffPinInput');
  const showPinError = msg => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    } else if (typeof showToast === 'function') {
      showToast(msg);
    }
  };

  if (!pendingStaffLoginCandidate) {
    closeStaffPinModal();
    return;
  }

  const now = Date.now();
  if (staffPinLockedUntil > now) {
    const secs = Math.max(1, Math.ceil((staffPinLockedUntil - now) / 1000));
    showPinError(`กรอกรหัสผิดเกินกำหนด กรุณารอ ${secs} วินาทีแล้วลองใหม่`);
    return;
  }

  const cleanPin = normalizeStaffPinDigits(inputEl ? inputEl.value : '');
  if (!/^\d{4}$/.test(cleanPin)) {
    showPinError('กรุณากรอกรหัส PIN ตัวเลข 4 หลัก');
    return;
  }

  const expectedHash = getExpectedStaffPinHash(pendingStaffLoginCandidate, pendingStaffLoginPhone);
  const enteredHash = computeStaffPinHash(cleanPin);

  if (enteredHash !== expectedHash) {
    staffPinFailedAttempts += 1;
    if (inputEl) inputEl.value = '';
    if (staffPinFailedAttempts >= 5) {
      staffPinLockedUntil = now + 30000;
      staffPinFailedAttempts = 0;
      showPinError('กรอกรหัส PIN ไม่ถูกต้องครบ 5 ครั้ง ระบบพักการลองใหม่ 30 วินาที');
    } else {
      showPinError(`รหัส PIN ไม่ถูกต้อง (เหลือโอกาสลองอีก ${5 - staffPinFailedAttempts} ครั้ง)`);
    }
    return;
  }

  staffPinFailedAttempts = 0;
  staffPinLockedUntil = 0;
  const candidateCopy = pendingStaffLoginCandidate;
  const candidatePhone = pendingStaffLoginPhone;
  finalizeStaffLogin(candidateCopy);
  exchangeApiSessionToken('verify_pin', {
    staffId: candidateCopy.id,
    phone: candidatePhone || candidateCopy.phone || '',
    isAssistant: Boolean(candidateCopy.isAssistant),
    pinHash: enteredHash
  });
}

function openChangeStaffPinModal() {
  if (!isCoachAuth || !currentStaff) return;
  const modal = document.getElementById('changeStaffPinModal');
  const nameEl = document.getElementById('changePinStaffLabel');
  const curEl = document.getElementById('currentStaffPinInput');
  const newEl = document.getElementById('newStaffPinInput');
  const cfmEl = document.getElementById('confirmStaffPinInput');
  const errEl = document.getElementById('changeStaffPinError');

  if (nameEl) nameEl.textContent = currentStaff.fullName || currentStaff.name || 'บัญชีทีมงาน';
  if (curEl) curEl.value = '';
  if (newEl) newEl.value = '';
  if (cfmEl) cfmEl.value = '';
  if (errEl) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  }
  renderStaffPinResetList();
  if (modal) modal.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
  if (curEl && typeof setTimeout === 'function') {
    setTimeout(() => { try { curEl.focus(); } catch (e) {} }, 60);
  }
}

function closeChangeStaffPinModal() {
  const modal = document.getElementById('changeStaffPinModal');
  ['currentStaffPinInput', 'newStaffPinInput', 'confirmStaffPinInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const errEl = document.getElementById('changeStaffPinError');
  if (errEl) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  }
  if (modal) modal.classList.add('hidden');
}

function handleChangeStaffPinSubmit(e) {
  if (e && typeof e.preventDefault === 'function') e.preventDefault();
  if (!isCoachAuth || !currentStaff) return;

  const curPin = normalizeStaffPinDigits(document.getElementById('currentStaffPinInput')?.value || '');
  const newPin = normalizeStaffPinDigits(document.getElementById('newStaffPinInput')?.value || '');
  const cfmPin = normalizeStaffPinDigits(document.getElementById('confirmStaffPinInput')?.value || '');
  const errEl = document.getElementById('changeStaffPinError');
  const showErr = msg => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    } else if (typeof showToast === 'function') {
      showToast(msg);
    }
  };

  if (!/^\d{4}$/.test(curPin)) {
    showErr('กรุณากรอกรหัส PIN ปัจจุบัน 4 หลัก');
    return;
  }
  const expectedHash = getExpectedStaffPinHash(currentStaff);
  if (computeStaffPinHash(curPin) !== expectedHash) {
    showErr('รหัส PIN ปัจจุบันไม่ถูกต้อง');
    return;
  }
  if (!/^\d{4}$/.test(newPin)) {
    showErr('รหัส PIN ใหม่ต้องเป็นตัวเลข 4 หลัก');
    return;
  }
  if (newPin !== cfmPin) {
    showErr('รหัส PIN ใหม่ทั้ง 2 ช่องไม่ตรงกัน');
    return;
  }
  if (newPin === '0000') {
    showErr('กรุณาตั้งรหัส PIN ส่วนตัวที่ไม่ใช่รหัสเริ่มต้น 0000');
    return;
  }
  if (newPin === curPin) {
    showErr('รหัส PIN ใหม่ต้องไม่ซ้ำกับรหัสเดิม');
    return;
  }

  const key = currentStaff.id || String(currentStaff.phone || '').replace(/[^\d]/g, '');
  if (!key) return;
  if (typeof staffPins === 'undefined' || !staffPins) {
    window.staffPins = {};
  }
  const targetMap = (typeof staffPins !== 'undefined' && staffPins) ? staffPins : window.staffPins;
  targetMap[key] = {
    hash: computeStaffPinHash(newPin),
    updatedAt: Date.now()
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('dbo_staff_pins_v2', JSON.stringify(targetMap));
  }
  updateDefaultPinBannerUI();
  if (typeof saveState === 'function') {
    saveState(true, `อัปเดตรหัส PIN ความปลอดภัยบัญชี ${currentStaff.name}`, true);
  }
  closeChangeStaffPinModal();
  if (typeof showToast === 'function') {
    showToast(`เปลี่ยนรหัส PIN สำหรับ ${currentStaff.name} เรียบร้อยแล้ว`);
  }
}

function renderStaffPinResetList() {
  const sec = document.getElementById('adminPinResetSection');
  const listEl = document.getElementById('adminPinResetList');
  if (!sec || !listEl) return;

  const canManagePins = Boolean(isCoachAuth && currentStaff && !currentStaff.isAssistant);
  sec.classList.toggle('hidden', !canManagePins);
  if (!canManagePins) {
    listEl.innerHTML = '';
    return;
  }

  const staffEntries = [];
  if (typeof AUTHORIZED_STAFF !== 'undefined' && AUTHORIZED_STAFF) {
    Object.values(AUTHORIZED_STAFF).forEach(st => {
      if (st && st.id) staffEntries.push({ id: st.id, name: st.fullName || st.name, role: st.badge || st.role || 'ทีมงาน' });
    });
  }
  if (typeof assistantCoaches !== 'undefined' && Array.isArray(assistantCoaches)) {
    assistantCoaches.forEach(a => {
      if (a && a.id) staffEntries.push({ id: a.id, name: a.name || 'ผู้ช่วยโค้ช', role: 'ผู้ช่วยโค้ช' });
    });
  }

  const esc = s => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || ''));
  listEl.innerHTML = staffEntries.map(entry => {
    const usingDefault = isUsingDefaultStaffPin({ id: entry.id });
    const safeId = esc(entry.id);
    const safeName = esc(entry.name);
    const badge = usingDefault
      ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-nike-cloud text-nike-mute border border-nike-hairlineSoft">ใช้ 0000</span>'
      : '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">ตั้งรหัสแล้ว</span>';
    const actionBtn = usingDefault
      ? ''
      : `<button type="button" onclick="resetStaffPinToDefault('${safeId}', '${safeName}')" class="hit-44 h-8 px-2.5 rounded-lg text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer transition-colors flex-shrink-0">รีเซ็ต 0000</button>`;
    return `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-nike-cloud/60 border border-nike-hairlineSoft">
        <div class="min-w-0">
          <div class="text-xs font-bold text-nike-ink truncate">${safeName}</div>
          <div class="flex items-center gap-1.5 mt-0.5">${badge}</div>
        </div>
        ${actionBtn}
      </div>
    `;
  }).join('');
}

function resetStaffPinToDefault(staffId, staffLabel = '') {
  if (!isCoachAuth || !currentStaff || currentStaff.isAssistant) {
    if (typeof showToast === 'function') showToast('เฉพาะ Head Coach หรือแอดมินเท่านั้นที่รีเซ็ต PIN ได้');
    return false;
  }
  const key = String(staffId || '').trim();
  if (!key) return false;
  const label = staffLabel || key;
  if (typeof confirm === 'function' && !confirm(`ยืนยันรีเซ็ตรหัส PIN ของ "${label}" กลับเป็นรหัสเริ่มต้น 0000 ใช่หรือไม่?`)) {
    return false;
  }

  if (typeof staffPins === 'undefined' || !staffPins) {
    window.staffPins = {};
  }
  const targetMap = (typeof staffPins !== 'undefined' && staffPins) ? staffPins : window.staffPins;
  targetMap[key] = { hash: null, updatedAt: Date.now() };

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('dbo_staff_pins_v2', JSON.stringify(targetMap));
  }
  updateDefaultPinBannerUI();
  renderStaffPinResetList();
  if (typeof saveState === 'function') {
    saveState(true, `รีเซ็ตรหัส PIN บัญชี ${label} กลับเป็น 0000`, true);
  }
  if (typeof showToast === 'function') {
    showToast(`รีเซ็ตรหัส PIN ของ ${label} กลับเป็น 0000 เรียบร้อยแล้ว`);
  }
  return true;
}

window.openStaffPinModal = openStaffPinModal;
window.closeStaffPinModal = closeStaffPinModal;
window.handleStaffPinSubmit = handleStaffPinSubmit;
window.openChangeStaffPinModal = openChangeStaffPinModal;
window.closeChangeStaffPinModal = closeChangeStaffPinModal;
window.handleChangeStaffPinSubmit = handleChangeStaffPinSubmit;
window.resetStaffPinToDefault = resetStaffPinToDefault;
