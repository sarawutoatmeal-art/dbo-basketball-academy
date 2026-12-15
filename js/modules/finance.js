// ========================================================
// DBO Basketball Academy - Monthly Financial Summary Module
// (Aggregates Course Slip Revenue, Walk-in Revenue, Court Rental & Assistant Coach Wages)
// Strictly visible to Head Coaches / Admin only
// ========================================================

function getAssistantWageRate() {
  try {
    const val = parseInt(localStorage.getItem('dbo_asst_rate_v1') || '300', 10);
    return Number.isFinite(val) && val >= 0 ? val : 300;
  } catch (e) {
    return 300;
  }
}

function setAssistantWageRate(newRate) {
  const clean = Math.max(0, parseInt(newRate, 10) || 0);
  try {
    localStorage.setItem('dbo_asst_rate_v1', String(clean));
  } catch (e) {}
  renderAcademyFinanceView();
  if (typeof showToast === 'function') showToast(`บันทึกอัตราค่าสอนผู้ช่วยโค้ช ${clean.toLocaleString()} บาท/ครั้ง`);
}

function parseWalkInAmountFromNote(note) {
  if (!note) return 0;
  const cleaned = String(note).replace(/,/g, '');
  const match = cleaned.match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val < 0 || val > 50000) return 0;
  return Math.round(val);
}

function getDefaultFinanceMonthKey() {
  if (typeof getTodayDateKey === 'function') {
    return getTodayDateKey().slice(0, 7);
  }
  return new Date().toISOString().slice(0, 7);
}

function computeMonthlyFinanceSummary(monthKey, deps = {}) {
  const targetMonth = /^\d{4}-\d{2}$/.test(monthKey || '') ? monthKey : getDefaultFinanceMonthKey();
  const [yrStr, moStr] = targetMonth.split('-');
  const year = parseInt(yrStr, 10);
  const month = parseInt(moStr, 10);

  const hist = deps.slipHistory ?? (typeof slipHistory !== 'undefined' ? slipHistory : []);
  const recs = deps.teachingRecords ?? (typeof teachingRecords !== 'undefined' ? teachingRecords : []);
  const assts = deps.assistantCoaches ?? (typeof assistantCoaches !== 'undefined' ? assistantCoaches : []);
  const courtFn = deps.getCourtMonthData ?? (typeof getCourtMonthData === 'function' ? getCourtMonthData : null);
  const wageRate = deps.wageRate !== undefined ? Number(deps.wageRate) : getAssistantWageRate();

  const monthSlips = (Array.isArray(hist) ? hist : []).filter(s => {
    if (!s) return false;
    const mk = s.monthKey || (s.dateKey ? s.dateKey.slice(0, 7) : '');
    return mk === targetMonth;
  });
  const courseRevenue = monthSlips.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

  const walkInEntries = [];
  let walkInRevenue = 0;
  (Array.isArray(recs) ? recs : []).forEach(r => {
    if (!r || !r.date || !r.date.startsWith(targetMonth)) return;
    (r.walkInStudents || []).forEach(w => {
      const amt = parseWalkInAmountFromNote(w.note);
      walkInRevenue += amt;
      walkInEntries.push({
        date: r.date,
        name: w.name || 'รายครั้ง',
        note: w.note || '',
        amount: amt
      });
    });
  });

  const courtData = courtFn ? courtFn(year, month) : { grandTotal: 0, totalHours: 0, totalActiveDays: 0 };
  const courtExpense = Number(courtData.grandTotal || 0);
  const courtHours = Number(courtData.totalHours || 0);

  let settledSessions = 0;
  let unsettledSessions = 0;
  const payoutEntries = [];
  (Array.isArray(assts) ? assts : []).forEach(a => {
    if (!a) return;
    const pendingCount = (typeof getAssistantSessionCount === 'function')
      ? getAssistantSessionCount(a)
      : (typeof a.teachingCount === 'number' ? a.teachingCount : (a.workLogs || []).length);
    unsettledSessions += Math.max(0, pendingCount);

    (a.payoutHistory || []).forEach(p => {
      const pMonth = p.dateKey ? p.dateKey.slice(0, 7) : '';
      if (pMonth === targetMonth) {
        const sessPaid = p.mode === 'reset'
          ? Math.max(0, Number(p.previousCount || 0))
          : Math.max(0, Number(p.previousCount || 0) - Number(p.newCount || 0));
        settledSessions += sessPaid;
        payoutEntries.push({
          name: a.name || 'ผู้ช่วยโค้ช',
          dateStr: p.dateStr || p.dateKey,
          sessions: sessPaid,
          amount: sessPaid * wageRate,
          by: p.by || ''
        });
      }
    });
  });

  const assistantPaidExpense = settledSessions * wageRate;
  const estimatedAccruedWages = unsettledSessions * wageRate;
  const totalRevenue = courseRevenue + walkInRevenue;
  const totalExpensesPaid = courtExpense + assistantPaidExpense;
  const netCashflow = totalRevenue - totalExpensesPaid;

  return {
    monthKey: targetMonth,
    courseRevenue,
    approvedSlipCount: monthSlips.length,
    monthSlips,
    walkInRevenue,
    walkInCount: walkInEntries.length,
    walkInEntries,
    totalRevenue,
    courtExpense,
    courtHours,
    courtActiveDays: Number(courtData.totalActiveDays || 0),
    wageRate,
    settledSessions,
    assistantPaidExpense,
    unsettledSessions,
    estimatedAccruedWages,
    payoutEntries,
    totalExpensesPaid,
    netCashflow
  };
}

