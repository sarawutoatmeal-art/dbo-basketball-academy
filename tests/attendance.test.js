const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function loadAttendance(overrides = {}) {
  const context = vm.createContext({ window: {}, ...overrides });
  for (const name of ['attendance', 'parent']) {
    const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'modules', name + '.js'), 'utf8');
    vm.runInContext(source, context, { filename: name + '.js' });
  }
  return context;
}

test('Attendance dates change at midnight in Bangkok', () => {
  const app = loadAttendance();
  assert.equal(app.getTodayDateKey(new Date('2026-11-24T16:59:59Z')), '2026-11-24');
  assert.equal(app.getTodayDateKey(new Date('2026-11-24T17:00:00Z')), '2026-11-25');
  assert.equal(app.isAttendanceDateKey('2026-02-30'), false);
});

test('RSVP and leave persist the selected date without deducting quota', () => {
  const broadcasts = [];
  const student = { id: 17, name: 'Demo', remaining: 5 };
  const app = loadAttendance({
    loggedInStudent: student,
    dailyAttendance: {},
    window: { dboRealtimeBC: { postMessage: payload => broadcasts.push(payload) } },
    saveState() {},
    playNotificationChime() {},
    showToast() {},
    triggerTelegramPush() {}
  });
  app.renderParentView = () => {};
  app.renderDailyAttendanceBoard = () => {};
  assert.equal(app.setTodayAttendanceFromParent('attending', '', '2026-11-26', 'คลาสปกติ'), true);
  assert.equal(app.dailyAttendance['2026-11-26'][17].slot, 'คลาสปกติ');
  assert.equal(app.setTodayAttendanceFromParent('leave', 'ทดสอบ', '2026-11-27'), true);
  assert.equal(app.dailyAttendance['2026-11-27'][17].status, 'leave');
  assert.equal(app.setTodayAttendanceFromParent('leave', '', '2026-11-31'), false);
  assert.deepEqual(broadcasts.map(event => event.dateKey), ['2026-11-26', '2026-11-27']);
  assert.equal(student.remaining, 5);
});

test('Editing or repeating a training record applies only the quota difference', () => {
  const app = loadAttendance();
  const original = { slot: 'คลาสปกติ', attendingStudents: [{ id: 17 }, { id: 17 }] };
  assert.equal(app.getRecordQuotaChanges(original, original).length, 0);
  const changed = app.getRecordQuotaChanges(original, { slot: 'คลาสวันเสาร์', attendingStudents: [{ id: 17 }] });
  assert.deepEqual(JSON.parse(JSON.stringify(changed)), [
    { studentId: '17', course: 'regular', delta: 1 },
    { studentId: '17', course: 'saturday', delta: -1 }
  ]);
});

test('Moving a record preserves unrelated attendance on the original day', () => {
  const original = { id: 'round-a', date: '2026-11-25', coach: 'Coach', attendingStudents: [{ id: 17 }] };
  const otherAttendance = { 17: { recordId: original.id, status: 'attending' }, 23: { status: 'leave', updatedBy: 'parent' } };
  const app = loadAttendance({ dailyAttendance: { [original.date]: otherAttendance }, teachingRecords: [] });
  const next = { ...original, date: '2026-11-26', leaveStudents: [], updatedAt: 1000 };
  app.updateRecordedAttendance(original, next, '17:30 น.');
  assert.equal(app.dailyAttendance[original.date][17], undefined);
  assert.equal(app.dailyAttendance[original.date][23].status, 'leave');
  assert.equal(app.dailyAttendance[next.date][17].recordId, original.id);
});
test('Parent responses match the coach slot with either label', () => {
  const regular = 'คลาสปกติ 17:30 - 19:30 น.';
  const saturday = 'คลาสวันเสาร์ Team DBO 16:00 - 17:30 น.';
  const control = { value: regular };
  const app = loadAttendance({
    document: { getElementById: () => control },
    dailyAttendance: { '2026-11-28': {
      1: { status: 'attending', updatedBy: 'parent', slot: '17:30 - 19:30 น. (คลาสปกติ)' },
      2: { status: 'attending', updatedBy: 'parent', slot: '16:00 - 17:30 น. (คลาสวันเสาร์ Coach Oat)' }
    } }
  });
  assert.deepEqual(Object.keys(app.getPendingAttendanceForSlot('2026-11-28')), ['1']);
  control.value = saturday;
  assert.deepEqual(Object.keys(app.getPendingAttendanceForSlot('2026-11-28')), ['2']);
  control.value = 'คลาสวันเสาร์ Basic Coach Oat 09:00 - 10:30 น.';
  assert.deepEqual(Object.keys(app.getPendingAttendanceForSlot('2026-11-28')), []);
});

test('Save, duplicate, edit and delete a round without changing a sibling balance', async () => {
  const attendance = { dataset: { studentId: '17', status: 'attending' } };
  const student = { id: 17, name: 'Demo', remaining: 5, saturdayRemaining: 4, siblingGroupId: 'demo-family' };
  const sibling = { id: 18, name: 'Demo sibling', remaining: 7, saturdayRemaining: 3, siblingGroupId: 'demo-family' };
  const fields = {
    editingRecordId: { value: '' },
    recordDateInput: { value: '2026-11-26' },
    recordSlotSelect: { value: 'คลาสปกติ 17:30 - 19:30 น.' },
    recordCoachSelect: { value: 'ผู้ช่วยโค้ช (Assistant)' },
    recordTopicInput: { value: 'Passing' },
    recordSendPushCheckbox: { checked: false }
  };
  let closed = false;
  let copied = '';
  fields.teachingRecordModal = { classList: { contains: () => closed, add: () => { closed = true; } } };
  const app = loadAttendance({
    isCoachAuth: true,
    loggedInStudent: null,
    students: [student, sibling],
    dailyAttendance: {},
    teachingRecords: [],
    document: { getElementById: id => fields[id], querySelectorAll: () => [attendance] },
    navigator: { clipboard: { writeText: async text => { copied = text; } } },
    showToast() {},
    saveState() {},
    confirm: () => true
  });
  const siblingSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'state', 'siblingSync.js'), 'utf8');
  vm.runInContext(siblingSource, app);
  app.renderTeachingRecordsList = app.updateSessionDateDisplay = app.renderDailyAttendanceBoard = () => {};
  await app.saveTeachingRecordFromModal();
  await app.saveTeachingRecordFromModal();
  closed = false;
  await app.saveTeachingRecordFromModal();
  const record = app.teachingRecords[0];
  assert.equal(app.teachingRecords.length, 1);
  assert.equal(student.remaining, 4);
  await app.copyTeachingRecordSummary(record.id);
  assert.match(copied, /26 พฤศจิกายน 2569/);
  assert.match(copied, /มาเรียน 1 คน · ลา 0 คน/);
  assert.match(copied, /Passing/);

  fields.editingRecordId.value = record.id;
  fields.recordDateInput.value = '2026-11-28';
  fields.recordSlotSelect.value = 'คลาสวันเสาร์ Team DBO 16:00 - 17:30 น.';
  await app.saveTeachingRecordFromModal();
  assert.equal(student.remaining, 5);
  assert.equal(student.saturdayRemaining, 3);
  assert.equal(app.dailyAttendance['2026-11-28'][17].recordId, record.id);
  app.isCoachAuth = false;
  app.deleteTeachingRecord(record.id);
  assert.equal(app.teachingRecords.length, 1);
  app.isCoachAuth = true;
  app.deleteTeachingRecord(record.id);
  assert.equal(student.saturdayRemaining, 4);
  assert.equal(sibling.saturdayRemaining, 3);
  assert.equal(sibling.remaining, 7);
});

