// ========================================================
// DBO Basketball Academy - Notification Engine
// (Audio Chime, Lockscreen Banners, Native Web Push VAPID Engine, Class Timers)
// ========================================================

const DBO_VAPID_PUBLIC_KEY = 'BMWzRqf8Egbp6_qBttNc-KkXVst2VHSOUWIOYuvooCQtgquDSXDvka5oiImnUVT2oSpmr3bD5hLc-Mqx6k4-Kmo';

let telegramToastTimer = null;
let lockScreenDismissTimer = null;
window.__dboPushSub = null;
let isRegisteringPush = false;

// Convert VAPID base64 string to Uint8Array for PushManager
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Get all locally cached push subscriptions for pass-through redundancy
function getStoredPushSubscriptions() {
  const list = [];
  try {
    const raw = localStorage.getItem('dbo_known_push_subs');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list.push(...parsed);
    }
  } catch (e) {}

  if (window.__dboPushSub) {
    const mySubJSON = window.__dboPushSub.toJSON ? window.__dboPushSub.toJSON() : JSON.parse(JSON.stringify(window.__dboPushSub));
    if (mySubJSON && mySubJSON.endpoint) {
      const childId = (loggedInStudent && loggedInStudent.id != null) ? loggedInStudent.id : null;
      const childName = (loggedInStudent && loggedInStudent.name) ? loggedInStudent.name : '';
      const phone = (loggedInStudent && loggedInStudent.phone) ? loggedInStudent.phone : '';
      const isCoach = (isCoachAuth && currentStaff);
      list.push({
        ...mySubJSON,
        studentId: childId,
        studentName: childName,
        phone: phone,
        role: isCoach ? 'coach' : 'parent',
        updatedAt: Date.now()
      });
    }
  }

  // De-duplicate by endpoint
  const map = new Map();
  list.forEach(item => {
    if (item && item.endpoint && item.keys) map.set(item.endpoint, item);
  });
  return Array.from(map.values());
}

// Register or refresh Web Push Subscription on Server
async function registerWebPushSubscription(forceResubscribe = false) {
  if (IS_TEST_DEMO_ENV) return null;
  if (isRegisteringPush) return window.__dboPushSub;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    console.log('Web Push not supported in this browser environment');
    return null;
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return null;
  }

  isRegisteringPush = true;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();

    if (!sub || forceResubscribe) {
      if (sub && forceResubscribe) {
        try { await sub.unsubscribe(); } catch (e) {}
      }
      const appServerKey = urlBase64ToUint8Array(DBO_VAPID_PUBLIC_KEY);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey
      });
      console.log('New Web Push subscription created:', sub.endpoint);
    }

    window.__dboPushSub = sub;

    // Link subscription to current student / coach on backend
    const subJSON = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
    const childId = (loggedInStudent && loggedInStudent.id != null) ? loggedInStudent.id : null;
    const childName = (loggedInStudent && loggedInStudent.name) ? loggedInStudent.name : '';
    const phone = (loggedInStudent && loggedInStudent.phone) ? loggedInStudent.phone : '';
    const isCoach = (isCoachAuth && currentStaff);

    const mySubRecord = {
      endpoint: sub.endpoint,
      keys: subJSON.keys,
      studentId: childId,
      studentName: childName,
      phone: phone,
      role: isCoach ? 'coach' : 'parent',
      updatedAt: Date.now()
    };

    // Cache locally in localStorage
    try {
      localStorage.setItem('dbo_my_push_sub', JSON.stringify(mySubRecord));
      const known = getStoredPushSubscriptions();
      const idx = known.findIndex(k => k.endpoint === sub.endpoint);
      if (idx >= 0) known[idx] = mySubRecord; else known.push(mySubRecord);
      localStorage.setItem('dbo_known_push_subs', JSON.stringify(known));
    } catch (e) {}

    // Broadcast subscription via MQTT so coach and peer devices learn it immediately
    if (typeof publishToMqttBrokers === 'function') {
      try {
        publishToMqttBrokers('dbo_academy/push_subs', {
          type: 'PUSH_SUBSCRIPTION_UPDATE',
          subscription: mySubRecord
        }, { qos: 1, retain: true });
      } catch (e) {}
    }

    await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'subscribe',
        subscription: subJSON,
        studentId: childId,
        studentName: childName,
        phone: phone,
        role: isCoach ? 'coach' : 'parent',
        sendWelcome: false
      })
    });

    console.log('Web Push subscription registered on server for:', childName || (isCoach ? 'Coach' : 'Guest'));
    return sub;
  } catch (err) {
    console.warn('registerWebPushSubscription note:', err);
    return null;
  } finally {
    isRegisteringPush = false;
  }
}

