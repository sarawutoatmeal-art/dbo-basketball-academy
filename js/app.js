// ========================================================
// DBO Basketball Academy - Application Main Entry Point & Router
// ========================================================

// Tab Navigation Switcher (Strictly gated to Login screen when unauthenticated)
function switchTab(tabName, options = {}) {
  const authed = Boolean((typeof isCoachAuth !== 'undefined' && isCoachAuth && typeof currentStaff !== 'undefined' && currentStaff) || (typeof loggedInStudent !== 'undefined' && loggedInStudent));
  if (typeof syncAuthGateState === 'function') syncAuthGateState();

  if (!authed) {
    const canOpenGuestRegister = Boolean(tabName === 'register-new' && options && options.allowGuestRegister);
    if (!canOpenGuestRegister) {
      tabName = 'parent-portal';
    }
    sessionStorage.removeItem('dbo_active_tab');
  } else {
    tabName = resolveTabForRole(tabName);
  }

  const tabs = ['parent-portal', 'daily-attendance', 'renew-payment', 'register-new', 'calendar', 'coach-board', 'coach-roster', 'finance', 'growth'];

  if (authed) {
    sessionStorage.setItem('dbo_active_tab', tabName);
  }
  // Parents reach the coach board from the growth page, so that menu item stays lit
  const navTab = tabName === 'coach-board' && !isCoachAuth ? 'growth' : tabName;

  tabs.forEach(t => {
    const sec = document.getElementById(`tab-${t}`);
    const navBtn = document.getElementById(`nav-${t}`);
    const navMBtn = document.getElementById(`nav-m-${t}`);

    if (sec) sec.classList.toggle('hidden', t !== tabName);
    navBtn?.setAttribute?.('aria-current', t === navTab ? 'page' : 'false');
    navMBtn?.setAttribute?.('aria-current', t === navTab ? 'page' : 'false');
    if (t === navTab) {
      if (navBtn) { navBtn.classList.add('active'); navBtn.classList.remove('inactive'); }
      if (navMBtn) { navMBtn.classList.add('active'); }
    } else {
      if (navBtn) { navBtn.classList.remove('active'); navBtn.classList.add('inactive'); }
      if (navMBtn) { navMBtn.classList.remove('active'); }
    }
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (tabName === 'daily-attendance') {
    renderTrainingWeek();
    renderDailyAttendanceBoard();
  }
  if (tabName === 'calendar') {
    if (typeof renderMasterCalendarGrid === 'function') renderMasterCalendarGrid();
    if (typeof renderWeeklyScheduleView === 'function') renderWeeklyScheduleView();
  }
  if (tabName === 'finance') {
    renderPendingSlips();
    switchFinanceTab();
  }
  if (tabName === 'coach-board') {
    if (typeof initCoachBoard === 'function') initCoachBoard();
  }
  if (tabName === 'coach-roster') {
    if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
    if (typeof renderParentRegistrations === 'function') renderParentRegistrations();
  }
  lucide.createIcons();
}

// Send old or off-limits page names to the page that now does that job
function resolveTabForRole(tabName) {
  if (isCoachAuth) {
    if (tabName === 'finance' && !isHeadCoach()) {
      showToast('หน้าการเงินเปิดได้เฉพาะหัวหน้าโค้ช');
      return 'daily-attendance';
    }
    return ['coach-roster', 'calendar', 'finance', 'coach-board', 'register-new'].includes(tabName) ? tabName : 'daily-attendance';
  }
  if (tabName === 'coach-roster' || tabName === 'finance') {
    showToast('เฉพาะโค้ชและทีมงานเท่านั้นที่มีสิทธิ์เข้าใช้งานหน้านี้');
    return 'parent-portal';
  }
  return ['calendar', 'growth', 'renew-payment', 'coach-board', 'register-new'].includes(tabName) ? tabName : 'parent-portal';
}

// Dot on a menu item while something there waits for the head coach
function setNavPending(tabName, count) {
  ['nav-', 'nav-m-'].forEach(prefix => {
    document.getElementById(prefix + tabName)?.classList.toggle('has-pending', count > 0 && isHeadCoach());
  });
}

// Global View Refresh Helper
function refreshAllViews() {
  renderTrainingWeek();
  if (isCoachAuth) {
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderCoachRosterTable === 'function') renderCoachRosterTable();
    if (typeof renderPendingSlips === 'function') renderPendingSlips();
    if (typeof renderParentRegistrations === 'function') renderParentRegistrations();
    if (typeof renderTeachingRecordsList === 'function') renderTeachingRecordsList();
  }
  if (loggedInStudent) {
    if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
    if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
    if (typeof renderParentView === 'function') renderParentView();
  }
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  if (typeof renderMasterCalendarGrid === 'function') renderMasterCalendarGrid();
  if (isHeadCoach()) switchFinanceTab();
  if (typeof updateInstallButtonVisibility === 'function') updateInstallButtonVisibility();
  if (typeof applyAppLanguageUI === 'function') applyAppLanguageUI();
  lucide.createIcons();
}
window.refreshAllViews = refreshAllViews;

// In-App Manual Refresh (Syncs latest cloud state in-place without page reload)
async function handleManualInAppRefresh(e) {
  if (e) {
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
  }
  const spinner = document.getElementById('spinHeaderWrapper') || document.getElementById('iconHeaderManualRefresh');
  const btn = document.getElementById('btnHeaderManualRefresh');
  if (btn) btn.disabled = true;
  if (spinner) spinner.classList.add('animate-spin');

  try {
    if (typeof pullStateFromCloudApi === 'function') {
      await pullStateFromCloudApi();
    }
  } catch (err) {
    console.error('In-app refresh error:', err);
  } finally {
    refreshAllViews();
    if (typeof showToast === 'function') {
      showToast('อัปเดตข้อมูลล่าสุดเรียบร้อย');
    }
    setTimeout(() => {
      const activeSpinner = document.getElementById('spinHeaderWrapper') || document.getElementById('iconHeaderManualRefresh');
      if (activeSpinner) activeSpinner.classList.remove('animate-spin');
      if (btn) btn.disabled = false;
    }, 700);
  }
}

// Smooth scroll to portal action for Campaign Hero CTA
function scrollToPortalAction() {
  const target = loggedInStudent ? document.getElementById('parent-dashboard') : document.getElementById('parent-login-box');
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const input = document.getElementById('parentPhoneInput');
    if (!loggedInStudent && input) {
      setTimeout(() => input.focus(), 350);
    }
  }
}

