/* KCNHS School Portal — Hunter Terminal-Style Once-a-Day PWA Install Popup & Closed-App Web Push */

window.PortalPWA = {
  STORAGE_DATE_KEY: 'kcnhs_pwa_prompt_last_date',
  STORAGE_PUSH_KEY: 'kcnhs_push_prefs',
  deferredPrompt: null,
  scheduled: false,
  retryTimer: null,
  retryCount: 0,
  swReg: null,

  getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  isStandalone() {
    try {
      const mq = typeof window.matchMedia === 'function' &&
        (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches);
      const ios = window.navigator && window.navigator.standalone === true;
      const twa = typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
      return Boolean(mq || ios || twa);
    } catch (e) {
      return false;
    }
  },

  isMobileDevice() {
    const ua = navigator.userAgent || '';
    const platform = navigator.platform || '';
    const touch = navigator.maxTouchPoints || 0;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (platform === 'MacIntel' && touch > 1);
  },

  isIosSafari() {
    const ua = navigator.userAgent || '';
    const platform = navigator.platform || '';
    const touch = navigator.maxTouchPoints || 0;
    const isIos = /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && touch > 1);
    const otherBrowser = /(CriOS|FxiOS|EdgiOS|OPiOS)/i.test(ua);
    return isIos && !otherBrowser;
  },

  hasShownToday() {
    try { return localStorage.getItem(this.STORAGE_DATE_KEY) === this.getTodayKey(); } catch (e) { return false; }
  },

  markShownToday() {
    try { localStorage.setItem(this.STORAGE_DATE_KEY, this.getTodayKey()); } catch (e) {}
  },

  isBlockingOverlayOpen() {
    const ids = ['auth-screen', 'sheet-backdrop', 'tutorial-backdrop', 'tutorial-picker'];
    return ids.some((id) => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden');
    });
  },

  init() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || reloaded) return;
        // Do not reload while the user is actively typing in a modal or form
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || this.isBlockingOverlayOpen()) return;
        reloaded = true;
        location.reload();
      });

      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'NAVIGATE_ROUTE' && window.App && App.navigate) {
          App.navigate(event.data.route);
        }
      });

      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          this.swReg = reg;
          if (reg && typeof reg.update === 'function') {
            reg.update().catch(() => {});
            document.addEventListener('visibilitychange', () => {
              if (!document.hidden) reg.update().catch(() => {});
            });
          }
        })
        .catch((err) => console.warn('SW registration skipped:', err));
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.updateInstallButtons();
      this.schedulePopup('android');
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.updateInstallButtons();
      this.close();
      if (window.App) App.toast('KCNHS School Portal installed.');
    });

    if (typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(display-mode: standalone)');
      const onChange = () => this.updateInstallButtons();
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    }

    this.updateInstallButtons();

    if (this.isIosSafari() && !this.isStandalone() && !this.hasShownToday()) {
      this.schedulePopup('ios');
    }
  },

  updateInstallButtons() {
    const canOffer = !this.isStandalone() && (Boolean(this.deferredPrompt) || this.isIosSafari());
    document.querySelectorAll('[data-pwa-install-btn]').forEach((btn) => {
      btn.classList.toggle('hidden', !canOffer);
    });
  },

  handleInstallButtonClick() {
    if (this.deferredPrompt) {
      this.triggerInstall();
    } else if (this.isIosSafari() && !this.isStandalone()) {
      this.show('ios');
    } else if (window.App) {
      App.toast('Open your browser menu and select Add to Home Screen.');
    }
  },

  schedulePopup(mode) {
    if (this.isStandalone() || !this.isMobileDevice() || this.hasShownToday() || this.scheduled) return;
    this.scheduled = true;
    this.retryCount = 0;

    const attempt = () => {
      if (this.isStandalone() || this.hasShownToday()) return;
      if (this.isBlockingOverlayOpen()) {
        if (this.retryCount < 10) {
          this.retryCount++;
          this.retryTimer = setTimeout(attempt, 3000);
        }
        return;
      }
      this.show(mode);
    };

    this.retryTimer = setTimeout(attempt, 2500);
  },

  show(mode) {
    const overlay = document.getElementById('pwa-install-overlay');
    if (!overlay) return;
    this.markShownToday();
    const androidBox = document.getElementById('pwa-android-actions');
    const iosBox = document.getElementById('pwa-ios-actions');
    if (mode === 'ios') {
      if (androidBox) androidBox.classList.add('hidden');
      if (iosBox) iosBox.classList.remove('hidden');
    } else {
      if (iosBox) iosBox.classList.add('hidden');
      if (androidBox) androidBox.classList.remove('hidden');
    }
    overlay.classList.remove('hidden');
  },

  async triggerInstall() {
    if (!this.deferredPrompt) {
      this.close();
      return;
    }
    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    try {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted' && window.App) {
        App.toast('Installing KCNHS School Portal...');
      }
    } catch (err) {
      console.warn('Install prompt error:', err);
    } finally {
      this.updateInstallButtons();
      this.close();
    }
  },

  dismiss() {
    this.markShownToday();
    this.close();
  },

  close() {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const overlay = document.getElementById('pwa-install-overlay');
    if (overlay) overlay.classList.add('hidden');
  },

  // --- CLOSED-APP WEB PUSH (Adapted from RT Reviewer) ---
  getPushPrefs() {
    try {
      return Object.assign({ enabled: false, reminderHour: 8 }, JSON.parse(localStorage.getItem(this.STORAGE_PUSH_KEY) || '{}'));
    } catch (e) {
      return { enabled: false, reminderHour: 8 };
    }
  },

  savePushPrefs(prefs) {
    try { localStorage.setItem(this.STORAGE_PUSH_KEY, JSON.stringify(prefs)); } catch (e) {}
  },

  getWorkerUrl() {
    const fromSettings = window.App && App.settings && App.settings.pushWorkerUrl;
    return String(fromSettings || (window.KCNHS_CONFIG && window.KCNHS_CONFIG.PUSH_WORKER_URL) || '').replace(/\/$/, '');
  },

  urlB64ToUint8(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  },

  async enablePush(user, reminderHour) {
    if (!('Notification' in window) || !('PushManager' in window)) {
      return { ok: false, message: 'Push notifications are not supported on this browser.' };
    }
    const workerUrl = this.getWorkerUrl();
    if (!workerUrl) {
      return { ok: false, message: 'Push worker URL is not configured yet.' };
    }

    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      return { ok: false, message: 'Notification permission was denied.' };
    }

    const reg = this.swReg || await navigator.serviceWorker.ready;
    const keyRes = await fetch(workerUrl + '/vapid-public-key');
    const keyJson = await keyRes.json();
    if (!keyJson || !keyJson.publicKey) {
      return { ok: false, message: 'Could not fetch VAPID public key.' };
    }

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlB64ToUint8(keyJson.publicKey)
      });
    }

    const tzOffsetMin = -new Date().getTimezoneOffset();
    const res = await fetch(workerUrl + '/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        userId: user ? user.id : '',
        role: user ? user.role : 'Faculty',
        department: user ? user.department : '',
        reminderHour: Number(reminderHour) || 8,
        tzOffsetMin: tzOffsetMin
      })
    });
    if (!res.ok) return { ok: false, message: 'Push registration failed on worker.' };
    this.savePushPrefs({ enabled: true, reminderHour: Number(reminderHour) || 8 });
    return { ok: true, message: 'Closed-app notifications enabled.' };
  },

  async disablePush() {
    const workerUrl = this.getWorkerUrl();
    try {
      const reg = this.swReg || await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        if (workerUrl) {
          await fetch(workerUrl + '/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: sub.endpoint })
          }).catch(() => {});
        }
        await sub.unsubscribe();
      }
    } catch (e) {}
    const prefs = this.getPushPrefs();
    prefs.enabled = false;
    this.savePushPrefs(prefs);
    return { ok: true, message: 'Notifications turned off.' };
  }
};