// Send Real Cloud Push via Serverless Engine (Works Outside the App / When Phone is Locked)
async function sendCloudWebPush(options = {}) {
  if (IS_TEST_DEMO_ENV) return false;
  try {
    const payload = {
      action: 'send',
      title: options.title || 'DBO Basketball Academy',
      body: options.body || '',
      icon: options.icon || 'assets/images/app-icon-192.png',
      badge: options.badge || 'assets/images/favicon.png',
      tag: options.tag || ('dbo-alert-' + Date.now()),
      targetStudentId: options.targetStudentId != null ? options.targetStudentId : null,
      targetStudentName: options.targetStudentName || '',
      targetRole: options.targetRole || null,
      targetEndpoint: options.targetEndpoint || null,
      delayMs: options.delayMs || 0,
      clientSubscriptions: getStoredPushSubscriptions(),
      includeCoach: options.includeCoach !== false
    };

    const res = await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await res.json();
    return result;
  } catch (err) {
    console.warn('sendCloudWebPush error:', err);
    return null;
  }
}

// Lock-Screen Real Push Test (5-Second Countdown for User to Lock Phone)
async function testLockScreenPushNotification(delaySec = 5) {
  playNotificationChime();

  if (!('Notification' in window)) {
    showToast('เบราว์เซอร์นี้ไม่รองรับระบบ Notification');
    return;
  }

  if (Notification.permission !== 'granted') {
    const granted = await requestNotificationPermission();
    if (!granted) return;
  }

  let sub = window.__dboPushSub;
  if (!sub) {
    showToast('กำลังเชื่อมต่อระบบ Web Push...');
    sub = await registerWebPushSubscription(false);
  }

  const endpoint = sub ? sub.endpoint : null;
  const childName = (loggedInStudent && loggedInStudent.name) ? loggedInStudent.name : 'นักเรียน';

  showToast(`กำลังส่ง Push Notification ใน ${delaySec} วินาที! กรุณากดปุ่มล็อกหน้าจอทันทีเพื่อทดสอบ`);

  // Fire cloud push with delayMs so server triggers it while phone is locked
  sendCloudWebPush({
    targetEndpoint: endpoint,
    delayMs: delaySec * 1000,
    title: 'DBO Basketball Academy (แจ้งเตือนตอนปิดจอ)',
    body: `ทดสอบสำเร็จ! น้อง ${childName} ได้รับแจ้งเตือนนอกแอปแบบเรียลไทม์ พร้อมเสียงเตือนและระบบสั่น`,
    tag: 'test-lockscreen-' + Date.now()
  });
}

// Crisp Audio Chime using Web Audio API (Zero external MP3 dependencies)
function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;
    
    // Tone 1: High bell chime (A5 - 880Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);
    gain1.gain.setValueAtTime(0.25, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.35);

    // Tone 2: Crisp harmonic chime (E6 - 1318.5Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1318.5, now + 0.08);
    gain2.gain.setValueAtTime(0.3, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.5);

    // Mobile Vibration Haptic Feedback (only after user interaction to prevent Chrome intervention warning)
    if ('vibrate' in navigator && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
      try {
        navigator.vibrate([120, 60, 120]);
      } catch (e) {}
    }
  } catch (err) {
    console.warn('Audio chime skipped:', err);
  }
}