// Service Worker Registration for PWA & System Notifications
if ('serviceWorker' in navigator) {
  const registerSW = () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then(reg => {
        console.log('DBO Service Worker active:', reg.scope);
        reg.update();
      })
      .catch(err => console.log('SW registration error:', err));
  };
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    registerSW();
  } else {
    window.addEventListener('load', registerSW);
  }
}

// Application Bootstrap
window.addEventListener('DOMContentLoaded', () => {
  // Never delete dbo_students_v14 or auto-broadcast saveState on passive page load!
  localStorage.setItem('dbo_app_version', APP_VERSION);

  // Show Test Demo Mode Banner when running in local test/demo environment
  if (typeof IS_TEST_DEMO_ENV !== 'undefined' && IS_TEST_DEMO_ENV) {
    const demoBanner = document.createElement('div');
    demoBanner.id = 'testDemoModeBanner';
    demoBanner.className = 'bg-amber-500 text-neutral-950 text-center py-1.5 px-3 text-[11px] sm:text-xs font-bold tracking-wide border-b border-amber-600 sticky top-0 z-50 flex items-center justify-center gap-2 flex-wrap';
    demoBanner.textContent = 'โหมดทดสอบ · ใช้ข้อมูลแยกจากระบบจริง';
    document.body.insertBefore(demoBanner, document.body.firstChild);
    document.getElementById('recordPushOptions')?.classList.add('hidden');
    const recordPush = document.getElementById('recordSendPushCheckbox');
    if (recordPush) recordPush.checked = false;
  }

  if (typeof ensureHistoricalDatesSeeded === 'function') ensureHistoricalDatesSeeded();
  if (typeof updateSessionDateDisplay === 'function') updateSessionDateDisplay();
  if (typeof renderParentView === 'function') renderParentView();
  if (typeof updateCoachStateUI === 'function') updateCoachStateUI();
  if (typeof updateHeaderProfileUI === 'function') updateHeaderProfileUI();
  if (typeof updateNotificationPermissionUI === 'function') updateNotificationPermissionUI();
  if (typeof renderMasterCalendar === 'function') renderMasterCalendar();
  if (typeof renderWeeklyScheduleView === 'function') renderWeeklyScheduleView();
  if (typeof renderPendingSlips === 'function') renderPendingSlips();
  if (typeof renderParentRegistrations === 'function') renderParentRegistrations();
  if (typeof renderTeachingRecordsList === 'function') renderTeachingRecordsList();
  if (typeof renderDailyAttendanceBoard === 'function') renderDailyAttendanceBoard();
  if (typeof renderMasterCalendarGrid === 'function') renderMasterCalendarGrid();
  if (typeof updateInstallButtonVisibility === 'function') updateInstallButtonVisibility();
  if (typeof applyAppLanguageUI === 'function') applyAppLanguageUI();
  syncScreenLanguage();
  lucide.createIcons();

  // Background sync for Web Push Subscription if permission already granted
  if (typeof registerWebPushSubscription === 'function' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    registerWebPushSubscription(false);
  }

  // Automated Lock Screen Notification Scheduler
  if (typeof runClassNotificationScheduler === 'function') {
    runClassNotificationScheduler();
    setInterval(runClassNotificationScheduler, 30000);
  }

  const initialAuthed = Boolean((typeof isCoachAuth !== 'undefined' && isCoachAuth && typeof currentStaff !== 'undefined' && currentStaff) || (typeof loggedInStudent !== 'undefined' && loggedInStudent));
  switchTab(initialAuthed ? (sessionStorage.getItem('dbo_active_tab') || 'parent-portal') : 'parent-portal');

  // Support direct link triggers (e.g. ?action=register-parent)
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const action = urlParams.get('action');
    if (action === 'register-parent') {
      setTimeout(() => openParentLinkModal(), 300);
    } else if (action === 'daily-attendance' && initialAuthed) {
      setTimeout(() => switchTab('daily-attendance'), 200);
    }
  } catch (e) {
    console.log('Query param check error:', e);
  }

  // Initialize Real-Time Multi-Device Engine (Standalone Database)
  if (typeof initRealtimeEngine === 'function') {
    initRealtimeEngine();
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const remainingSplashTime = reducedMotion ? 0 : Math.max(0, 1500 - performance.now());
  setTimeout(hideSplashScreen, remainingSplashTime);

  initAccessibleModals();
});

