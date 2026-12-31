/* KCNHS School Portal — Core Application v3.0 (De-duplicated, Fingerprinted SWR & Daylight Operate Mode) */

window.App = {
  AUTH_KEY: 'kcnhs_portal_auth_v3',
  IDB_NAME: 'kcnhs_portal_db_v3',
  IDB_STORE: 'snapshots',

  token: null,
  user: null,
  adminScope: { level: 'none', deptName: '', ledGroupIds: [] },
  users: [],
  posts: [],
  groups: [],
  reportTypes: [...window.BUILT_IN_REPORT_TYPES],
  reports: [],
  settings: { appName: 'KCNHS School Portal', activeSchoolYear: '2026-2027', drrmEnabled: true, tutorialDefault: true, maintenanceBanner: '' },

  route: 'home',
  postFilter: 'All',
  dirQuery: '',
  dirDept: 'All',
  activeGroupId: null,
  profileTab: 'personal',
  reportSearch: '',
  fingerprints: {},
  pollTimer: null,
  lastSavedAt: null,
  tempPostMedia: null,
  tempAvatar: null,
  tempReportFile: null,
  tempReportStats: null,
  sheetJsLoaded: false,

  // --- INIT & INDEXEDDB SNAPSHOTS ---
  async init() {
    window.PortalPWA.init();
    this.bindGlobalEvents();
    this.loadAuth();
    this.updateOfflineBar();

    if (!this.token || !this.user) {
      this.showAuthGate();
      this.loadPublicBranding();
      return;
    }

    this.showShell();
    await this.hydrateFromIdb();
    this.renderRoute();
    await this.sync(true);
    this.startPolling();

    const hashRoute = (location.hash || '').replace('#', '');
    if (['home', 'groups', 'directory', 'reports', 'drrm', 'profile'].includes(hashRoute)) {
      this.navigate(hashRoute);
    }

    setTimeout(() => {
      if (this.token && window.PortalTutorial) window.PortalTutorial.maybeOfferOnStartup();
    }, 900);
  },

  bindGlobalEvents() {
    window.addEventListener('online', () => { this.updateOfflineBar(); if (this.token) this.sync(true); });
    window.addEventListener('offline', () => this.updateOfflineBar());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeSheet();
        if (window.PortalPWA) window.PortalPWA.close();
      }
    });
  },

  openIdb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(this.IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.IDB_STORE)) db.createObjectStore(this.IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async saveSnapshotToIdb(payload) {
    try {
      const db = await this.openIdb();
      const tx = db.transaction(this.IDB_STORE, 'readwrite');
      tx.objectStore(this.IDB_STORE).put({ savedAt: Date.now(), payload }, 'latest');
    } catch (e) {}
  },

  async hydrateFromIdb() {
    try {
      const db = await this.openIdb();
      const rec = await new Promise((resolve) => {
        const tx = db.transaction(this.IDB_STORE, 'readonly');
        const r = tx.objectStore(this.IDB_STORE).get('latest');
        r.onsuccess = () => resolve(r.result || null);
        r.onerror = () => resolve(null);
      });
      if (rec && rec.payload) {
        this.lastSavedAt = rec.savedAt;
        this.applyPayload(rec.payload, true);
      }
    } catch (e) {}
  },

  // --- AUTH STORAGE & API ---
  loadAuth() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.AUTH_KEY) || 'null');
      if (raw && raw.token && raw.user) {
        this.token = raw.token;
        this.user = raw.user;
        this.adminScope = raw.adminScope || { level: 'none', deptName: '', ledGroupIds: [] };
      }
    } catch (e) {}
  },

  saveAuth(token, user, adminScope) {
    this.token = token;
    this.user = user;
    this.adminScope = adminScope || { level: 'none', deptName: '', ledGroupIds: [] };
    try {
      if (token && user) localStorage.setItem(this.AUTH_KEY, JSON.stringify({ token, user, adminScope: this.adminScope }));
      else localStorage.removeItem(this.AUTH_KEY);
    } catch (e) {}
  },

  async api(action, data = {}, { silent = false } = {}) {
    try {
      const res = await fetch(window.KCNHS_CONFIG.API_URL, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data, token: this.token || '' })
      });
      const json = await res.json();
      if (json && json.authExpired) {
        this.saveAuth(null, null);
        this.stopPolling();
        this.showAuthGate(json.message || 'Session expired. Please sign in again.');
        return null;
      }
      if (!json || json.status === 'error') {
        throw new Error((json && json.message) || 'Request failed.');
      }
      return json;
    } catch (err) {
      if (!silent) this.toast(err.message || 'Could not reach server.', true);
      return null;
    }
  },

  async loadPublicBranding() {
    const res = await this.api('getPublicSettings', {}, { silent: true });
    if (res && res.settings) {
      this.settings = Object.assign({}, this.settings, res.settings);
      const nameEl = document.getElementById('auth-app-name');
      const syEl = document.getElementById('auth-sy-label');
      if (nameEl && this.settings.appName) nameEl.textContent = this.settings.appName;
      if (syEl && this.settings.activeSchoolYear) syEl.textContent = `Faculty and Staff Workspace · SY ${this.settings.activeSchoolYear}`;
    }
  },

  // --- SINGLE CANONICAL PERMISSION HELPERS (Zero Duplicates!) ---
  isDev() { return Boolean(this.user && this.user.role === 'Developer'); },
  isFullAdmin() {
    if (!this.user) return false;
    const r = String(this.user.role || '');
    const p = String(this.user.position || '').toUpperCase();
    return r === 'Developer' || r === 'Principal' || r === 'Assistant Principal' || r === 'Admin' || p.includes('PSDS') || p.includes('PRINCIPAL');
  },
  isDrrm() {
    if (!this.user) return false;
    const r = String(this.user.role || '').toUpperCase();
    const p = String(this.user.position || '').toUpperCase();
    return r === 'DRRM' || p.includes('DRRM');
  },
  isDeptHead() {
    if (!this.user) return false;
    const leads = this.groups.some((g) => String(g.leaderId) === String(this.user.id));
    return leads || this.user.role === 'Department Head' || this.user.role === 'Leader';
  },
  canSeeDrrm() { return (this.settings.drrmEnabled !== false) && (this.isDrrm() || this.isFullAdmin()); },
  canPost() { return this.isFullAdmin() || this.isDeptHead() || this.isDrrm(); },
  canDownloadReports() { return this.isFullAdmin() || this.isDeptHead(); },
  canOpenAdminConsole() { return this.adminScope && this.adminScope.level && this.adminScope.level !== 'none'; },

  // --- FNV-1A FINGERPRINTING & SELECTIVE SYNC (Adapted from RSTF SOX) ---
  hashSlice(obj) {
    const str = JSON.stringify(obj || null);
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36) + ':' + str.length;
  },

  computeSectionFingerprints(p) {
    return {
      settings: this.hashSlice(p.settings),
      users: this.hashSlice(p.users),
      posts: this.hashSlice(p.posts),
      groups: this.hashSlice(p.groups),
      reportTypes: this.hashSlice(p.reportTypes),
      reports: this.hashSlice(p.reports)
    };
  },

  isUserTyping() {
    const el = document.activeElement;
    if (!el) return false;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return true;
    const sheet = document.getElementById('sheet-backdrop');
    return Boolean(sheet && !sheet.classList.contains('hidden'));
  },

  applyPayload(p, isHydration = false) {
    if (!p) return;
    const nextFp = this.computeSectionFingerprints(p);
    const changed = {};
    Object.keys(nextFp).forEach((k) => {
      if (this.fingerprints[k] !== nextFp[k]) changed[k] = true;
    });
    this.fingerprints = nextFp;

    if (p.me) {
      this.user = p.me;
      this.saveAuth(this.token, this.user, p.adminScope || this.adminScope);
    }
    if (Array.isArray(p.users)) this.users = p.users;
    if (Array.isArray(p.posts)) this.posts = p.posts;
    if (Array.isArray(p.groups)) this.groups = p.groups;
    if (Array.isArray(p.reports)) this.reports = p.reports;
    if (p.settings) this.settings = Object.assign({}, this.settings, p.settings);

    // Merge built-in + custom report types
    const merged = [...window.BUILT_IN_REPORT_TYPES];
    (p.reportTypes || []).forEach((bt) => {
      const idx = merged.findIndex((m) => m.id === bt.id);
      if (idx === -1) merged.push(bt);
      else merged[idx] = Object.assign({}, merged[idx], bt, { builtIn: true });
    });
    this.reportTypes = merged;

    this.applyChrome();

    if (!isHydration && !this.isUserTyping()) {
      const routeNeedsRender =
        (this.route === 'home' && changed.posts) ||
        (this.route === 'groups' && (changed.groups || changed.users)) ||
        (this.route === 'directory' && changed.users) ||
        (this.route === 'reports' && (changed.reports || changed.reportTypes || changed.settings)) ||
        (this.route === 'drrm' && (changed.reports || changed.reportTypes));
      if (routeNeedsRender) this.renderRoute();
    }
  },

  async sync(silent = false) {
    if (!this.token) return;
    this.updateOfflineBar();
    if (!navigator.onLine) {
      if (!silent) this.toast('Offline. Showing last saved snapshot.');
      return;
    }
    const badge = document.getElementById('sync-status-lbl');
    if (badge) { badge.style.display = 'inline-flex'; badge.textContent = 'Syncing...'; }

    const res = await this.api('bootstrap', {}, { silent });
    if (res) {
      this.lastSavedAt = Date.now();
      this.applyPayload(res, false);
      this.saveSnapshotToIdb(res);
      if (badge) {
        const t = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        badge.textContent = `Updated ${t}`;
      }
      if (!silent) this.toast('Portal updated.');
    } else if (badge) {
      badge.textContent = 'Offline copy';
    }
  },

  startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible' && this.token) {
        this.sync(true);
      }
    }, 60000);
  },

  stopPolling() {
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }
  },

  // --- SHELL & NAVIGATION ---
  showAuthGate(msg) {
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    if (msg) this.setAuthMsg(msg, 'error');
  },

  showShell() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    this.applyChrome();
  },

  applyChrome() {
    if (!this.user) return;
    const appName = this.settings.appName || 'KCNHS School Portal';
    const sy = this.settings.activeSchoolYear || '2026-2027';
    document.title = appName;
    document.getElementById('sidebar-app-name').textContent = appName;
    document.getElementById('sidebar-sy').textContent = `SY ${sy}`;
    document.getElementById('sidebar-name').textContent = `${this.user.firstName || ''} ${this.user.lastName || ''}`.trim() || this.user.email;
    document.getElementById('sidebar-role').textContent = this.user.position || this.user.role || 'Faculty';
    document.getElementById('sidebar-avatar').src = this.avatarFor(this.user);

    const logoImg = document.getElementById('sidebar-logo-img');
    const logoSvg = document.getElementById('sidebar-logo-svg');
    if (this.settings.logo) {
      logoImg.src = this.resolveImageUrl(this.settings.logo);
      logoImg.classList.remove('hidden');
      logoSvg.classList.add('hidden');
    } else {
      logoImg.classList.add('hidden');
      logoSvg.classList.remove('hidden');
    }

    const showDrrm = this.canSeeDrrm();
    document.getElementById('nav-sidebar-drrm').classList.toggle('hidden', !showDrrm);
    document.getElementById('nav-mobile-drrm').classList.toggle('hidden', !showDrrm);

    const mBar = document.getElementById('maintenance-bar');
    const mText = document.getElementById('maintenance-text');
    if (this.settings.maintenanceBanner) {
      mText.textContent = this.settings.maintenanceBanner;
      mBar.classList.remove('hidden');
    } else {
      mBar.classList.add('hidden');
    }
  },

  updateOfflineBar() {
    const bar = document.getElementById('offline-bar');
    if (bar) bar.classList.toggle('hidden', navigator.onLine);
  },

  navigate(route, opts = {}) {
    if (route === 'drrm' && !this.canSeeDrrm()) route = 'home';
    if (opts.skipRenderIfSame && this.route === route) return;
    this.route = route;

    document.querySelectorAll('.nav-item[data-route], .bnav-btn[data-route]').forEach((el) => {
      el.classList.toggle('active', el.dataset.route === route);
    });

    const titles = {
      home: 'Bulletin Board',
      groups: 'My Department',
      directory: 'Personnel Directory',
      reports: 'Reports & Analytics',
      drrm: 'DRRM Corner',
      profile: 'My Profile'
    };
    const titleEl = document.getElementById('topbar-title');
    if (titleEl) titleEl.textContent = titles[route] || 'School Portal';
    this.renderRoute();
  },

  renderRoute() {
    const main = document.getElementById('main-view');
    if (!main) return;
    switch (this.route) {
      case 'home': this.renderHome(main); break;
      case 'groups': this.renderGroups(main); break;
      case 'directory': this.renderDirectory(main); break;
      case 'reports': this.renderReports(main); break;
      case 'drrm': this.renderDrrm(main); break;
      case 'profile': this.renderProfile(main); break;
      default: this.renderHome(main);
    }
  },

  // --- AUTH ACTIONS ---
  switchAuthTab(mode) {
    document.getElementById('auth-tab-login').classList.toggle('active', mode === 'login');
    document.getElementById('auth-tab-register').classList.toggle('active', mode === 'register');
    document.getElementById('login-form').classList.toggle('hidden', mode !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', mode !== 'register');
    this.setAuthMsg('');
  },

  setAuthMsg(text, type = 'error') {
    const box = document.getElementById('auth-msg');
    if (!box) return;
    if (!text) { box.classList.add('hidden'); return; }
    box.className = `auth-msg ${type}`;
    box.textContent = text;
  },

  togglePw(inputId, btn) {
    const el = document.getElementById(inputId);
    if (!el) return;
    const showing = el.type === 'text';
    el.type = showing ? 'password' : 'text';
    btn.setAttribute('aria-pressed', String(!showing));
  },

  async handleLogin(e) {
    e.preventDefault();
    this.setAuthMsg('');
    const btn = document.getElementById('login-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    const fd = new FormData(e.target);
    const res = await this.api('login', {
      email: fd.get('email'),
      password: fd.get('password'),
      deviceLabel: navigator.userAgent.slice(0, 60)
    }, { silent: true });
    btn.disabled = false;
    btn.textContent = 'Sign in';

    if (!res) return this.setAuthMsg('Sign in failed. Check your email, password, or internet connection.', 'error');
    this.saveAuth(res.token, res.user, res.adminScope);
    this.showShell();
    this.renderRoute();
    await this.sync(true);
    this.startPolling();
    if (window.PortalTutorial) window.PortalTutorial.maybeOfferOnStartup();
  },

  async handleRegister(e) {
    e.preventDefault();
    this.setAuthMsg('');
    const btn = document.getElementById('reg-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Creating account...';
    const fd = new FormData(e.target);
    const res = await this.api('register', {
      firstName: fd.get('firstName'),
      lastName: fd.get('lastName'),
      email: fd.get('email'),
      department: fd.get('department'),
      position: fd.get('position'),
      password: fd.get('password')
    }, { silent: true });
    btn.disabled = false;
    btn.textContent = 'Create account';

    if (!res) return this.setAuthMsg('Registration failed. That email may already be registered.', 'error');
    this.saveAuth(res.token, res.user, res.adminScope);
    this.showShell();
    this.navigate('profile');
    this.toast('Account created. Complete your profile details below.');
    await this.sync(true);
    this.startPolling();
  },

  async logout() {
    await this.api('logout', {}, { silent: true });
    this.saveAuth(null, null);
    this.stopPolling();
    this.fingerprints = {};
    this.showAuthGate('Signed out.');
    this.setAuthMsg('You have been signed out.', 'info');
  },

  // --- VIEW 1: BULLETIN BOARD ---
  renderHome(container) {
    const tags = ['All', ...window.KCNHS_OPTIONS.postTags];
    const sorted = this.posts.slice().sort((a, b) => {
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return new Date(b.time || 0) - new Date(a.time || 0);
    });
    const list = this.postFilter === 'All' ? sorted : sorted.filter((p) => (p.tag || 'Announcement') === this.postFilter);

    container.innerHTML = `
      <div class="container-narrow">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">School announcements</h3>
            <p class="panel-sub tabular">${list.length} post${list.length === 1 ? '' : 's'} shown</p>
          </div>
          ${this.canPost() ? `<button type="button" class="btn btn-primary" onclick="App.openPostSheet()">New announcement</button>` : ''}
        </div>

        <div class="chip-row" role="tablist" aria-label="Filter announcements">
          ${tags.map((t) => `<button type="button" class="chip ${this.postFilter === t ? 'active' : ''}" onclick="App.postFilter='${t}';App.renderRoute()">${this.esc(t)}</button>`).join('')}
        </div>

        ${list.length === 0 ? `
          <div class="empty-state">
            <h3>No announcements in this category</h3>
            <p>Check back later or switch the filter to All to see school updates.</p>
            ${this.canPost() ? `<button type="button" class="btn btn-primary" onclick="App.openPostSheet()">Post an announcement</button>` : ''}
          </div>
        ` : list.map((p) => this.renderPostCard(p)).join('')}
      </div>
    `;
    this.bindHoldButtons(container);
  },

  renderPostCard(p) {
    const likes = Array.isArray(p.likes) ? p.likes : [];
    const comments = Array.isArray(p.comments) ? p.comments : [];
    const liked = likes.includes(String(this.user.id));
    const canDel = String(p.userId) === String(this.user.id) || this.isFullAdmin();
    const tagCls = p.tag === 'Urgent' ? 'badge-red' : p.tag === 'Reminder' ? 'badge-amber' : p.tag === 'Event' ? 'badge-blue' : 'badge-green';

    return `
      <article class="post-card">
        <div class="post-head">
          <div class="post-author">
            <img src="${this.resolveImageUrl(p.avatar) || this.avatarFor({ firstName: p.author || 'U', lastName: '' })}" alt="" />
            <div style="min-width:0;">
              <div style="font-weight:600;font-size:0.88rem;">${this.esc(p.author || 'School Admin')}</div>
              <div style="font-size:0.76rem;color:var(--sp-muted);" class="tabular">${this.esc(p.department || 'School-Wide')} · ${this.formatDate(p.time)}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            ${p.pinned ? `<span class="badge badge-blue">Pinned</span>` : ''}
            <span class="badge ${tagCls}">${this.esc(p.tag || 'Announcement')}</span>
          </div>
        </div>

        <div class="post-body">${this.esc(p.content || '')}</div>
        ${p.media ? `<img class="post-media" src="${this.resolveImageUrl(p.media)}" alt="Attachment" loading="lazy" />` : ''}

        <div class="post-actions">
          <button type="button" class="btn btn-ghost btn-sm ${liked ? 'badge-blue' : ''}" onclick="App.likePost('${this.esc(p.id)}')">
            ${liked ? 'Liked' : 'Like'} <span class="tabular">(${likes.length})</span>
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById('cmt-${this.esc(p.id)}').classList.toggle('hidden')">
            Comments <span class="tabular">(${comments.length})</span>
          </button>
          <div style="flex:1;"></div>
          ${canDel ? `<button type="button" class="btn btn-danger btn-sm btn-hold" data-hold-action="deletePost" data-hold-id="${this.esc(p.id)}">Hold to delete</button>` : ''}
        </div>

        <div id="cmt-${this.esc(p.id)}" class="comment-box ${comments.length ? '' : 'hidden'}">
          ${comments.map((c) => `
            <div class="comment-row">
              <div style="flex:1;">
                <strong style="font-size:0.8rem;">${this.esc(c.author || 'Faculty')}</strong>
                <span style="font-size:0.72rem;color:var(--sp-muted);margin-left:6px;" class="tabular">${this.formatDate(c.time)}</span>
                <div style="margin-top:2px;">${this.esc(c.text || '')}</div>
              </div>
            </div>
          `).join('')}
          <form style="display:flex;gap:8px;" onsubmit="App.commentPost(event, '${this.esc(p.id)}')">
            <input class="input" name="text" placeholder="Write a comment..." required style="min-height:36px;" />
            <button type="submit" class="btn btn-primary btn-sm">Reply</button>
          </form>
        </div>
      </article>
    `;
  },

  openPostSheet() {
    this.tempPostMedia = null;
    this.openSheet('New announcement', `
      <form onsubmit="App.savePost(event)">
        <div class="grid-2">
          <div class="field">
            <label class="field-label" for="post-tag">Category</label>
            <select class="select" id="post-tag" name="tag">
              ${window.KCNHS_OPTIONS.postTags.map((t) => `<option value="${t}">${t}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="post-dept">Audience / Department</label>
            <input class="input" id="post-dept" name="department" value="${this.esc(this.isFullAdmin() ? 'School-Wide' : (this.user.department || 'General'))}" />
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="post-content">Message</label>
          <textarea class="textarea" id="post-content" name="content" rows="5" placeholder="Write your announcement clearly..." required></textarea>
        </div>
        <div class="field">
          <label class="field-label" for="post-file">Optional image attachment</label>
          <input class="input" id="post-file" type="file" accept="image/*" onchange="App.handlePostImage(this)" />
          <img id="post-img-preview" class="hidden post-media" alt="Preview" />
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn" onclick="App.closeSheet()">Cancel</button>
          <button type="submit" class="btn btn-primary">Publish</button>
        </div>
      </form>
    `);
  },

  handlePostImage(input) {
    if (!input.files || !input.files[0]) return;
    this.compressImageFile(input.files[0], 1100, 0.72).then((dataUrl) => {
      this.tempPostMedia = dataUrl;
      const prev = document.getElementById('post-img-preview');
      if (prev) { prev.src = dataUrl; prev.classList.remove('hidden'); }
    });
  },

  async savePost(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = await this.api('savePost', {
      tag: fd.get('tag'),
      department: fd.get('department'),
      content: fd.get('content'),
      media: this.tempPostMedia || '',
      mediaType: this.tempPostMedia ? 'image' : ''
    });
    if (res) {
      this.closeSheet();
      this.toast('Announcement published.');
      await this.sync(true);
    }
  },

  async likePost(postId) {
    const res = await this.api('likePost', { postId });
    if (res) {
      const p = this.posts.find((x) => String(x.id) === String(postId));
      if (p) p.likes = res.likes;
      this.renderRoute();
    }
  },

  async commentPost(e, postId) {
    e.preventDefault();
    const input = e.target.querySelector('input[name="text"]');
    const text = input.value.trim();
    if (!text) return;
    const res = await this.api('commentPost', { postId, text });
    if (res) {
      input.value = '';
      await this.sync(true);
      this.renderRoute();
    }
  },

  async deletePost(postId) {
    const res = await this.api('deletePost', { id: postId });
    if (res) {
      this.posts = this.posts.filter((p) => String(p.id) !== String(postId));
      this.toast('Announcement removed.');
      this.renderRoute();
    }
  },

  // --- VIEW 2: MY DEPARTMENT / GROUPS ---
  getVisibleGroups() {
    if (this.isFullAdmin()) return this.groups;
    const uid = String(this.user.id);
    return this.groups.filter((g) => {
      const m = Array.isArray(g.memberIds) ? g.memberIds.map(String) : [];
      return m.includes(uid) || String(g.leaderId) === uid || String(g.assistant1Id) === uid || String(g.assistant2Id) === uid;
    });
  },

  renderGroups(container) {
    const myGroups = this.getVisibleGroups();
    if (!this.activeGroupId && myGroups.length) this.activeGroupId = myGroups[0].id;
    const active = myGroups.find((g) => String(g.id) === String(this.activeGroupId)) || myGroups[0] || null;
    const history = active && Array.isArray(active.chatHistory) ? active.chatHistory : [];

    container.innerHTML = `
      <div class="container">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Department groups</h3>
            <p class="panel-sub tabular">${myGroups.length} group${myGroups.length === 1 ? '' : 's'} accessible</p>
          </div>
          ${(this.isFullAdmin() || this.isDeptHead()) ? `<button type="button" class="btn btn-primary" onclick="App.openCreateGroupSheet()">New group</button>` : ''}
        </div>

        ${myGroups.length === 0 ? `
          <div class="empty-state">
            <h3>No department group assigned yet</h3>
            <p>Ask your Department Head or Principal to add you to your department workspace.</p>
          </div>
        ` : `
          <div class="groups-layout">
            <div class="panel panel-compact">
              <div style="font-size:0.78rem;font-weight:600;color:var(--sp-muted);margin-bottom:8px;">Your groups</div>
              <div style="display:flex;flex-direction:column;gap:4px;">
                ${myGroups.map((g) => `
                  <button type="button" class="nav-item ${active && active.id === g.id ? 'active' : ''}" onclick="App.activeGroupId='${this.esc(g.id)}';App.renderRoute()">
                    <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${this.esc(g.name)}</span>
                    <span class="badge tabular">${(g.memberIds || []).length}</span>
                  </button>
                `).join('')}
              </div>
            </div>

            ${active ? `
              <div class="panel">
                <div class="panel-header" style="margin-bottom:10px;">
                  <div>
                    <h4 class="panel-title">${this.esc(active.name)}</h4>
                    <p class="panel-sub">${this.esc(active.description || 'Department collaboration channel')}</p>
                  </div>
                  <span class="badge badge-blue tabular">${(active.memberIds || []).length} members</span>
                </div>

                <div id="group-chat-stream" class="chat-stream">
                  ${history.length === 0 ? `<p style="margin:auto;color:var(--sp-muted);font-size:0.82rem;">No messages yet. Start the conversation below.</p>` : history.slice(-60).map((m) => `
                    <div class="chat-bubble ${String(m.userId) === String(this.user.id) ? 'mine' : ''}">
                      <div style="font-size:0.75rem;font-weight:600;margin-bottom:2px;">
                        ${this.esc(m.sender || 'Member')}
                        <span style="font-weight:400;color:var(--sp-muted);margin-left:6px;" class="tabular">${this.formatDate(m.time)}</span>
                      </div>
                      <div style="white-space:pre-wrap;word-break:break-word;">${this.esc(m.text || '')}</div>
                    </div>
                  `).join('')}
                </div>

                <form style="display:flex;gap:8px;" onsubmit="App.sendGroupMessage(event, '${this.esc(active.id)}')">
                  <input class="input" name="text" placeholder="Message ${this.esc(active.name)}..." required />
                  <button type="submit" class="btn btn-primary">Send</button>
                </form>
              </div>
            ` : ''}
          </div>
        `}
      </div>
    `;

    const stream = document.getElementById('group-chat-stream');
    if (stream) stream.scrollTop = stream.scrollHeight;
  },

  openCreateGroupSheet() {
    this.openSheet('Create department group', `
      <form onsubmit="App.createGroup(event)">
        <div class="field">
          <label class="field-label" for="grp-name">Group name</label>
          <input class="input" id="grp-name" name="name" placeholder="e.g. Science Department" required />
        </div>
        <div class="field">
          <label class="field-label" for="grp-desc">Description</label>
          <textarea class="textarea" id="grp-desc" name="description" rows="3" placeholder="Purpose of this workspace"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn" onclick="App.closeSheet()">Cancel</button>
          <button type="submit" class="btn btn-primary">Create group</button>
        </div>
      </form>
    `);
  },

  async createGroup(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = await this.api('createGroup', {
      name: fd.get('name'),
      description: fd.get('description'),
      leaderId: this.user.id,
      memberIds: [this.user.id]
    });
    if (res) {
      this.closeSheet();
      this.activeGroupId = res.id;
      this.toast('Group created.');
      await this.sync(true);
      this.renderRoute();
    }
  },

  async sendGroupMessage(e, groupId) {
    e.preventDefault();
    const input = e.target.querySelector('input[name="text"]');
    const text = input.value.trim();
    if (!text) return;
    input.disabled = true;
    const res = await this.api('updateGroup', { id: groupId, chatMessage: { text } });
    input.disabled = false;
    if (res) {
      input.value = '';
      await this.sync(true);
      this.renderRoute();
    }
  },

  // --- VIEW 3: DIRECTORY ---
  renderDirectory(container) {
    const depts = ['All', ...Array.from(new Set(this.users.map((u) => (u.department || '').trim()).filter(Boolean))).sort()];
    const q = this.dirQuery.trim().toLowerCase();
    const filtered = this.users.filter((u) => {
      if (this.dirDept !== 'All' && (u.department || '').trim() !== this.dirDept) return false;
      if (!q) return true;
      const hay = `${u.firstName} ${u.lastName} ${u.email} ${u.department} ${u.position} ${u.subject}`.toLowerCase();
      return hay.includes(q);
    });

    container.innerHTML = `
      <div class="container">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Personnel directory</h3>
            <p class="panel-sub tabular">${filtered.length} of ${this.users.length} personnel</p>
          </div>
          ${this.canDownloadReports() ? `<button type="button" class="btn" onclick="App.exportDirectoryCsv()">Export CSV</button>` : ''}
        </div>

        <div class="grid-2" style="margin-bottom:12px;">
          <input class="input" type="search" placeholder="Search by name, subject, or position..." value="${this.esc(this.dirQuery)}" oninput="App.dirQuery=this.value;App.renderDirectoryListOnly()" />
          <select class="select" onchange="App.dirDept=this.value;App.renderDirectoryListOnly()">
            ${depts.map((d) => `<option value="${this.esc(d)}" ${this.dirDept === d ? 'selected' : ''}>${d === 'All' ? 'All departments' : this.esc(d)}</option>`).join('')}
          </select>
        </div>

        <div id="directory-list-wrap">${this.renderDirectoryTable(filtered)}</div>
      </div>
    `;
  },

  renderDirectoryListOnly() {
    const wrap = document.getElementById('directory-list-wrap');
    if (!wrap) return;
    const q = this.dirQuery.trim().toLowerCase();
    const filtered = this.users.filter((u) => {
      if (this.dirDept !== 'All' && (u.department || '').trim() !== this.dirDept) return false;
      if (!q) return true;
      return `${u.firstName} ${u.lastName} ${u.email} ${u.department} ${u.position} ${u.subject}`.toLowerCase().includes(q);
    });
    wrap.innerHTML = this.renderDirectoryTable(filtered);
  },

  renderDirectoryTable(list) {
    if (!list.length) {
      return `<div class="empty-state"><h3>No matching personnel</h3><p>Try clearing your search filter or selecting All departments.</p></div>`;
    }
    return `
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Department</th>
              <th>Position</th>
              <th>Subject / Grade</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${list.map((u) => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <img src="${this.avatarFor(u)}" alt="" style="width:32px;height:32px;border-radius:999px;object-fit:cover;background:var(--sp-rail);" />
                    <div>
                      <div style="font-weight:600;">${this.esc(u.firstName)} ${this.esc(u.lastName)}</div>
                      <div style="font-size:0.75rem;color:var(--sp-muted);">${this.esc(u.email)}</div>
                    </div>
                  </div>
                </td>
                <td>${this.esc(u.department || '—')}</td>
                <td>${this.esc(u.position || u.role || '—')}</td>
                <td>${this.esc([u.subject, u.gradeLevel].filter(Boolean).join(' · ') || '—')}</td>
                <td style="text-align:right;"><button type="button" class="btn btn-sm" onclick="App.viewUserProfile('${this.esc(u.id)}')">View</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  viewUserProfile(userId) {
    const u = this.users.find((x) => String(x.id) === String(userId));
    if (!u) return;
    this.openSheet('Personnel profile', `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">
        <img src="${this.avatarFor(u)}" alt="" style="width:60px;height:60px;border-radius:999px;object-fit:cover;border:1px solid var(--sp-line);" />
        <div>
          <h4 style="margin:0;font-size:1.05rem;">${this.esc(u.firstName)} ${this.esc(u.lastName)}</h4>
          <p style="margin:2px 0 0;font-size:0.82rem;color:var(--sp-muted);">${this.esc(u.position || u.role)} · ${this.esc(u.department || 'General')}</p>
          <p style="margin:2px 0 0;font-size:0.78rem;color:var(--sp-muted);">${this.esc(u.email)}</p>
        </div>
      </div>
      <div class="grid-2">
        <div class="panel panel-compact">
          <div style="font-size:0.76rem;font-weight:600;color:var(--sp-muted);margin-bottom:8px;">Work assignment</div>
          <div style="font-size:0.84rem;display:flex;flex-direction:column;gap:6px;">
            <div><strong>Designation:</strong> ${this.esc(u.designation || '—')}</div>
            ${u.advisorySection ? `<div><strong>Advisory:</strong> ${this.esc(u.advisorySection)}</div>` : ''}
            ${u.officeAndTask ? `<div><strong>Office &amp; task:</strong> ${this.esc(u.officeAndTask)}</div>` : ''}
            <div><strong>Subject:</strong> ${this.esc(u.subject || '—')}</div>
            <div><strong>Grade level:</strong> ${this.esc(u.gradeLevel || '—')}</div>
          </div>
        </div>
        <div class="panel panel-compact">
          <div style="font-size:0.76rem;font-weight:600;color:var(--sp-muted);margin-bottom:8px;">Contact &amp; background</div>
          <div style="font-size:0.84rem;display:flex;flex-direction:column;gap:6px;">
            <div><strong>Contact:</strong> ${this.esc(u.contactNumber || '—')}</div>
            <div><strong>Education:</strong> ${this.esc(u.education || '—')}</div>
            <div><strong>Blood type:</strong> ${this.esc(u.bloodType || '—')}</div>
            <div style="font-size:0.74rem;color:var(--sp-muted);margin-top:4px;">Government IDs and home address are kept private.</div>
          </div>
        </div>
      </div>
    `);
  },

  exportDirectoryCsv() {
    const headers = ['First Name', 'Last Name', 'Email', 'Department', 'Position', 'Designation', 'Subject', 'Grade Level', 'Contact'];
    const rows = this.users.map((u) => [u.firstName, u.lastName, u.email, u.department, u.position, u.designation, u.subject, u.gradeLevel, u.contactNumber]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    this.downloadBlob(csv, 'KCNHS_Personnel_Directory.csv', 'text/csv;charset=utf-8;');
    this.toast('Directory exported.');
  },

  // --- VIEW 4: REPORTS & ANALYTICS ---
  renderReports(container) {
    const activeSY = this.settings.activeSchoolYear || '2026-2027';
    const visibleTypes = this.reportTypes.filter((t) => t.status !== 'hidden' && t.category !== 'DRRM');
    const syReports = this.reports.filter((r) => (!r.schoolYear || r.schoolYear === activeSY) && r.typeId !== 'drrm_incident');
    const myCount = syReports.filter((r) => String(r.userId) === String(this.user.id)).length;
    const contributors = new Set(syReports.map((r) => String(r.userId))).size;

    container.innerHTML = `
      <div class="container">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Reports &amp; Analytics</h3>
            <p class="panel-sub tabular">Active School Year: ${this.esc(activeSY)}</p>
          </div>
          <button type="button" class="btn btn-primary" onclick="App.openSubmitReportSheet()">Submit report</button>
        </div>

        <div class="summary-strip">
          <div class="summary-cell"><div class="summary-val">${syReports.length}</div><div class="summary-lbl">Submissions (${this.esc(activeSY)})</div></div>
          <div class="summary-cell"><div class="summary-val">${myCount}</div><div class="summary-lbl">Your submissions</div></div>
          <div class="summary-cell"><div class="summary-val">${contributors}</div><div class="summary-lbl">Reporting personnel</div></div>
          <div class="summary-cell"><div class="summary-val">${visibleTypes.length}</div><div class="summary-lbl">Active report templates</div></div>
        </div>

        <div class="grid-3">
          ${visibleTypes.map((t) => {
            const subs = syReports.filter((r) => r.typeId === t.id);
            const totalMetric = subs.reduce((acc, r) => acc + (Number(r.metricValue) || 0), 0);
            const pct = this.users.length ? Math.min(100, Math.round((new Set(subs.map((s) => s.userId)).size / this.users.length) * 100)) : 0;
            return `
              <div class="panel panel-compact" style="display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div>
                    <div style="font-weight:600;font-size:0.9rem;">${this.esc(t.label)}</div>
                    <div style="font-size:0.76rem;color:var(--sp-muted);" class="tabular">${subs.length} submission${subs.length === 1 ? '' : 's'}</div>
                  </div>
                  <span class="badge badge-blue tabular">${totalMetric.toLocaleString()} ${this.esc(t.unit || '')}</span>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:var(--sp-muted);margin-bottom:4px;">
                    <span>Participation</span><span class="tabular">${pct}%</span>
                  </div>
                  <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                </div>
                <div style="display:flex;gap:6px;margin-top:auto;">
                  <button type="button" class="btn btn-sm" style="flex:1;" onclick="App.openReportDetail('${this.esc(t.id)}')">View details</button>
                  <button type="button" class="btn btn-sm" onclick="App.downloadTemplate('${this.esc(t.id)}')">Template</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  openReportDetail(typeId) {
    const t = this.reportTypes.find((x) => x.id === typeId);
    if (!t) return;
    const activeSY = this.settings.activeSchoolYear || '2026-2027';
    const subs = this.reports.filter((r) => r.typeId === typeId && (!r.schoolYear || r.schoolYear === activeSY));

    this.openSheet(t.label, `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
        <span class="badge badge-blue tabular">${subs.length} submissions in SY ${this.esc(activeSY)}</span>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm" onclick="App.downloadTemplate('${this.esc(t.id)}')">Download template</button>
          ${this.canDownloadReports() && subs.length ? `<button type="button" class="btn btn-sm btn-primary" onclick="App.exportReportSummaryCsv('${this.esc(t.id)}')">Export CSV</button>` : ''}
        </div>
      </div>
      ${subs.length === 0 ? `<div class="empty-state"><h3>No submissions yet</h3><p>Download the Excel template, fill in your data, and submit it here.</p></div>` : `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Submitted by</th><th>Value</th><th>File</th><th>Date</th></tr></thead>
            <tbody>
              ${subs.map((r) => `
                <tr>
                  <td>${this.esc(r.user || 'Faculty')}</td>
                  <td class="tabular"><strong>${Number(r.metricValue || 0).toLocaleString()}</strong> ${this.esc(r.unit || '')}</td>
                  <td>${r.fileUrl ? `<a href="${this.esc(r.fileUrl)}" target="_blank" rel="noopener">${this.esc(r.fileName || 'Open file')}</a>` : this.esc(r.fileName || '—')}</td>
                  <td class="tabular">${this.formatDate(r.date)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    `);
  },

  openSubmitReportSheet(defaultTypeId) {
    this.tempReportFile = null;
    this.tempReportStats = null;
    const activeTypes = this.reportTypes.filter((t) => t.status !== 'hidden');
    const selected = defaultTypeId || (activeTypes[0] && activeTypes[0].id) || 'learner_profile';

    this.openSheet('Submit report', `
      <form onsubmit="App.submitReport(event)">
        <div class="field">
          <label class="field-label" for="rep-type">Report type</label>
          <select class="select" id="rep-type" name="typeId" required>
            ${activeTypes.map((t) => `<option value="${this.esc(t.id)}" ${t.id === selected ? 'selected' : ''}>${this.esc(t.label)}</option>`).join('')}
          </select>
        </div>
        <div style="margin-bottom:14px;">
          <button type="button" class="btn btn-sm" onclick="App.downloadTemplate(document.getElementById('rep-type').value)">Download Excel template (.xlsx)</button>
        </div>
        <div class="field">
          <label class="field-label" for="rep-file">Upload completed Excel or CSV file</label>
          <input class="input" id="rep-file" type="file" accept=".xlsx,.xls,.csv" onchange="App.handleReportFile(this)" />
          <div id="rep-parse-status" style="font-size:0.78rem;color:var(--sp-muted);">Select a file to auto-calculate unique rows and analytics.</div>
        </div>
        <div class="field">
          <label class="field-label" for="rep-metric">Total value</label>
          <input class="input tabular" id="rep-metric" name="metricValue" type="number" min="0" step="any" placeholder="Auto-calculated or enter count" required />
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn" onclick="App.closeSheet()">Cancel</button>
          <button type="submit" id="rep-submit-btn" class="btn btn-primary">Submit report</button>
        </div>
      </form>
    `);
  },

  async loadSheetJS() {
    if (window.XLSX) return true;
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload = () => resolve(true);
      s.onerror = () => { this.toast('Excel library could not load while offline.', true); reject(new Error('SheetJS load failed')); };
      document.head.appendChild(s);
    });
  },

  async downloadTemplate(typeId) {
    const typeDef = this.reportTypes.find((t) => t.id === typeId);
    if (!typeDef) return;
    const headers = Array.isArray(typeDef.headers) && typeDef.headers.length ? typeDef.headers : ['Column 1', 'Column 2'];
    const sample = window.KCNHS_REPORTS.sampleRowFor(typeDef);
    try {
      await this.loadSheetJS();
      const ws = XLSX.utils.aoa_to_sheet([headers, sample, sample, sample]);
      ws['!cols'] = headers.map((h, i) => ({ wch: Math.max(h.length + 2, String(sample[i]).length + 2, 12) }));
      const wb = XLSX.utils.book_new();
      const sheetName = typeDef.label.slice(0, 31);
      XLSX.utils.book_append_sheet(wb, ws, sheetName);

      const guide = [
        ['HOW TO USE THIS TEMPLATE'],
        ['Step', 'Guideline'],
        ['1. Data entry', `Enter records in the "${sheetName}" tab and overwrite the sample rows.`],
        ['2. Keep headers intact', 'Do not rename or remove Row 1 column headers.'],
        ['3. Numbers & dates', 'Use plain numbers and YYYY-MM-DD dates.'],
        ['4. Keep filename', `Keep "${typeDef.label}" in the file name when saving.`]
      ];
      const wsGuide = XLSX.utils.aoa_to_sheet(guide);
      wsGuide['!cols'] = [{ wch: 24 }, { wch: 76 }];
      XLSX.utils.book_append_sheet(wb, wsGuide, 'Tutorial & Instructions');
      XLSX.writeFile(wb, `${typeDef.label}.xlsx`);
      this.toast(`Downloaded ${typeDef.label}.xlsx`);
    } catch (e) {
      const csv = [headers, sample].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      this.downloadBlob(csv, `${typeDef.label}.csv`, 'text/csv;charset=utf-8;');
      this.toast('Downloaded CSV template.');
    }
  },

  async handleReportFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const typeId = document.getElementById('rep-type').value;
    const statusEl = document.getElementById('rep-parse-status');
    const metricEl = document.getElementById('rep-metric');
    statusEl.textContent = 'Reading file...';

    // Capture base64 for Drive upload
    const b64Reader = new FileReader();
    b64Reader.onload = () => { this.tempReportFile = { name: file.name, data: b64Reader.result }; };
    b64Reader.readAsDataURL(file);

    try {
      await this.loadSheetJS();
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
      const parsed = window.KCNHS_REPORTS.parseWorkbook(wb, typeId);
      this.tempReportStats = parsed.stats;
      metricEl.value = parsed.value;
      statusEl.textContent = `Calculated ${parsed.value} unique entries${parsed.duplicatesFiltered ? ` (${parsed.duplicatesFiltered} duplicates filtered)` : ''}.`;
    } catch (e) {
      statusEl.textContent = 'Could not auto-parse file. You may enter the total count manually.';
    }
  },

  async submitReport(e) {
    e.preventDefault();
    const btn = document.getElementById('rep-submit-btn');
    btn.disabled = true;
    btn.textContent = 'Submitting...';
    const fd = new FormData(e.target);
    const typeId = fd.get('typeId');
    const typeDef = this.reportTypes.find((t) => t.id === typeId) || { label: typeId, unit: 'records' };

    const res = await this.api('submitReport', {
      typeId,
      typeLabel: typeDef.label,
      metricValue: Number(fd.get('metricValue')) || 0,
      unit: typeDef.unit || 'records',
      fileName: this.tempReportFile ? this.tempReportFile.name : '',
      fileData: this.tempReportFile ? this.tempReportFile.data : '',
      stats: this.tempReportStats || '',
      schoolYear: this.settings.activeSchoolYear || '2026-2027'
    });
    btn.disabled = false;
    btn.textContent = 'Submit report';

    if (res) {
      this.closeSheet();
      this.toast('Report submitted.');
      await this.sync(true);
      this.renderRoute();
    }
  },

  exportReportSummaryCsv(typeId) {
    const subs = this.reports.filter((r) => r.typeId === typeId);
    const headers = ['Submitted By', 'Value', 'Unit', 'School Year', 'File Name', 'Date'];
    const rows = subs.map((r) => [r.user, r.metricValue, r.unit, r.schoolYear || this.settings.activeSchoolYear, r.fileName, r.date]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    this.downloadBlob(csv, `${typeId}_summary.csv`, 'text/csv;charset=utf-8;');
    this.toast('Report summary exported.');
  },

  // --- VIEW 5: DRRM CORNER ---
  renderDrrm(container) {
    const activeSY = this.settings.activeSchoolYear || '2026-2027';
    const incidents = this.reports
      .filter((r) => r.typeId === 'drrm_incident' && (!r.schoolYear || r.schoolYear === activeSY))
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    container.innerHTML = `
      <div class="container">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">DRRM Corner</h3>
            <p class="panel-sub tabular">School safety &amp; incident monitoring · SY ${this.esc(activeSY)}</p>
          </div>
          <button type="button" class="btn btn-primary" onclick="App.openSubmitReportSheet('drrm_incident')">Log DRRM report</button>
        </div>

        <div class="summary-strip">
          <div class="summary-cell"><div class="summary-val">${incidents.length}</div><div class="summary-lbl">Logged reports</div></div>
          <div class="summary-cell"><div class="summary-val">${incidents.reduce((a, r) => a + (Number(r.metricValue) || 0), 0)}</div><div class="summary-lbl">Total incidents</div></div>
          <div class="summary-cell"><div class="summary-val">${this.esc(activeSY)}</div><div class="summary-lbl">Active school year</div></div>
          <div class="summary-cell"><div class="summary-val">${this.isDrrm() ? 'DRRM' : 'Admin'}</div><div class="summary-lbl">Your access role</div></div>
        </div>

        ${incidents.length === 0 ? `
          <div class="empty-state">
            <h3>No DRRM incidents recorded</h3>
            <p>Download the DRRM template or log a new incident report whenever an event occurs.</p>
            <button type="button" class="btn btn-primary" onclick="App.openSubmitReportSheet('drrm_incident')">Log incident report</button>
          </div>
        ` : `
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Reported by</th><th>Count</th><th>File</th><th>Date</th></tr></thead>
              <tbody>
                ${incidents.map((r) => `
                  <tr>
                    <td>${this.esc(r.user || 'Coordinator')}</td>
                    <td class="tabular"><strong>${Number(r.metricValue || 0)}</strong> incidents</td>
                    <td>${r.fileUrl ? `<a href="${this.esc(r.fileUrl)}" target="_blank" rel="noopener">${this.esc(r.fileName || 'Open')}</a>` : this.esc(r.fileName || '—')}</td>
                    <td class="tabular">${this.formatDate(r.date)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  },

  // --- VIEW 6: MY PROFILE (4 Clean Segmented Tabs — Admin Controls Separated) ---
  renderProfile(container) {
    const u = this.user;
    const pushPrefs = window.PortalPWA.getPushPrefs();
    const tutDisabled = window.PortalTutorial.isDisabled();
    const privBadge = `<span class="badge badge-amber">Private</span>`;
    const adminUrl = window.KCNHS_CONFIG.ADMIN_CONSOLE_URL;

    container.innerHTML = `
      <div class="container-narrow">
        <div class="panel" style="margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:14px;">
            <label style="cursor:pointer;position:relative;display:block;">
              <img id="profile-avatar-preview" src="${this.avatarFor(u)}" alt="Profile avatar" style="width:64px;height:64px;border-radius:999px;object-fit:cover;border:1px solid var(--sp-line);" />
              <input type="file" class="hidden" accept="image/*" onchange="App.handleAvatarUpload(this)" />
            </label>
            <div>
              <h3 style="margin:0;font-size:1.05rem;font-weight:700;">${this.esc(u.firstName)} ${this.esc(u.lastName)}</h3>
              <p style="margin:2px 0 0;font-size:0.82rem;color:var(--sp-muted);">${this.esc(u.position || u.role)} · ${this.esc(u.department || 'General')}</p>
              <span class="mono" style="font-size:0.74rem;color:var(--sp-muted);">${this.esc(u.id)}</span>
            </div>
          </div>
          ${this.canOpenAdminConsole() ? `
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="badge badge-blue">${this.adminScope.level === 'dept_head' ? 'Dept Head Console' : 'Admin Console'}</span>
              ${adminUrl ? `<a class="btn btn-sm" href="${this.esc(adminUrl)}" target="_blank" rel="noopener">Open Admin</a>` : `<span style="font-size:0.76rem;color:var(--sp-muted);">Separate private console</span>`}
            </div>
          ` : ''}
        </div>

        <div class="seg-tabs" role="tablist">
          <button type="button" class="seg-tab ${this.profileTab === 'personal' ? 'active' : ''}" onclick="App.profileTab='personal';App.renderRoute()">Personal</button>
          <button type="button" class="seg-tab ${this.profileTab === 'work' ? 'active' : ''}" onclick="App.profileTab='work';App.renderRoute()">Work &amp; IDs</button>
          <button type="button" class="seg-tab ${this.profileTab === 'security' ? 'active' : ''}" onclick="App.profileTab='security';App.renderRoute()">Security</button>
          <button type="button" class="seg-tab ${this.profileTab === 'app' ? 'active' : ''}" onclick="App.profileTab='app';App.renderRoute()">App &amp; Alerts</button>
        </div>

        ${this.profileTab === 'personal' ? `
          <form class="panel" onsubmit="App.saveProfileSection(event)">
            <div class="grid-2">
              <div class="field"><label class="field-label">First name</label><input class="input" name="firstName" value="${this.esc(u.firstName || '')}" required /></div>
              <div class="field"><label class="field-label">Last name</label><input class="input" name="lastName" value="${this.esc(u.lastName || '')}" required /></div>
              <div class="field"><label class="field-label">Middle name</label><input class="input" name="middleName" value="${this.esc(u.middleName || '')}" /></div>
              <div class="field"><label class="field-label">Birthday</label><input class="input" type="date" name="birthday" value="${u.birthday ? String(u.birthday).split('T')[0] : ''}" /></div>
              <div class="field"><label class="field-label">Age</label><input class="input tabular" type="number" name="age" value="${this.esc(u.age || '')}" /></div>
              <div class="field">
                <label class="field-label">Sex / Gender</label>
                <select class="select" name="gender">
                  <option value="">Select...</option>
                  <option value="Male" ${u.gender === 'Male' ? 'selected' : ''}>Male</option>
                  <option value="Female" ${u.gender === 'Female' ? 'selected' : ''}>Female</option>
                </select>
              </div>
              <div class="field"><label class="field-label">Blood type</label><input class="input" name="bloodType" value="${this.esc(u.bloodType || '')}" /></div>
              <div class="field"><label class="field-label">Ethnicity</label><input class="input" name="ethnicity" value="${this.esc(u.ethnicity || '')}" /></div>
              <div class="field"><label class="field-label">Height (m)</label><input class="input tabular" type="number" step="0.01" name="heightInfo" value="${this.esc(u.heightInfo || '')}" /></div>
              <div class="field"><label class="field-label">Weight (kg)</label><input class="input tabular" type="number" step="0.1" name="weightInfo" value="${this.esc(u.weightInfo || '')}" /></div>
            </div>
            <div class="field">
              <label class="field-label">Educational attainment</label>
              <select class="select" name="education">
                <option value="">Select educational attainment</option>
                ${window.KCNHS_OPTIONS.education.map((e) => `<option value="${this.esc(e)}" ${u.education === e ? 'selected' : ''}>${this.esc(e)}</option>`).join('')}
              </select>
            </div>
            <div class="grid-2">
              <div class="field"><label class="field-label">Personal email</label><input class="input" type="email" name="personalEmail" value="${this.esc(u.personalEmail || '')}" /></div>
              <div class="field"><label class="field-label">Contact number</label><input class="input tabular" type="tel" name="contactNumber" value="${this.esc(u.contactNumber || '')}" /></div>
            </div>
            <div class="field">
              <label class="field-label">Home address ${privBadge}</label>
              <textarea class="textarea" name="homeAddress" rows="2">${this.esc(u.homeAddress || '')}</textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-primary">Save changes</button></div>
          </form>
        ` : ''}

        ${this.profileTab === 'work' ? `
          <form class="panel" onsubmit="App.saveProfileSection(event)">
            <div class="grid-2">
              <div class="field"><label class="field-label">Department</label><input class="input" name="department" value="${this.esc(u.department || '')}" /></div>
              <div class="field"><label class="field-label">Subject handled</label><input class="input" name="subject" value="${this.esc(u.subject || '')}" /></div>
              <div class="field">
                <label class="field-label">Designation</label>
                <select class="select" name="designation">
                  <option value="">Select designation</option>
                  ${window.KCNHS_OPTIONS.designations.map((d) => `<option value="${this.esc(d)}" ${u.designation === d ? 'selected' : ''}>${this.esc(d)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field-label">Grade level handled</label>
                <select class="select" name="gradeLevel">
                  <option value="">Select grade level</option>
                  ${window.KCNHS_OPTIONS.gradeLevels.map((g) => `<option value="${this.esc(g)}" ${u.gradeLevel === g || ('Grade ' + u.gradeLevel) === g ? 'selected' : ''}>${this.esc(g)}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label class="field-label">Advisory section</label><input class="input" name="advisorySection" value="${this.esc(u.advisorySection || '')}" placeholder="e.g. Grade 10 - Ruby" /></div>
              <div class="field"><label class="field-label">Office &amp; task (Staff)</label><input class="input" name="officeAndTask" value="${this.esc(u.officeAndTask || '')}" /></div>
            </div>

            <div style="border-top:1px solid var(--sp-line);margin:14px 0 12px;padding-top:14px;">
              <div style="font-size:0.82rem;font-weight:600;margin-bottom:10px;display:flex;align-items:center;gap:8px;">Government &amp; agency IDs ${privBadge}</div>
              <div class="grid-2">
                <div class="field"><label class="field-label">PhilHealth ID</label><input class="input mono" name="philHealth" value="${this.esc(u.philHealth || '')}" /></div>
                <div class="field"><label class="field-label">GSIS No.</label><input class="input mono" name="gsis" value="${this.esc(u.gsis || '')}" /></div>
                <div class="field"><label class="field-label">UMID</label><input class="input mono" name="umid" value="${this.esc(u.umid || '')}" /></div>
                <div class="field"><label class="field-label">Pag-IBIG No.</label><input class="input mono" name="pagIbig" value="${this.esc(u.pagIbig || '')}" /></div>
                <div class="field"><label class="field-label">TIN</label><input class="input mono" name="tin" value="${this.esc(u.tin || '')}" /></div>
                <div class="field"><label class="field-label">PhilSys No.</label><input class="input mono" name="philSys" value="${this.esc(u.philSys || '')}" /></div>
                <div class="field"><label class="field-label">PRC No.</label><input class="input mono" name="prc" value="${this.esc(u.prc || '')}" /></div>
                <div class="field"><label class="field-label">Agency No.</label><input class="input mono" name="agencyNo" value="${this.esc(u.agencyNo || '')}" /></div>
                <div class="field"><label class="field-label">Employee No.</label><input class="input mono" name="employeeNo" value="${this.esc(u.employeeNo || '')}" /></div>
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-primary">Save changes</button></div>
          </form>
        ` : ''}

        ${this.profileTab === 'security' ? `
          <form class="panel" onsubmit="App.savePassword(event)">
            <div class="field">
              <label class="field-label">Account email</label>
              <input class="input" value="${this.esc(u.email)}" readonly />
            </div>
            <div class="field">
              <label class="field-label" for="pw-cur">Current password</label>
              <div class="pw-wrap">
                <input class="input" id="pw-cur" name="currentPassword" type="password" required />
                <button type="button" class="pw-toggle" onclick="App.togglePw('pw-cur', this)">Show</button>
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="pw-new">New password</label>
                <div class="pw-wrap">
                  <input class="input" id="pw-new" name="newPassword" type="password" minlength="6" required />
                  <button type="button" class="pw-toggle" onclick="App.togglePw('pw-new', this)">Show</button>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="pw-cnf">Confirm new password</label>
                <input class="input" id="pw-cnf" name="confirmPassword" type="password" minlength="6" required />
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;"><button type="submit" class="btn btn-primary">Update password</button></div>
          </form>
        ` : ''}

        ${this.profileTab === 'app' ? `
          <div class="panel" style="display:flex;flex-direction:column;gap:16px;">
            <div>
              <h4 class="panel-title">Closed-app notifications</h4>
              <p class="panel-sub">Receive urgent bulletins, report reminders, and DRRM alerts even when the browser is closed.</p>
              <div style="display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap;">
                <select id="push-hour" class="select" style="width:auto;">
                  ${[6,7,8,9,12,15,17,19].map((h) => `<option value="${h}" ${pushPrefs.reminderHour === h ? 'selected' : ''}>Daily reminder at ${h > 12 ? h - 12 : h}:00 ${h >= 12 ? 'PM' : 'AM'}</option>`).join('')}
                </select>
                ${pushPrefs.enabled
                  ? `<button type="button" class="btn btn-danger btn-sm" onclick="App.togglePush(false)">Turn off notifications</button>`
                  : `<button type="button" class="btn btn-primary btn-sm" onclick="App.togglePush(true)">Enable notifications</button>`}
              </div>
            </div>

            <div style="border-top:1px solid var(--sp-line);padding-top:14px;">
              <h4 class="panel-title">Walk-Along interactive guide</h4>
              <p class="panel-sub">Highlight key navigation sections anytime.</p>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;flex-wrap:wrap;">
                <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;cursor:pointer;">
                  <input type="checkbox" data-tutorial-disable-toggle ${tutDisabled ? 'checked' : ''} onchange="PortalTutorial.setDisabled(this.checked)" />
                  <span>Hide welcome tour on startup</span>
                </label>
                <button type="button" class="btn btn-sm" onclick="PortalTutorial.start()">Replay tour</button>
              </div>
            </div>

            <div style="border-top:1px solid var(--sp-line);padding-top:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div>
                <h4 class="panel-title">Install on this device</h4>
                <p class="panel-sub">Launch fullscreen from your home screen with offline caching.</p>
              </div>
              <button type="button" class="btn btn-sm" onclick="PortalPWA.handleInstallButtonClick()">Install app</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  },

  handleAvatarUpload(input) {
    if (!input.files || !input.files[0]) return;
    this.compressImageFile(input.files[0], 320, 0.78).then(async (dataUrl) => {
      this.tempAvatar = dataUrl;
      const img = document.getElementById('profile-avatar-preview');
      if (img) img.src = dataUrl;
      const res = await this.api('updateProfile', { id: this.user.id, avatar: dataUrl });
      if (res && res.user) {
        this.user = res.user;
        this.saveAuth(this.token, this.user, this.adminScope);
        this.applyChrome();
        this.toast('Profile photo updated.');
      }
    });
  },

  async saveProfileSection(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const patch = { id: this.user.id, profileCompleted: true };
    for (const [k, v] of fd.entries()) patch[k] = v;
    const res = await this.api('updateProfile', patch);
    if (res && res.user) {
      this.user = res.user;
      this.saveAuth(this.token, this.user, this.adminScope);
      this.applyChrome();
      this.toast('Profile saved.');
    }
  },

  async savePassword(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const np = fd.get('newPassword');
    if (np !== fd.get('confirmPassword')) {
      return this.toast('New passwords do not match.', true);
    }
    const res = await this.api('changePassword', {
      currentPassword: fd.get('currentPassword'),
      newPassword: np
    });
    if (res) {
      e.target.reset();
      this.toast('Password updated.');
    }
  },

  async togglePush(enable) {
    const hourEl = document.getElementById('push-hour');
    const hour = hourEl ? Number(hourEl.value) : 8;
    const out = enable
      ? await window.PortalPWA.enablePush(this.user, hour)
      : await window.PortalPWA.disablePush();
    this.toast(out.message, !out.ok);
    this.renderRoute();
  },

  // --- SHARED UTILITIES ---
  openSheet(title, html) {
    document.getElementById('sheet-title').textContent = title;
    document.getElementById('sheet-body').innerHTML = html;
    document.getElementById('sheet-backdrop').classList.remove('hidden');
  },

  closeSheet() {
    document.getElementById('sheet-backdrop').classList.add('hidden');
  },

  bindHoldButtons(root) {
    root.querySelectorAll('.btn-hold').forEach((btn) => {
      let timer = null;
      const cancel = () => { if (timer) { clearTimeout(timer); timer = null; } btn.classList.remove('holding'); };
      const start = (e) => {
        if (e.type === 'pointerdown' && e.button !== 0 && e.pointerType === 'mouse') return;
        cancel();
        void btn.offsetWidth;
        btn.classList.add('holding');
        timer = setTimeout(() => {
          timer = null;
          btn.classList.remove('holding');
          if (btn.dataset.holdAction === 'deletePost') this.deletePost(btn.dataset.holdId);
        }, 1500);
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', cancel);
      btn.addEventListener('pointerleave', cancel);
      btn.addEventListener('pointercancel', cancel);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  },

  compressImageFile(file, maxW = 900, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxW) { h = Math.round(h * (maxW / w)); w = maxW; }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  resolveImageUrl(url) {
    if (!url) return '';
    const s = String(url);
    if (s.startsWith('data:') || s.startsWith('blob:')) return s;
    const m = s.match(/\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (s.includes('drive.google.com') && m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800`;
    return s;
  },

  avatarFor(u) {
    if (u && u.avatar) return this.resolveImageUrl(u.avatar);
    const initials = `${(u && u.firstName && u.firstName[0]) || 'U'}${(u && u.lastName && u.lastName[0]) || ''}`.toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#dbeafe"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#1e3a8a" font-family="Inter,sans-serif" font-size="28" font-weight="700">${initials}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  },

  formatDate(str) {
    if (!str) return '';
    const d = new Date(str);
    if (isNaN(d.getTime())) return String(str);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  },

  downloadBlob(content, fileName, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  },

  toast(msg, isError = false) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast show${isError ? ' error' : ''}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