// Update Notification UI Status Badge
function updateNotificationPermissionUI() {
  const isEn = typeof currentAppLang !== 'undefined' && currentAppLang === 'en';
  const btn = document.getElementById('btnEnableNotifications');
  const coachBtn = document.getElementById('staffNotificationBtn');
  const coachTxt = document.getElementById('staffNotificationText');

  const permission = 'Notification' in window ? Notification.permission : 'unsupported';
  if (btn) {
    const labels = {
      granted: isEn ? 'Alerts enabled' : 'เปิดแจ้งเตือนแล้ว',
      denied: isEn ? 'Alerts blocked' : 'การแจ้งเตือนถูกปิดกั้น',
      default: isEn ? 'Enable alerts' : 'เปิดแจ้งเตือน',
      unsupported: isEn ? 'Alerts unavailable' : 'อุปกรณ์นี้ไม่รองรับการแจ้งเตือน'
    };
    btn.dataset.notificationState = permission;
    btn.title = labels[permission];
    btn.setAttribute('aria-label', labels[permission]);
    btn.disabled = permission === 'granted' || permission === 'unsupported';
  }

  if (permission === 'unsupported') {
    if (btn) {
      btn.innerHTML = '<i data-lucide="bell-off" aria-hidden="true"></i>';
      btn.onclick = null;
      lucide.createIcons();
    }
    return;
  }

  if (Notification.permission === 'granted') {
    // Quietly ensure device subscription is active and synced to cloud
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      registerWebPushSubscription(false);
    }

    if (btn) {
      btn.innerHTML = `<i data-lucide="bell-ring" class="w-3.5 h-3.5 text-emerald-300"></i><span id="pushStatusBadge" class="hidden md:inline truncate">${isEn ? 'Alerts Active' : 'เปิดแจ้งเตือน'}</span>`;
      btn.className = 'dbo-header-btn h-7 px-2 sm:px-2.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 text-[11px] font-bold flex items-center justify-center gap-1 cursor-default';
      btn.onclick = null;
    }
    if (coachBtn) {
      coachBtn.className = 'hit-44 h-9 px-3 rounded-lg text-xs font-medium bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 inline-flex items-center gap-1.5 cursor-default';
      coachBtn.innerHTML = '<i data-lucide="bell-ring" class="w-3.5 h-3.5 text-emerald-400 flex-shrink-0"></i><span id="staffNotificationText">เปิดรับแจ้งเตือนแล้ว</span>';
      coachBtn.onclick = null;
    }
  } else if (Notification.permission === 'denied') {
    if (btn) {
      btn.innerHTML = `<i data-lucide="bell-off" class="w-3.5 h-3.5 text-rose-200"></i><span id="pushStatusBadge" class="hidden md:inline truncate">${isEn ? 'Blocked' : 'ตั้งค่าแจ้งเตือน'}</span>`;
      btn.className = 'dbo-header-btn h-7 px-2 sm:px-2.5 rounded-full bg-rose-500/25 text-rose-100 border border-rose-400/40 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer';
      btn.onclick = () => {
        showToast('กรุณาเปิดสิทธิ์การแจ้งเตือนในการตั้งค่าเบราว์เซอร์ของคุณ');
      };
    }
    if (coachBtn) {
      coachBtn.className = 'hit-44 h-9 px-3 rounded-lg text-xs font-medium bg-rose-500/20 text-rose-200 border border-rose-400/30 inline-flex items-center gap-1.5 cursor-pointer';
      coachBtn.innerHTML = '<i data-lucide="bell-off" class="w-3.5 h-3.5 text-rose-400 flex-shrink-0"></i><span id="staffNotificationText">การแจ้งเตือนถูกปิดกั้น</span>';
      coachBtn.onclick = () => showToast('กรุณาเปิดสิทธิ์การแจ้งเตือนในการตั้งค่าเบราว์เซอร์ของคุณ');
    }
  } else {
    if (btn) {
      btn.innerHTML = `<i data-lucide="bell" class="w-3.5 h-3.5 text-[#241044]"></i><span id="pushStatusBadge" class="hidden md:inline truncate">${isEn ? 'Enable Alerts' : 'เปิดแจ้งเตือน'}</span>`;
      btn.className = 'dbo-header-btn h-7 px-2 sm:px-2.5 rounded-full bg-[#DEB95B] hover:bg-[#CAA044] text-[#241044] text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer';
      btn.onclick = requestNotificationPermission;
    }
    if (coachBtn) {
      coachBtn.className = 'hit-44 h-9 px-3 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/20 inline-flex items-center gap-1.5 transition-colors cursor-pointer';
      coachBtn.innerHTML = '<i data-lucide="bell" class="w-3.5 h-3.5 text-dbo-gold flex-shrink-0"></i><span id="staffNotificationText">แจ้งเตือนเมื่อ ผปค. แจ้งมา/ลา</span>';
      coachBtn.onclick = requestNotificationPermission;
    }
  }
  lucide.createIcons();
}

