(() => {
  'use strict';

  const GA_ID = 'G-Z4KHLSPY1T';
  const CONSENT_KEY = 'cutline_analytics_consent_v1';
  const GA_DISABLE_KEY = `ga-disable-${GA_ID}`;
  let analyticsLoading = false;

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (_) { return null; }
  }

  function setConsent(value) {
    try { localStorage.setItem(CONSENT_KEY, value); return true; } catch (_) { return false; }
  }

  function clearConsent() {
    try { localStorage.removeItem(CONSENT_KEY); } catch (_) {}
  }

  function setAnalyticsEnabled(enabled) {
    window[GA_DISABLE_KEY] = !enabled;
  }

  function ensureGtag() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag(){ window.dataLayer.push(arguments); };
  }

  function loadAnalytics() {
    if (getConsent() !== 'granted') return;
    setAnalyticsEnabled(true);
    if (window.__cutlineAnalyticsLoaded || analyticsLoading) return;

    analyticsLoading = true;
    ensureGtag();
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
    script.onload = () => {
      analyticsLoading = false;
      window.__cutlineAnalyticsLoaded = true;
    };
    script.onerror = () => { analyticsLoading = false; };
    document.head.appendChild(script);
  }

  function track(eventName, params = {}) {
    if (getConsent() !== 'granted') return;
    ensureGtag();
    window.gtag('event', eventName, params);
  }

  function buildConsentBanner() {
    if (document.querySelector('[data-cutline-consent]')) return;

    const banner = document.createElement('section');
    banner.className = 'consent-banner';
    banner.setAttribute('data-cutline-consent', '');
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Analytics privacy choice');
    banner.innerHTML = `
      <div class="consent-banner__inner">
        <div>
          <strong>Privacy choice</strong>
          <p>Cutline uses optional Google Analytics to understand site use and improve our products. You can allow analytics or continue with essential site functions only.</p>
        </div>
        <div class="consent-banner__actions">
          <button type="button" class="btn btn-primary" data-consent="granted">Allow analytics</button>
          <button type="button" class="btn btn-ghost" data-consent="denied">Essential only</button>
          <a href="/privacy.html">Privacy</a>
        </div>
      </div>`;

    document.body.appendChild(banner);
    banner.querySelectorAll('[data-consent]').forEach((button) => {
      button.addEventListener('click', () => {
        const value = button.getAttribute('data-consent');
        setConsent(value);
        if (value === 'granted') {
          setAnalyticsEnabled(true);
          loadAnalytics();
        } else {
          setAnalyticsEnabled(false);
        }
        banner.remove();
      });
    });
  }

  function initConsent() {
    const saved = getConsent();
    if (saved === 'granted') {
      setAnalyticsEnabled(true);
      loadAnalytics();
    } else if (saved === 'denied') {
      setAnalyticsEnabled(false);
    } else {
      setAnalyticsEnabled(false);
      buildConsentBanner();
    }
  }

  function initNavigation() {
    const btn = document.querySelector('.menu-toggle');
    const nav = document.getElementById('site-nav');
    if (!btn || !nav) return;

    const setOpen = (open, returnFocus = false) => {
      nav.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (!open && returnFocus) btn.focus();
    };

    btn.addEventListener('click', () => {
      setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        setOpen(false, true);
      }
    });

    nav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setOpen(false));
    });

    setOpen(false);
  }

  function initSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      if (link.closest('.section-nav') || ['#consultation', '#crd', '#about'].includes(link.getAttribute('href'))) return;
      link.addEventListener('click', (event) => {
        const href = link.getAttribute('href');
        if (!href || href === '#') return;
        const target = document.querySelector(href);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function classifyLink(link) {
    const href = link.getAttribute('href') || '';
    if (!href) return null;
    if (link.hasAttribute('data-briefing')) return 'briefing_request_click';
    if (link.hasAttribute('data-consult-email')) return 'consultation_email_click';
    if (href.startsWith('mailto:')) return 'contact_email_click';
    let url;
    try { url = new URL(href, document.baseURI); } catch (_) { return null; }
    if (url.origin === window.location.origin) {
      if (url.pathname.startsWith('/insights/')) return 'insights_click';
      if (url.pathname === '/self-check.html') return 'self_check_click';
      if (url.pathname === '/crd-demonstration.html') return 'crd_demo_click';
      if (url.pathname === '/downloads/crd-sample.pdf') return 'crd_sample_download';
    }
    if (url.pathname.toLowerCase().endsWith('.pdf') || link.hasAttribute('download')) return 'asset_download';
    if (url.hostname === 'crd.cutlinecompliance.com') return 'crd_portal_click';
    if (url.origin === window.location.origin) {
      if (url.hash === '#consultation') return 'consultation_details_click';
      if (url.pathname === '/services.html' && url.hash === '#crd') return 'crd_details_click';
      if (url.pathname === '/ethics.html' && ['#crd-boundaries', '#eligibility'].includes(url.hash)) return 'eligibility_review';
      if (url.pathname === '/learning-hub.html' || url.pathname.startsWith('/academy')) return 'academy_click';
      if (/^\/intelligence(?:\/|$)/.test(url.pathname)) return 'intelligence_click';
    }
    if (href.includes('youtube.com')) return 'youtube_click';
    if (href.includes('linkedin.com')) return 'linkedin_click';
    return null;
  }

  function initAnalyticsEvents() {
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link) return;
      const eventName = classifyLink(link);
      if (!eventName) return;
      track(eventName, {
        link_text: (link.textContent || '').trim().slice(0, 120),
        link_url: link.protocol === 'mailto:' ? 'mailto:' : link.href || '',
        page_path: window.location.pathname
      });
    });
  }

  function initFooterPrivacyControl() {
    const reset = document.querySelector('[data-reset-analytics]');
    if (!reset) return;
    reset.addEventListener('click', () => {
      setAnalyticsEnabled(false);
      clearConsent();
      buildConsentBanner();
    });
  }


  function initReview(){
    const form=document.getElementById('review-form');
    if(!form)return;
    const rows=Array.from(form.querySelectorAll('fieldset'));
    const result=document.getElementById('review');
    const error=document.getElementById('err');
    const progress=document.getElementById('answered');
    const answer=row=>row.querySelector('input:checked');
    let started=false,done=false;
    const record=name=>track(name,{page_path:location.pathname});
    function update(){
      result.hidden=true;
      error.textContent='';
      progress.textContent=rows.filter(answer).length+' of '+rows.length+' answered';
    }
    update();
    form.addEventListener('change',()=>{
      if(!started)record('review_start');
      started=true;update();
    });
    form.addEventListener('reset',()=>{
      started=false;done=false;setTimeout(update,0);
    });
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const missing=rows.find(row=>!answer(row));
      if(missing){
        error.textContent='Choose one answer for each question. Use Unsure when evidence is missing.';
        missing.scrollIntoView({block:'center'});missing.querySelector('input').focus({preventScroll:true});return;
      }
      const list=result.querySelector('ol');list.replaceChildren();
      for(const row of rows){
        const choice=answer(row).value;
        if(choice==='Yes')continue;
        const li=document.createElement('li');
        li.textContent=choice+' — '+row.dataset.prompt;list.append(li);
      }
      if(!list.children.length){
        const li=document.createElement('li');
        li.textContent='You answered yes throughout. Ask someone from another shift to repeat the review independently and compare evidence.';
        list.append(li);
      }
      result.hidden=false;result.focus({preventScroll:true});result.scrollIntoView({block:'start'});
      if(!done)record('review_complete');done=true;
    });
    document.getElementById('print-review').onclick=()=>{record('review_print_click');window.print()};
  }
  function initSelfCheck() {
    const root = document.querySelector('#cx-check');
    if (!root) return;
    const get = id => document.getElementById('cx-' + id);
    const steps = get('steps');
    const result = get('result');
    const fields = [...steps.querySelectorAll('fieldset')];
    let current = 0;
    let started = false;
    const selected = f => f.querySelector('input:checked');
    const render = focus => {
      fields.forEach((f,i) => { f.hidden = current !== i; });
      get('error').textContent = '';
      get('prev').hidden = current === 0;
      get('next').textContent = current === fields.length - 1 ? 'See discussion prompts' : 'Next question';
      if (focus) {
        const field = fields[current];
        (selected(field) || field.querySelector('input')).focus({ preventScroll: true });
        root.scrollIntoView({block:'start'});
      }
    };
    steps.querySelector('.cl-actions').hidden = false;
    render(false);
    steps.addEventListener('change', () => {
      get('error').textContent = '';
      if (!started) { started = true; track('self_check_start'); }
    });
    get('prev').onclick = () => { if (current) current--; render(true); };
    get('next').onclick = () => {
      if (!selected(fields[current])) {
        get('error').textContent = 'Choose Yes, No or Unsure before continuing.';
        fields[current].querySelector('input').focus();
        return;
      }
      if (current < fields.length - 1) { current++; render(true); return; }
      const topics = fields.map(f => selected(f).value !== '1');
      const clear = !topics.some(Boolean);
      get('summary').textContent = clear
        ? 'You reported no examples this month. That cannot confirm readiness. Use these two questions to check your impression against daily work.'
        : 'These prompts cover the areas where you answered Yes or Unsure. Ask for a recent example from each shift.';
      result.querySelectorAll('article').forEach((a,i) => { a.hidden = clear ? i > 1 : !topics[i]; });
      steps.hidden = true;
      result.hidden = false;
      result.querySelector('h2').focus({preventScroll:true});
      root.scrollIntoView({block:'start'});
      track('self_check_complete');
    };
    get('print').onclick = () => window.print();
    get('reset').onclick = () => {
      root.querySelectorAll('input').forEach(i => { i.checked = false; });
      current = 0; started = false; result.hidden = true; steps.hidden = false; render(true);
    };
  }

  function initWeeklyPrompt() {
    const title = document.getElementById('weekly-topic');
    if (!title) return;
    const topics = [
      [title.textContent, document.getElementById('weekly-prompt').textContent],
      ['What happens when the shift lead is away?', 'Ask two teammates who can pause work. Compare their answers with the written procedure.'],
      ['When did a record last change a decision?', 'Pick a completed check and ask who reviewed it and what they learned.'],
      ['Which temporary fix has become routine?', 'Think of one workaround and recall when the team last discussed whether it was still needed.'],
      ['What would a new hire learn by watching?', 'Compare what a new employee sees during a rush with what training describes.'],
      ['Which near miss stayed on the floor?', 'Recall a problem caught just in time. Who else learned from it?'],
      ['What disappears in a monthly total?', 'Choose one summary number. Which differences between shifts could that number conceal?'],
      ['How does the team know a change lasted?', 'Think of a recent process change. What would the next shift see if the old habit returned?']
    ];
    const now = new Date();
    const week = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026,11,14)) / 604800000);
    const topic = topics[((week % topics.length) + topics.length) % topics.length];
    title.textContent = topic[0];
    document.getElementById('weekly-prompt').textContent = topic[1];
  }

  function initYear() {
    document.querySelectorAll('#yr,[data-current-year]').forEach((el) => {
      el.textContent = String(new Date().getFullYear());
    });
  }

  async function retireLegacyServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations
          .filter((registration) => {
            const active = registration.active || registration.waiting || registration.installing;
            return active && new URL(active.scriptURL).pathname === '/sw.js';
          })
          .map((registration) => registration.unregister())
      );
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key.startsWith('cutline-v')).map((key) => caches.delete(key)));
      }
    } catch (_) {
      // Site operation must not depend on cleanup succeeding.
    }
  }

  function initFooterLogo() {
    const logo = document.querySelector('img.footer-logo');
    if (!logo) return;
    function showWordmark() {
      const name = document.createElement('strong');
      name.textContent = logo.alt;
      name.style.color = '#fff';
      logo.replaceWith(name);
    }
    if (logo.complete) {
      if (!logo.naturalWidth) showWordmark();
    } else {
      logo.addEventListener('error', showWordmark, { once: true });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initFooterLogo();
    initYear();
    initSelfCheck();
    initReview();
    initWeeklyPrompt();
    const printSheet = document.getElementById('print-sheet');
    if (printSheet) printSheet.addEventListener('click', () => {
      track('handover_print_click');
      window.print();
    });
    initNavigation();
    initSmoothAnchors();
    initConsent();
    initAnalyticsEvents();
    initFooterPrivacyControl();
    retireLegacyServiceWorker();
  });
})();