function renderAcademyFinanceView() {
  const container = document.getElementById('coachFinanceViewSection');
  if (!container) return;
  if (typeof currentStaff !== 'undefined' && currentStaff && currentStaff.isAssistant) {
    container.classList.add('hidden');
    return;
  }

  const monthInput = document.getElementById('financeMonthInput');
  if (monthInput && !monthInput.value) {
    monthInput.value = getDefaultFinanceMonthKey();
  }
  const monthKey = (monthInput && monthInput.value) ? monthInput.value : getDefaultFinanceMonthKey();
  const rateInput = document.getElementById('financeAsstWageRateInput');
  const curRate = getAssistantWageRate();
  if (rateInput && document.activeElement !== rateInput) {
    rateInput.value = curRate;
  }

  const summary = computeMonthlyFinanceSummary(monthKey);
  const fmt = n => Number(n || 0).toLocaleString('th-TH');

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  };

  setText('finTotalRevenue', `${fmt(summary.totalRevenue)} บ.`);
  setText('finCourseRevenueSub', `ต่อคอร์ส ${fmt(summary.courseRevenue)} บ. (${summary.approvedSlipCount} สลิป) • รายครั้ง ${fmt(summary.walkInRevenue)} บ. (${summary.walkInCount} คน)`);
  setText('finTotalExpense', `${fmt(summary.totalExpensesPaid)} บ.`);
  setText('finExpenseSub', `ค่าสนาม ${fmt(summary.courtExpense)} บ. (${summary.courtHours} ชม.) • จ่ายผู้ช่วย ${fmt(summary.assistantPaidExpense)} บ. (${summary.settledSessions} รอบ)`);

  const netEl = document.getElementById('finNetCashflow');
  if (netEl) {
    netEl.innerText = `${summary.netCashflow >= 0 ? '+' : ''}${fmt(summary.netCashflow)} บ.`;
    netEl.className = `text-xl sm:text-2xl font-black font-mono ${summary.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-700'}`;
  }
  setText('finAccruedWageSub', `ค่าสอนผู้ช่วยค้างจ่ายสะสมปัจจุบัน: ${summary.unsettledSessions} ครั้ง (~${fmt(summary.estimatedAccruedWages)} บ.)`);

  const listEl = document.getElementById('financeBreakdownList');
  if (listEl) {
    const slipRows = summary.monthSlips.map(s => `
      <div class="flex items-center justify-between gap-2 py-2 border-b border-slate-100 text-xs">
        <div>
          <span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">รายรับคอร์ส</span>
          <strong class="ml-1.5 text-slate-900">น้อง ${typeof escapeHtml === 'function' ? escapeHtml(s.studentName) : s.studentName}</strong>
          <span class="text-slate-500 text-[11px]">(${s.dateKey || ''} · ${typeof escapeHtml === 'function' ? escapeHtml(s.refCode || s.courseType) : (s.refCode || s.courseType)})</span>
        </div>
        <span class="font-mono font-bold text-emerald-700">+${fmt(s.amount)} บ.</span>
      </div>
    `).join('');

    const walkInRows = summary.walkInEntries.map(w => `
      <div class="flex items-center justify-between gap-2 py-2 border-b border-slate-100 text-xs">
        <div>
          <span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-bold text-[10px]">Walk-in</span>
          <strong class="ml-1.5 text-slate-900">${typeof escapeHtml === 'function' ? escapeHtml(w.name) : w.name}</strong>
          <span class="text-slate-500 text-[11px]">(${w.date}${w.note ? ' · ' + (typeof escapeHtml === 'function' ? escapeHtml(w.note) : w.note) : ''})</span>
        </div>
        <span class="font-mono font-bold ${w.amount > 0 ? 'text-emerald-700' : 'text-slate-400'}">${w.amount > 0 ? '+' + fmt(w.amount) + ' บ.' : 'ไม่ระบุยอด'}</span>
      </div>
    `).join('');

    const payoutRows = summary.payoutEntries.map(p => `
      <div class="flex items-center justify-between gap-2 py-2 border-b border-slate-100 text-xs">
        <div>
          <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">จ่ายค่าผู้ช่วย</span>
          <strong class="ml-1.5 text-slate-900">${typeof escapeHtml === 'function' ? escapeHtml(p.name) : p.name}</strong>
          <span class="text-slate-500 text-[11px]">(${p.dateStr} · ${p.sessions} ครั้ง × ${fmt(summary.wageRate)} บ.)</span>
        </div>
        <span class="font-mono font-bold text-rose-700">-${fmt(p.amount)} บ.</span>
      </div>
    `).join('');

    const courtRow = `
      <div class="flex items-center justify-between gap-2 py-2 border-b border-slate-100 text-xs">
        <div>
          <span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 font-bold text-[10px]">ค่าเช่าสนาม</span>
          <strong class="ml-1.5 text-slate-900">สนามเตชะวิทย์ (${summary.courtActiveDays} วันซ้อม · ${summary.courtHours} ชม.)</strong>
        </div>
        <span class="font-mono font-bold text-rose-700">-${fmt(summary.courtExpense)} บ.</span>
      </div>
    `;

    listEl.innerHTML = (slipRows + walkInRows + payoutRows + courtRow) || '<div class="text-xs text-slate-400 py-3 text-center">ยังไม่มีรายการบัญชีในเดือนนี้</div>';
  }
}