// Request Notification Permission
async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    testRealPushNotification('checkin');
    showToast('เปิดระบบแจ้งเตือนแบบ In-App เรียบร้อย');
    return true;
  }
  try {
    const permission = await Notification.requestPermission();
    updateNotificationPermissionUI();
    if (permission === 'granted') {
      playNotificationChime();
      showToast('เปิดการแจ้งเตือนบนอุปกรณ์เรียบร้อยแล้ว');

      // Subscribe device to Web Push immediately
      await registerWebPushSubscription(true);

      const childName = (loggedInStudent && loggedInStudent.name) ? loggedInStudent.name : '';
      const isCoach = (isCoachAuth && currentStaff);
      const welcomeTitle = 'DBO Basketball Academy';
      let welcomeBody = '';

      if (isCoach) {
        welcomeBody = 'เปิดรับการแจ้งเตือนโค้ชเรียบร้อยแล้ว: ระบบจะเด้งข้อความแจ้งเตือนทันทีเมื่อมีผู้ปกครองแจ้งเข้าเรียนหรือขอลาหยุด';
      } else if (childName) {
        welcomeBody = `เปิดการแจ้งเตือนเรียบร้อยแล้ว: ระบบจะแจ้งเตือนเมื่อโค้ชเช็คชื่อน้อง ${childName} และแจ้งเตือนคลาสเรียนแบบเรียลไทม์`;
      } else {
        welcomeBody = 'เปิดการแจ้งเตือนเรียบร้อยแล้ว: ระบบจะส่งข้อความแจ้งเตือนเมื่อโค้ชเช็คชื่อและแจ้งเตือนคลาสเรียนแบบเรียลไทม์';
      }

      sendSystemNotification(welcomeTitle, {
        body: welcomeBody,
        subtitle: 'from DBO Academy',
        icon: 'assets/images/app-icon-192.png',
        tag: 'dbo-welcome-' + Date.now()
      });
      triggerTelegramPush(welcomeBody, 'เปิดการแจ้งเตือนสำเร็จ');
      return true;
    } else {
      showToast('คุณยังไม่ได้เปิดการแจ้งเตือน สามารถเปิดได้ที่การตั้งค่าเว็บ');
      return false;
    }
  } catch (e) {
    console.error(e);
    testRealPushNotification('checkin');
    return false;
  }
}

// Send System Notification (Browser & PWA Level)
function sendSystemNotification(title, options = {}) {
  playNotificationChime();

  const defaultOptions = {
    icon: 'assets/images/app-icon-192.png',
    badge: 'assets/images/app-icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'dbo-alert-' + Date.now(),
    renotify: true,
    ...options
  };

  // Always show Lockscreen Simulation Banner so all mobile/desktop devices display it visually
  showLockScreenBannerSim(title, options.subtitle || 'from DBO Academy', options.body || '');

  if (!('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    let handledBySW = false;

    // 1. Post to active Service Worker controller
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({
          type: 'SHOW_NOTIFICATION',
          title: title,
          options: defaultOptions
        });
        handledBySW = true;
      } catch (e) {
        console.log('SW postMessage error:', e);
      }
    }

    // 2. Direct Service Worker Registration showNotification (Primary on Android Chrome & PWA)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(reg => {
        if (reg && typeof reg.showNotification === 'function') {
          reg.showNotification(title, defaultOptions).catch(() => {});
          handledBySW = true;
        } else if (!handledBySW) {
          try { new Notification(title, defaultOptions); } catch (e) {}
        }
      }).catch(() => {
        if (!handledBySW) {
          try { new Notification(title, defaultOptions); } catch (e) {}
        }
      });
    } else if (!handledBySW) {
      try {
        new Notification(title, defaultOptions);
      } catch (e) {
        console.log('Notification constructor error:', e);
      }
    }
  }
}

function showLockScreenBannerSim(title, subtitle, body) {
  const titleEl = document.getElementById('lockScreenTitle');
  const subEl = document.getElementById('lockScreenSubtitle');
  const bodyEl = document.getElementById('lockScreenBody');
  const banner = document.getElementById('lockScreenNotificationBanner');

  if (titleEl) titleEl.innerText = title || 'Class starts in 15 mins';
  if (subEl) subEl.innerText = subtitle || 'from DBO Academy';
  if (bodyEl) bodyEl.innerText = body || '';

  if (banner) {
    banner.classList.remove('hidden');
    void banner.offsetWidth; // Force reflow
    banner.classList.remove('-translate-y-4', 'opacity-0');
    banner.classList.add('translate-y-0', 'opacity-100');

    clearTimeout(lockScreenDismissTimer);
    lockScreenDismissTimer = setTimeout(() => {
      dismissLockScreenBanner();
    }, 8000);
  }
}

// Lockscreen Notification Banner Simulation
function sendSystemLockscreenNotification({ title, subtitle, body, tag, icon }) {
  sendSystemNotification(title, {
    subtitle: subtitle || 'from DBO Academy',
    body: body || '',
    tag: tag || ('dbo-lockscreen-' + Date.now()),
    icon: icon || 'assets/images/app-icon-192.png'
  });
}

