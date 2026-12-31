/* KCNHS School Portal — Interactive Walk-Along Spotlight Tutorial (Adapted from RSTF SOX) */

window.PortalTutorial = {
  STORAGE_KEY: 'kcnhs_tutorial_disabled',
  active: false,
  stepIndex: 0,
  steps: [],
  boundResize: null,

  isMobileMode() {
    return window.innerWidth < 900;
  },

  isDisabled() {
    try { return localStorage.getItem(this.STORAGE_KEY) === '1'; } catch (e) { return false; }
  },

  setDisabled(val) {
    try {
      if (val) localStorage.setItem(this.STORAGE_KEY, '1');
      else localStorage.removeItem(this.STORAGE_KEY);
    } catch (e) {}
    document.querySelectorAll('[data-tutorial-disable-toggle]').forEach((cb) => {
      cb.checked = Boolean(val);
    });
  },

  buildSteps() {
    const mob = this.isMobileMode();
    const sel = (route) => mob
      ? `.bnav-btn[data-route="${route}"]`
      : `.nav-item[data-route="${route}"]`;

    const list = [
      {
        selector: sel('home'),
        title: 'Bulletin Board',
        body: 'Read school-wide announcements, pinned reminders, and department updates. Filter by tag or add comments right inline.',
        route: 'home'
      },
      {
        selector: sel('groups'),
        title: 'My Department',
        body: 'Collaborate with your department team, view rosters, and chat without losing typed messages during background refreshes.',
        route: 'groups'
      },
      {
        selector: sel('directory'),
        title: 'Personnel Directory',
        body: 'Search faculty and staff by name, department, or subject. Sensitive government IDs stay private to each user and school leadership.',
        route: 'directory'
      },
      {
        selector: sel('reports'),
        title: 'Reports & Analytics',
        body: 'Download ready-to-fill Excel templates with sample rows, upload completed sheets for instant auto-calculation, and track School Year progress.',
        route: 'reports'
      }
    ];

    if (window.App && App.canSeeDrrm && App.canSeeDrrm()) {
      list.push({
        selector: sel('drrm'),
        title: 'DRRM Corner',
        body: 'Log school safety incidents quickly with severity tags and review DRRM analytics for the active School Year.',
        route: 'drrm'
      });
    }

    list.push({
      selector: sel('profile'),
      title: 'Profile, Alerts & Install',
      body: 'Update your personal and work records in organized tabs, change your password, turn on closed-app push alerts, or replay this tour anytime.',
      route: 'profile'
    });

    return list;
  },

  maybeOfferOnStartup() {
    if (this.isDisabled() || this.active) return;
    if (window.App && App.settings && App.settings.tutorialDefault === false) return;
    const picker = document.getElementById('tutorial-picker');
    if (picker) picker.classList.remove('hidden');
  },

  closePicker(dontShowAgain) {
    if (dontShowAgain) this.setDisabled(true);
    const picker = document.getElementById('tutorial-picker');
    if (picker) picker.classList.add('hidden');
  },

  start() {
    this.closePicker(false);
    this.steps = this.buildSteps();
    this.stepIndex = 0;
    this.active = true;
    const backdrop = document.getElementById('tutorial-backdrop');
    if (backdrop) backdrop.classList.remove('hidden');

    if (!this.boundResize) {
      this.boundResize = () => { if (this.active) this.positionCurrent(); };
      window.addEventListener('resize', this.boundResize);
    }
    this.renderStep();
  },

  stop(markDisabled) {
    if (markDisabled) this.setDisabled(true);
    this.active = false;
    const backdrop = document.getElementById('tutorial-backdrop');
    if (backdrop) backdrop.classList.add('hidden');
  },

  next() {
    if (this.stepIndex + 1 < this.steps.length) {
      this.stepIndex++;
      this.renderStep();
    } else {
      this.stop(true);
      if (window.App) App.toast('Walkthrough complete. Replay anytime from Profile.');
    }
  },

  prev() {
    if (this.stepIndex > 0) {
      this.stepIndex--;
      this.renderStep();
    }
  },

  renderStep() {
    const step = this.steps[this.stepIndex];
    if (!step) return this.stop(false);
    if (window.App && step.route) App.navigate(step.route, { skipRenderIfSame: true });

    const badge = document.getElementById('tutorial-step-badge');
    const title = document.getElementById('tutorial-step-title');
    const body = document.getElementById('tutorial-step-body');
    const prevBtn = document.getElementById('tutorial-prev-btn');
    const nextBtn = document.getElementById('tutorial-next-btn');

    if (badge) badge.textContent = `Step ${this.stepIndex + 1} of ${this.steps.length}`;
    if (title) title.textContent = step.title;
    if (body) body.textContent = step.body;
    if (prevBtn) prevBtn.disabled = this.stepIndex === 0;
    if (nextBtn) nextBtn.textContent = this.stepIndex + 1 === this.steps.length ? 'Finish' : 'Next';

    requestAnimationFrame(() => this.positionCurrent());
  },

  positionCurrent() {
    const step = this.steps[this.stepIndex];
    const ring = document.getElementById('tutorial-ring');
    const card = document.getElementById('tutorial-card');
    if (!step || !ring || !card) return;

    const target = document.querySelector(step.selector);
    if (!target || target.classList.contains('hidden')) {
      ring.style.top = '12px';
      ring.style.left = '12px';
      ring.style.width = '0px';
      ring.style.height = '0px';
      card.style.left = '12px';
      card.style.top = '80px';
      return;
    }

    const r = target.getBoundingClientRect();
    const pad = 4;
    ring.style.top = `${Math.max(4, r.top - pad)}px`;
    ring.style.left = `${Math.max(4, r.left - pad)}px`;
    ring.style.width = `${r.width + pad * 2}px`;
    ring.style.height = `${r.height + pad * 2}px`;

    const cardW = Math.min(340, window.innerWidth - 24);
    const cardH = card.offsetHeight || 170;
    let top;
    let left;

    if (this.isMobileMode()) {
      top = Math.max(16, r.top - cardH - 16);
      left = Math.min(Math.max(12, r.left + r.width / 2 - cardW / 2), window.innerWidth - cardW - 12);
    } else {
      left = Math.min(r.right + 16, window.innerWidth - cardW - 16);
      top = Math.min(Math.max(16, r.top - 10), window.innerHeight - cardH - 16);
    }

    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }
};
