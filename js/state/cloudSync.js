// ========================================================
// DBO Basketball Academy - Realtime Cloud Sync & State Sync
// ========================================================

window.dboClientId = 'dbo_client_' + Math.random().toString(36).substring(2, 9);
try {
  window.dboSessionToken = (typeof localStorage !== 'undefined' ? localStorage.getItem('dbo_session_token_v1') : '') || '';
  window.dboPendingCloudSync = typeof localStorage !== 'undefined' && localStorage.getItem('dbo_pending_cloud_sync_v1') === '1';
} catch (e) {
  window.dboSessionToken = '';
  window.dboPendingCloudSync = false;
}

function getCloudSyncHeaders(extraHeaders = {}) {
  const headers = { ...extraHeaders };
  let token = window.dboSessionToken || '';
  if (!token && typeof localStorage !== 'undefined') {
    try { token = localStorage.getItem('dbo_session_token_v1') || ''; } catch (e) {}
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function setCloudSyncPending(isPending, pendingDesc = '') {
  window.dboPendingCloudSync = Boolean(isPending);
  try {
    if (isPending) {
      localStorage.setItem('dbo_pending_cloud_sync_v1', '1');
      if (pendingDesc) localStorage.setItem('dbo_pending_cloud_desc_v1', pendingDesc);
    } else {
      localStorage.removeItem('dbo_pending_cloud_sync_v1');
      localStorage.removeItem('dbo_pending_cloud_desc_v1');
    }
  } catch (e) {}
  updateRealtimeIndicator(typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
}

function buildFullStateSnapshot() {
  return {
    updatedAt: Date.now(),
    lastSubmittedAt,
    lastSubmittedBy,
    deletedStudentIds,
    processedSlipIds,
    students,
    pendingSlips,
    slipHistory: (typeof slipHistory !== 'undefined' && Array.isArray(slipHistory)) ? slipHistory : [],
    parentRegistrations,
    dailyAttendance,
    teachingRecords,
    assistantCoaches,
    weeklySchedule,
    calendarDayOverrides,
    staffPins: (typeof staffPins !== 'undefined' && staffPins) ? staffPins : {}
  };
}

async function pushStateToCloudApi(snapshot) {
  if (typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) {
    // Test Demo Environment: strictly isolated from production Cloud API
    return true;
  }
  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: getCloudSyncHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ data: snapshot })
    });
    if (res.ok) {
      setCloudSyncPending(false);
      return true;
    }
    setCloudSyncPending(true, 'ซิงค์คลาวด์ไม่สำเร็จ (รอส่งซ้ำ)');
  } catch (e) {
    setCloudSyncPending(true, 'ออฟไลน์ — รอเน็ตซิงค์คลาวด์');
  }
  return false;
}

async function retryPendingCloudSync(manual = false) {
  if (typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) return false;
  if (!window.dboPendingCloudSync && !manual) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    updateRealtimeIndicator(false);
    if (manual && typeof showToast === 'function') showToast('ยังไม่พบสัญญาณอินเทอร์เน็ต ข้อมูลยังคงปลอดภัยในเครื่อง');
    return false;
  }
  const ok = await pushStateToCloudApi(buildFullStateSnapshot());
  if (ok && manual && typeof showToast === 'function') {
    showToast('ซิงค์ข้อมูลขึ้นคลาวด์เรียบร้อยแล้ว');
  }
  return ok;
}

function publishToMqttBrokers(topic, payloadObj, options = { qos: 1, retain: false }) {
  if (IS_TEST_DEMO_ENV) return;
  const msg = JSON.stringify(payloadObj);
  const clients = [window.realtimeMqttClient, window.backupMqttClient].filter(Boolean);
  clients.forEach(client => {
    try {
      if (client.connected) {
        client.publish(topic, msg, options);
      }
    } catch (e) {}
  });
}

function saveState(broadcastRemote = true, actionDesc = '', isExplicitSubmit = false) {
  if (typeof isCoachAuth !== 'undefined' && isCoachAuth) {
    window.hasLocalCoachActionInSession = true;
  }
  localStorage.setItem('dbo_students_v14', JSON.stringify(students));
  localStorage.setItem('dbo_pending_slips_v14', JSON.stringify(pendingSlips));
  if (typeof slipHistory !== 'undefined' && Array.isArray(slipHistory)) {
    localStorage.setItem('dbo_slip_history_v1', JSON.stringify(slipHistory));
  }
  localStorage.setItem('dbo_parent_registrations_v14', JSON.stringify(parentRegistrations));
  localStorage.setItem('dbo_daily_attendance_v14', JSON.stringify(dailyAttendance));
  localStorage.setItem('dbo_teaching_records_v19', JSON.stringify(teachingRecords));
  localStorage.setItem('dbo_assistant_coaches_v14', JSON.stringify(assistantCoaches));
  localStorage.setItem('dbo_weekly_schedule_v16', JSON.stringify(weeklySchedule));
  localStorage.setItem('dbo_calendar_overrides_v1', JSON.stringify(calendarDayOverrides));
  if (typeof staffPins !== 'undefined' && staffPins) {
    localStorage.setItem('dbo_staff_pins_v2', JSON.stringify(staffPins));
  }
  localStorage.setItem('dbo_deleted_students_v16', JSON.stringify(deletedStudentIds));
  localStorage.setItem('dbo_processed_slips_v16', JSON.stringify(processedSlipIds));
  localStorage.setItem('dbo_last_submitted_at_v16', String(lastSubmittedAt));
  localStorage.setItem('dbo_last_submitted_by_v16', lastSubmittedBy);
  if (currentStaff) localStorage.setItem('dbo_current_staff', JSON.stringify(currentStaff));

  const snapshot = buildFullStateSnapshot();

  // 1. Cross-tab instant local broadcast
  if (window.dboRealtimeBC) {
    try {
      window.dboRealtimeBC.postMessage({
        type: 'STATE_CHANGED',
        actionDesc: actionDesc || 'มีการบันทึกข้อมูลล่าสุด',
        data: snapshot
      });
    } catch (e) { console.log('BC post error:', e); }
  }

  if (broadcastRemote) {
    // 2. Vercel Serverless Cloud Sync API
    pushStateToCloudApi(snapshot);

    // 3. Multi-device Retained Cloud MQTT Broadcast
    const clientId = window.dboClientId || 'dbo_peer';
    const payload = {
      senderId: clientId,
      type: 'REALTIME_STATE_UPDATE',
      isExplicitSubmit: !!isExplicitSubmit,
      actionDesc: actionDesc || 'มีการอัปเดตข้อมูล',
      timestamp: Date.now(),
      data: snapshot
    };
    publishToMqttBrokers(CLOUD_STATE_TOPIC, payload, { qos: 1, retain: true });
    publishToMqttBrokers(REALTIME_SYNC_TOPIC, payload, { qos: 1, retain: true });
    if (actionDesc) {
      publishToMqttBrokers(CLOUD_EVENT_TOPIC, {
        senderId: clientId,
        type: 'LIVE_NOTICE',
        actionDesc,
        timestamp: Date.now()
      }, { qos: 1, retain: false });
    }
  }
}