test('Show dated assessment trends only with two comparable results', () => {
  const app = loadAttendance();
  const element = {};
  app.renderMeasurementHistory([{ val: 27 }, { val: 31, dateKey: '2026-11-25' }], 31, element);
  assert.equal(element.textContent, 'ล่าสุด 31 ซม.');
  app.renderMeasurementHistory([{ val: 27, dateKey: '2026-11-20' }, { val: 31, dateKey: '2026-11-25' }], 31, element);
  assert.match(element.textContent, /27 ซม\. → .*31 ซม\./);
});
test('A parent can switch to a linked sibling and keeps that sibling’s own balance', () => {
  const child = { id: 17, name: 'Demo one', phone: '000-000-1212', remaining: 5 };
  const sibling = { id: 18, name: 'Demo two', phone: '0000001212', remaining: 2 };
  const unrelated = { id: 19, name: 'Demo other', remaining: 3 };
  let viewed;
  const app = vm.createContext({
    students: [child, sibling, unrelated],
    loggedInStudent: child,
    localStorage: { setItem() {} },
    renderParentView() { viewed = app.loggedInStudent; },
    showToast() {}
  });
  const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'state', 'siblingSync.js'), 'utf8');
  vm.runInContext(source, app);
  app.switchSibling('19');
  assert.equal(app.loggedInStudent.id, 17);
  app.switchSibling('18');
  assert.equal(viewed.id, 18);
  assert.equal(viewed.remaining, 2);
});

test('Demo never opens an MQTT connection or calls the production sync API', async () => {
  const listeners = [];
  const window = { addEventListener: event => listeners.push(event) };
  const app = vm.createContext({
    window, IS_TEST_DEMO_ENV: true,
    fetch() { assert.fail('Demo should never fetch cloud state'); },
    mqtt: { connect() { assert.fail('Demo should never open MQTT'); } }
  });
  const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'state', 'cloudSync.js'), 'utf8');
  vm.runInContext(source, app);
  app.initRealtimeEngine();
  await app.pushStateToCloudApi({});
  app.publishToMqttBrokers('test', {});
  assert.ok(listeners.includes('storage'));
});
test('Calendar displays complete weeks for four-, five- and six-row months', () => {
  function createElement(tag) {
    return {
      tag, children: [], dataset: {}, attributes: {},
      appendChild(child) { this.children.push(child); },
      setAttribute(name, value) { this.attributes[name] = value; },
      set innerHTML(value) { this.children = []; }
    };
  }
  const grid = createElement('div');
  const app = loadAttendance({
    calendarDayOverrides: {},
    document: { createElement, querySelectorAll: () => [], getElementById: id => id === 'masterCalendarGrid' ? grid : null }
  });
  app.getTodayDateKey = () => '2026-02-01';
  const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'modules', 'schedule.js'), 'utf8');
  vm.runInContext(source, app);
  app.renderMasterCalendarGrid();
  assert.equal(grid.children.length, 28);
  assert.equal(grid.children[0].attributes['aria-current'], 'date');
  app.stepMasterCalendarMonth(1);
  assert.equal(grid.children.length, 35);
  app.stepMasterCalendarMonth(2);
  assert.equal(grid.children.length, 42);
  assert.equal(grid.children.filter(day => day.tag === 'button').length, 31);
});

