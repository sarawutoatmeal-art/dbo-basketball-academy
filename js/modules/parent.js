// ========================================================
// DBO Basketball Academy - Parent Portal & Registration
// (Dashboard, Sports Metrics, Child Stats, RSVP, Account Linking, Course Application)
// ========================================================

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderMeasurementHistory(history, currentValue, element) {
  if (!element) return;
  if (currentValue === null) {
    element.textContent = 'รอผลทดสอบ';
    return;
  }
  const byDate = new Map();
  for (const measurement of history || []) {
    const value = Number(measurement?.val);
    if (isAttendanceDateKey(measurement?.dateKey) && value > 0) byDate.set(measurement.dateKey, value);
  }
  const dated = [...byDate].sort(([a], [b]) => a.localeCompare(b)).slice(-3);
  if (dated.length < 2) {
    element.textContent = 'ล่าสุด ' + currentValue + ' ซม.';
    return;
  }
  const format = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
  element.textContent = dated.map(([dateKey, value]) => format.format(new Date(dateKey + 'T12:00:00Z')) + ' · ' + value + ' ซม.').join(' → ');
}

function renderParentView(matchedList) {
  if (typeof syncAuthGateState === 'function') syncAuthGateState();
  const loginBox = document.getElementById('parent-login-box');
  const dashBox = document.getElementById('parent-dashboard');
  const renewGate = document.getElementById('renew-locked-gate');
  const renewContent = document.getElementById('renew-content');

  // State 1: staff use the "today" page as their home
  if (isCoachAuth && currentStaff) {
    if (loginBox) loginBox.classList.add('hidden');
    if (dashBox) dashBox.classList.add('hidden');
    return;
  }

  // State 2: Not Logged In
  if (!loggedInStudent) {
    if (loginBox) loginBox.classList.remove('hidden');
    if (dashBox) dashBox.classList.add('hidden');
    if (renewGate) renewGate.classList.remove('hidden');
    if (renewContent) renewContent.classList.add('hidden');
    return;
  }

  // State 3: Parent Logged In
  if (loginBox) loginBox.classList.add('hidden');
  if (dashBox) dashBox.classList.remove('hidden');

  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  const displayName = (typeof getStudentDisplayName === 'function') ? getStudentDisplayName(loggedInStudent.name, isEn) : (isEn ? loggedInStudent.name : `น้อง ${loggedInStudent.name}`);

  if (renewGate) renewGate.classList.add('hidden');
  if (renewContent) renewContent.classList.remove('hidden');

  // Populate Student Details
  document.getElementById('dash-avatar').innerText = loggedInStudent.name.charAt(0);
  document.getElementById('dash-student-name').innerText = displayName;
  document.getElementById('growthStudentName').innerText = displayName;

  // Sibling Bar & Separate Main Student Cards Handler
  const sibBox = document.getElementById('siblingSelectorBox');
  const sibQuickPills = document.getElementById('siblingQuickPills');
  const siblingPickers = [document.getElementById('renewSiblingCardsPicker'), document.getElementById('growthSiblingPicker')];

  const familySiblings = getLinkedStudents(loggedInStudent);

  if (familySiblings.length > 1) {
    if (sibBox) sibBox.classList.remove('hidden');
    const getSiblingQuotaShort = (s) => {
      if (s.courseType === 'monthly') return isEn ? 'Monthly' : 'รายเดือน';
      if (s.courseType === 'saturday') return `${s.saturdayRemaining ?? 0} ${tLang('sessions_unit')}`;
      if (s.courseType === 'both') return `${s.remaining ?? 0}+${s.saturdayRemaining ?? 0} ${tLang('sessions_unit')}`;
      return `${s.remaining ?? 0} ${tLang('sessions_unit')}`;
    };

    if (sibQuickPills) {
      sibQuickPills.innerHTML = familySiblings.map(s => {
        const isCurrent = Number(s.id) === Number(loggedInStudent.id);
        const remLabel = getSiblingQuotaShort(s);
        const cleanCh = String(s.name || '').replace(/^น้อง\s*/, '').trim().charAt(0);
        const sName = (typeof getStudentDisplayName === 'function') ? getStudentDisplayName(s.name, isEn) : (isEn ? s.name : `น้อง ${s.name}`);
        return `
          <button type="button" onclick="switchSibling(${s.id})" aria-pressed="${isCurrent}" class="flex flex-col items-start justify-between gap-1.5 p-2.5 sm:p-3 rounded-xl text-left transition-colors cursor-pointer ${isCurrent ? 'bg-[#241044] text-white border border-[#241044]' : 'bg-nike-cloud border border-nike-hairlineSoft text-nike-ink hover:bg-neutral-200/60'}">
            <div class="w-full flex items-center justify-between gap-1.5">
              <span class="w-6 h-6 rounded-full ${isCurrent ? 'bg-[#DEB95B] text-[#241044]' : 'bg-white text-nike-ink border border-nike-hairlineSoft'} flex items-center justify-center text-xs font-black flex-shrink-0">${escapeHtml(cleanCh)}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${isCurrent ? 'bg-white/15 text-[#DEB95B]' : 'bg-white text-nike-mute border border-nike-hairlineSoft'} flex-shrink-0">${escapeHtml(remLabel)}</span>
            </div>
            <div class="w-full font-extrabold text-xs sm:text-sm leading-snug break-words ${isCurrent ? 'text-white' : 'text-nike-ink'}">
              ${escapeHtml(sName)} ${isCurrent ? `<span class="text-[10px] text-[#DEB95B] font-medium ml-1">(${isEn ? 'Active' : 'กำลังดู'})</span>` : ''}
            </div>
          </button>
        `;
      }).join('');
    }

    // Clean Minimal Sibling Picker for Renew
    siblingPickers.forEach(picker => {
      if (!picker) return;
      picker.classList.remove('hidden');
      picker.innerHTML = `
        <div class="space-y-2">
          <div class="text-xs font-bold text-[#241044] flex items-center gap-1.5">
            <i data-lucide="users" class="w-3.5 h-3.5 text-nike-ash"></i>
            <span>${tLang('daily_choose_student')}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            ${familySiblings.map(s => {
              const isCur = Number(s.id) === Number(loggedInStudent.id);
              const remLabel = getSiblingQuotaShort(s);
              const sName = (typeof getStudentDisplayName === 'function') ? getStudentDisplayName(s.name, isEn) : (isEn ? s.name : `น้อง ${s.name}`);
              return `
                <button type="button" onclick="switchSibling(${s.id}, true)" aria-pressed="${isCur}" class="min-h-[52px] px-3 py-2 rounded-xl text-left border transition-colors cursor-pointer ${isCur ? 'bg-[#241044] text-white border-[#241044]' : 'bg-nike-cloud text-[#241044] border-nike-hairlineSoft hover:bg-neutral-200/60'}">
                  <span class="block text-sm font-bold break-words">${escapeHtml(sName)}</span>
                  <span class="block text-xs ${isCur ? 'text-[#DEB95B]' : 'text-nike-mute'}">${tLang('quota_remaining_label')} ${escapeHtml(remLabel)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    });
  } else {
    if (sibBox) sibBox.classList.add('hidden');
    siblingPickers.forEach(picker => picker?.classList.add('hidden'));
  }

  renderParentSessionCard(isEn);

  // Coach Remarks
  const oatRemarkEl = document.getElementById('dash-coach-oat-remark');
  const oakRemarkEl = document.getElementById('dash-coach-oak-remark');
  if (oatRemarkEl) {
    oatRemarkEl.innerHTML = (loggedInStudent.remarkOat && loggedInStudent.remarkOat.trim()) 
      ? escapeHtml(loggedInStudent.remarkOat)
      : '<span class="text-slate-400 italic">อยู่ระหว่างการประเมินพัฒนาการโดยโค้ชโอ๊ต</span>';
  }
  if (oakRemarkEl) {
    oakRemarkEl.innerHTML = (loggedInStudent.remarkOak && loggedInStudent.remarkOak.trim()) 
      ? escapeHtml(loggedInStudent.remarkOak)
      : '<span class="text-slate-400 italic">อยู่ระหว่างการประเมินพัฒนาการโดยโค้ชโอ๊ค</span>';
  }

  // Sports Science Metrics
  const vJumpVal = (loggedInStudent.vJump && Number(loggedInStudent.vJump) > 0) ? Number(loggedInStudent.vJump) : null;
  const longJumpVal = (loggedInStudent.longJump && Number(loggedInStudent.longJump) > 0) ? Number(loggedInStudent.longJump) : null;

  const vJumpEl = document.getElementById('dash-vjump-val');
  const vJumpBar = document.getElementById('dash-vjump-bar');
  const vJumpHistEl = document.getElementById('dash-vjump-history');
  const vJumpDiff = document.getElementById('dash-vjump-diff');

  if (vJumpEl) vJumpEl.innerText = vJumpVal !== null ? vJumpVal : '-';
  if (vJumpBar) vJumpBar.style.width = vJumpVal !== null ? Math.min(100, Math.round((vJumpVal / 60) * 100)) + '%' : '0%';
  renderMeasurementHistory(loggedInStudent.vJumpHistory, vJumpVal, vJumpHistEl);
  if (vJumpDiff) {
    vJumpDiff.innerText = vJumpVal !== null ? `${vJumpVal} ซม.` : 'รอทดสอบ';
  }

  const longJumpEl = document.getElementById('dash-longjump-val');
  const longJumpBar = document.getElementById('dash-longjump-bar');
  const longJumpHistEl = document.getElementById('dash-longjump-history');
  const longJumpDiff = document.getElementById('dash-longjump-diff');

  if (longJumpEl) longJumpEl.innerText = longJumpVal !== null ? longJumpVal : '-';
  if (longJumpBar) longJumpBar.style.width = longJumpVal !== null ? Math.min(100, Math.round((longJumpVal / 220) * 100)) + '%' : '0%';
  renderMeasurementHistory(loggedInStudent.longJumpHistory, longJumpVal, longJumpHistEl);
  if (longJumpDiff) {
    longJumpDiff.innerText = longJumpVal !== null ? `${longJumpVal} ซม.` : 'รอทดสอบ';
  }

  const progressDeltaEl = document.getElementById('parentProgressDeltaText');
  if (progressDeltaEl) {
    const getDeltaSummary = (hist, cur, label) => {
      const vals = (Array.isArray(hist) ? hist : []).map(h => Number(h && h.val)).filter(v => v > 0);
      if (vals.length >= 2) {
        const diff = vals[vals.length - 1] - vals[0];
        const sign = diff > 0 ? `+${diff}` : String(diff);
        return `${label}: ${vals[0]} → ${vals[vals.length - 1]} ซม. (${sign} ซม.)`;
      }
      if (cur !== null && cur > 0) return `${label}: ล่าสุด ${cur} ซม.`;
      return '';
    };
    const parts = [
      getDeltaSummary(loggedInStudent.vJumpHistory, vJumpVal, 'กระโดดสูง'),
      getDeltaSummary(loggedInStudent.longJumpHistory, longJumpVal, 'กระโดดไกล')
    ].filter(Boolean);
    progressDeltaEl.innerHTML = parts.length > 0
      ? `<strong class="text-[#241044]">สรุปพัฒนาการ:</strong> ${parts.map(p => `<span class="inline-block ml-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold text-[11px]">${escapeHtml(p)}</span>`).join(' ')}`
      : 'เมื่อทดสอบครบ 2 ครั้งขึ้นไป ระบบจะสรุปพัฒนาการความก้าวหน้าให้อัตโนมัติ';
  }

  // Course Type Badge
  const typeBadge = document.getElementById('dash-student-type');
  const maxQuotaEl = document.getElementById('dash-max-quota');
  const periodEl = document.getElementById('dash-course-period');
  const quotaCardTitleEl = document.getElementById('dash-quota-card-title');
  const quotaUnitEl = document.getElementById('dash-quota-unit');
  const heroBadgeStatusEl = document.getElementById('hero-badge-status');
  const heroBadgeTextEl = document.getElementById('hero-badge-text');

  if (loggedInStudent.courseType === 'monthly') {
    const mStatus = getMonthlyCycleStatus(loggedInStudent);
    typeBadge.innerText = isEn ? 'Monthly Membership' : 'แพ็กเกจรายเดือน';
    typeBadge.className = 'px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
    if (quotaCardTitleEl) quotaCardTitleEl.innerText = isEn ? 'Monthly Check-ins' : 'เช็คชื่อเข้าซ้อมรอบเดือนนี้';
    if (quotaUnitEl) quotaUnitEl.innerText = isEn ? 'sessions' : 'ครั้ง';
    if (maxQuotaEl) maxQuotaEl.innerText = isEn ? '(Monthly · No session limit)' : 'ในรอบเดือนนี้ (ไม่จำกัดครั้ง)';
    if (periodEl) periodEl.innerText = isEn
      ? `Cycle: ${mStatus.startDateStr} → ${mStatus.cutoffDateStr}`
      : `เริ่มรอบ ${mStatus.startThaiShort} • ตัดรอบ ${mStatus.cutoffThaiFull}`;
  } else if (loggedInStudent.courseType === 'saturday') {
    typeBadge.innerText = isEn ? 'Saturday Course (4 Sessions)' : 'คอร์สวันเสาร์ 4 ครั้ง (Coach Oat)';
    typeBadge.className = 'px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300';
    if (quotaCardTitleEl) quotaCardTitleEl.innerText = isEn ? 'Remaining Sessions' : 'สิทธิ์คงเหลือ';
    if (quotaUnitEl) quotaUnitEl.innerText = isEn ? 'sessions' : 'ครั้ง';
    maxQuotaEl.innerText = isEn ? '/ 4 sessions' : '/ 4 ครั้ง';
    periodEl.innerText = isEn ? 'No expiry • Complete all sessions (Sat 16:00–17:30)' : 'ไม่มีวันตัดรอบ • เรียนให้ครบจำนวนครั้ง (เสาร์ 16:00-17:30 น.)';
  } else if (loggedInStudent.courseType === 'both') {
    typeBadge.innerText = isEn ? 'Regular 10 + Saturday 4' : 'คอร์สปกติ 10 ครั้ง + วันเสาร์';
    typeBadge.className = 'px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-300';
    if (quotaCardTitleEl) quotaCardTitleEl.innerText = isEn ? 'Remaining Sessions' : 'สิทธิ์คงเหลือ';
    if (quotaUnitEl) quotaUnitEl.innerText = isEn ? 'sessions' : 'ครั้ง';
    maxQuotaEl.innerText = isEn ? '/ 10 sessions' : '/ 10 ครั้ง';
    periodEl.innerText = isEn ? 'No expiry • Complete all sessions' : 'ไม่มีวันตัดรอบ • เรียนให้ครบตามจำนวนครั้ง';
  } else {
    typeBadge.innerText = isEn ? 'Regular Course (10 Sessions)' : 'คอร์สปกติ 10 ครั้ง';
    typeBadge.className = 'px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300';
    if (quotaCardTitleEl) quotaCardTitleEl.innerText = isEn ? 'Remaining Sessions' : 'สิทธิ์คงเหลือ';
    if (quotaUnitEl) quotaUnitEl.innerText = isEn ? 'sessions' : 'ครั้ง';
    maxQuotaEl.innerText = isEn ? '/ 10 sessions' : '/ 10 ครั้ง';
    periodEl.innerText = isEn ? 'No expiry • Complete all sessions (Mon/Tue/Thu)' : 'ไม่มีวันตัดรอบ • เรียนให้ครบจำนวนครั้ง (จ./อ./พฤ.)';
  }

  document.getElementById('renewingStudentName').innerText = displayName;
  document.getElementById('slipStudentName').value = loggedInStudent.name;

  // Remaining Quota & Dynamic Progress Percentage (Matches exact student quota or monthly check-in count)
  const isSaturday = loggedInStudent.courseType === 'saturday';
  const rem = isSaturday
    ? (loggedInStudent.saturdayRemaining !== undefined ? loggedInStudent.saturdayRemaining : (loggedInStudent.remaining || 0))
    : (loggedInStudent.remaining !== undefined ? loggedInStudent.remaining : 0);
  const totalQuota = isSaturday ? 4 : 10;

  const remNumEl = document.getElementById('dash-remaining-number');
  const badgeStatusEl = document.getElementById('dash-badge-status');
  const progBarEl = document.getElementById('dash-progress-bar');
  const progPctEl = document.getElementById('dash-progress-pct');
  const renewNoticeEl = document.getElementById('dash-renew-notice');
  const heroSatRowEl = document.getElementById('heroSaturdayRow');
  const heroSatRemEl = document.getElementById('hero-saturday-remaining');
  const showDualSaturday = loggedInStudent.courseType === 'both' || (loggedInStudent.courseType !== 'saturday' && loggedInStudent.courseType !== 'monthly' && Number(loggedInStudent.saturdayRemaining || 0) !== 0);
  if (heroSatRowEl) {
    heroSatRowEl.classList.toggle('hidden', !showDualSaturday);
    if (heroSatRemEl) heroSatRemEl.innerText = loggedInStudent.saturdayRemaining !== undefined ? loggedInStudent.saturdayRemaining : 0;
  }

  if (loggedInStudent.courseType === 'monthly') {
    const mStatus = getMonthlyCycleStatus(loggedInStudent);
    const mAtt = (typeof getMonthlyAttendanceCount === 'function')
      ? getMonthlyAttendanceCount(loggedInStudent)
      : { count: 0 };
    const daysDisplay = Math.max(0, mStatus.daysLeft);
    const elapsedPct = mStatus.isDue ? 100 : Math.max(6, Math.min(100, Math.round(((30 - Math.min(30, daysDisplay)) / 30) * 100)));

    if (remNumEl) {
      remNumEl.innerText = mAtt.count;
      remNumEl.className = mStatus.isDue
        ? 'text-5xl sm:text-6xl font-black text-[#D30005] font-mono tracking-tight'
        : 'text-5xl sm:text-6xl font-black text-nike-ink font-mono tracking-tight';
    }
    if (progPctEl) {
      progPctEl.innerText = mStatus.isDue
        ? (isEn ? 'Expired' : 'ครบรอบแล้ว')
        : (isEn ? `${daysDisplay}d left` : `เหลือ ${daysDisplay} วัน`);
    }
    if (!mStatus.isDue) {
      if (heroBadgeTextEl) heroBadgeTextEl.innerText = isEn ? `Monthly · ${daysDisplay}d left` : `รายเดือน • เหลืออีก ${daysDisplay} วัน`;
      if (heroBadgeStatusEl) heroBadgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#007D48]/10 text-[#007D48] border border-[#007D48]/20 flex items-center gap-1.5';
      if (badgeStatusEl) {
        badgeStatusEl.innerText = isEn ? 'Active Monthly' : 'อยู่ในรอบรายเดือน';
        badgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#007D48]/10 text-[#007D48] border border-[#007D48]/20';
      }
      if (progBarEl) {
        progBarEl.style.width = elapsedPct + '%';
        progBarEl.className = 'h-2 rounded-full bg-[#007D48] transition-all duration-500';
      }
      if (renewNoticeEl) {
        renewNoticeEl.className = 'text-[#007D48] font-bold';
        renewNoticeEl.innerText = isEn
          ? `Cutoff: ${mStatus.cutoffDateStr}`
          : `หมดคอร์ส/ตัดรอบ ${mStatus.cutoffThaiShort}`;
      }
    } else {
      if (heroBadgeTextEl) heroBadgeTextEl.innerText = isEn ? 'Cycle Expired' : 'ครบกำหนดตัดรอบแล้ว';
      if (heroBadgeStatusEl) heroBadgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#D30005]/10 text-[#D30005] border border-[#D30005]/20 flex items-center gap-1.5';
      if (badgeStatusEl) {
        badgeStatusEl.innerText = isEn ? 'Cycle Expired' : 'ครบกำหนดตัดรอบ';
        badgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#D30005]/10 text-[#D30005] border border-[#D30005]/20';
      }
      if (progBarEl) {
        progBarEl.style.width = '100%';
        progBarEl.className = 'h-2 rounded-full bg-[#D30005] transition-all duration-500';
      }
      if (renewNoticeEl) {
        renewNoticeEl.className = 'text-[#D30005] font-bold';
        renewNoticeEl.innerText = isEn
          ? `Ended on ${mStatus.cutoffDateStr} — Please renew`
          : `ครบกำหนดตัดรอบ ${mStatus.cutoffThaiShort} แล้ว กรุณาต่อรอบใหม่`;
      }
    }
  } else {
    const calcPct = Math.max(0, Math.min(100, Math.round((rem / totalQuota) * 100)));

    if (progPctEl) {
      progPctEl.innerText = `${calcPct}%`;
    }

    if (rem > 3) {
      if (remNumEl) {
        remNumEl.innerText = rem;
        remNumEl.className = 'text-4xl sm:text-5xl font-black text-nike-ink font-mono tracking-tight';
      }
      if (heroBadgeTextEl) heroBadgeTextEl.innerText = isEn ? 'Ready for Practice' : 'พร้อมเข้าฝึกซ้อม';
      if (heroBadgeStatusEl) heroBadgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#007D48]/10 text-[#007D48] border border-[#007D48]/20 flex items-center gap-1.5';
      if (badgeStatusEl) {
        badgeStatusEl.innerText = 'พร้อมเรียน';
        badgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#007D48]/10 text-[#007D48] border border-[#007D48]/20';
      }
      if (progBarEl) {
        progBarEl.style.width = calcPct + '%';
        progBarEl.className = 'h-2 rounded-full bg-[#007D48] transition-all duration-500';
      }
      if (renewNoticeEl) {
        renewNoticeEl.className = 'text-[#007D48] font-bold';
        renewNoticeEl.innerText = '';
      }
    } else if (rem >= 1 && rem <= 3) {
      if (remNumEl) {
        remNumEl.innerText = rem;
        remNumEl.className = 'text-4xl sm:text-5xl font-black text-amber-700 font-mono tracking-tight';
      }
      if (heroBadgeTextEl) heroBadgeTextEl.innerText = rem === 1 ? (isEn ? '1 Session Left' : 'เหลือ 1 ครั้ง') : (isEn ? 'Low Quota' : 'ใกล้ครบคอร์ส');
      if (heroBadgeStatusEl) heroBadgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1.5';
      if (badgeStatusEl) {
        badgeStatusEl.innerText = rem === 1 ? 'เหลือ 1 ครั้ง' : 'ใกล้หมด';
        badgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300';
      }
      if (progBarEl) {
        progBarEl.style.width = calcPct + '%';
        progBarEl.className = 'h-2 rounded-full bg-amber-500 transition-all duration-500';
      }
      if (renewNoticeEl) {
        renewNoticeEl.className = 'text-amber-700 font-bold';
        renewNoticeEl.innerText = isEn ? 'Renew when these sessions are used' : 'แนะนำต่อคอร์สเมื่อเรียนครบ';
      }
    } else {
      if (remNumEl) {
        remNumEl.innerText = rem;
        remNumEl.className = 'text-4xl sm:text-5xl font-black text-[#D30005] font-mono tracking-tight';
      }
      if (heroBadgeTextEl) heroBadgeTextEl.innerText = rem === 0 ? (isEn ? 'Quota Completed' : 'ครบจำนวนครั้งแล้ว') : (isEn ? `Overdue (${Math.abs(rem)})` : `เกินสิทธิ์ (${Math.abs(rem)} ครั้ง)`);
      if (heroBadgeStatusEl) heroBadgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#D30005]/10 text-[#D30005] border border-[#D30005]/20 flex items-center gap-1.5';
      if (badgeStatusEl) {
        badgeStatusEl.innerText = rem === 0 ? 'หมดสิทธิ์' : `เกินสิทธิ์ (${Math.abs(rem)} ครั้ง)`;
        badgeStatusEl.className = 'px-3 py-1 rounded-full text-xs font-bold bg-[#D30005]/10 text-[#D30005] border border-[#D30005]/20';
      }
      if (progBarEl) {
        progBarEl.style.width = '0%';
        progBarEl.className = 'h-2 rounded-full bg-[#D30005] transition-all duration-500';
      }
      if (progPctEl) {
        progPctEl.innerText = '0%';
      }
      if (renewNoticeEl) {
        renewNoticeEl.className = 'text-[#D30005] font-bold';
        renewNoticeEl.innerText = isEn ? 'All sessions used. Please renew.' : 'เรียนครบจำนวนครั้งแล้ว กรุณาต่อคอร์สใหม่';
      }
    }
  }

  const renewalBannerEl = document.getElementById('parentRenewalAlertBanner');
  const renewalTitleEl = document.getElementById('parentRenewalAlertTitle');
  const renewalDescEl = document.getElementById('parentRenewalAlertDesc');
  if (renewalBannerEl) {
    let showRenewBanner = false;
    let rTitle = '';
    let rDesc = '';
    if (loggedInStudent.courseType === 'monthly') {
      const mStatus = getMonthlyCycleStatus(loggedInStudent);
      if (mStatus.isDue || mStatus.daysLeft <= 3) {
        showRenewBanner = true;
        rTitle = mStatus.isDue ? '🔔 คอร์สรายเดือนครบกำหนดตัดรอบแล้ว' : `🔔 คอร์สรายเดือนเหลืออีก ${Math.max(0, mStatus.daysLeft)} วันก่อนตัดรอบ`;
        rDesc = `กำหนดตัดรอบ ${mStatus.cutoffThaiFull} — แตะเพื่อชำระและแจ้งต่อรอบใหม่ได้ทันที`;
      }
    } else if (loggedInStudent.courseType !== 'single' && rem <= 2) {
      showRenewBanner = true;
      rTitle = rem <= 0 ? '🔔 สิทธิ์เรียนคอร์สนี้หมดแล้ว' : `🔔 เหลือสิทธิ์เรียนอีกเพียง ${rem} ครั้ง`;
      rDesc = 'แนะนำต่อคอร์สล่วงหน้าเพื่อไม่ให้สะดุดการฝึกซ้อม (สแกน QR ชำระง่ายในหน้าถัดไป)';
    }
    renewalBannerEl.classList.toggle('hidden', !showRenewBanner);
    if (showRenewBanner) {
      if (renewalTitleEl) renewalTitleEl.innerText = rTitle;
      if (renewalDescEl) renewalDescEl.innerText = rDesc;
    }
  }

  if (typeof renderStudentQuotaAuditList === 'function') {
    renderStudentQuotaAuditList(loggedInStudent, 'parentQuotaAuditContainer');
  }

  const historyTbody = document.getElementById('dash-history-tbody');
  const student = loggedInStudent;
  const history = new Map();
  for (const [dateKey, records] of Object.entries(dailyAttendance)) {
    const entry = records?.[student.id];
    if (!isAttendanceDateKey(dateKey) || !entry || !['attending', 'leave'].includes(entry.status)) continue;
    history.set(dateKey, { ...entry, deduction: entry.status === 'attending' && entry.updatedBy && entry.updatedBy !== 'parent' ? 1 : 0 });
  }
  const legacyDates = { '5/11/26': '2026-11-05', '3/11/26': '2026-11-03', '1/11/26': '2026-11-01', '29/10': '2026-10-29' };
  for (const [key, mark] of Object.entries(student.records || {})) {
    const dateKey = legacyDates[key] || key;
    if (!isAttendanceDateKey(dateKey) || history.has(dateKey) || !['/', '//', 'ลา'].includes(mark)) continue;
    history.set(dateKey, { status: mark === 'ลา' ? 'leave' : 'attending', deduction: mark === '//' ? 2 : mark === '/' ? 1 : 0 });
  }

  const dateFormat = isEn
    ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit' })
    : new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: '2-digit' });
  const dates = [...history.keys()].sort((a, b) => b.localeCompare(a));

  // Compute running session balance after each historical session
  let runningBalance = (student.courseType === 'saturday')
    ? (student.saturdayRemaining !== undefined ? Number(student.saturdayRemaining) : Number(student.remaining || 0))
    : Number(student.remaining !== undefined ? student.remaining : 0);

  const isMonthlyStudent = student.courseType === 'monthly';
  const monthlyCycleAtt = isMonthlyStudent && typeof getMonthlyAttendanceCount === 'function'
    ? getMonthlyAttendanceCount(student)
    : { count: 0, dates: [] };
  const monthlyOrdinalByDate = new Map();
  if (isMonthlyStudent && Array.isArray(monthlyCycleAtt.dates)) {
    monthlyCycleAtt.dates.forEach((dk, i) => monthlyOrdinalByDate.set(dk, i + 1));
  }

  const btnAllHistory = document.getElementById('btnParentHistoryAll');
  if (btnAllHistory) {
    btnAllHistory.classList.toggle('hidden', dates.length <= 5);
    btnAllHistory.textContent = parentHistoryExpanded
      ? (isEn ? 'Show latest 5' : 'แสดงแค่ 5 ครั้งล่าสุด')
      : (isEn ? `View all ${dates.length}` : `ดูทั้งหมด ${dates.length} ครั้ง`);
  }

  historyTbody.innerHTML = dates.slice(0, parentHistoryExpanded ? undefined : 5).map((dateKey, idx) => {
    const entry = history.get(dateKey);
    const balanceAfterThisSession = runningBalance;
    if (!isMonthlyStudent && entry.deduction) {
      runningBalance += Number(entry.deduction);
    }

    const date = new Date(dateKey + 'T12:00:00Z');
    const training = getTrainingDay(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const isLeave = entry.status === 'leave';
    const isParentRsvp = !isLeave && entry.updatedBy === 'parent';
    const label = isLeave ? tLang('status_excused') : isParentRsvp ? tLang('status_rsvp') : tLang('status_present');

    const classTitle = entry.slot || training.title || 'คลาสปกติ';
    const isSatClass = classTitle.includes('เสาร์') || classTitle.includes('Saturday');
    const shortClass = isSatClass ? tLang('class_saturday') : tLang('class_regular');
    const statusBadgeHtml = isLeave
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-800 border border-amber-300 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span><span>${label}</span></span>`
      : isParentRsvp
        ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-300 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-sky-500"></span><span>${label}</span></span>`
        : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-300 whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span><span>${label}</span></span>`;

    let quotaBadgeHtml = '';
    let balanceBadgeHtml = '';
    if (isMonthlyStudent) {
      const ord = monthlyOrdinalByDate.get(dateKey);
      quotaBadgeHtml = !isLeave && !isParentRsvp
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">${isEn ? 'Monthly' : 'รายเดือน'}</span>`
        : `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">-</span>`;
      balanceBadgeHtml = ord
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold bg-[#241044] text-[#DEB95B] whitespace-nowrap">${isEn ? `Visit #${ord}` : `ครั้งที่ ${ord}`}</span>`
        : `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 whitespace-nowrap">${isEn ? 'Monthly' : 'รอบรายเดือน'}</span>`;
    } else {
      quotaBadgeHtml = entry.deduction
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold bg-rose-50 text-rose-700 border border-rose-300 whitespace-nowrap">−${entry.deduction}</span>`
        : `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">0</span>`;
      balanceBadgeHtml = `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold bg-[#241044] text-[#DEB95B] whitespace-nowrap">${balanceAfterThisSession}</span>`;
    }

    const zebraBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#F6F3FA]';
    const rowAccent = isLeave
      ? `border-l-4 border-l-amber-400 ${zebraBg}`
      : `border-l-4 border-l-emerald-500 ${zebraBg}`;

    return `<tr class="${rowAccent}">
      <td class="px-2.5 py-2 whitespace-nowrap"><span class="block font-bold text-sm text-[#241044]">${dateFormat.format(date)}</span><span class="text-nike-mute">${shortClass}</span></td>
      <td class="px-2 py-2 text-center whitespace-nowrap">${statusBadgeHtml}</td>
      <td class="px-2 py-2 text-center whitespace-nowrap">${quotaBadgeHtml}</td>
      <td class="px-2.5 py-2 text-right whitespace-nowrap">${balanceBadgeHtml}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="4" class="px-3 py-4 text-center text-nike-mute">${tLang('no_history_records')}</td></tr>`;

  // Populate Athlete Profile & PDPA Summary Card inside Growth Tab
  const athleteSummaryBox = document.getElementById('dash-athlete-competition-summary');
  if (athleteSummaryBox && typeof calculateAthleteAgeAndUCategory === 'function') {
    const uInfo = calculateAthleteAgeAndUCategory(student);
    const pdpaOk = Boolean(student.pdpaConsentAcceptedAt);
    athleteSummaryBox.innerHTML = `
      <div class="card-clean p-4 rounded-xl border border-nike-hairlineSoft bg-white space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-nike-hairlineSoft">
          <div>
            <h4 class="text-xs font-extrabold text-[#241044] flex items-center gap-1.5 flex-wrap">
              <i data-lucide="id-card" class="w-4 h-4 text-nike-ash"></i>
              <span>${tLang('athlete_info_heading')} (${displayName})</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#241044] text-[#DEB95B]">${escapeHtml(uInfo.uCategory)}</span>
            </h4>
            <p class="text-[11px] text-nike-mute mt-0.5">${isEn ? 'Used for age category verification (U8–U18) and tournament registration roster.' : 'ใช้ตรวจสอบรุ่นอายุแข่งขัน (U8–U18) และจัดเตรียมรายชื่อส่งรายการแข่งขัน'}</p>
          </div>
          <button type="button" onclick="openAthleteProfileModal(${student.id})" class="hit-44 h-8 px-3 rounded-full text-xs font-semibold bg-nike-cloud hover:bg-neutral-200/80 text-nike-ink border border-nike-hairlineSoft cursor-pointer self-start sm:self-auto inline-flex items-center gap-1.5 transition-colors">
            <i data-lucide="edit-3" class="w-3.5 h-3.5 text-nike-ash"></i>
            <span>${tLang('athlete_edit_btn')}</span>
          </button>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div class="p-2.5 rounded-xl bg-nike-cloud border border-nike-hairlineSoft">
            <span class="text-[11px] text-nike-mute block">${tLang('real_name_label')}</span>
            <strong class="text-nike-ink font-bold">${escapeHtml(student.fullName || (isEn ? 'Pending full name' : 'รอระบุชื่อ-นามสกุลจริง'))}</strong>
          </div>
          <div class="p-2.5 rounded-xl bg-nike-cloud border border-nike-hairlineSoft">
            <span class="text-[11px] text-nike-mute block">${tLang('birthdate_label')}</span>
            <strong class="text-nike-ink font-bold">${student.birthDate ? `${escapeHtml(student.birthDate)} (${uInfo.age} ${isEn ? 'yrs' : 'ปี'} • ${uInfo.uCategory})` : (isEn ? 'Pending birthdate' : 'รอระบุวันเกิด')}</strong>
          </div>
          <div class="p-2.5 rounded-xl bg-nike-cloud border border-nike-hairlineSoft">
            <span class="text-[11px] text-nike-mute block">${tLang('citizen_id_label')}</span>
            <strong class="font-mono text-nike-ink font-bold">${typeof maskCitizenId === 'function' ? maskCitizenId(student.citizenId) : (student.citizenId || (isEn ? 'Pending' : 'รอระบุ'))}</strong>
          </div>
          <div class="p-2.5 rounded-xl ${pdpaOk ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'} border">
            <span class="text-[11px] text-nike-mute block">${tLang('pdpa_status_label')}</span>
            <strong class="${pdpaOk ? 'text-emerald-800' : 'text-amber-800'} font-bold">${pdpaOk ? tLang('pdpa_accepted') : tLang('pdpa_pending')}</strong>
          </div>
        </div>
      </div>
    `;
  }
  const latest = document.getElementById('dash-latest-practice');
  const latestDate = dates.find(dateKey => dateKey <= getTodayDateKey() && history.get(dateKey).status === 'attending' && history.get(dateKey).updatedBy !== 'parent');
  if (latest) latest.textContent = latestDate ? (tLang('last_practice_prefix') + dateFormat.format(new Date(latestDate + 'T12:00:00Z'))) : tLang('no_practice_yet');
  updateParentTodayStatusUI();
  lucide.createIcons();
}

let parentHistoryExpanded = false;

function toggleParentHistory() {
  parentHistoryExpanded = !parentHistoryExpanded;
  renderParentView();
}

// The session the home page reports for: today's class, or the next one this student's course covers
let parentSessionDateKey = '';

function getParentSession(student) {
  const today = new Date(getTodayDateKey() + 'T12:00:00');
  const hasSaturday = ['saturday', 'both'].includes(student.courseType) || Number(student.saturdayRemaining || 0) !== 0;
  for (let offset = 0; offset <= 31; offset++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const session = getTrainingDay(date);
    if (!session.kind || session.kind === 'canceled' || session.kind === 'activity') continue;
    if (offset && session.kind === 'saturday' && !hasSaturday) continue;
    if (offset && session.kind === 'regular' && student.courseType === 'saturday') continue;
    return { ...session, date, isToday: offset === 0 };
  }
  return null;
}

function renderParentSessionCard(isEn) {
  const todayKey = getTodayDateKey();
  const today = getTrainingDay(new Date(todayKey + 'T12:00:00'));
  const session = getParentSession(loggedInStudent);
  parentSessionDateKey = session ? session.dateKey : todayKey;

  const notice = document.getElementById('noClassNoticeBox');
  notice.classList.toggle('hidden', today.kind !== 'canceled' && today.kind !== 'activity');
  notice.textContent = today.kind === 'activity'
    ? (isEn ? `Today: ${today.title} (no regular class)` : `วันนี้มีกิจกรรม ${today.title} ไม่มีเรียนตามปกติ`)
    : [isEn ? "Today's class is canceled" : 'วันนี้งดสอน', calendarDayOverrides[todayKey]?.reason].filter(Boolean).join(' · ');

  document.getElementById('parentClassStatusHeading').textContent = !session
    ? (isEn ? 'No upcoming session' : 'ยังไม่มีรอบซ้อม')
    : session.isToday ? (isEn ? 'Class today' : 'วันนี้มีเรียน') : (isEn ? 'Next session' : 'รอบซ้อมถัดไป');
  document.getElementById('hasNormalClassActions').classList.toggle('hidden', !session);
  document.getElementById('parentTodayStatusBadge').toggleAttribute('hidden', !session);
  document.getElementById('parentTodayDateLabel').textContent = !session ? '' : [
    new Intl.DateTimeFormat(isEn ? 'en-GB' : 'th-TH', { weekday: 'long', day: 'numeric', month: 'long' }).format(session.date),
    isEn ? String(session.time || '').replace(/\s*น\.$/, '') : session.time,
    calendarDayOverrides[session.dateKey]?.location || (isEn ? 'Techawit Gym' : 'ยิมเตชะวิทย์')
  ].filter(Boolean).join(' · ');
}

function openRsvpModal(dateKey = getTodayDateKey()) {
  const modal = document.getElementById('rsvpModal');
  document.getElementById('rsvpDateInput').value = dateKey;
  modal.classList.remove('hidden');
}
function closeRsvpModal() { document.getElementById('rsvpModal').classList.add('hidden'); }

function handleRsvpSubmit(e) {
  e.preventDefault();
  const date = document.getElementById('rsvpDateInput').value;
  const slot = document.getElementById('rsvpTimeSlot').value;
  if (!setTodayAttendanceFromParent('attending', '', date, slot)) {
    if (!loggedInStudent) closeRsvpModal();
    return;
  }
  closeRsvpModal();
  showToast(`แจ้งเข้าเรียนวันที่ ${date} (${slot}) ให้ทีมโค้ชทราบเรียบร้อยครับ`);
}

function openLeaveModal(dateKey = getTodayDateKey()) {
  const modal = document.getElementById('leaveModal');
  document.getElementById('leaveDateInput').value = dateKey;
  modal.classList.remove('hidden');
}
function closeLeaveModal() { document.getElementById('leaveModal').classList.add('hidden'); }

function handleLeaveSubmit(e) {
  e.preventDefault();
  const date = document.getElementById('leaveDateInput').value;
  const reason = document.getElementById('leaveReasonInput').value || 'แจ้งลาเรียน';
  if (!setTodayAttendanceFromParent('leave', reason, date)) {
    if (!loggedInStudent) closeLeaveModal();
    return;
  }
  closeLeaveModal();
  showToast(`บันทึกการลาวันที่ ${date} (${reason}) เรียบร้อย โดยไม่ตัดโควต้าครับ`);
}

function setTodayAttendanceFromParent(status, leaveReason = '', dateKey = getTodayDateKey(), slot = '') {
  if (!loggedInStudent) {
    showToast('กรุณาเข้าสู่ระบบก่อนแจ้งสถานะการเข้าเรียนครับ');
    switchTab('parent-portal');
    return;
  }

  if (!isAttendanceDateKey(dateKey)) {
    showToast('กรุณาเลือกวันที่ให้ถูกต้อง');
    return false;
  }
  if (!dailyAttendance[dateKey]) dailyAttendance[dateKey] = {};
  const existing = dailyAttendance[dateKey][loggedInStudent.id];
  if (existing && existing.updatedBy && existing.updatedBy !== 'parent') {
    showToast('โค้ชบันทึกสถานะของรอบนี้แล้ว');
    return false;
  }

  const nowTime = new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) + ' น.';

  dailyAttendance[dateKey][loggedInStudent.id] = {
    studentId: loggedInStudent.id,
    name: loggedInStudent.name,
    status,
    dateKey,
    slot,
    leaveReason: leaveReason || (status === 'leave' ? 'แจ้งลาเรียน' : ''),
    time: nowTime,
    updatedBy: 'parent',
    updatedAt: Date.now()
  };

  saveState(true, `ผู้ปกครองแจ้ง${status === 'attending' ? 'มาเรียน' : 'ลา'}: น้อง ${loggedInStudent.name}`, true);

  // Tell other tabs on this device; coach devices get a push below and the next sync
  const parentAttPayload = {
    senderId: window.dboClientId,
    type: 'PARENT_ATTENDANCE_EVENT',
    studentId: loggedInStudent.id,
    studentName: loggedInStudent.name,
    status: status,
    leaveReason: leaveReason || (status === 'leave' ? 'แจ้งลาเรียน' : ''),
    time: nowTime,
    dateKey,
    slot
  };

  if (window.dboRealtimeBC) {
    try {
      window.dboRealtimeBC.postMessage(parentAttPayload);
    } catch (e) {}
  }

  // Real Native Push to Coach Devices outside app
  if (typeof sendCloudWebPush === 'function') {
    sendCloudWebPush({
      targetRole: 'coach',
      title: status === 'attending' ? `น้อง ${loggedInStudent.name} แจ้งเข้าเรียน` : `น้อง ${loggedInStudent.name} ขอลาเรียน`,
      body: status === 'attending' 
        ? `ผู้ปกครองแจ้งเข้าเรียนวันที่ ${dateKey} (${nowTime}) • น้อง ${loggedInStudent.name}`
        : `ผู้ปกครองแจ้งขอลาวันที่ ${dateKey}: ${leaveReason || 'ลาเรียน'} (${nowTime}) • น้อง ${loggedInStudent.name}`,
      tag: `parent-status-${loggedInStudent.id}-${Date.now()}`
    });
  }

  renderParentView();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  playNotificationChime();

  if (status === 'attending') {
    showToast(`ยืนยันเข้าเรียนวันที่ ${dateKey} ของน้อง ${loggedInStudent.name} เรียบร้อยแล้ว`);
    triggerTelegramPush(`น้อง ${loggedInStudent.name} ยืนยันเข้าเรียนวันที่ ${dateKey} (${nowTime})`, 'DBO Attendance Check-in');
  } else {
    showToast(`แจ้งลาเรียนของน้อง ${loggedInStudent.name} เรียบร้อย`);
    triggerTelegramPush(`น้อง ${loggedInStudent.name} แจ้งลาวันที่ ${dateKey}: ${leaveReason || 'ลาเรียน'}`, 'DBO Leave Notice');
  }
  return true;
}

function updateParentTodayStatusUI() {
  if (!loggedInStudent) return;
  const badge = document.getElementById('parentTodayStatusBadge');
  if (!badge) return;
  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  const status = dailyAttendance[parentSessionDateKey]?.[loggedInStudent.id]?.status;
  badge.dataset.status = status || '';
  badge.textContent = status === 'attending' ? (isEn ? 'Attending' : 'แจ้งมาแล้ว')
    : status === 'leave' ? (isEn ? 'On leave' : 'แจ้งลาแล้ว')
    : (isEn ? 'Not reported' : 'ยังไม่แจ้ง');
}

function openParentLinkModal(prefilledPhone = '') {
  const phoneInput = document.getElementById('linkParentPhone');
  const studentInput = document.getElementById('linkStudentNameInput');
  if (prefilledPhone && phoneInput) {
    phoneInput.value = prefilledPhone;
  }
  if (studentInput && !prefilledPhone) {
    studentInput.value = '';
  }
  document.getElementById('parentLinkModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeParentLinkModal() {
  document.getElementById('parentLinkModal').classList.add('hidden');
}

// Privacy-safe no-op: student roster is never rendered into public/guest dropdowns
function populateLinkStudentDropdown() {}
function handleLinkStudentChange() {}

function findMatchingStudentByTypedName(typedName) {
  const clean = String(typedName || '').replace(/^น้อง\s*/, '').trim().toLowerCase();
  if (!clean || !Array.isArray(students)) return null;
  return students.find(s => {
    const sNick = String(s.name || '').replace(/^น้อง\s*/, '').trim().toLowerCase();
    return sNick === clean;
  }) || students.find(s => {
    const sFull = String(s.fullName || '').trim().toLowerCase();
    return sFull && sFull.includes(clean);
  }) || null;
}

function handleParentLinkSubmit(e) {
  e.preventDefault();
  let rawPhone = (document.getElementById('linkParentPhone')?.value || '').replace(/[^\d+]/g, '').trim();
  if (rawPhone.startsWith('+66')) rawPhone = '0' + rawPhone.slice(3);
  if (rawPhone.startsWith('66') && rawPhone.length === 11) rawPhone = '0' + rawPhone.slice(2);

  const parentName = (document.getElementById('linkParentName')?.value || '').trim();
  const relation = document.getElementById('linkRelation')?.value || 'ผู้ปกครอง';
  const typedStudentInput = document.getElementById('linkStudentNameInput');
  const rawStudentName = (typedStudentInput ? typedStudentInput.value : '').trim();
  const cleanStudentName = rawStudentName.replace(/^น้อง\s*/, '').trim();
  const note = (document.getElementById('linkNote')?.value || '').trim();

  if (!rawPhone || rawPhone.length < 9) {
    showToast('กรุณาระบุเบอร์โทรศัพท์มือถือที่ถูกต้อง (9-10 หลัก)');
    return;
  }

  if (typeof AUTHORIZED_STAFF !== 'undefined' && AUTHORIZED_STAFF[rawPhone]) {
    showToast('เบอร์นี้เป็นเบอร์สำหรับทีมโค้ช/แอดมิน กรุณาล็อกอินที่หน้าหลักโดยตรง');
    closeParentLinkModal();
    return;
  }

  if (!cleanStudentName) {
    showToast('กรุณาพิมพ์ชื่อเล่นของน้องด้วยครับ');
    return;
  }

  const matchedStudent = findMatchingStudentByTypedName(cleanStudentName);
  const studentId = matchedStudent ? matchedStudent.id : null;
  const studentName = matchedStudent ? matchedStudent.name.replace(/^น้อง\s*/, '').trim() : cleanStudentName;

  const nowTs = Date.now();
  // SECURITY FIX: Only auto-bind if the student record ALREADY has this exact phone pre-registered by Coach Oat.
  // All new/unlinked phone bindings require Coach Oat's verification & approval to prevent unauthorized takeovers.
  const canAutoBind = Boolean(matchedStudent && matchedStudent.phone && matchedStudent.phone.replace(/[^\d]/g, '') === rawPhone);

  const newReg = {
    id: 'reg-' + nowTs,
    phone: rawPhone,
    parentName: parentName,
    relation: relation,
    studentId: studentId,
    studentName: studentName,
    status: canAutoBind ? 'approved' : 'pending',
    note: note,
    updatedAt: nowTs,
    createdAt: new Date().toISOString(),
    createdDateStr: 'วันนี้ ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.'
  };

  if (canAutoBind) {
    matchedStudent.phone = rawPhone;
    matchedStudent.parentName = parentName;
    matchedStudent.parentRelation = relation;
    matchedStudent._updatedAt = nowTs;
    syncSiblingState(students);
    saveState(true, `ผูกเบอร์ผู้ปกครองน้อง ${matchedStudent.name} อัตโนมัติ`, true);
    closeParentLinkModal();
    handleParentPhoneLogin(null, rawPhone);
    return;
  }

  parentRegistrations.unshift(newReg);
  saveState(true, `ขอลงทะเบียนผูกเบอร์: ${parentName} -> น้อง ${studentName}`);
  closeParentLinkModal();
  if (typedStudentInput) typedStudentInput.value = '';
  renderParentRegistrations();

  playNotificationChime();
  triggerTelegramPush(`มีคำขอผูกเบอร์ใหม่: คุณ ${parentName} (${relation}) เบอร์ ${rawPhone} ขอนำเบอร์ผูกกับ "น้อง ${studentName}"`, 'คำขอลงทะเบียนผู้ปกครอง');
  showToast('ส่งคำขอลงทะเบียนผูกเบอร์เรียบร้อยแล้ว! โค้ชโอ๊ตจะทำการอนุมัติข้อมูลให้ทันทีครับ');

  const inputEl = document.getElementById('parentPhoneInput');
  if (inputEl) inputEl.value = rawPhone;
  handleParentPhoneLogin(null, rawPhone);
}

function renderParentRegistrations() {
  const sec = document.getElementById('parentApprovalSection');
  const container = document.getElementById('parentPendingList');
  const countEl = document.getElementById('parentPendingCount');
  if (!container || !countEl) return;

  if (typeof isCoachAuth === 'undefined' || !isCoachAuth) {
    if (sec) sec.classList.add('hidden');
    container.innerHTML = '';
    countEl.innerText = '0';
    return;
  }

  const pending = parentRegistrations.filter(r => r.status === 'pending');
  countEl.innerText = pending.length;
  if (typeof setNavPending === 'function') setNavPending('coach-roster', pending.length);

  if (pending.length === 0) {
    if (sec) sec.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  if (sec) sec.classList.remove('hidden');

  const sortedStudents = [...students].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'));
  container.innerHTML = '';
  pending.forEach(reg => {
    const cleanReqName = String(reg.studentName || '').replace(/^น้อง\s*/, '').trim();
    const autoMatched = (reg.studentId ? students.find(s => Number(s.id) === Number(reg.studentId)) : null) || findMatchingStudentByTypedName(cleanReqName);
    const selectedId = autoMatched ? String(autoMatched.id) : 'new';
    const optionsHtml = [
      `<option value="new" ${selectedId === 'new' ? 'selected' : ''}>+ สร้างประวัตินักเรียนใหม่: น้อง ${escapeHtml(cleanReqName)}</option>`,
      ...sortedStudents.map(s => {
        const sClean = String(s.name || '').replace(/^น้อง\s*/, '').trim();
        const isSel = String(s.id) === selectedId ? 'selected' : '';
        return `<option value="${s.id}" ${isSel}>ผูกกับบัญชีเดิม: น้อง ${escapeHtml(sClean)} (#${s.id})</option>`;
      })
    ].join('');

    const div = document.createElement('div');
    div.className = "p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3";
    div.innerHTML = `
      <div class="space-y-1.5 min-w-0 flex-1">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">รออนุมัติ</span>
          <strong class="text-xs sm:text-sm font-semibold text-slate-900">${escapeHtml(reg.parentName)} (${escapeHtml(reg.relation)})</strong>
          <span class="text-xs font-mono font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md inline-flex items-center gap-1"><i data-lucide="phone" class="w-3 h-3 text-slate-400"></i> ${escapeHtml(reg.phone)}</span>
        </div>
        <p class="text-xs text-slate-600">
          ชื่อที่ผู้ปกครองแจ้ง: <strong class="text-slate-900 font-semibold">น้อง ${escapeHtml(cleanReqName)}</strong> ${reg.note ? `• หมายเหตุ: ${escapeHtml(reg.note)}` : ''}
        </p>
        <div class="pt-0.5 max-w-sm">
          <label for="approveTargetStudent-${escapeHtml(reg.id)}" class="sr-only">เลือกบัญชีนักเรียนที่ต้องการผูกเบอร์</label>
          <select id="approveTargetStudent-${escapeHtml(reg.id)}" class="w-full min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-300 text-xs font-semibold text-dbo-navy">
            ${optionsHtml}
          </select>
        </div>
        <span class="text-[10px] text-slate-400 font-mono block">ลงทะเบียน: ${escapeHtml(reg.createdDateStr || '')}</span>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2 max-w-full">
        <button type="button" onclick="rejectParentRegistration('${escapeHtml(reg.id)}')" class="btn-touch px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer">
          ปฏิเสธ
        </button>
        <button type="button" onclick="approveParentRegistration('${escapeHtml(reg.id)}')" class="btn-touch px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-nike-ink hover:bg-black text-white flex items-center gap-1.5 transition-colors cursor-pointer">
          <i data-lucide="check" class="w-3.5 h-3.5"></i>
          <span>อนุมัติและผูกเบอร์</span>
        </button>
      </div>
    `;
    container.appendChild(div);
  });
  lucide.createIcons();
}

function approveParentRegistration(regId) {
  const reg = parentRegistrations.find(r => r.id === regId);
  if (!reg) return;
  const nowTs = Date.now();
  const cleanStudentName = (reg.studentName || '').replace(/^น้อง\s*/, '').trim();
  const targetSelect = document.getElementById(`approveTargetStudent-${reg.id}`);
  const explicitTargetVal = targetSelect ? targetSelect.value : null;

  let st = null;
  if (explicitTargetVal && explicitTargetVal !== 'new') {
    st = students.find(s => Number(s.id) === Number(explicitTargetVal)) || null;
  } else if (!explicitTargetVal) {
    if (reg.studentId) {
      st = students.find(s => Number(s.id) === Number(reg.studentId)) || null;
    }
    if (!st && cleanStudentName) {
      st = findMatchingStudentByTypedName(cleanStudentName);
    }
  }

  if (st) {
    st.phone = reg.phone;
    if (reg.parentName) st.parentName = reg.parentName;
    if (reg.relation) st.parentRelation = reg.relation;
    if (st.name) st.name = st.name.replace(/^น้อง\s*/, '').trim();
    st._updatedAt = nowTs;
    reg.studentId = st.id;
  } else {
    const newId = students.length > 0 ? Math.max(...students.map(s => Number(s.id) || 0)) + 1 : 1;
    const parentLastName = (reg.parentName || '').trim().split(/\s+/).slice(1).join(' ');
    const newSt = {
      id: newId,
      name: cleanStudentName || reg.studentName,
      fullName: reg.fullName || (parentLastName ? `ด.ช. ${cleanStudentName} ${parentLastName}` : `ด.ช. ${cleanStudentName}`),
      phone: reg.phone,
      parentName: reg.parentName,
      parentRelation: reg.relation,
      courseType: 'regular',
      startDate: new Date().toISOString().split('T')[0],
      nextRenewal: '-',
      records: {},
      remaining: 10,
      saturdayRemaining: 0,
      remark: 'สมัครใหม่ผ่านการอนุมัติผู้ปกครอง',
      checkInHistory: [],
      _lastCoachActionAt: nowTs,
      _isCoachAuthoritative: true,
      _updatedAt: nowTs
    };
    students.push(newSt);
    st = newSt;
    reg.studentId = newId;
  }
  if (typeof syncSiblingState === 'function') syncSiblingState(students);

  reg.status = 'approved';
  reg.approvedBy = currentStaff ? currentStaff.title : 'โค้ช';
  reg.approvedAt = new Date().toISOString();
  reg.updatedAt = nowTs;

  saveState(true, `อนุมัติเบอร์ผู้ปกครองน้อง ${cleanStudentName || reg.studentName}`, true);
  renderParentRegistrations();
  if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  showToast(`อนุมัติเบอร์ ${reg.phone} ผูกกับน้อง ${cleanStudentName || reg.studentName} เรียบร้อยแล้ว`);
  triggerTelegramPush(`โค้ชอนุมัติเบอร์ ${reg.phone} ผูกกับน้อง ${cleanStudentName || reg.studentName} เรียบร้อย ผู้ปกครองเข้าสู่ระบบได้ทันที`, 'DBO Academy Admin');
  playNotificationChime();
}

function rejectParentRegistration(regId) {
  const reg = parentRegistrations.find(r => r.id === regId);
  if (!reg) return;
  if (!confirm(`ต้องการปฏิเสธคำขอของ ${reg.parentName} ใช่หรือไม่?`)) return;

  reg.status = 'rejected';
  reg.updatedAt = Date.now();
  saveState(true, 'ปฏิเสธคำขอผูกเบอร์', true);
  renderParentRegistrations();
  showToast('ปฏิเสธคำขอเรียบร้อย');
}

// Course type changes & fee calculations
function getRegistrationCourseType() {
  return document.querySelector('#regCourseType input:checked').value;
}

function handleCourseTypeChange(val) {
  const privateGroup = document.getElementById('privateClassGroup');
  const hint = document.getElementById('monthlyRenewalHint');
  const startInput = document.getElementById('regStartDate');
  
  if (val === 'private') {
    if (privateGroup) privateGroup.classList.remove('hidden');
    if (hint) hint.innerText = '* คลาสส่วนตัว กำหนดช่วงเวลาและเลือกโค้ชได้ตามต้องการ ระบบคำนวณยอดชำระตามชั่วโมงจริง';
  } else {
    if (privateGroup) privateGroup.classList.add('hidden');
    if (hint) {
      if (val === 'monthly') {
        if (startInput && !startInput.value && typeof getTodayDateKey === 'function') {
          startInput.value = getTodayDateKey();
        }
        const startVal = (startInput && startInput.value) ? startInput.value : (typeof getTodayDateKey === 'function' ? getTodayDateKey() : '');
        const cutoffStr = calculateMonthlyNextRenewal(startVal);
        const startThai = formatThaiDateFull(startVal);
        const cutoffThai = formatThaiDateFull(cutoffStr);
        hint.className = 'text-[11px] font-semibold text-emerald-700';
        hint.innerText = `* แพ็กเกจรายเดือน (ไม่จำกัดครั้ง นับจำนวนวันที่มาซ้อม): เริ่ม ${startThai} ➔ หมดคอร์ส/ตัดรอบ ${cutoffThai}`;
      } else {
        hint.className = 'text-[11px] text-slate-500';
        hint.innerText = '* คอร์สรายครั้ง / วันเสาร์ ไม่มีวันตัดรอบ — เรียนให้ครบตามจำนวนครั้งให้หมดไปก็พอ';
      }
    }
  }
  calculateFee();
}

function setPrivateDuration(dur) {
  const startInput = document.getElementById('privateStartTime');
  const endInput = document.getElementById('privateEndTime');
  if (!startInput || !endInput) return;
  const startVal = startInput.value || '16:00';
  const parts = startVal.split(':').map(Number);
  const h = isNaN(parts[0]) ? 16 : parts[0];
  const m = isNaN(parts[1]) ? 0 : parts[1];
  const totalMinutes = h * 60 + m + Math.round(dur * 60);
  const endH = Math.floor(totalMinutes / 60) % 24;
  const endM = totalMinutes % 60;
  endInput.value = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
  calculateFee();
}

function getPrivateHours() {
  const startInput = document.getElementById('privateStartTime');
  const endInput = document.getElementById('privateEndTime');
  if (!startInput || !endInput) return 2.0;
  const start = startInput.value || '16:00';
  const end = endInput.value || '18:00';
  const parts1 = start.split(':').map(Number);
  const parts2 = end.split(':').map(Number);
  const h1 = isNaN(parts1[0]) ? 16 : parts1[0];
  const m1 = isNaN(parts1[1]) ? 0 : parts1[1];
  const h2 = isNaN(parts2[0]) ? 18 : parts2[0];
  const m2 = isNaN(parts2[1]) ? 0 : parts2[1];
  let diffMin = (h2 * 60 + m2) - (h1 * 60 + m1);
  if (diffMin <= 0) diffMin += 24 * 60;
  const hours = Math.round((diffMin / 60) * 10) / 10;
  return hours > 0 ? hours : 2.0;
}

function toggleReferralInput(checked) {
  const container = document.getElementById('regReferralInputContainer');
  const badge = document.getElementById('specialDiscountNotice');
  if (container) container.classList.toggle('hidden', !checked);
  if (badge) badge.classList.toggle('hidden', !checked);
  calculateFee();
}

function calculateFee() {
  const courseType = getRegistrationCourseType();
  const school = (document.getElementById('regSchool').value || '').trim();
  const isTechawit = school.includes('เตชะวิทย์') || school.toLowerCase().includes('techawit');
  const refCheck = document.getElementById('regReferralCheck');
  const hasReferral = refCheck ? refCheck.checked : false;

  const isSpecialDiscount = isTechawit || hasReferral;
  const display = document.getElementById('calculatedFeeDisplay');

  let amount = 4290;
  if (courseType === 'private') {
    const count = parseInt(document.getElementById('privateStudentCount').value) || 1;
    const hours = getPrivateHours();
    const ratePerHour = count >= 4 ? 325 : 400;
    amount = Math.round(ratePerHour * count * hours);

    const hoursDisp = document.getElementById('privateHoursDisplay');
    const rateDesc = document.getElementById('privateRateDescription');
    const subtotalDisp = document.getElementById('privateSubtotalDisplay');
    const startTime = document.getElementById('privateStartTime') ? document.getElementById('privateStartTime').value : '16:00';
    const endTime = document.getElementById('privateEndTime') ? document.getElementById('privateEndTime').value : '18:00';
    
    if (hoursDisp) hoursDisp.innerText = `${hours.toFixed(1)} ชั่วโมง (${startTime} - ${endTime})`;
    if (rateDesc) rateDesc.innerText = count >= 4 ? `กลุ่ม 4+ คน (${ratePerHour}.- / คน / ชม.)` : `กลุ่ม 1-3 คน (${ratePerHour}.- / คน / ชม.)`;
    if (subtotalDisp) subtotalDisp.innerText = `${amount.toLocaleString()} บาท (${count} คน × ${hours.toFixed(1)} ชม.)`;
  } else if (courseType === 'saturday') {
    amount = isSpecialDiscount ? 1500 : 1690;
  } else if (courseType === 'monthly') {
    amount = 2790;
  } else {
    amount = isSpecialDiscount ? 3990 : 4290;
  }

  if (display) {
    const isEn = typeof currentAppLang !== 'undefined' ? currentAppLang === 'en' : (localStorage.getItem('dbo_app_lang_v1') === 'en');
    display.innerText = isEn ? `${amount.toLocaleString()} THB` : `${amount.toLocaleString()} บาท`;
  }
  return amount;
}

function setTechawitSchool() {
  const isEn = typeof currentAppLang !== 'undefined' ? currentAppLang === 'en' : (localStorage.getItem('dbo_app_lang_v1') === 'en');
  const input = document.getElementById('regSchool');
  input.value = isEn ? 'Techawit School' : 'โรงเรียนเตชะวิทย์';
  checkTechawitSchool(input.value);
  calculateFee();
}

function checkTechawitSchool(val) {
  const badge = document.getElementById('techawitDiscountBadge');
  if (val.includes('เตชะวิทย์') || val.toLowerCase().includes('techawit')) {
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
  calculateFee();
}

function calculateAge(birthDateString) {
  if (!birthDateString) return;
  const birth = new Date(birthDateString);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  document.getElementById('regAge').value = age > 0 ? age : 7;
}

let regSlipDataUrl = 'assets/images/kbank-qr.jpg';
function previewRegSlip(input) {
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      regSlipDataUrl = e.target.result;
      const label = document.getElementById('regSlipLabel');
      if (label) label.innerText = `แนบไฟล์สำเร็จ: ${input.files[0].name}`;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function handleNewStudentRegister(e) {
  e.preventDefault();
  const nickName = document.getElementById('regNickName').value.trim();
  const fullName = document.getElementById('regFullName').value.trim();
  const phone = document.getElementById('regParentPhone').value.trim();
  const school = document.getElementById('regSchool').value.trim();
  const courseType = getRegistrationCourseType();
  const startDate = document.getElementById('regStartDate').value || (typeof getTodayDateKey === 'function' ? getTodayDateKey() : '');
  const parentName = document.getElementById('regParentName').value.trim() || `ผู้ปกครองน้อง ${nickName}`;

  const amount = calculateFee();
  let extraDetail = '';
  if (courseType === 'private') {
    const coach = document.getElementById('privateCoachSelect').value;
    const startTime = document.getElementById('privateStartTime').value;
    const endTime = document.getElementById('privateEndTime').value;
    const hours = getPrivateHours();
    const count = document.getElementById('privateStudentCount').value;
    const pDate = document.getElementById('privateDate').value || '-';
    const pLoc = document.getElementById('privateLocation').value || 'โรงเรียนเตชะวิทย์';
    extraDetail = ` | โค้ช: ${coach} | วันที่: ${pDate} | เวลา: ${startTime} - ${endTime} (${hours} ชม.) | จำนวน: ${count} คน | สถานที่: ${pLoc}`;
  }

  const pendingItem = {
    id: 'new-app-' + Date.now(),
    studentName: nickName,
    fullName: fullName,
    parentName: parentName,
    phone: phone,
    school: school,
    courseType: courseType,
    startDate: startDate,
    amount: amount,
    slipImage: regSlipDataUrl,
    date: new Date().toLocaleDateString('th-TH') + extraDetail,
    status: 'รอตรวจสอบ'
  };

  pendingSlips.unshift(pendingItem);
  saveState();
  if (typeof renderPendingSlips === 'function') renderPendingSlips();

  playNotificationChime();
  triggerTelegramPush(`ได้รับใบสมัครใหม่: น้อง ${nickName} (${courseType === 'private' ? 'Private Class' : 'คอร์สเรียน'}) สลิป ${amount.toLocaleString()} บ.`, 'DBO Academy Roster');
  showToast(`ส่งใบสมัครและสลิปของ "น้อง ${nickName}" เรียบร้อย! ทีมงานจะตรวจสอบและอนุมัติระบบให้ทันที`);
  document.getElementById('newStudentForm').reset();
  handleCourseTypeChange(getRegistrationCourseType());
  switchTab('parent-portal');
  if (typeof showSlipSubmissionReceiptModal === 'function') {
    showSlipSubmissionReceiptModal({
      refId: pendingItem.id,
      studentName: nickName,
      packageName: courseType === 'private' ? 'คลาสเรียนส่วนตัว (Private Class)' : (courseType === 'monthly' ? 'แพ็กเกจรายเดือน' : (courseType === 'saturday' ? 'คลาสวันเสาร์ Basic Coach Oat' : 'คลาสปกติ 10 ครั้ง')),
      amount: amount,
      slipImage: regSlipDataUrl,
      submittedAt: new Date().toLocaleString('th-TH')
    });
  }
}

function downloadAthleteProgressCardPng() {
  const st = typeof loggedInStudent !== 'undefined' ? loggedInStudent : null;
  if (!st || typeof document === 'undefined') return;
  const cleanName = String(st.name || '').replace(/^น้อง\s*/, '').trim();
  const uInfo = (typeof calculateAthleteAgeAndUCategory === 'function')
    ? calculateAthleteAgeAndUCategory(st)
    : { uCategory: 'DBO Athlete' };
  const vjVals = (Array.isArray(st.vJumpHistory) ? st.vJumpHistory : []).map(h => Number(h && h.val)).filter(v => v > 0);
  const ljVals = (Array.isArray(st.longJumpHistory) ? st.longJumpHistory : []).map(h => Number(h && h.val)).filter(v => v > 0);
  const vjLatest = st.vJump || (vjVals.length ? vjVals[vjVals.length - 1] : null);
  const ljLatest = st.longJump || (ljVals.length ? ljVals[ljVals.length - 1] : null);
  const vjDiff = vjVals.length >= 2 ? (vjVals[vjVals.length - 1] - vjVals[0]) : null;
  const ljDiff = ljVals.length >= 2 ? (ljVals[ljVals.length - 1] - ljVals[0]) : null;

  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // DBO Deep Purple Arena Gradient Background
  const grad = ctx.createLinearGradient(0, 0, 960, 560);
  grad.addColorStop(0, '#16092b');
  grad.addColorStop(1, '#2c1456');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 560);

  // Gold Border Accent
  ctx.strokeStyle = '#DEB95B';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 920, 520);

  ctx.fillStyle = '#DEB95B';
  ctx.font = 'bold 22px sans-serif';
  const cardText = text => currentAppLang === 'en' ? tText(text) : text;
  ctx.fillText('DBO BASKETBALL ACADEMY • ATHLETE PROGRESS CARD', 54, 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(`น้อง ${cleanName}`, 54, 136);

  ctx.fillStyle = '#E4DCED';
  ctx.font = '22px sans-serif';
  ctx.fillText(cardText(`รุ่นอายุ: ${uInfo.uCategory}  •  วันที่สรุปผล: ${new Date().toLocaleDateString(currentAppLang === 'en' ? 'en-GB' : 'th-TH')}`), 54, 176);

  // Metric Boxes
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(54, 214, 410, 150);
  ctx.fillRect(496, 214, 410, 150);

  ctx.fillStyle = '#DEB95B';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(cardText('VERTICAL JUMP (กระโดดสูง)'), 78, 252);
  ctx.fillText(cardText('LONG JUMP (กระโดดไกล)'), 520, 252);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(cardText(vjLatest ? `${vjLatest} ซม.` : 'รอทดสอบ'), 78, 316);
  ctx.fillText(cardText(ljLatest ? `${ljLatest} ซม.` : 'รอทดสอบ'), 520, 316);

  ctx.fillStyle = '#86EFAC';
  ctx.font = 'bold 18px sans-serif';
  if (vjDiff !== null) ctx.fillText(cardText(`พัฒนาการ: ${vjDiff >= 0 ? '+' : ''}${vjDiff} ซม.`), 78, 348);
  if (ljDiff !== null) ctx.fillText(cardText(`พัฒนาการ: ${ljDiff >= 0 ? '+' : ''}${ljDiff} ซม.`), 520, 348);

  // Coach Remarks
  ctx.fillStyle = '#F3F4F6';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(cardText('คำแนะนำจากทีมโค้ช DBO:'), 54, 416);
  ctx.fillStyle = '#E5E7EB';
  ctx.font = '18px sans-serif';
  const r1 = (st.remarkOat || 'ตั้งใจฝึกซ้อมและพัฒนาทักษะพื้นฐานอย่างต่อเนื่อง').slice(0, 72);
  const r2 = (st.remarkOak || '').slice(0, 72);
  ctx.fillText(cardText(`• โค้ชโอ๊ต: ${r1}`), 54, 452);
  if (r2) ctx.fillText(cardText(`• โค้ชโอ๊ค: ${r2}`), 54, 486);

  const link = document.createElement('a');
  link.download = `DBO_Progress_${cleanName}_${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof showToast === 'function') showToast(`ดาวน์โหลดการ์ดพัฒนาการน้อง ${cleanName} เรียบร้อยแล้ว`);
}