// Direct Instant Real Push Test Action
async function testRealPushNotification(scenario = 'checkin') {
  playNotificationChime();

  if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
    try {
      await Notification.requestPermission();
      updateNotificationPermissionUI();
    } catch (e) {}
  }

  const sName = (loggedInStudent && loggedInStudent.name) ? loggedInStudent.name : 'อิฐ';
  const rem = (loggedInStudent && loggedInStudent.remaining !== undefined) ? loggedInStudent.remaining : 8;
  const now = new Date();
  const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';

  let title = 'เช็คชื่อเข้าฝึกซ้อมแล้ว';
  let subtitle = 'from DBO Academy';
  let body = `น้อง ${sName} • IN ${timeStr} • สิทธิ์คงเหลือ: ${rem} ครั้ง`;

  if (scenario === 'morning') {
    title = 'วันนี้มีเรียนบาสเกตบอล DBO';
    body = `วันนี้เป็นวันเรียนของอคาเดมี่ของ น้อง ${sName} เริ่มเรียนเวลา 17:30 ถึง 19:30 น. ณ ยิมเตชะวิทย์`;
  } else if (scenario === 'canceled') {
    title = 'วันนี้งดคลาสเรียน DBO Academy';
    body = `แจ้งเตือนผู้ปกครองน้อง ${sName}: วันนี้งดคลาสการฝึกซ้อมของอคาเดมี่ (ติดกิจกรรมโรงเรียน) ขอบคุณครับ`;
  } else if (scenario === '15m') {
    title = 'Class starts in 15 mins';
    body = `น้อง ${sName} • IN 17:30 น. เตรียมตัวลงสนามได้เลยครับ`;
  }

  sendSystemLockscreenNotification({ title, subtitle, body, tag: 'real-test-' + Date.now() });
  triggerTelegramPush(body, title);
  showToast('เด้งการแจ้งเตือนจริงแล้ว (เสียงเตือน + ล็อกสกรีน + ระบบ Push)');
}