test('Declining a student rename keeps the original identity and quota', () => {
  const student = { id: 12, name: 'Demo One', remaining: 6 };
  const other = { id: 18, name: 'Demo Two', remaining: 2 };
  const fields = { modalStudentId: { value: '12' }, modalStudentName: { value: '  Demo   Two ' } };
  const prompts = [];
  const app = vm.createContext({
    students: [student, other],
    document: { getElementById: id => fields[id] },
    confirm(message) { prompts.push(message); return false; }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/coach.js'), 'utf8'), app);
  app.handleSaveStudent({ preventDefault() {} });
  assert.match(prompts[0], /#12.*Demo One.*Demo Two/);
  assert.match(prompts[0], /\n/);
  assert.deepEqual(student, { id: 12, name: 'Demo One', remaining: 6 });
  assert.deepEqual(other, { id: 18, name: 'Demo Two', remaining: 2 });
});

test('Athlete age calculation never leaks undefined when birthdate is pending', () => {
  const app = vm.createContext({ localStorage: { getItem: () => 'th', setItem() {} }, Date });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/i18n.js'), 'utf8'), app);
  const pending = app.calculateAthleteAgeAndUCategory({ id: 1, name: 'ซับ' });
  assert.equal(pending.age, null);
  assert.equal(pending.ageText, '');
  assert.equal(pending.uCategory, 'รอระบุวันเกิด');

  const dated = app.calculateAthleteAgeAndUCategory({ id: 2, name: 'ไทม์', birthDate: '2015-05-10' });
  assert.equal(typeof dated.age, 'number');
  assert.match(dated.ageText, /^\d+ ปี$/);
  assert.equal(dated.ageText.includes('undefined'), false);
});

test('Monthly membership counts coach check-ins within cycle without deducting session quota', async () => {
  const monthlyStudent = {
    id: 40,
    name: 'MonthlyKid',
    courseType: 'monthly',
    startDate: '2026-11-20',
    nextRenewal: '2026-12-20',
    remaining: 0
  };
  const regularStudent = {
    id: 41,
    name: 'RegularKid',
    courseType: 'regular',
    remaining: 5
  };
  const rows = [
    { dataset: { studentId: '40', status: 'attending' } },
    { dataset: { studentId: '41', status: 'attending' } }
  ];
  const fields = {
    editingRecordId: { value: '' },
    recordDateInput: { value: '2026-11-26' },
    recordSlotSelect: { value: 'คลาสปกติ 17:30 - 19:30 น.' },
    recordCoachSelect: { value: 'โค้ชโอ๊ต (Head Coach)' },
    recordTopicInput: { value: 'Shooting' },
    recordSendPushCheckbox: { checked: false },
    teachingRecordModal: { classList: { contains: () => false, add() {} } }
  };
  const app = loadAttendance({
    window: { location: { hostname: 'localhost', search: '' } },
    isCoachAuth: true,
    loggedInStudent: null,
    students: [monthlyStudent, regularStudent],
    dailyAttendance: {
      '2026-11-21': { 40: { status: 'attending', updatedBy: 'parent' } },
      '2026-12-20': { 40: { status: 'attending', updatedBy: 'โค้ชโอ๊ต' } }
    },
    teachingRecords: [],
    document: { getElementById: id => fields[id], querySelectorAll: () => rows },
    showToast() {},
    saveState() {},
    confirm: () => true
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/config/constants.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/state/siblingSync.js'), 'utf8'), app);
  app.renderTeachingRecordsList = app.updateSessionDateDisplay = app.renderDailyAttendanceBoard = () => {};

  assert.equal(app.calculateMonthlyNextRenewal('2026-01-31'), '2026-02-28');
  assert.equal(app.calculateMonthlyNextRenewal('2026-12-15'), '2027-01-15');
  assert.equal(app.getMonthlyCycleStatus(monthlyStudent, '2026-12-19').isDue, false);
  assert.equal(app.getMonthlyCycleStatus(monthlyStudent, '2026-12-20').isDue, true);

  await app.saveTeachingRecordFromModal();
  assert.equal(monthlyStudent.remaining, 0);
  assert.equal(regularStudent.remaining, 4);

  const cycleCount = app.getMonthlyAttendanceCount(monthlyStudent, app.dailyAttendance, app.teachingRecords);
  assert.equal(cycleCount.count, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(cycleCount.dates)), ['2026-11-26']);

  app.deleteTeachingRecord(app.teachingRecords[0].id);
  assert.equal(monthlyStudent.remaining, 0);
  assert.equal(regularStudent.remaining, 5);
});

test('Coach Board landscape mode spreads 5v5 tokens across distinct coordinates', () => {
  const app = vm.createContext({
    window: {},
    localStorage: { getItem: () => null, setItem() {} },
    document: { addEventListener() {} }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/coachBoard.js'), 'utf8'), app);
  const tokens = app.getDefaultCoachBoardTokens('landscape');
  const coords = tokens.map(t => app.toDisplayCoords(t.x, t.y, 'landscape'));
  for (let i = 0; i < coords.length; i++) {
    for (let j = i + 1; j < coords.length; j++) {
      const dist = Math.hypot(coords[i].x - coords[j].x, coords[i].y - coords[j].y);
      assert.ok(dist >= 10, `Tokens ${tokens[i].id} and ${tokens[j].id} are too close (${dist.toFixed(1)}%)`);
    }
  }

  const halfTokens = app.getDefaultCoachBoardTokens('half');
  assert.equal(halfTokens.filter(t => t.kind === 'offense').length, 3);
  assert.equal(halfTokens.filter(t => t.kind === 'defense').length, 3);
  assert.equal(halfTokens.filter(t => t.kind === 'ball').length, 1);
});

test('Sibling switch stays silent and preserves current tab when requested', () => {
  const c1 = { id: 14, name: 'บอสตัน', phone: '0902672805', remaining: 4, pdpaConsentAcceptedAt: '2026-11-01T00:00:00Z' };
  const c2 = { id: 15, name: 'ฮาเด้น', phone: '0902672805', remaining: 6, pdpaConsentAcceptedAt: '2026-11-01T00:00:00Z' };
  const toasts = [];
  const tabs = [];
  const app = vm.createContext({
    window: { innerWidth: 393 },
    students: [c1, c2],
    loggedInStudent: c1,
    isCoachAuth: false,
    currentStaff: null,
    localStorage: { setItem() {}, removeItem() {} },
    sessionStorage: { setItem() {}, removeItem() {} },
    document: { getElementById: () => null, querySelector: () => null },
    lucide: { createIcons() {} },
    showToast: msg => toasts.push(msg),
    triggerTelegramPush: () => assert.fail('Login/sibling switch should not fire top banner'),
    switchTab: tab => tabs.push(tab),
    renderParentView() {}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/state/siblingSync.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/auth.js'), 'utf8'), app);

  app.switchSibling(15, true);
  assert.equal(app.loggedInStudent.id, 15);
  assert.equal(toasts.length, 0);
  assert.equal(tabs.length, 0);
});

test('Calendar day modal hides parent RSVP actions when logged in as staff/admin', () => {
  const mkClassList = () => {
    const set = new Set();
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); }
        else if (force) set.add(c);
        else set.delete(c);
      },
      contains: c => set.has(c)
    };
  };
  const els = {
    calendarDayModal: { classList: mkClassList(), firstElementChild: { scrollTop: 0 } },
    calModalTitle: { innerText: '' },
    calModalCoachPanel: { classList: mkClassList() },
    calModalParentActionBox: { classList: mkClassList() }
  };
  const app = loadAttendance({
    isCoachAuth: true,
    currentStaff: { name: 'คุณไอริส', role: 'ฝ่ายประสานงานดูแลระบบ' },
    calendarDayOverrides: {},
    document: { getElementById: id => els[id] || null, querySelectorAll: () => [] },
    lucide: { createIcons() {} }
  });
  app.getTodayDateKey = () => '2026-12-04';
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/schedule.js'), 'utf8'), app);

  app.openCalendarDayModal(5, 6, true, false, '2026-12-05', true);
  assert.equal(els.calModalCoachPanel.classList.contains('hidden'), false);
  assert.equal(els.calModalParentActionBox.classList.contains('hidden'), true);
});

test('Student form modal progressively discloses course-specific fields and strips duplicate น้อง prefix', () => {
  const mkClassList = (...initial) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); }
        else if (force) set.add(c);
        else set.delete(c);
      },
      contains: c => set.has(c)
    };
  };
  const els = {
    modalStudentCourseType: { value: 'regular', dataset: { originalCourseType: 'regular' } },
    modalStudentStartDate: { value: '2026-12-04' },
    modalCourseCycleNoticeBox: { className: '', innerHTML: '' },
    modalStartDateContainer: { classList: mkClassList() },
    modalQuotaControlBox: { classList: mkClassList() },
    modalQuotaGrid: { className: '' },
    modalRegularQuotaBox: { classList: mkClassList() },
    modalSaturdayQuotaBox: { classList: mkClassList() },
    modalStudentRemaining: { value: '10', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; } },
    modalStudentSaturdayRemaining: { value: '0' },
    modalStudentId: { value: '' },
    modalStudentName: { value: '  น้อง   เปา  ' },
    modalStudentPhone: { value: '0811112222' },
    modalStudentRemark: { value: '' },
    modalStudentRemarkOat: { value: '' },
    modalStudentRemarkOak: { value: '' },
    modalStudentVJump: { value: '' },
    modalStudentLongJump: { value: '' },
    studentFormModal: { classList: mkClassList() }
  };
  const students = [];
  const app = vm.createContext({
    students,
    currentStaff: { name: 'คุณไอริส', role: 'ฝ่ายประสานงานดูแลระบบ' },
    loggedInStudent: null,
    dailyAttendance: {},
    document: { getElementById: id => els[id] || null, querySelectorAll: () => [] },
    window: {},
    lucide: { createIcons() {} },
    calculateMonthlyNextRenewal: () => '2027-01-04',
    formatThaiDateFull: s => s,
    getTodayDateKey: () => '2026-12-04',
    saveState() {},
    showToast() {},
    confirm: () => true
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/coach.js'), 'utf8'), app);

  app.handleModalCourseTypeChange(false);
  assert.equal(els.modalStartDateContainer.classList.contains('hidden'), true);
  assert.equal(els.modalRegularQuotaBox.classList.contains('hidden'), false);
  assert.equal(els.modalSaturdayQuotaBox.classList.contains('hidden'), true);

  els.modalStudentCourseType.value = 'both';
  app.handleModalCourseTypeChange(true);
  assert.equal(els.modalStartDateContainer.classList.contains('hidden'), true);
  assert.equal(els.modalRegularQuotaBox.classList.contains('hidden'), false);
  assert.equal(els.modalSaturdayQuotaBox.classList.contains('hidden'), false);
  assert.equal(els.modalStudentSaturdayRemaining.value, 4);

  els.modalStudentCourseType.value = 'monthly';
  app.handleModalCourseTypeChange(true);
  assert.equal(els.modalStartDateContainer.classList.contains('hidden'), false);
  assert.equal(els.modalQuotaControlBox.classList.contains('hidden'), true);

  app.handleSaveStudent({ preventDefault() {} });
  assert.equal(students[0].name, 'เปา');
});