function markPendingCoachChange(desc = '') {
  // Direct save mode: All coach changes are saved and synced instantly, no submit bar needed.
}

function updateSubmitBarUI(lastChangeDesc = '') {
  // Direct save mode: No floating sticky bar or bottom submit panel.
}

async function submitAndBroadcastAttendanceSession() {
  const nowTs = Date.now();
  const staffName = currentStaff ? currentStaff.name : 'โค้ชโอ๊ต';
  const sessionDateKey = activeAttendanceDate || getTodayDateKey();
  const records = dailyAttendance[sessionDateKey] || {};
  const attendingCount = Object.values(records).filter(r => r && r.status === 'attending').length;
  const leaveCount = Object.values(records).filter(r => r && r.status === 'leave').length;

  Object.values(records).forEach(r => {
    if (r && !r.updatedAt) r.updatedAt = nowTs;
  });
  students.forEach(s => {
    if (s && !s._updatedAt) s._updatedAt = nowTs - 500;
  });

  lastSubmittedAt = nowTs;
  lastSubmittedBy = staffName;
  pendingSessionChanges = 0;

  const btnBottom = document.getElementById('btnBottomSubmitSession');
  if (btnBottom) {
    btnBottom.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i><span>กำลังส่งข้อมูลไปยังทุกเครื่อง...</span>';
  }

  const summaryMsg = `${staffName} ยืนยัน Submit เช็คชื่อ (${sessionDateKey}): มาเรียน ${attendingCount} คน, ลา ${leaveCount} คน`;
  saveState(true, summaryMsg, true);
  if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
  updateSubmitBarUI();

  setTimeout(() => {
    if (btnBottom) {
      btnBottom.innerHTML = '<i data-lucide="check-circle" class="w-4 h-4"></i><span>ยืนยัน Submit ข้อมูลสำเร็จ (อัปเดตทุกเครื่องแล้ว)</span>';
      lucide.createIcons();
      setTimeout(() => {
        if (btnBottom) {
          btnBottom.innerHTML = '<i data-lucide="check-circle" class="w-4 h-4"></i><span>ยืนยัน Submit ข้อมูล (อัปเดตทุกเครื่อง)</span>';
          lucide.createIcons();
        }
      }, 3000);
    }
  }, 250);

  showToast(`ยืนยัน Submit ข้อมูลสำเร็จ — ซิงค์อัปเดตทุกเครื่องเรียบร้อย (มาเรียน ${attendingCount} คน, ลา ${leaveCount} คน)`);
  triggerTelegramPush(`ยืนยันการเช็คชื่อรอบ ${sessionDateKey} สำเร็จ: มาเรียน ${attendingCount} คน • ลา ${leaveCount} คน • อัปเดตโควต้าทุกเครื่องเรียบร้อย`, 'DBO Attendance Submitted');
  playNotificationChime();
  lucide.createIcons();
}

function broadcastCoachClassStatus(dateKey, status, reason = '', time = '') {
  const staffName = (typeof currentStaff !== 'undefined' && currentStaff) ? currentStaff.name : 'ทีมโค้ช';
  const payload = {
    senderId: window.dboClientId || 'dbo_peer',
    type: 'COACH_CLASS_STATUS_EVENT',
    dateKey,
    status,
    reason,
    time,
    coachName: staffName,
    updatedAt: Date.now()
  };

  if (window.dboRealtimeBC) {
    try {
      window.dboRealtimeBC.postMessage(payload);
    } catch (e) { console.log('BC post error:', e); }
  }

  if (window.realtimeMqttClient && window.realtimeMqttClient.connected) {
    try {
      window.realtimeMqttClient.publish(REALTIME_SYNC_TOPIC, JSON.stringify(payload), { qos: 1 });
    } catch (e) { console.log('MQTT broadcast class status error:', e); }
  }
}

function updateLiveDateBanner() {
  if (typeof renderParentView === 'function') renderParentView();
}