function exportMonthlyFinanceCsv() {
  const monthInput = document.getElementById('financeMonthInput');
  const monthKey = (monthInput && monthInput.value) ? monthInput.value : getDefaultFinanceMonthKey();
  const s = computeMonthlyFinanceSummary(monthKey);

  const lines = [
    '\uFEFFเดือน,หมวดหมู่,รายละเอียด,จำนวนเงิน (บาท)',
    `${monthKey},รายรับ,สลิปต่อคอร์สที่อนุมัติ (${s.approvedSlipCount} รายการ),${s.courseRevenue}`,
    `${monthKey},รายรับ,นักเรียนรายครั้ง Walk-in (${s.walkInCount} คน),${s.walkInRevenue}`,
    `${monthKey},รายจ่าย,ค่าเช่าสนาม (${s.courtHours} ชม.),-${s.courtExpense}`,
    `${monthKey},รายจ่าย,จ่ายค่าสอนผู้ช่วยโค้ช (${s.settledSessions} ครั้ง),-${s.assistantPaidExpense}`,
    `${monthKey},สรุปสุทธิ,รายรับรวม - รายจ่ายรวม,${s.netCashflow}`
  ];

  s.monthSlips.forEach(sl => {
    lines.push(`${monthKey},รายละเอียดสลิป,"${sl.studentName} (${sl.dateKey || ''}) ${sl.refCode || ''}",${sl.amount}`);
  });
  s.walkInEntries.forEach(w => {
    lines.push(`${monthKey},รายละเอียด Walk-in,"${w.name} (${w.date}) ${w.note || ''}",${w.amount}`);
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `DBO_Finance_${monthKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof showToast === 'function') showToast(`ส่งออกสรุปบัญชี ${monthKey} เรียบร้อยแล้ว`);
}