test('HTML labels and CSS active contrast / viewport containment invariants hold', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../css/style.css'), 'utf8');

  // Every <label> in index.html must either have a for="..." attribute or wrap an <input>/<select>/<textarea>
  const labelMatches = [...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)];
  const orphanLabels = labelMatches.filter(([, attrs, inner]) =>
    !/\bfor\s*=\s*["'][^"']+["']/i.test(attrs) && !/<(?:input|select|textarea)\b/i.test(inner)
  );
  assert.equal(orphanLabels.length, 0, `Found ${orphanLabels.length} unassociated <label> tag(s)`);

  // Active filter chip must not override text color back to dark purple on dark background
  assert.doesNotMatch(css, /\.roster-filters\s+\.filter-chip\[aria-pressed="true"\]\s*\{[^}]*color:\s*var\(--dbo-purple\)/);
  assert.match(css, /#app-viewport-scaler[\s\S]*?min-width:\s*0/);
  assert.match(html, /<body[^>]*data-auth-state="guest"/);
  assert.match(css, /body\[data-auth-state="guest"\][\s\S]*?#mobileBottomNav[\s\S]*?display:\s*none\s*!important/);
});

test('Strict Login-only gate locks unauthenticated navigation and clears zombie tab session on logout', () => {
  const mkClassList = (...initial) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); }
        else if (force) set.add(c);
        else set.delete(c);
      },
      contains: c => set.has(c)
    };
  };
  const local = new Map([['dbo_parent_logged_v14', JSON.stringify({ id: 15, name: 'ฮาเด้น' })]]);
  const session = new Map([
    ['dbo_tab_parent_logged', JSON.stringify({ id: 15, name: 'ฮาเด้น' })],
    ['dbo_active_tab', 'calendar']
  ]);
  const storageApi = map => ({
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  });

  const tabs = ['parent-portal', 'daily-attendance', 'renew-payment', 'register-new', 'calendar', 'coach-board', 'coach-roster'];
  const els = {
    desktopTopNav: { classList: mkClassList('hidden', 'lg:flex') },
    mobileBottomNav: { classList: mkClassList('hidden') }
  };
  tabs.forEach(t => {
    els[`tab-${t}`] = { classList: mkClassList(t === 'parent-portal' ? undefined : 'hidden') };
    els[`nav-${t}`] = { classList: mkClassList('inactive') };
    els[`nav-m-${t}`] = { classList: mkClassList() };
  });

  const body = { dataset: { authState: 'parent' } };
  const app = vm.createContext({
    APP_VERSION: 'v22.3',
    isCoachAuth: false,
    currentStaff: null,
    loggedInStudent: { id: 15, name: 'ฮาเด้น', phone: '0902672805' },
    students: [{ id: 15, name: 'ฮาเด้น', phone: '0902672805' }],
    localStorage: storageApi(local),
    sessionStorage: storageApi(session),
    navigator: {},
    window: { innerWidth: 393, scrollTo() {}, addEventListener() {} },
    document: {
      readyState: 'loading',
      body,
      getElementById: id => els[id] || null,
      querySelector: () => null,
      addEventListener() {}
    },
    lucide: { createIcons() {} },
    setTimeout() {},
    clearTimeout() {},
    renderNextTraining() {},
    renderTrainingWeek() {},
    renderDailyAttendanceBoard() {},
    renderMasterCalendar() {},
    initCoachBoard() {},
    showToast() {},
    confirm: () => true
  });

  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/auth.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8'), app);

  // While logged in, parent can open calendar and nav bars are unlocked
  app.switchTab('calendar');
  assert.equal(body.dataset.authState, 'parent');
  assert.equal(els.mobileBottomNav.classList.contains('hidden'), false);
  assert.equal(els['tab-calendar'].classList.contains('hidden'), false);

  // Logout clears BOTH localStorage and sessionStorage and returns to guest login screen
  app.appLogout();
  assert.equal(app.loggedInStudent, null);
  assert.equal(local.has('dbo_parent_logged_v14'), false);
  assert.equal(session.has('dbo_tab_parent_logged'), false);
  assert.equal(session.has('dbo_active_tab'), false);
  assert.equal(body.dataset.authState, 'guest');
  assert.equal(els.mobileBottomNav.classList.contains('hidden'), true);
  assert.equal(els.desktopTopNav.classList.contains('lg:flex'), false);
  assert.equal(els['tab-parent-portal'].classList.contains('hidden'), false);
  assert.equal(els['tab-calendar'].classList.contains('hidden'), true);

  // Unauthenticated attempts to open other tabs stay strictly locked on parent-portal (Login)
  for (const blockedTab of ['calendar', 'daily-attendance', 'renew-payment', 'coach-board', 'coach-roster', 'register-new']) {
    app.switchTab(blockedTab);
    assert.equal(els['tab-parent-portal'].classList.contains('hidden'), false, `${blockedTab} should redirect to login`);
    assert.equal(els[`tab-${blockedTab}`].classList.contains('hidden'), true, `${blockedTab} should remain hidden`);
  }

  // Explicit inline enrollment CTA on the login card is permitted without exposing nav bars
  app.switchTab('register-new', { allowGuestRegister: true });
  assert.equal(els['tab-register-new'].classList.contains('hidden'), false);
  assert.equal(els.mobileBottomNav.classList.contains('hidden'), true);
});