function applyIncomingState(incomingData, actionDesc = '') {
  if (!incomingData) return;
  let hasChanges = false;

  // 1. Merge deletedStudentIds & processedSlipIds
  if (incomingData.deletedStudentIds && typeof incomingData.deletedStudentIds === 'object') {
    Object.keys(incomingData.deletedStudentIds).forEach(k => {
      const ts = incomingData.deletedStudentIds[k];
      if (!deletedStudentIds[k] || ts > deletedStudentIds[k]) {
        deletedStudentIds[k] = ts;
        hasChanges = true;
      }
    });
    localStorage.setItem('dbo_deleted_students_v16', JSON.stringify(deletedStudentIds));
  }

  if (incomingData.processedSlipIds && typeof incomingData.processedSlipIds === 'object') {
    Object.keys(incomingData.processedSlipIds).forEach(k => {
      const ts = incomingData.processedSlipIds[k];
      if (!processedSlipIds[k] || ts > processedSlipIds[k]) {
        processedSlipIds[k] = ts;
        hasChanges = true;
      }
    });
    localStorage.setItem('dbo_processed_slips_v16', JSON.stringify(processedSlipIds));
  }

  // 2. Smart Record-by-Record Merge for Students
  if (incomingData.students && Array.isArray(incomingData.students)) {
    // Munich (#58) and Champ (#59) are active registered students - never treat as deleted!
    delete deletedStudentIds['58'];
    delete deletedStudentIds['59'];
    if (incomingData.deletedStudentIds) {
      delete incomingData.deletedStudentIds['58'];
      delete incomingData.deletedStudentIds['59'];
    }

    const studentMap = new Map();
    students.forEach(s => {
      if (s && s.id !== undefined && !deletedStudentIds[String(s.id)]) {
        studentMap.set(Number(s.id), s);
      }
    });

    incomingData.students.forEach(inc => {
      if (!inc || inc.id === undefined) return;
      if (!inc.isRealSportsMetrics) {
        inc.remarkOat = '';
        inc.remarkOak = '';
        inc.vJump = null;
        inc.vJumpHistory = [];
        inc.longJump = null;
        inc.longJumpHistory = [];
      }
      // Normalize student name to bare nickname without 'น้อง' prefix
      if (inc.name) {
        inc.name = inc.name.replace(/^น้อง\s*/, '').trim();
      }
      const sid = Number(inc.id);
      if (deletedStudentIds[String(sid)]) return;

      const existing = studentMap.get(sid);
      if (existing) {
        // Heal corrupted name or question marks from incoming clean name
        if (inc.name && (!existing.name || existing.name.includes('?'))) {
          existing.name = inc.name;
          hasChanges = true;
        }
        if (inc.fullName && (!existing.fullName || existing.fullName.includes('?'))) {
          existing.fullName = inc.fullName;
          hasChanges = true;
        }
        if (existing.name) {
          existing.name = existing.name.replace(/^น้อง\s*/, '').trim();
        }
      }
      if (!existing) {
        studentMap.set(sid, inc);
        hasChanges = true;
      } else {
        let existingActionTs = existing._lastCoachActionAt || 0;
        let incActionTs = inc._lastCoachActionAt || 0;
        let existingTs = existing._updatedAt || 0;
        let incTs = inc._updatedAt || 0;
        const now = Date.now();
        if (existingTs > now + 5000) existingTs = now - 10000;
        if (incTs > now + 5000) incTs = now - 10000;

        // If local student has coach action and incoming does NOT or has older action:
        // KEEP LOCAL REMAINING QUOTA SAFE!
        if (existingActionTs > 0 && incActionTs < existingActionTs) {
          if (inc.phone && !existing.phone) {
            existing.phone = inc.phone;
            hasChanges = true;
          }
          if (inc.name && (!existing.name || existing.name.includes('?'))) {
            existing.name = inc.name;
            hasChanges = true;
          }
          if (inc.fullName && (!existing.fullName || existing.fullName.includes('?'))) {
            existing.fullName = inc.fullName;
            hasChanges = true;
          }
        } else if (incActionTs > existingActionTs || (existingActionTs === 0 && incTs > existingTs)) {
          studentMap.set(sid, {
            ...existing,
            ...inc,
            phone: inc.phone || existing.phone || ''
          });
          hasChanges = true;
        } else {
          // If incTs <= existingTs, NEVER overwrite remaining or student details!
          // Local changes are strictly authoritative.
          if (inc.phone && !existing.phone) {
            existing.phone = inc.phone;
            hasChanges = true;
          }
        }
      }
    });

    const mergedList = Array.from(studentMap.values())
      .filter(s => !deletedStudentIds[String(s.id)])
      .sort((a, b) => Number(a.id) - Number(b.id));

    if (JSON.stringify(mergedList) !== JSON.stringify(students)) {
      students = mergedList;
      localStorage.setItem('dbo_students_v14', JSON.stringify(students));
      hasChanges = true;
    }
  }

  // 3. Merge Daily Attendance
  if (incomingData.dailyAttendance && typeof incomingData.dailyAttendance === 'object') {
    Object.keys(incomingData.dailyAttendance).forEach(dateKey => {
      if (!dailyAttendance[dateKey]) dailyAttendance[dateKey] = {};
      const incDay = incomingData.dailyAttendance[dateKey] || {};
      Object.keys(incDay).forEach(stId => {
        const incRec = incDay[stId];
        const curRec = dailyAttendance[dateKey][stId];
        if (!curRec) {
          if (incRec && incRec.status !== 'unchecked') {
            dailyAttendance[dateKey][stId] = incRec;
            hasChanges = true;
          }
        } else {
          const curTs = curRec.updatedAt || 0;
          const incTs = (incRec && incRec.updatedAt) || 0;
          if (incTs > curTs) {
            if (incRec.status === 'unchecked') {
              delete dailyAttendance[dateKey][stId];
            } else {
              dailyAttendance[dateKey][stId] = incRec;
            }
            hasChanges = true;
          } else if (curTs === 0 && incTs === 0 && JSON.stringify(curRec) !== JSON.stringify(incRec)) {
            dailyAttendance[dateKey][stId] = incRec;
            hasChanges = true;
          }
        }
      });
    });
    localStorage.setItem('dbo_daily_attendance_v14', JSON.stringify(dailyAttendance));
  }

  // 4. Merge Parent Registrations
  if (incomingData.parentRegistrations && Array.isArray(incomingData.parentRegistrations)) {
    const regMap = new Map();
    parentRegistrations.forEach(r => { if (r && r.id) regMap.set(r.id, r); });
    incomingData.parentRegistrations.forEach(inc => {
      if (!inc || !inc.id) return;
      const cur = regMap.get(inc.id);
      if (!cur || (inc.updatedAt || 0) >= (cur.updatedAt || 0)) {
        regMap.set(inc.id, inc);
        hasChanges = true;
      }
    });
    parentRegistrations = Array.from(regMap.values());
    localStorage.setItem('dbo_parent_registrations_v14', JSON.stringify(parentRegistrations));
  }

  // 5. Merge Pending Slips
  if (incomingData.pendingSlips && Array.isArray(incomingData.pendingSlips)) {
    const slipMap = new Map();
    pendingSlips.forEach(s => {
      if (s && s.id && !processedSlipIds[String(s.id)]) slipMap.set(s.id, s);
    });
    incomingData.pendingSlips.forEach(inc => {
      if (!inc || !inc.id || processedSlipIds[String(inc.id)]) return;
      if (!slipMap.has(inc.id)) {
        slipMap.set(inc.id, inc);
        hasChanges = true;
      }
    });
    pendingSlips = Array.from(slipMap.values());
    localStorage.setItem('dbo_pending_slips_v14', JSON.stringify(pendingSlips));
  }

  // 6. Merge Assistant Coaches
  if (incomingData.assistantCoaches && Array.isArray(incomingData.assistantCoaches)) {
    const asstMap = new Map();
    assistantCoaches.forEach(a => { if (a && a.id) asstMap.set(a.id, a); });
    incomingData.assistantCoaches.forEach(inc => {
      if (!inc || !inc.id) return;
      const cur = asstMap.get(inc.id);
      const incCountSet = typeof inc.teachingCount === 'number' && (!cur || typeof cur.teachingCount !== 'number') && (inc.updatedAt || 0) >= (cur?.updatedAt || 0);
      if (!cur || (inc.updatedAt || 0) > (cur.updatedAt || 0) || ((inc.workLogs || []).length > (cur.workLogs || []).length) || incCountSet) {
        asstMap.set(inc.id, inc);
        hasChanges = true;
      }
    });
    assistantCoaches = Array.from(asstMap.values());
    localStorage.setItem('dbo_assistant_coaches_v14', JSON.stringify(assistantCoaches));
  }

  // 7. Merge Weekly Schedule (with question mark protection)
  if (incomingData.weeklySchedule && typeof incomingData.weeklySchedule === 'object') {
    const isCorrupted = JSON.stringify(incomingData.weeklySchedule).includes('???');
    if (!isCorrupted && JSON.stringify(incomingData.weeklySchedule) !== JSON.stringify(weeklySchedule)) {
      weeklySchedule = incomingData.weeklySchedule;
      localStorage.setItem('dbo_weekly_schedule_v16', JSON.stringify(weeklySchedule));
      if (typeof renderWeeklyScheduleView === 'function') renderWeeklyScheduleView();
      if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
      hasChanges = true;
    }
  }

  // 8. Merge Teaching Records
  if (incomingData.teachingRecords && Array.isArray(incomingData.teachingRecords)) {
    const recMap = new Map();
    teachingRecords.forEach(r => { if (r && r.id) recMap.set(r.id, r); });
    incomingData.teachingRecords.forEach(inc => {
      if (!inc || !inc.id) return;
      if (inc.slot && inc.slot.includes('17:00 - 18:30')) {
        inc.slot = 'คลาสปกติ 17:30 - 19:30 น.';
      }
      const cur = recMap.get(inc.id);
      if (!cur || (inc.updatedAt || 0) >= (cur.updatedAt || 0)) {
        recMap.set(inc.id, inc);
        hasChanges = true;
      }
    });
    teachingRecords = Array.from(recMap.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    localStorage.setItem('dbo_teaching_records_v19', JSON.stringify(teachingRecords));
  }

  // 9. Merge Calendar Day Overrides (Class Canceled / Special Status)
  if (incomingData.calendarDayOverrides && typeof incomingData.calendarDayOverrides === 'object') {
    Object.keys(incomingData.calendarDayOverrides).forEach(dKey => {
      const incOv = incomingData.calendarDayOverrides[dKey];
      const curOv = calendarDayOverrides[dKey];
      if (!curOv || (incOv && (incOv.updatedAt || 0) >= (curOv.updatedAt || 0))) {
        calendarDayOverrides[dKey] = incOv;
        hasChanges = true;
      }
    });
    localStorage.setItem('dbo_calendar_overrides_v1', JSON.stringify(calendarDayOverrides));
    if (typeof renderMasterCalendarGrid === 'function') renderMasterCalendarGrid();
    if (typeof updateLiveDateBanner === 'function') updateLiveDateBanner();
  }

  // 10.5 Merge Approved Slip History for Accounting
  if (incomingData.slipHistory && Array.isArray(incomingData.slipHistory) && typeof slipHistory !== 'undefined') {
    const histMap = new Map();
    slipHistory.forEach(s => { if (s && s.id) histMap.set(s.id, s); });
    let histChanged = false;
    incomingData.slipHistory.forEach(inc => {
      if (!inc || !inc.id) return;
      const cur = histMap.get(inc.id);
      if (!cur || (inc.approvedAt || inc.updatedAt || 0) >= (cur.approvedAt || cur.updatedAt || 0)) {
        if (JSON.stringify(cur) !== JSON.stringify(inc)) {
          histMap.set(inc.id, inc);
          histChanged = true;
        }
      }
    });
    if (histChanged) {
      slipHistory = Array.from(histMap.values())
        .sort((a, b) => (b.approvedAt || b.updatedAt || 0) - (a.approvedAt || a.updatedAt || 0))
        .slice(0, 300);
      localStorage.setItem('dbo_slip_history_v1', JSON.stringify(slipHistory));
      hasChanges = true;
    }
  }

  // 10. Merge Staff PIN Hashes (Timestamp-ordered per staff ID, supports reset hash: null, no plaintext PINs)
  if (incomingData.staffPins && typeof incomingData.staffPins === 'object' && typeof staffPins !== 'undefined') {
    let pinsChanged = false;
    Object.keys(incomingData.staffPins).forEach(sKey => {
      const incPin = incomingData.staffPins[sKey];
      const curPin = staffPins[sKey];
      const validHash = incPin && (typeof incPin.hash === 'string' || incPin.hash === null);
      if (validHash && (!curPin || (incPin.updatedAt || 0) > (curPin.updatedAt || 0))) {
        staffPins[sKey] = { hash: incPin.hash, updatedAt: incPin.updatedAt || 0 };
        pinsChanged = true;
      }
    });
    if (pinsChanged) {
      localStorage.setItem('dbo_staff_pins_v2', JSON.stringify(staffPins));
      if (typeof updateDefaultPinBannerUI === 'function') updateDefaultPinBannerUI();
      hasChanges = true;
    }
  }

  if (hasChanges) {
    const activeStudent = (!isCoachAuth && loggedInStudent && localStorage.getItem('dbo_parent_logged_v14')) ? loggedInStudent : null;

    if (activeStudent) {
      const prevRem = activeStudent.remaining;
      const prevSatRem = activeStudent.saturdayRemaining;
      const fresh = students.find(s => s.id === activeStudent.id);
      if (fresh) {
        loggedInStudent = fresh;
        localStorage.setItem('dbo_parent_logged_v14', JSON.stringify(loggedInStudent));
        sessionStorage.setItem('dbo_tab_parent_logged', JSON.stringify(loggedInStudent));

        // Check if attendance check-in happened or quota was deducted
        const todayKey = (typeof getTodayDateKey === 'function') ? getTodayDateKey() : new Date().toISOString().split('T')[0];
        const todayRec = dailyAttendance[todayKey] && dailyAttendance[todayKey][fresh.id];
        const isAttending = (todayRec && todayRec.status === 'attending');
        const quotaReduced = (prevRem !== undefined && fresh.remaining < prevRem) || (prevSatRem !== undefined && fresh.saturdayRemaining < prevSatRem);

        const alertDedupeKey = `dbo_checkin_notified_${fresh.id}_${todayKey}_${todayRec ? (todayRec.updatedAt || 'att') : (fresh._updatedAt || 'up')}`;
        if ((isAttending || quotaReduced) && !sessionStorage.getItem(alertDedupeKey)) {
          sessionStorage.setItem(alertDedupeKey, 'true');
          const coachName = (todayRec && todayRec.coach) || (incomingData && incomingData.lastSubmittedBy) || 'โค้ช';
          const timeStr = (todayRec && todayRec.time) || new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
          const curRem = (fresh.courseType === 'saturday' ? fresh.saturdayRemaining : fresh.remaining);
          if (typeof notifyAttendanceCheckIn === 'function') {
            notifyAttendanceCheckIn(fresh.name, coachName, timeStr, curRem);
          }
        }

        if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
        if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
        if (typeof renderParentView === 'function') renderParentView();
      }
    }

    if (typeof refreshAllViews === 'function') {
      refreshAllViews();
    } else {
      if (typeof renderParentView === 'function') renderParentView();
      if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
      if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
      if (typeof renderParentRegistrations === 'function') renderParentRegistrations();
      if (typeof renderPendingSlips === 'function') renderPendingSlips();
      if (typeof renderTeachingRecordsList === 'function') renderTeachingRecordsList();
      if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    }

    if (actionDesc) {
      showToast(`อัปเดตข้อมูลล่าสุด: ${actionDesc}`);
      playNotificationChime();
    }
  }
}

async function pullStateFromCloudApi() {
  if (typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) {
    updateRealtimeIndicator(true);
    return;
  }
  try {
    const scopeParams = (!isCoachAuth && loggedInStudent && loggedInStudent.phone)
      ? `&scope=parent&phone=${encodeURIComponent(String(loggedInStudent.phone).replace(/[^\d]/g, ''))}`
      : '';
    const res = await fetch('/api/sync?t=' + Date.now() + scopeParams, {
      method: 'GET',
      headers: getCloudSyncHeaders({ 'Accept': 'application/json' }),
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok) {
        const cloudState = json.data || json.state;
        if (cloudState && cloudState.students && cloudState.students.length > 0) {
          applyIncomingState(cloudState, '');
          updateRealtimeIndicator(true);
        }
        if (window.dboPendingCloudSync) {
          retryPendingCloudSync(false);
        }
      }
    }
  } catch (e) {
    updateRealtimeIndicator(false);
  }
}

function handleIncomingMqttMessage(topic, message) {
  if (topic === CLOUD_STATE_TOPIC || topic === REALTIME_SYNC_TOPIC || topic === CLOUD_EVENT_TOPIC || topic === 'dbo_academy/push_subs') {
    try {
      const payload = JSON.parse(message.toString());
      if (!payload) return;
      const isSelf = (payload.senderId === window.dboClientId);

      // Handle push subscription broadcasts from other devices
      if (payload.type === 'PUSH_SUBSCRIPTION_UPDATE' && payload.subscription) {
        const newSub = payload.subscription;
        if (newSub && newSub.endpoint) {
          try {
            const raw = localStorage.getItem('dbo_known_push_subs');
            const known = raw ? JSON.parse(raw) : [];
            const idx = known.findIndex(k => k && k.endpoint === newSub.endpoint);
            if (idx >= 0) known[idx] = newSub; else known.push(newSub);
            localStorage.setItem('dbo_known_push_subs', JSON.stringify(known));
          } catch (e) {}
        }
        return;
      }

      // 0. Handle Multi-Device Remote Force Logout
      if (payload.type === 'FORCE_LOGOUT_ALL_DEVICES') {
        if (loggedInStudent && !isCoachAuth) {
          const myPhone = (loggedInStudent.phone || '').replace(/\D/g, '');
          const ids = Array.isArray(payload.studentIds) ? payload.studentIds.map(Number) : [];
          if ((payload.phone && myPhone === payload.phone) || ids.includes(Number(loggedInStudent.id))) {
            loggedInStudent = null;
            localStorage.removeItem('dbo_parent_logged_v14');
            localStorage.removeItem('dbo_active_sibling_id');
            sessionStorage.removeItem('dbo_tab_parent_logged');
            sessionStorage.removeItem('dbo_active_tab');
            if (typeof syncAuthGateState === 'function') syncAuthGateState();
            if (typeof updateCoachStateUI === 'function') updateCoachStateUI();
            if (typeof updateHeaderProfileUI === 'function') updateHeaderProfileUI();
            if (typeof renderParentView === 'function') renderParentView();
            if (typeof switchTab === 'function') switchTab('parent-portal');
            if (typeof showToast === 'function') showToast('บัญชีของคุณถูกสั่งออกจากระบบทุกเครื่อง (Logged out from all devices)');
          }
        }
        return;
      }

      // 1. Parent Attendance Update -> Notify Coach Devices
      if (payload.type === 'PARENT_ATTENDANCE_EVENT') {
        const stName = payload.studentName || 'นักเรียน';
        const isAttending = (payload.status === 'attending');
        const nowT = payload.time || 'เมื่อสักครู่';
        const reason = payload.leaveReason ? ` (${payload.leaveReason})` : '';

        const title = isAttending 
          ? 'แจ้งเตือนโค้ช: มีนักเรียนแจ้งเข้าเรียน'
          : 'แจ้งเตือนโค้ช: มีนักเรียนแจ้งลาหยุด';
        const bodyText = isAttending
          ? `ผู้ปกครองน้อง ${stName} แจ้งเข้าเรียนวันที่ ${payload.dateKey || getTodayDateKey()} (${nowT})`
          : `ผู้ปกครองน้อง ${stName} แจ้งลาวันที่ ${payload.dateKey || getTodayDateKey()}${reason} (${nowT})`;

        // Notify if user is coach or staff
        if (isCoachAuth || currentStaff) {
          if (typeof playNotificationChime === 'function') playNotificationChime();
          if (typeof sendSystemNotification === 'function') {
            sendSystemNotification(title, {
              body: bodyText,
              tag: `coach-parent-att-${payload.studentId}-${Date.now()}`,
              icon: 'assets/images/app-icon-192.png'
            });
          }
          if (typeof triggerTelegramPush === 'function') {
            triggerTelegramPush(bodyText, title);
          }
          if (typeof showToast === 'function') {
            showToast(bodyText);
          }
          if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
          if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
          if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
        }
      }

      // 2. Coach Check-In Record -> Notify Parent Devices
      else if (payload.type === 'COACH_CHECKIN_EVENT') {
        const activeStudent = (!isCoachAuth && loggedInStudent && localStorage.getItem('dbo_parent_logged_v14')) ? loggedInStudent : null;

        if (activeStudent) {
          const siblingIds = (typeof getSiblingStudentIds === 'function') 
            ? getSiblingStudentIds(activeStudent.id) 
            : [activeStudent.id];

          const attMatch = (payload.attendingStudents || []).find(a => 
            a.id === activeStudent.id || siblingIds.includes(a.id) || a.name === activeStudent.name
          );
          const leaveMatch = (payload.leaveStudents || []).find(l => 
            l.id === activeStudent.id || siblingIds.includes(l.id) || l.name === activeStudent.name
          );

          if (attMatch) {
            const curRem = (attMatch.remaining !== undefined) ? attMatch.remaining : (activeStudent.remaining || 0);
            if (typeof notifyAttendanceCheckIn === 'function') {
              notifyAttendanceCheckIn(attMatch.name, payload.coachName || 'โค้ชโอ๊ต', payload.timeStr || '17:00 น.', curRem);
            }
          } else if (leaveMatch) {
            if (typeof sendSystemLockscreenNotification === 'function') {
              sendSystemLockscreenNotification({
                title: 'บันทึกการลาเรียบร้อย',
                subtitle: 'from DBO Academy',
                body: `น้อง ${leaveMatch.name} • บันทึกการลาโดย ${payload.coachName || 'โค้ช'} ไม่ตัดโควต้า`,
                tag: 'leave-' + leaveMatch.name
              });
            }
            if (typeof triggerTelegramPush === 'function') {
              triggerTelegramPush(`น้อง ${leaveMatch.name} บันทึกการลาโดย ${payload.coachName || 'ทีมโค้ช'} ในรอบ ${payload.dateKey}`, 'บันทึกการลาสำเร็จ');
            }
          }
        }
      }

      // 2.5 Coach Class Status Override (Canceled / Normal Class) -> Notify Parent Devices
      else if (payload.type === 'COACH_CLASS_STATUS_EVENT') {
        if (!calendarDayOverrides) calendarDayOverrides = {};
        calendarDayOverrides[payload.dateKey] = {
          status: payload.status,
          reason: payload.reason || '',
          time: payload.time || '',
          updatedBy: payload.coachName || 'โค้ช',
          updatedAt: payload.updatedAt || Date.now()
        };
        localStorage.setItem('dbo_calendar_overrides_v1', JSON.stringify(calendarDayOverrides));

        const isCanceled = (payload.status === 'canceled');
        const reasonText = payload.reason ? ` (${payload.reason})` : '';
        const sName = loggedInStudent ? `น้อง ${loggedInStudent.name}` : 'นักเรียน';

        if (isCanceled) {
          const title = 'แจ้งเตือนงดคลาส DBO Academy';
          const bodyText = `แจ้งผู้ปกครอง${sName}: วันที่ ${payload.dateKey} ทางอคาเดมี่ของดการฝึกซ้อม${reasonText} ขออภัยในความไม่สะดวกครับ`;
          if (typeof playNotificationChime === 'function') playNotificationChime();
          if (typeof sendSystemNotification === 'function') {
            sendSystemNotification(title, {
              body: bodyText,
              tag: `class-cancel-${payload.dateKey}-${Date.now()}`,
              icon: 'assets/images/app-icon-192.png'
            });
          }
          if (typeof triggerTelegramPush === 'function') triggerTelegramPush(bodyText, title);
          if (typeof showToast === 'function') showToast(bodyText);
        } else {
          const title = 'แจ้งเตือนคลาสเรียน DBO Academy';
          const bodyText = `แจ้งผู้ปกครอง${sName}: ยืนยันมีคลาสตามปกติวันที่ ${payload.dateKey} ณ โรงยิมเตชะวิทย์`;
          if (typeof sendSystemNotification === 'function') {
            sendSystemNotification(title, {
              body: bodyText,
              tag: `class-normal-${payload.dateKey}-${Date.now()}`,
              icon: 'assets/images/app-icon-192.png'
            });
          }
          if (typeof triggerTelegramPush === 'function') triggerTelegramPush(bodyText, title);
          if (typeof showToast === 'function') showToast(bodyText);
        }

        if (typeof renderMasterCalendarGrid === 'function') renderMasterCalendarGrid();
        if (typeof updateLiveDateBanner === 'function') updateLiveDateBanner();
        if (typeof renderParentView === 'function') renderParentView();
      }

      // 3. Regular State Sync
      else if ((payload.type === 'REALTIME_STATE_UPDATE' || topic === CLOUD_STATE_TOPIC) && payload.data) {
        applyIncomingState(payload.data, isSelf ? '' : (payload.actionDesc || ''));
      } else if (payload.type === 'REQUEST_SYNC' && !isSelf) {
        // Only respond to REQUEST_SYNC if this tab is an authenticated coach session that made explicit edits.
        // Never let passive/stale tabs broadcast their cached state on REQUEST_SYNC.
        if (isCoachAuth && window.hasLocalCoachActionInSession) {
          publishToMqttBrokers(REALTIME_SYNC_TOPIC, {
            senderId: window.dboClientId,
            type: 'REALTIME_STATE_UPDATE',
            data: buildFullStateSnapshot()
          });
        }
      }
    } catch (err) {
      console.log('Realtime message handle error:', err);
    }
  }
}

function initRealtimeEngine() {
  // 1. Cross-tab Local BroadcastChannel
  try {
    if ('BroadcastChannel' in window) {
      window.dboRealtimeBC = new BroadcastChannel(IS_TEST_DEMO_ENV ? 'dbo_demo_bus' : 'dbo_academy_bus');
      window.dboRealtimeBC.onmessage = (event) => {
        if (event.data && event.data.type === 'STATE_CHANGED' && event.data.data) {
          applyIncomingState(event.data.data, event.data.actionDesc);
        } else if (event.data && (event.data.type === 'FORCE_LOGOUT_ALL_DEVICES' || event.data.type === 'COACH_CLASS_STATUS_EVENT' || event.data.type === 'COACH_CHECKIN_EVENT' || event.data.type === 'PARENT_ATTENDANCE_EVENT')) {
          handleIncomingMqttMessage(REALTIME_SYNC_TOPIC, JSON.stringify(event.data));
        }
      };
    }
  } catch (e) {
    console.log('BroadcastChannel init error:', e);
  }

  // Storage event listener fallback (including cross-tab login/logout synchronization)
  window.addEventListener('storage', (e) => {
    if (e.key === 'dbo_students_v14' || e.key === 'dbo_daily_attendance_v14' || e.key === 'dbo_parent_registrations_v14') {
      reloadStateFromStorage();
    } else if (e.key === 'dbo_parent_logged_v14' || e.key === 'dbo_is_coach_v14' || e.key === 'dbo_current_staff') {
      try {
        isCoachAuth = localStorage.getItem('dbo_is_coach_v14') === 'true';
        currentStaff = isCoachAuth ? (JSON.parse(localStorage.getItem('dbo_current_staff')) || null) : null;
        const pRaw = localStorage.getItem('dbo_parent_logged_v14');
        if (!pRaw) {
          loggedInStudent = null;
          sessionStorage.removeItem('dbo_tab_parent_logged');
          sessionStorage.removeItem('dbo_active_tab');
        } else if (!isCoachAuth) {
          loggedInStudent = JSON.parse(pRaw);
        }
        if (typeof updateCoachStateUI === 'function') updateCoachStateUI();
        if (typeof updateHeaderProfileUI === 'function') updateHeaderProfileUI();
        if (!isCoachAuth && !loggedInStudent && typeof switchTab === 'function') {
          switchTab('parent-portal');
        }
      } catch (err) {}
    }
  });

  if (IS_TEST_DEMO_ENV) return;

  // Retry queued cloud pushes automatically when internet connectivity returns
  window.addEventListener('online', () => {
    updateRealtimeIndicator(true);
    retryPendingCloudSync(false);
  });
  window.addEventListener('offline', () => {
    updateRealtimeIndicator(false);
  });

  // 2. Pull from Vercel Cloud API
  pullStateFromCloudApi();
  setInterval(pullStateFromCloudApi, 8000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      pullStateFromCloudApi();
    }
  });

  // 3. Multi-device Cloud WebSocket Realtime via Dual Redundant MQTT Brokers
  try {
    if (typeof mqtt !== 'undefined') {
      const brokerUrl = 'wss://broker.emqx.io:8084/mqtt';
      window.realtimeMqttClient = mqtt.connect(brokerUrl, {
        clientId: window.dboClientId + '_emqx',
        keepalive: 45,
        clean: true,
        reconnectPeriod: 3000
      });

      window.realtimeMqttClient.on('connect', () => {
        console.log('DBO Real-Time Cloud Engine Connected:', window.dboClientId);
        updateRealtimeIndicator(true);
        window.realtimeMqttClient.subscribe([CLOUD_STATE_TOPIC, REALTIME_SYNC_TOPIC, CLOUD_EVENT_TOPIC, 'dbo_academy/push_subs'], { qos: 1 });

        setTimeout(() => {
          if (window.realtimeMqttClient && window.realtimeMqttClient.connected) {
            window.realtimeMqttClient.publish(REALTIME_SYNC_TOPIC, JSON.stringify({
              senderId: window.dboClientId,
              type: 'REQUEST_SYNC'
            }), { qos: 1 });
          }
        }, 600);
      });

      window.realtimeMqttClient.on('message', handleIncomingMqttMessage);
      window.realtimeMqttClient.on('error', () => {
        if (!window.backupMqttClient || !window.backupMqttClient.connected) {
          updateRealtimeIndicator(false);
        }
      });
      window.realtimeMqttClient.on('offline', () => {
        if (!window.backupMqttClient || !window.backupMqttClient.connected) {
          updateRealtimeIndicator(false);
        }
      });
      window.realtimeMqttClient.on('reconnect', () => {
        updateRealtimeIndicator(true);
      });

      // Secondary Redundant Broker: HiveMQ WSS
      const backupUrl = 'wss://broker.hivemq.com:8884/mqtt';
      window.backupMqttClient = mqtt.connect(backupUrl, {
        clientId: window.dboClientId + '_hive',
        keepalive: 45,
        clean: true,
        reconnectPeriod: 4000
      });

      window.backupMqttClient.on('connect', () => {
        updateRealtimeIndicator(true);
        window.backupMqttClient.subscribe([CLOUD_STATE_TOPIC, REALTIME_SYNC_TOPIC, CLOUD_EVENT_TOPIC, 'dbo_academy/push_subs'], { qos: 1 });
      });
      window.backupMqttClient.on('message', handleIncomingMqttMessage);
      window.backupMqttClient.on('error', () => {});
    }
  } catch (err) {
    console.log('MQTT Engine init error:', err);
  }
}

function updateRealtimeIndicator(isOnline) {
  const ind = document.getElementById('realtimeLiveIndicator');
  if (typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) {
    if (ind) {
      ind.className = 'inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-300 font-semibold';
      ind.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> <span>TEST DEMO (ข้อมูลแยกจากระบบจริง)</span>';
    }
    return;
  }
  if (!ind) return;
  if (window.dboPendingCloudSync) {
    ind.className = 'inline-flex items-center gap-1.5 text-xs text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-300 font-semibold cursor-pointer';
    ind.innerHTML = '<button type="button" onclick="retryPendingCloudSync(true)" class="inline-flex items-center gap-1.5 cursor-pointer"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span> <span>รอเน็ตซิงค์คลาวด์ (กดเพื่อซิงค์)</span></button>';
    return;
  }
  if (isOnline) {
    ind.className = 'inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200';
    ind.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> <span>ออนไลน์ เรียลไทม์</span>';
  } else {
    ind.className = 'inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200';
    ind.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> <span>ออฟไลน์ (บันทึกในเครื่องแล้ว)</span>';
  }
}