// Telegram / Line Style In-App Floating Push Notification
function triggerTelegramPush(msg, title = 'DBO NOTIFICATION (แจ้งเตือนผู้ปกครอง)') {
  const toast = document.getElementById('telegramPushToast');
  const msgEl = document.getElementById('telegramPushMessage');
  const titleEl = document.getElementById('telegramPushTitle');
  if (titleEl) {
    titleEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span> ${title}`;
  }
  if (msgEl) msgEl.innerText = msg;
  if (toast) {
    toast.classList.remove('hidden');
    playNotificationChime();
    clearTimeout(telegramToastTimer);
    telegramToastTimer = setTimeout(() => {
      closeTelegramPush();
    }, 7000);
  }
}

function closeTelegramPush() {
  const toast = document.getElementById('telegramPushToast');
  if (toast) toast.classList.add('hidden');
}

function showToast(msg) {
  const toast = document.getElementById('globalToast');
  if (!toast) return;
  const txt = document.getElementById('globalToastText');
  if (txt) txt.innerText = msg;
  toast.classList.remove('hidden');
  setTimeout(() => { toast.classList.add('hidden'); }, 3500);
}

// Lockscreen Notification Banner Simulation
function sendSystemLockscreenNotification({ title, subtitle, body, tag, icon }) {
  playNotificationChime();

  const titleEl = document.getElementById('lockScreenTitle');
  const subEl = document.getElementById('lockScreenSubtitle');
  const bodyEl = document.getElementById('lockScreenBody');
  const banner = document.getElementById('lockScreenNotificationBanner');

  if (titleEl) titleEl.innerText = title || 'Class starts in 15 mins';
  if (subEl) subEl.innerText = subtitle || 'from DBO Academy';
  if (bodyEl) bodyEl.innerText = body || '';

  if (banner) {
    banner.classList.remove('hidden');
    void banner.offsetWidth; // Force reflow
    banner.classList.remove('-translate-y-4', 'opacity-0');
    banner.classList.add('translate-y-0', 'opacity-100');

    clearTimeout(lockScreenDismissTimer);
    lockScreenDismissTimer = setTimeout(() => {
      dismissLockScreenBanner();
    }, 8000);
  }

  // Send to OS native lock screen
  sendSystemNotification(title, {
    body: `${subtitle ? subtitle + ' • ' : ''}${body}`,
    tag: tag || ('dbo-lockscreen-' + Date.now()),
    icon: icon || 'assets/images/app-icon-192.png'
  });
}

function dismissLockScreenBanner() {
  const banner = document.getElementById('lockScreenNotificationBanner');
  if (!banner) return;
  banner.classList.remove('translate-y-0', 'opacity-100');
  banner.classList.add('-translate-y-4', 'opacity-0');
  setTimeout(() => {
    banner.classList.add('hidden');
  }, 300);
}

// Specific Alert Helpers
function notifyAttendanceCheckIn(studentName, coachName, timeStr, remainingCount, studentId = null) {
  const matchedSt = (typeof students !== 'undefined' && Array.isArray(students))
    ? students.find(s => (studentId != null && String(s.id) === String(studentId)) || s.name === studentName)
    : null;
  let statusSummary = `สิทธิ์คงเหลือ: ${remainingCount} ครั้ง`;
  if (matchedSt && matchedSt.courseType === 'monthly') {
    const mAtt = (typeof getMonthlyAttendanceCount === 'function') ? getMonthlyAttendanceCount(matchedSt) : { count: 1 };
    const mStatus = (typeof getMonthlyCycleStatus === 'function') ? getMonthlyCycleStatus(matchedSt) : null;
    statusSummary = `แพ็กเกจรายเดือน • มาซ้อมรอบนี้แล้ว ${mAtt.count} ครั้ง${mStatus ? ` (ตัดรอบ ${mStatus.cutoffThaiShort})` : ''}`;
  }

  sendSystemLockscreenNotification({
    title: 'เช็คชื่อเข้าฝึกซ้อมแล้ว',
    subtitle: 'from DBO Academy',
    body: `น้อง ${studentName} • IN ${timeStr || '17:00'} • ${statusSummary}`,
    tag: 'checkin-' + studentName
  });
  triggerTelegramPush(`น้อง ${studentName} เข้าฝึกซ้อมเรียบร้อยแล้ว (${timeStr || '17:00 น.'}) โดย ${coachName || 'โค้ช'} • ${statusSummary}`, 'เช็คชื่อเข้าเรียนสำเร็จ');

  // Trigger Real Native Web Push to Parent's Device Outside App
  if (typeof sendCloudWebPush === 'function') {
    sendCloudWebPush({
      targetStudentId: studentId,
      targetStudentName: studentName,
      title: `น้อง ${studentName} เช็คชื่อเข้าเรียนแล้ว`,
      body: `น้อง ${studentName} เข้าฝึกซ้อมเรียบร้อยแล้ว (${timeStr || '17:00 น.'}) โดย ${coachName || 'โค้ช'} • ${statusSummary}`,
      tag: `dbo-checkin-${studentId || studentName}-${Date.now()}`
    });
  }
}

function notifyAttendanceLeave(studentName, coachName, timeStr, studentId = null) {
  sendSystemLockscreenNotification({
    title: 'แจ้งลาเรียน',
    subtitle: 'from DBO Academy',
    body: `น้อง ${studentName} • แจ้งลาเรียน (${timeStr || '17:00 น.'}) บันทึกโดย ${coachName || 'โค้ช'}`,
    tag: 'leave-' + studentName
  });
  triggerTelegramPush(`น้อง ${studentName} แจ้งลาเรียน (${timeStr || '17:00 น.'}) บันทึกโดย ${coachName || 'โค้ช'}`, 'แจ้งลาเรียนสำเร็จ');

  if (typeof sendCloudWebPush === 'function') {
    sendCloudWebPush({
      targetStudentId: studentId,
      targetStudentName: studentName,
      title: `แจ้งลาเรียน: น้อง ${studentName}`,
      body: `บันทึกการลาเรียนของน้อง ${studentName} เรียบร้อยแล้ว (${timeStr || '17:00 น.'}) โดย ${coachName || 'โค้ช'}`,
      tag: `dbo-leave-${studentId || studentName}-${Date.now()}`
    });
  }
}

function notifyClassStartsIn15Mins(studentName = 'อิฐ', startTime = '17:30') {
  sendSystemLockscreenNotification({
    title: 'Class starts in 15 mins',
    subtitle: 'from DBO Academy',
    body: `น้อง ${studentName} • IN ${startTime}`,
    tag: 'class-15m-before'
  });
  triggerTelegramPush(`คลาสกำลังจะเริ่มในอีก 15 นาที (${startTime} น.) • น้อง ${studentName} เตรียมตัวลงสนามได้เลยครับ`, 'Class starts in 15 mins');
}

function notifyClassStartsIn30Mins(studentName = 'อิฐ', startTime = '17:30') {
  sendSystemLockscreenNotification({
    title: 'Class starts in 30 mins',
    subtitle: 'from DBO Academy',
    body: `น้อง ${studentName} • เตรียมตัวเริ่มคลาสเวลา ${startTime} น.`,
    tag: 'class-30m-before'
  });
  triggerTelegramPush(`คลาสจะเริ่มในอีก 30 นาที (${startTime} น.) • กรุณาเตรียมตัวน้อง ${studentName} ให้พร้อมฝึกซ้อมครับ`, 'Class starts in 30 mins');
}

function notifyClassEndsIn15Mins(studentName = 'อิฐ', endTime = '19:30') {
  sendSystemLockscreenNotification({
    title: 'Class ends in 15 mins',
    subtitle: 'from DBO Academy',
    body: `เด็กๆ เรียนใกล้เสร็จแล้ว (เลิก ${endTime} น.) • ผู้ปกครองเตรียมมารับน้องได้ครับ`,
    tag: 'class-15m-end'
  });
  triggerTelegramPush(`เด็กๆ ฝึกซ้อมใกล้เสร็จแล้ว (เหลือ 15 นาทีก่อนเลิกคลาส ${endTime} น.) • ผู้ปกครองสามารถเตรียมตัวมารับน้อง ${studentName} ได้เลยครับ`, 'Class ends in 15 mins');
}

function testLockscreenNotification(type) {
  const currentName = loggedInStudent ? loggedInStudent.name : 'อิฐ';
  const curRem = loggedInStudent ? (loggedInStudent.remaining !== undefined ? loggedInStudent.remaining : 4) : 4;

  if (type === '15m_before') {
    notifyClassStartsIn15Mins(currentName, '17:30');
    showToast('ทดสอบแจ้งเตือนก่อนเริ่ม 15 นาที (Class starts in 15 mins)');
  } else if (type === '30m_before') {
    notifyClassStartsIn30Mins(currentName, '17:30');
    showToast('ทดสอบแจ้งเตือนก่อนเริ่ม 30 นาที (Class starts in 30 mins)');
  } else if (type === '15m_end') {
    notifyClassEndsIn15Mins(currentName, '19:30');
    showToast('ทดสอบแจ้งเตือน 15 นาทีก่อนเลิกคลาส (Class ends in 15 mins)');
  } else if (type === 'checkin') {
    const timeNow = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    notifyAttendanceCheckIn(currentName, 'โค้ชโอ๊ต', timeNow, curRem);
    showToast('ทดสอบแจ้งเตือนเมื่อโค้ชเช็คชื่อเข้าเรียน');
  }
}

function runClassNotificationScheduler() {
  const now = new Date();
  const dayW = now.getDay();
  const todayKey = getTodayDateKey();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // Check if today has calendar override (e.g. coach marked canceled or special)
  const override = (typeof calendarDayOverrides !== 'undefined' && calendarDayOverrides[todayKey]) ? calendarDayOverrides[todayKey] : null;
  const isCanceledToday = (override && override.status === 'canceled');

  let isClassDay = (dayW === 1 || dayW === 2 || dayW === 4 || dayW === 6);
  if (override && (override.status === 'normal' || override.status === 'special')) isClassDay = true;
  if (isCanceledToday) isClassDay = false;

  let startMinutes = (17 * 60) + 30; // 17:30
  let endMinutes = (19 * 60) + 30;   // 19:30
  let startTimeStr = '17:30';
  let endTimeStr = '19:30';

  if (dayW === 6) {
    startMinutes = (16 * 60);        // 16:00
    endMinutes = (17 * 60) + 30;     // 17:30 (1.5 hrs)
    startTimeStr = '16:00';
    endTimeStr = '17:30';
  }

  const sName = loggedInStudent ? loggedInStudent.name : '';

  // ========================================================
  // 1. MORNING 10:00 AM NOTIFICATION (แจ้งเตือนช่วงเช้า 10:00 น.)
  // ========================================================
  const morningAlertKey = `dbo_morning_alert_${todayKey}`;
  // Trigger if time is 10:00 AM onwards (>= 600 mins) and hasn't alerted today
  if (currentMinutes >= 600 && !localStorage.getItem(morningAlertKey)) {
    if (isCanceledToday) {
      localStorage.setItem(morningAlertKey, 'canceled');
      const cancelReason = (override && override.reason) ? ` (${override.reason})` : '';
      const cancelTitle = 'วันนี้งดคลาสเรียน DBO Academy';
      const cancelBody = sName
        ? `แจ้งเตือนผู้ปกครองน้อง ${sName}: วันนี้งดคลาสการฝึกซ้อมของอคาเดมี่${cancelReason} ขอบคุณครับ`
        : `แจ้งเตือนผู้ปกครอง: วันนี้งดคลาสการฝึกซ้อมของอคาเดมี่${cancelReason} ขอบคุณครับ`;

      sendSystemLockscreenNotification({
        title: cancelTitle,
        subtitle: 'from DBO Academy',
        body: cancelBody,
        tag: `morning-canceled-${todayKey}`
      });
      triggerTelegramPush(cancelBody, cancelTitle);
    } else if (isClassDay) {
      localStorage.setItem(morningAlertKey, 'class');
      const classTitle = 'วันนี้มีเรียนบาสเกตบอล DBO';
      const classBody = sName
        ? `วันนี้เป็นวันเรียนของอคาเดมี่ของ น้อง ${sName} เริ่มเรียนเวลา ${startTimeStr} ถึงเวลา ${endTimeStr} น. ณ ยิมเตชะวิทย์`
        : `วันนี้เป็นวันเรียนของอคาเดมี่ DBO เริ่มเรียนเวลา ${startTimeStr} ถึงเวลา ${endTimeStr} น. ณ ยิมเตชะวิทย์`;

      sendSystemLockscreenNotification({
        title: classTitle,
        subtitle: 'from DBO Academy',
        body: classBody,
        tag: `morning-class-${todayKey}`
      });
      triggerTelegramPush(classBody, classTitle);
    }
  }

  // ========================================================
  // 1.5 MONTHLY COURSE CUTOFF RENEWAL ALERT (แจ้งเตือนเมื่อถึงวันตัดรอบรายเดือน)
  // ========================================================
  if (loggedInStudent && loggedInStudent.courseType === 'monthly' && typeof getMonthlyCycleStatus === 'function') {
    const mStatus = getMonthlyCycleStatus(loggedInStudent, todayKey);
    if (mStatus.isDue) {
      const monthlyAlertKey = `dbo_monthly_cutoff_alert_${loggedInStudent.id}_${mStatus.cutoffDateStr}`;
      if (!localStorage.getItem(monthlyAlertKey)) {
        localStorage.setItem(monthlyAlertKey, 'true');
        const mTitle = 'ครบกำหนดวันตัดรอบคอร์สรายเดือน DBO';
        const mBody = `แจ้งเตือนผู้ปกครองน้อง ${loggedInStudent.name}: ครบกำหนดตัดรอบรายเดือนวันที่ ${mStatus.cutoffThaiFull} แล้ว กรุณาสมัคร/ต่อคอร์สรายเดือนรอบใหม่ครับ`;
        sendSystemLockscreenNotification({
          title: mTitle,
          subtitle: 'from DBO Academy',
          body: mBody,
          tag: `monthly-cutoff-${loggedInStudent.id}-${mStatus.cutoffDateStr}`
        });
      }
    }
  }

  // If today is canceled or not a class day, skip 30m / 15m countdowns
  if (isCanceledToday || !isClassDay) return;

  // 30 mins before start
  const diff30 = startMinutes - currentMinutes;
  const flag30Key = `dbo_alert_30m_${todayKey}`;
  if (diff30 >= 28 && diff30 <= 32 && !sessionStorage.getItem(flag30Key)) {
    sessionStorage.setItem(flag30Key, 'true');
    notifyClassStartsIn30Mins(sName || 'นักเรียน', startTimeStr);
  }

  // 15 mins before start
  const diff15 = startMinutes - currentMinutes;
  const flag15Key = `dbo_alert_15m_${todayKey}`;
  if (diff15 >= 13 && diff15 <= 17 && !sessionStorage.getItem(flag15Key)) {
    sessionStorage.setItem(flag15Key, 'true');
    notifyClassStartsIn15Mins(sName || 'นักเรียน', startTimeStr);
  }

  // 15 mins before end
  const diffEnd15 = endMinutes - currentMinutes;
  const flagEnd15Key = `dbo_alert_end15m_${todayKey}`;
  if (diffEnd15 >= 13 && diffEnd15 <= 17 && !sessionStorage.getItem(flagEnd15Key)) {
    sessionStorage.setItem(flagEnd15Key, 'true');
    notifyClassEndsIn15Mins(sName || 'นักเรียน', endTimeStr);
  }
}