test('Daily Attendance Board hides other students names and leave reasons from parents while keeping full roster for staff', () => {
  const mkClassList = (...initial) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); }
        else if (force) set.add(c);
        else set.delete(c);
      },
      contains: c => set.has(c)
    };
  };
  const mkContainer = () => ({
    innerHTML: '',
    innerText: '',
    textContent: '',
    children: [],
    classList: mkClassList(),
    appendChild(child) { this.children.push(child); }
  });

  const els = {
    dailyBoardDateLabel: mkContainer(),
    dailyBoardSessionLabel: mkContainer(),
    dailyBoardTopic: mkContainer(),
    dailyBoardTopicText: mkContainer(),
    dailyBoardCoachActions: mkContainer(),
    dailyBoardParentActions: mkContainer(),
    dailyBoardFamilyActions: mkContainer(),
    dailyStatLeaveBox: mkContainer(),
    dailyStatUnconfirmedBox: mkContainer(),
    dailyRosterStaffSection: mkContainer(),
    dailyParentOwnSummaryCard: mkContainer(),
    boardAttendingList: mkContainer(),
    boardLeaveList: mkContainer(),
    boardUnconfirmedList: mkContainer(),
    boardAttendingCount: mkContainer(),
    boardLeaveCount: mkContainer(),
    boardUnconfirmedCount: mkContainer(),
    boardAttendingBadge: mkContainer(),
    boardLeaveBadge: mkContainer(),
    boardUnconfirmedBadge: mkContainer(),
    homeAttendingCount: mkContainer(),
    homeLeaveCount: mkContainer(),
    homeUnconfirmedCount: mkContainer()
  };

  const ownChild = { id: 15, name: 'ฮาเด้น', phone: '0902672805', courseType: 'regular' };
  const otherAttending = { id: 21, name: 'ต้นพุด', phone: '0899999999', courseType: 'regular' };
  const otherLeave = { id: 22, name: 'ภูมิ', phone: '0811111111', courseType: 'regular' };
  const otherUnconfirmed = { id: 23, name: 'มีน', phone: '0822222222', courseType: 'regular' };

  const app = loadAttendance({
    isCoachAuth: false,
    loggedInStudent: ownChild,
    students: [ownChild, otherAttending, otherLeave, otherUnconfirmed],
    calendarDayOverrides: {},
    dailyAttendance: {
      '2026-12-07': {
        15: { status: 'attending', time: '16:10 น.' },
        21: { status: 'attending', time: '16:15 น.' },
        22: { status: 'leave', leaveReason: 'ลาป่วยไข้หวัด', time: '15:00 น.' }
      }
    },
    document: {
      getElementById: id => els[id] || null,
      createElement: tag => ({ tag, className: '', innerHTML: '', innerText: '' })
    },
    lucide: { createIcons() {} },
    getTrainingDay: () => ({ kind: 'regular', title: 'คลาสปกติ', time: '17:30 - 19:30 น.', weekday: 1 }),
    getDayCurriculumDetails: () => ({ topic: 'Ball Handling' })
  });
  app.getTodayDateKey = () => '2026-12-07';
  app.renderAttendanceTrend = () => {};
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/state/siblingSync.js'), 'utf8'), app);

  // 1. Parent view: sees headcount (2) + ONLY own child status; zero other children's names or leave reasons
  app.renderDailyAttendanceBoard();
  assert.equal(String(els.boardAttendingCount.innerText), '2');
  assert.equal(els.dailyRosterStaffSection.classList.contains('hidden'), true);
  assert.equal(els.dailyStatLeaveBox.classList.contains('hidden'), true);
  assert.equal(els.dailyStatUnconfirmedBox.classList.contains('hidden'), true);
  assert.equal(els.dailyParentOwnSummaryCard.classList.contains('hidden'), false);
  assert.match(els.dailyParentOwnSummaryCard.innerHTML, /ฮาเด้น/);
  assert.doesNotMatch(els.dailyParentOwnSummaryCard.innerHTML, /ต้นพุด|ภูมิ|มีน|ลาป่วยไข้หวัด/);
  assert.equal(els.boardAttendingList.children.length, 0);
  assert.equal(els.boardLeaveList.children.length, 0);
  assert.equal(els.boardUnconfirmedList.children.length, 0);

  // 2. Staff/Admin view: sees full roster of attending, leave (with reason), and unconfirmed students
  app.isCoachAuth = true;
  app.loggedInStudent = null;
  app.renderDailyAttendanceBoard();
  assert.equal(els.dailyRosterStaffSection.classList.contains('hidden'), false);
  assert.equal(els.dailyParentOwnSummaryCard.classList.contains('hidden'), true);
  assert.equal(els.boardAttendingList.children.length, 2);
  assert.equal(els.boardLeaveList.children.length, 1);
  assert.match(els.boardLeaveList.children[0].innerHTML, /ภูมิ/);
  assert.match(els.boardLeaveList.children[0].innerHTML, /ลาป่วยไข้หวัด/);
  assert.equal(els.boardUnconfirmedList.children.length, 1);
  assert.match(els.boardUnconfirmedList.children[0].innerText, /มีน/);
});