// Accessible Modal Semantics, Focus Management & Escape Key Support
function initAccessibleModals() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const modals = Array.from(document.querySelectorAll('[id$="Modal"]'));
  let lastTriggerEl = null;

  document.addEventListener('click', (e) => {
    // The records "more" menu floats over the list: a tap outside it or on one of its actions closes it
    document.querySelectorAll('.compact-record-actions details[open]').forEach(menu => {
      if (!menu.contains(e.target) || e.target.closest('button')) menu.open = false;
    });

    const btn = e.target && e.target.closest ? e.target.closest('button, a, summary, [tabindex]') : null;
    if (btn && !btn.closest('[id$="Modal"]')) {
      lastTriggerEl = btn;
    }
  }, true);

  const getFocusable = (root) => Array.from(
    root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
  ).filter(el => el.offsetParent !== null);

  modals.forEach(modal => {
    const dialog = modal.firstElementChild || modal;
    if (!dialog.getAttribute('role')) dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const heading = dialog.querySelector('h2[id], h3[id]');
    if (heading && !dialog.getAttribute('aria-labelledby') && !dialog.getAttribute('aria-label')) {
      dialog.setAttribute('aria-labelledby', heading.id);
    }
    dialog.querySelectorAll('button').forEach(btn => {
      if (!btn.textContent.trim() && !btn.getAttribute('aria-label')) {
        btn.setAttribute('aria-label', btn.getAttribute('title') || 'ปิดหน้าต่าง');
      }
    });

    const observer = new MutationObserver(() => {
      const isOpen = !modal.classList.contains('hidden');
      if (isOpen) {
        if (!modal.contains(document.activeElement)) {
          const focusables = getFocusable(dialog);
          const preferred = dialog.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea') || focusables[0];
          if (preferred && typeof preferred.focus === 'function') {
            requestAnimationFrame(() => preferred.focus({ preventScroll: true }));
          }
        }
      } else if (lastTriggerEl && document.body.contains(lastTriggerEl) && !modals.some(m => !m.classList.contains('hidden'))) {
        const restoreTarget = lastTriggerEl;
        lastTriggerEl = null;
        requestAnimationFrame(() => {
          if (restoreTarget && typeof restoreTarget.focus === 'function') {
            restoreTarget.focus({ preventScroll: true });
          }
        });
      }
    });
    observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
  });

  document.addEventListener('keydown', (e) => {
    const openModals = modals.filter(m => !m.classList.contains('hidden'));
    if (openModals.length === 0) return;
    const activeModal = openModals[openModals.length - 1];
    const dialog = activeModal.firstElementChild || activeModal;

    if (e.key === 'Escape') {
      if (activeModal.id === 'pdpaConsentModal') return;
      const closeBtn = dialog.querySelector('button[onclick*="close"], button[aria-label*="ปิด"], button[aria-label^="Close"]');
      if (closeBtn) {
        e.preventDefault();
        closeBtn.click();
      }
      return;
    }

    if (e.key === 'Tab') {
      const focusables = getFocusable(dialog);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

// Fallback safety trigger for Splash Screen dismissal (4 seconds maximum)
setTimeout(hideSplashScreen, 4000);

// Native App Splash Screen Controller
function hideSplashScreen() {
  const splash = document.getElementById('appSplashScreen');
  if (!splash || splash.classList.contains('splash-fade-out')) return;
  splash.classList.add('splash-fade-out');
  setTimeout(() => {
    if (splash.parentNode) {
      splash.parentNode.removeChild(splash);
    }
  }, 220);
}