test('Parent link modal uses typed student nickname without exposing student roster dropdown to guests', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.doesNotMatch(html, /id="linkStudentSelect"/);
  assert.match(html, /id="linkStudentNameInput"/);

  const mkClassList = (...initial) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      contains: c => set.has(c)
    };
  };
  const els = {
    linkParentPhone: { value: '081-555-7777' },
    linkParentName: { value: 'คุณแม่สมศรี' },
    linkRelation: { value: 'คุณแม่' },
    linkStudentNameInput: { value: '  น้อง ต้นพุด  ' },
    linkNote: { value: '' },
    parentPhoneInput: { value: '' },
    parentLinkModal: { classList: mkClassList() },
    parentApprovalSection: { classList: mkClassList('hidden') },
    parentPendingList: { innerHTML: '', children: [], appendChild(c) { this.children.push(c); } },
    parentPendingCount: { innerText: '0' }
  };

  const targetStudent = { id: 21, name: 'ต้นพุด', phone: '', remaining: 8 };
  const otherStudent = { id: 22, name: 'บอสตัน', phone: '0902672805', remaining: 5 };
  const parentRegistrations = [];

  const app = loadAttendance({
    AUTHORIZED_STAFF: {},
    isCoachAuth: false,
    currentStaff: null,
    students: [targetStudent, otherStudent],
    dailyAttendance: {},
    parentRegistrations,
    document: {
      getElementById: id => els[id] || null,
      createElement: tag => ({ tag, className: '', innerHTML: '' })
    },
    lucide: { createIcons() {} },
    saveState() {},
    showToast() {},
    playNotificationChime() {},
    triggerTelegramPush() {},
    handleParentPhoneLogin() {}
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/state/siblingSync.js'), 'utf8'), app);

  app.openParentLinkModal('0815557777');
  app.handleParentLinkSubmit({ preventDefault() {} });

  // Guest state: pending request created cleanly, and #parentPendingList stays empty when !isCoachAuth
  assert.equal(parentRegistrations.length, 1);
  assert.equal(parentRegistrations[0].status, 'pending');
  assert.equal(parentRegistrations[0].studentName, 'ต้นพุด');
  assert.equal(parentRegistrations[0].studentId, 21);
  assert.equal(els.parentPendingList.children.length, 0);

  // Staff state: Admin sees the pending request with auto-matched student #21 and approves it cleanly
  app.isCoachAuth = true;
  app.currentStaff = { title: 'คุณไอริส' };
  app.renderParentRegistrations();
  assert.equal(els.parentPendingList.children.length, 1);
  assert.match(els.parentPendingList.children[0].innerHTML, /ผูกกับบัญชีเดิม: น้อง ต้นพุด \(#21\)/);

  els[`approveTargetStudent-${parentRegistrations[0].id}`] = { value: '21' };
  app.approveParentRegistration(parentRegistrations[0].id);
  assert.equal(targetStudent.phone, '0815557777');
  assert.equal(parentRegistrations[0].status, 'approved');
});

test('Staff login requires 4-digit SHA-256 PIN verification and supports per-staff PIN change', () => {
  const mkClassList = (...initial) => {
    const set = new Set(initial);
    return {
      add: (...cls) => cls.forEach(c => set.add(c)),
      remove: (...cls) => cls.forEach(c => set.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); }
        else if (force) set.add(c);
        else set.delete(c);
      },
      contains: c => set.has(c)
    };
  };
  const els = {
    parentPhoneInput: { value: '0803745694' },
    loginFeedback: { classList: mkClassList('hidden'), innerHTML: '' },
    staffPinModal: { classList: mkClassList('hidden') },
    staffPinStaffName: { textContent: '' },
    staffPinInput: { value: '', focus() {} },
    staffPinError: { classList: mkClassList('hidden'), textContent: '' },
    changeStaffPinModal: { classList: mkClassList('hidden') },
    changePinStaffLabel: { textContent: '' },
    currentStaffPinInput: { value: '', focus() {} },
    newStaffPinInput: { value: '' },
    confirmStaffPinInput: { value: '' },
    changeStaffPinError: { classList: mkClassList('hidden'), textContent: '' },
    defaultPinWarningBanner: { classList: mkClassList('hidden') },
    desktopTopNav: { classList: mkClassList('hidden') },
    mobileBottomNav: { classList: mkClassList('hidden') }
  };

  const body = { dataset: { authState: 'guest' } };
  const staffPins = {};
  const app = vm.createContext({
    window: { innerWidth: 393, location: { hostname: 'localhost', search: '' } },
    isCoachAuth: false,
    currentStaff: null,
    loggedInStudent: null,
    students: [],
    assistantCoaches: [],
    parentRegistrations: [],
    staffPins,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { body, getElementById: id => els[id] || null, querySelector: () => null },
    lucide: { createIcons() {} },
    setTimeout() {},
    saveState() {},
    switchTab() {},
    showToast() {},
    confirm: () => true
  });

  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/config/constants.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/auth.js'), 'utf8'), app);

  // SHA-256 hash matches DEFAULT_STAFF_PIN_HASH (initial 0000) for both Arabic and Thai digits
  const expectedDefaultHash = vm.runInContext('DEFAULT_STAFF_PIN_HASH', app);
  assert.equal(app.computeStaffPinHash('0000'), expectedDefaultHash);
  assert.equal(app.computeStaffPinHash('๐๐๐๐'), expectedDefaultHash);

  // Entering Admin phone opens #staffPinModal while keeping guest auth state
  app.handleParentPhoneLogin({ preventDefault() {} });
  assert.equal(app.isCoachAuth, false);
  assert.equal(body.dataset.authState, 'guest');
  assert.equal(els.staffPinModal.classList.contains('hidden'), false);

  // Wrong PIN is rejected
  els.staffPinInput.value = '1111';
  app.handleStaffPinSubmit({ preventDefault() {} });
  assert.equal(app.isCoachAuth, false);
  assert.equal(els.staffPinError.classList.contains('hidden'), false);

  // Initial PIN 0000 succeeds, unlocks staff session, and displays the setup reminder banner
  els.staffPinInput.value = '0000';
  app.handleStaffPinSubmit({ preventDefault() {} });
  assert.equal(app.isCoachAuth, true);
  assert.equal(app.currentStaff.id, 'admin_iris');
  assert.equal(body.dataset.authState, 'staff');
  assert.equal(els.staffPinModal.classList.contains('hidden'), true);
  assert.equal(els.defaultPinWarningBanner.classList.contains('hidden'), false);

  // Admin changes PIN from 0000 -> 8899 inside dashboard, hiding the reminder banner
  app.openChangeStaffPinModal();
  els.currentStaffPinInput.value = '0000';
  els.newStaffPinInput.value = '8899';
  els.confirmStaffPinInput.value = '8899';
  app.handleChangeStaffPinSubmit({ preventDefault() {} });
  assert.equal(els.changeStaffPinModal.classList.contains('hidden'), true);
  assert.equal(els.defaultPinWarningBanner.classList.contains('hidden'), true);
  assert.ok(staffPins.admin_iris && staffPins.admin_iris.hash === app.computeStaffPinHash('8899'));

  // Logout -> re-login rejects old PIN 0000 and accepts new PIN 8899
  app.appLogout();
  assert.equal(app.isCoachAuth, false);
  app.handleParentPhoneLogin({ preventDefault() {} });
  els.staffPinInput.value = '0000';
  app.handleStaffPinSubmit({ preventDefault() {} });
  assert.equal(app.isCoachAuth, false);
  els.staffPinInput.value = '8899';
  app.handleStaffPinSubmit({ preventDefault() {} });
  assert.equal(app.isCoachAuth, true);
});

test('Server api/sync merges staffPins, Admin can reset staff PIN to 0000, and 2-child parents get inline RSVP buttons', () => {
  // 1. Verify api/sync.js mergeStates preserves and timestamp-merges staffPins (including hash: null reset)
  const syncSrc = fs.readFileSync(path.join(__dirname, '../api/sync.js'), 'utf8');
  assert.match(syncSrc, /result\.staffPins\s*=\s*mergedPins/);

  // 2. Verify Admin can reset another staff member's PIN back to 0000, while Assistant Coach is blocked
  const staffPins = { admin_aom: { hash: 'customhash123', updatedAt: 1000 } };
  const app = vm.createContext({
    window: { location: { hostname: 'localhost', search: '' } },
    isCoachAuth: true,
    currentStaff: { id: 'asst_1', name: 'ผู้ช่วย', isAssistant: true },
    staffPins,
    localStorage: { setItem() {} },
    document: { getElementById: () => null },
    saveState() {},
    showToast() {},
    confirm: () => true
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/config/constants.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/auth.js'), 'utf8'), app);

  assert.equal(app.resetStaffPinToDefault('admin_aom', 'ออม'), false);
  assert.equal(staffPins.admin_aom.hash, 'customhash123');

  app.currentStaff = { id: 'admin_iris', name: 'ไอริส', isAssistant: false };
  assert.equal(app.resetStaffPinToDefault('admin_aom', 'ออม'), true);
  assert.equal(staffPins.admin_aom.hash, null);
  assert.equal(app.getExpectedStaffPinHash({ id: 'admin_aom' }), vm.runInContext('DEFAULT_STAFF_PIN_HASH', app));

  // 3. Verify 2-child parent gets direct per-child RSVP/Leave buttons in #dailyParentOwnSummaryCard
  const mkClassList = () => {
    const set = new Set();
    return { add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)), toggle: (c, f) => (f ? set.add(c) : set.delete(c)), contains: c => set.has(c) };
  };
  const mkEl = () => ({ innerHTML: '', innerText: '', textContent: '', classList: mkClassList() });
  const els = {
    dailyBoardDateLabel: mkEl(), dailyBoardSessionLabel: mkEl(), dailyBoardTopic: mkEl(), dailyBoardTopicText: mkEl(),
    dailyBoardCoachActions: mkEl(), dailyBoardParentActions: mkEl(), dailyBoardFamilyActions: mkEl(),
    dailyStatLeaveBox: mkEl(), dailyStatUnconfirmedBox: mkEl(), dailyRosterStaffSection: mkEl(),
    dailyParentOwnSummaryCard: mkEl(), boardAttendingList: mkEl(), boardLeaveList: mkEl(), boardUnconfirmedList: mkEl(),
    boardAttendingCount: mkEl(), boardLeaveCount: mkEl(), boardUnconfirmedCount: mkEl()
  };
  const c1 = { id: 14, name: 'บอสตัน', phone: '0902672805', siblingGroupId: 'sib_bh' };
  const c2 = { id: 15, name: 'ฮาเด้น', phone: '0902672805', siblingGroupId: 'sib_bh' };
  const attApp = loadAttendance({
    isCoachAuth: false,
    loggedInStudent: c1,
    students: [c1, c2],
    calendarDayOverrides: {},
    dailyAttendance: {},
    document: { getElementById: id => els[id] || null },
    lucide: { createIcons() {} },
    getTrainingDay: () => ({ kind: 'regular', title: 'คลาสปกติ', time: '17:30 - 19:30 น.', weekday: 1 }),
    getDayCurriculumDetails: () => ({ topic: 'Shooting' })
  });
  attApp.getTodayDateKey = () => '2026-12-07';
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/state/siblingSync.js'), 'utf8'), attApp);

  attApp.renderDailyAttendanceBoard();
  assert.equal(els.dailyBoardFamilyActions.classList.contains('hidden'), true);
  assert.match(els.dailyParentOwnSummaryCard.innerHTML, /setTodayAttendanceForSibling\(14, 'attending'\)/);
  assert.match(els.dailyParentOwnSummaryCard.innerHTML, /openLeaveModalForSibling\(15\)/);
});

test('Server api/sync redacts staffPins publicly, scopes parent queries, and blocks unauthorized overwrite', async () => {
  const syncApi = require('../api/sync.js');
  const sampleState = {
    updatedAt: 1000,
    staffPins: { coach_oat: { hash: 'secret-hash-123', updatedAt: 1000 } },
    pendingSlips: [{ id: 'slip-1', amount: 3990 }],
    slipHistory: [{ id: 'hist-1', amount: 3990 }],
    assistantCoaches: [{ id: 'asst_1', name: 'A1', phone: '0900000001' }],
    students: [
      { id: 1, name: 'A', phone: '0811111111', remaining: 5 },
      { id: 2, name: 'B', phone: '0822222222', remaining: 8 }
    ],
    dailyAttendance: {
      '2026-12-10': {
        '1': { status: 'attending' },
        '2': { status: 'leave' }
      }
    },
    teachingRecords: [{ id: 'rec_1', coach: 'โค้ชโอ๊ต (Head Coach)' }]
  };

  // Unauthenticated public viewer never receives raw staffPins hashes
  const guestView = syncApi.sanitizeStateForViewer(sampleState, null, '', '');
  assert.deepEqual(guestView.staffPins, {});
  assert.deepEqual(guestView.staffPinConfiguredIds, ['coach_oat']);

  // Scoped parent token only sees their own child + attendance, never other families or slips
  const parentToken = syncApi.signSessionToken({ role: 'parent', phone: '0811111111' });
  const verifiedParent = syncApi.verifySessionToken(`Bearer ${parentToken}`);
  assert.equal(verifiedParent.role, 'parent');
  const parentView = syncApi.sanitizeStateForViewer(sampleState, verifiedParent);
  assert.deepEqual(parentView.students.map(s => s.id), [1]);
  assert.equal(parentView.dailyAttendance['2026-12-10']['2'], undefined);
  assert.equal(parentView.pendingSlips.length, 0);

  // Assistant coach token sees operational data but never financial slips or staffPins
  const asstToken = syncApi.signSessionToken({ role: 'assistant', staffId: 'asst_1', isAssistant: true });
  const asstView = syncApi.sanitizeStateForViewer(sampleState, syncApi.verifySessionToken(asstToken));
  assert.equal(asstView.pendingSlips.length, 0);
  assert.deepEqual(asstView.staffPins, {});

  // Overwrite POST without staff Bearer token must return 403
  let resStatus = 0;
  let resBody = null;
  const mockRes = {
    setHeader() {},
    status(code) { resStatus = code; return this; },
    json(body) { resBody = body; return body; },
    end() {}
  };
  await syncApi({
    method: 'POST',
    headers: {},
    body: { overwrite: true, data: sampleState }
  }, mockRes);
  assert.equal(resStatus, 403);
  assert.equal(resBody.ok, false);
});

test('Multi-select lead coaches, assistant teachingCount +1/-1, quota audit log, and finance monthly summary work cleanly', async () => {
  // 1. Verify Finance module monthly calculations
  const finApp = vm.createContext({
    localStorage: { getItem: () => null, setItem() {} },
    getTodayDateKey: () => '2026-12-15'
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/finance.js'), 'utf8'), finApp);

  assert.equal(finApp.parseWalkInAmountFromNote('ชำระแล้ว 450 บ.'), 450);
  const finSummary = finApp.computeMonthlyFinanceSummary('2026-12', {
    slipHistory: [
      { id: 's1', studentName: 'เจได', amount: 3990, monthKey: '2026-12', dateKey: '2026-12-03' },
      { id: 's2', studentName: 'เก่า', amount: 2790, monthKey: '2026-11', dateKey: '2026-11-20' }
    ],
    teachingRecords: [
      { date: '2026-12-05', walkInStudents: [{ name: 'เปา', note: '450 บ.' }, { name: 'มิกซ์', note: '500' }] }
    ],
    assistantCoaches: [
      {
        id: 'asst_1',
        name: 'ผู้ช่วย 1',
        teachingCount: 2,
        payoutHistory: [{ dateKey: '2026-12-08', mode: 'deduct10', previousCount: 10, newCount: 0 }]
      }
    ],
    getCourtMonthData: () => ({ grandTotal: 4000, totalHours: 8, totalActiveDays: 4 }),
    wageRate: 300
  });
  assert.equal(finSummary.courseRevenue, 3990);
  assert.equal(finSummary.walkInRevenue, 950);
  assert.equal(finSummary.totalRevenue, 4940);
  assert.equal(finSummary.courtExpense, 4000);
  assert.equal(finSummary.assistantPaidExpense, 3000);
  assert.equal(finSummary.unsettledSessions, 2);
  assert.equal(finSummary.netCashflow, 4940 - 7000);

  // 2. Verify Multi-select lead coaches + Assistant teachingCount +1 and quotaLogs on saveTeachingRecordFromModal
  const student = { id: 99, name: 'TestKid', courseType: 'regular', remaining: 5, quotaLogs: [] };
  const asst = { id: 'asst_1', name: 'ผู้ช่วย 1', teachingCount: 9, workLogs: [] };
  const rows = [{ dataset: { studentId: '99', status: 'attending' } }];
  const fields = {
    editingRecordId: { value: '' },
    recordDateInput: { value: '2026-12-15' },
    recordSlotSelect: { value: 'คลาสปกติ 17:30 - 19:30 น.' },
    recordCoachSelect: { value: 'โค้ชโอ๊ต (Head Coach), โค้ชโอ๊ค (Head Coach)' },
    recordTopicInput: { value: 'Shooting' },
    recordSendPushCheckbox: { checked: false },
    teachingRecordModal: { classList: { contains: () => false, add() {} } }
  };
  const toasts = [];
  const app = loadAttendance({
    window: { location: { hostname: 'localhost', search: '' } },
    isCoachAuth: true,
    currentStaff: { id: 'coach_oat', name: 'โค้ชโอ๊ต', role: 'Head Coach', isAssistant: false },
    loggedInStudent: null,
    students: [student],
    assistantCoaches: [asst],
    dailyAttendance: {},
    teachingRecords: [],
    document: { getElementById: id => fields[id] || null, querySelectorAll: () => rows },
    showToast: msg => toasts.push(msg),
    saveState() {},
    confirm: () => true
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/config/constants.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/state/siblingSync.js'), 'utf8'), app);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules/coach.js'), 'utf8'), app);
  app.renderTeachingRecordsList = app.updateSessionDateDisplay = app.renderDailyAttendanceBoard = app.renderCoachRosterTable = () => {};

  vm.runInContext("modalSelectedAssistants = [{ id: 'asst_1', name: 'ผู้ช่วย 1' }]", app);
  await app.saveTeachingRecordFromModal();

  assert.deepEqual(JSON.parse(JSON.stringify(app.teachingRecords[0].coaches)), [
    'โค้ชโอ๊ต (Head Coach)',
    'โค้ชโอ๊ค (Head Coach)'
  ]);
  assert.equal(asst.teachingCount, 10);
  assert.ok(toasts.some(t => t.includes('ครบ 10 ครั้ง')));
  assert.equal(student.remaining, 4);
  assert.equal(student.quotaLogs.length, 1);
  assert.equal(student.quotaLogs[0].delta, -1);

  // 3. Verify negative Saturday & dual-course quota badges render exact negative numbers
  assert.match(app.buildCoachRosterQuotaBadge({ courseType: 'saturday', saturdayRemaining: -1 }), /เกินสิทธิ์ \(-1 เสาร์\)/);
  assert.match(app.buildCoachRosterQuotaBadge({ courseType: 'saturday', saturdayRemaining: 0 }), /หมดสิทธิ์ \(0\/4 เสาร์\)/);
  const bothNegHtml = app.buildCoachRosterQuotaBadge({ courseType: 'both', remaining: -2, saturdayRemaining: -1 });
  assert.match(bothNegHtml, /ปกติ: เกิน \(-2\)/);
  assert.match(bothNegHtml, /เสาร์: เกิน \(-1\)/);
});
