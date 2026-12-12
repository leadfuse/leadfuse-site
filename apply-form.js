/*
 * LEADFUSE application form (our own, replaces the Typeform). See APPLY-FORM.md at the repo root.
 *
 * Dec 12 2026 (v2): one page, in the same style as the client quote form (field names inside the boxes,
 * tap-once answers). Same questions, same saved values, same grade, same payload. On submit it:
 *   1. grades the answers in the browser with the App's rule (green / yellow / red),
 *   2. POSTs one JSON object to the App inbound webhook (apply-config.js WEBHOOK_URL),
 *   3. sends the visitor where the Typeform did: green/yellow -> /book?email=..., red -> /book-red,
 *      with the contact fields, grade, attribution and test=1 carried on the URL.
 * It fires no Meta event of its own. /book keeps firing Lead exactly as it does after the Typeform.
 *
 * Load after test-mode.js, attribution.js and apply-config.js. Same file on leadfuse.co/apply
 * (copied by the site repo's apply/_src/port.py): keep the two identical, change it here.
 *
 * Page API:
 *   LFApplyForm.mode()            always 'own' since Nov 23 2026 (Typeform retired)
 *   LFApplyForm.mount(el, opts)   draws the form into el. opts:
 *       funnel   value of lead_funnel, e.g. 'Apply (Meta ads)'
 *       bookUrl  where green/yellow go (default '/book')
 *       redUrl   where red goes (default '/book-red')
 *       tags     attribution this page sets itself (wins over attribution.js), e.g. the site's formsource
 *       source   source slug ('' on apply.leadfuse.co)
 */
(function () {
  'use strict';

  /* ---------- Questions. Labels are the exact App field options: never change one without the App field.
     Questions 1 to 4 are word for word the roadmap quiz's (roadmap-source/src/lib/quiz-data.ts q0, qe, qa, q1):
     change them in both places. ---------- */
  var SERVICE = ['Detailing', 'Ceramic coating / paint correction', 'PPF / window tint', 'Wraps', 'Something else'];
  /* Dec 12 2026 (Sebastian): what the visitor SEES for "What do you mainly offer?". Each shown label saves one of the
     App's existing SERVICE values above, so nothing downstream changes. Paint correction is off the list.
     PPF/Wraps has no single App value: it saves "PPF / window tint" until Sebastian decides. */
  var SERVICE_SHOW = [['Detailing', 'Detailing'], ['Ceramic Coating', 'Ceramic coating / paint correction'],
    ['PPF/Wraps', 'PPF / window tint'], ['Window Tint', 'PPF / window tint'], ['Something else', 'Something else']];
  var OTHER = 'Something else'; /* opens a short "What do you offer?" box, sent as lead_other_service */
  var TEAM = ['Just me, no revenue yet', 'Just me, with some revenue', '2 to 3', '4 to 9', '10 or more'];
  var REVENUE = ['Under $5K', '$5K to $10K', '$10K to $15K', '$15K to $25K', '$25K to $50K', 'Over $50K'];
  /* Nov 23 2026: ad spend is asked per DAY with the month in brackets, before revenue. The App field keeps the old
     monthly options too ("Under $1K", "$1K to $3K", "$3K to $5K", "Over $5K") for leads from before. */
  var AD_SPEND = ['Nothing yet', 'Under $35 a day (under $1K a month)', '$35 to $100 a day ($1K to $3K a month)',
    '$100 to $165 a day ($3K to $5K a month)', '$165 to $250 a day ($5K to $7.5K a month)', 'Over $250 a day (over $7.5K a month)'];
  var READY = ['Yes, I have money or credit I can use', 'Maybe, I need to see the plan', "No, I don't have a way to invest right now"];
  /* Grade lines: revenue from REVENUE[REV_FLOOR] ($10K to $15K) up, ads from AD_SPEND[ADS_FLOOR] ($35 to $100 a day) up. */
  var REV_FLOOR = 2, ADS_FLOOR = 2;

  var QUESTIONS = [
    { key: 'lead_main_service', title: 'What do you mainly offer?', options: SERVICE, show: SERVICE_SHOW },
    { key: 'lead_team_size', title: 'How many full-time technicians do you have, counting you?', options: TEAM },
    { key: 'lead_ad_spend', title: 'Daily ad spend (approximate)', options: AD_SPEND },
    { key: 'lead_revenue', title: 'Monthly revenue (approximate)', options: REVENUE },
    { key: 'lead_ready_to_invest', title: 'If we show you a plan that makes sense, are you ready to put money behind it?', sub: 'Savings, card, or financing is okay.', options: READY }
  ];

  /* ---------- Grade: the App's rule, word for word (BUILD-SPEC Nov 9 2026, same as the roadmap quiz). ----------
     red    = technicians "Just me, no revenue yet", OR revenue "Under $5K" / "$5K to $10K", OR "Something else",
              OR "No, I don't have a way to invest right now"
     green  = revenue "$10K to $15K" and up AND ads "$35 to $100 a day" and up
     yellow = revenue "$10K to $15K" and up, ads "Nothing yet" / "Under $35 a day"
     Team size only counts for "Just me, no revenue yet".
     score  = the old Typeform score, kept so the App's "Application Score" reads the same:
              revenue $10K+ adds 3, ads $35+ a day adds 6, any red answer makes it 0. So red 0, yellow 3, green 9. */
  function grade(a) {
    var revOk = REVENUE.indexOf(a.lead_revenue) >= REV_FLOOR;
    var adsOk = AD_SPEND.indexOf(a.lead_ad_spend) >= ADS_FLOOR;
    var red = !revOk || a.lead_team_size === TEAM[0] || a.lead_main_service === OTHER || a.lead_ready_to_invest === "No, I don't have a way to invest right now";
    if (red) return { grade: 'red', score: 0 };
    return adsOk ? { grade: 'green', score: 9 } : { grade: 'yellow', score: 3 };
  }

  /* ---------- Settings + the switch ---------- */
  var CFG = window.LF_APPLY_CONFIG || {};
  var PLACEHOLDER = 'APPLY_WEBHOOK_URL';
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  function qp(k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } }
  function isTest() { return !!window.LF_TEST; }

  /* Webhook for this visit. On localhost only, ?apply_hook=<url> points it at a local echo for testing. */
  function webhookUrl() {
    var o = LOCAL ? qp('apply_hook') : null;
    if (o) return o;
    var u = (CFG.WEBHOOK_URL || '').trim();
    return u && u !== PLACEHOLDER && /^https:\/\//.test(u) ? u : '';
  }

  /* Nov 23 2026: Typeform is gone. Our own form is the only form, everywhere. */
  function mode() { return 'own'; }

  /* ---------- Validation ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  /* US/CA (NANP): 10 digits, or 11 starting with 1; area code and exchange can't start with 0 or 1. Returns +1XXXXXXXXXX or ''. */
  function phoneE164(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    if (d.length !== 10 || !/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return '';
    return '+1' + d;
  }

  /* Never send a placeholder (Typeform's "_____" or an unfilled {{merge}}); send empty instead. */
  function clean(v) {
    v = v == null ? '' : String(v).trim();
    if (!v || /^_+$/.test(v) || /\{\{.*\}\}/.test(v) || /^(undefined|null)$/i.test(v)) return '';
    return v;
  }
  function cookie(name) {
    try { var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; }
  }

  /* ---------- Look (scoped under .lfa; matches the roadmap quiz box) ---------- */
  var CSS = [
    /* Dec 12 2026: the client quote form's look in LEADFUSE colors: white form, field names inside the boxes, tap-once answers. */
    '.lfa{box-sizing:border-box;background:#fff;color:#0F172A;padding:22px 18px 24px;font-family:var(--font-sans,Poppins,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);-webkit-font-smoothing:antialiased;text-align:left}',
    '.lfa *,.lfa *:before,.lfa *:after{box-sizing:border-box}',
    '@media(min-width:640px){.lfa{padding:30px 28px 28px}}',
    '.lfa-f{display:flex;flex-direction:column;gap:12px;margin:0}',
    '.lfa-w{position:relative}',
    '.lfa-in{display:block;width:100%;height:58px;margin:0;padding:25px 16px 7px;border-radius:12px;border:1px solid #D9DEE7;background:#EEF1F6;color:#0F172A;font-family:inherit;font-size:16px;line-height:22px;-webkit-appearance:none;appearance:none;transition:border-color .15s,background .15s,box-shadow .15s}',
    '.lfa-in::placeholder{color:transparent;opacity:0}',
    '.lfa-in:focus{outline:none;border-color:#E50011;background:#fff;box-shadow:0 0 0 3px rgba(229,0,17,.12)}',
    '.lfa-in.bad{border-color:#E50011;background:#FFF7F7}',
    '.lfa-lab{position:absolute;left:17px;top:19px;max-width:calc(100% - 34px);margin:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;pointer-events:none;color:#64748B;font-size:15px;font-weight:500;line-height:20px;transition:top .15s ease,font-size .15s ease}',
    '.lfa-lab b,.lfa-qt b{color:#E50011;font-weight:600}',
    '.lfa-in:focus+.lfa-lab,.lfa-in:not(:placeholder-shown)+.lfa-lab{top:8px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;line-height:14px}',
    '.lfa-q{margin-top:10px}',
    '.lfa-qt{display:block;margin:0 0 10px;color:#0F172A;font-size:16px;font-weight:700;line-height:22px;letter-spacing:0;-webkit-hyphens:none;hyphens:none}',
    '.lfa-sub{margin:-6px 0 10px;color:#64748B;font-size:13px;line-height:1.4}',
    '.lfa-ch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '.lfa-ch.one{grid-template-columns:1fr}',
    '.lfa-opt{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;margin:0;padding:10px 12px;border:1px solid #CBD5E1;border-radius:12px;background:#F8FAFC;color:#334155;font-family:inherit;font-size:14px;font-weight:500;line-height:1.25;letter-spacing:0;text-align:left;text-transform:none;cursor:pointer;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;transition:border-color .15s,background .15s}',
    '.lfa-opt:before{content:"";flex:0 0 18px;height:18px;border-radius:50%;border:2px solid #94A3B8;background:#fff}',
    '.lfa-opt:hover{border-color:#94A3B8}',
    '.lfa-opt.on{border-color:#E50011;background:#fff;box-shadow:0 0 0 1px #E50011 inset;color:#0F172A;font-weight:600}',
    '.lfa-opt.on:before{border:5px solid #E50011}',
    '.lfa-opt:focus-visible,.lfa-in:focus-visible,.lfa-go:focus-visible{outline:2px solid #E50011;outline-offset:2px}',
    '.lfa-other{margin-top:8px}',
    '.lfa-err{display:block;margin:6px 0 0;color:#C4000F;font-size:13px;font-weight:600;line-height:1.35}',
    '.lfa-err:empty{display:none}',
    '.lfa-go{display:flex;align-items:center;justify-content:center;width:100%;min-height:58px;margin-top:18px;padding:16px 24px;border:0;border-radius:12px;background:#E50011;color:#fff;font-family:inherit;font-size:15px;font-weight:700;line-height:1;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .2s}',
    '.lfa-go:hover{background:#C9000F}',
    '.lfa-go:active{background:#AB000C}',
    '.lfa-go[disabled]{opacity:.7;cursor:default}',
    '.lfa-wait{position:fixed;inset:0;z-index:99999;background:rgba(8,8,10,.94);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;font:600 17px/1.4 system-ui,-apple-system,sans-serif;text-align:center;padding:24px}',
    '.lfa-wait span{width:34px;height:34px;border:3px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:lfaSpin .8s linear infinite}',
    '.lfa-wait small{font-weight:400;font-size:14px;color:rgba(255,255,255,.6)}',
    '@keyframes lfaSpin{to{transform:rotate(360deg)}}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('lfa-css')) return;
    var s = document.createElement('style');
    s.id = 'lfa-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'class') el.className = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }

  /* ---------- The form ---------- */
  function mount(root, opts) {
    if (!root || root.getAttribute('data-lfa') === '1') return;
    root.setAttribute('data-lfa', '1');
    opts = opts || {};
    injectCss();

    var box = h('div', { class: 'lfa', id: 'lf-apply-form' });
    root.innerHTML = '';
    root.appendChild(box);

    var answers = {};
    var otherService = '';
    var contact = { first_name: '', last_name: '', business_name: '', email: '', phone: '' };
    var sending = false;
    var errs = {};

    function errEl(key) { var e = h('p', { class: 'lfa-err', role: 'alert', id: 'lfa-err-' + key }); errs[key] = e; return e; }
    function clearErr(key) { if (errs[key]) errs[key].textContent = ''; }

    /* A text box with its name inside, like the client quote form. */
    function field(name, label, attrs) {
      var id = 'lfa-' + name;
      var el = h('input', Object.assign({ class: 'lfa-in', name: name, id: id, placeholder: ' ', 'aria-required': 'true', 'aria-describedby': 'lfa-err-' + name }, attrs));
      var lab = h('label', { class: 'lfa-lab', for: id }, [document.createTextNode(label + ' '), h('b', { text: '*', 'aria-hidden': 'true' })]);
      return h('div', { class: 'lfa-w' }, [el, lab, errEl(name)]);
    }

    /* A question answered with one tap. data-v is what the App saves; the button text is what people read. */
    function question(q) {
      var id = 'lfa-qt-' + q.key;
      var pairs = q.show || q.options.map(function (o) { return [o, o]; });
      var longest = pairs.reduce(function (m, p) { return Math.max(m, p[0].length); }, 0);
      var list = h('div', { class: 'lfa-ch' + (longest > 24 ? ' one' : ''), role: 'radiogroup', 'aria-labelledby': id, 'data-key': q.key });
      var other = null;
      pairs.forEach(function (p) {
        var b = h('button', { type: 'button', class: 'lfa-opt', role: 'radio', 'aria-checked': 'false', 'data-v': p[1], text: p[0],
          onclick: function () {
            answers[q.key] = p[1];
            Array.prototype.forEach.call(list.children, function (x) { x.className = 'lfa-opt'; x.setAttribute('aria-checked', 'false'); });
            b.className = 'lfa-opt on'; b.setAttribute('aria-checked', 'true');
            clearErr(q.key);
            if (q.key === 'lead_main_service') {
              if (p[1] === OTHER) showOther(); else if (other) { other.remove(); other = null; otherService = ''; }
            }
          } });
        list.appendChild(b);
      });
      var title = h('span', { class: 'lfa-qt', id: id }, [document.createTextNode(q.title + ' '), h('b', { text: '*', 'aria-hidden': 'true' })]);
      var wrap = h('div', { class: 'lfa-q', id: 'lfa-q-' + q.key }, [title]);
      if (q.sub) wrap.appendChild(h('p', { class: 'lfa-sub', text: q.sub }));
      wrap.appendChild(list);
      wrap.appendChild(errEl(q.key));
      /* "Something else": a short "What do you offer?" box under the answers (2+ characters). */
      function showOther() {
        if (other) return;
        var ob = h('input', { class: 'lfa-in', name: 'other_service', id: 'lfa-other_service', type: 'text', placeholder: ' ', maxlength: '200', autocomplete: 'off' });
        ob.addEventListener('input', function () { otherService = ob.value; clearErr(q.key); });
        other = h('div', { class: 'lfa-w lfa-other' }, [ob, h('label', { class: 'lfa-lab', for: 'lfa-other_service', text: 'What do you offer?' })]);
        list.parentNode.insertBefore(other, list.nextSibling);
        try { ob.focus({ preventScroll: true }); } catch (e) {}
      }
      return wrap;
    }

    var f = h('form', { class: 'lfa-f', novalidate: 'novalidate', onsubmit: function (ev) { ev.preventDefault(); submit(f); } });
    [
      field('full_name', 'Full Name', { type: 'text', autocomplete: 'name', autocapitalize: 'words', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next', maxlength: '100' }),
      field('phone', 'Phone', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', enterkeyhint: 'next', maxlength: '20' }),
      field('email', 'Email', { type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'next', maxlength: '255' }),
      field('business_name', 'Business Name', { type: 'text', autocomplete: 'organization', autocapitalize: 'words', enterkeyhint: 'done', maxlength: '100' })
    ].forEach(function (w) {
      var el = w.querySelector('input');
      el.addEventListener('input', function () { el.classList.remove('bad'); clearErr(el.name); });
      f.appendChild(w);
    });
    QUESTIONS.forEach(function (q) { f.appendChild(question(q)); });
    f.appendChild(h('button', { type: 'submit', class: 'lfa-go', text: 'Submit my application' }));
    box.appendChild(f);

    /* Full Name -> first name (first word) and last name (the rest). All-lowercase or ALL-CAPS words get a capital. */
    function cap(w) {
      if (w !== w.toLowerCase() && w !== w.toUpperCase()) return w;
      return w.toLowerCase().replace(/(^|[-'’])([a-zà-ÿ])/g, function (m, a, b) { return a + b.toUpperCase(); });
    }
    function splitName(v) { var p = String(v || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).map(cap); return { f: p[0] || '', l: p.slice(1).join(' ') }; }

    function fail(key, msg) {
      if (errs[key]) errs[key].textContent = msg;
      var el = f.querySelector('input[name="' + key + '"]');
      var target = el || document.getElementById('lfa-q-' + key);
      if (el) el.classList.add('bad');
      try { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
      return false;
    }

    function validate() {
      Object.keys(errs).forEach(clearErr);
      Array.prototype.forEach.call(f.querySelectorAll('.lfa-in'), function (el) { el.classList.remove('bad'); });
      var v = function (n) { return (f.querySelector('input[name="' + n + '"]') || {}).value || ''; };
      var s = splitName(v('full_name'));
      contact.first_name = s.f; contact.last_name = s.l;
      contact.phone = v('phone'); contact.email = v('email'); contact.business_name = v('business_name');
      if (!s.f) return fail('full_name', 'Enter your first and last name.');
      if (!s.l) return fail('full_name', 'Add your last name too.');
      if (!phoneE164(contact.phone)) return fail('phone', 'Enter a 10-digit US or Canada cell number, like (209) 555-0123.');
      if (!EMAIL_RE.test(contact.email.trim())) return fail('email', 'Enter a real email, like name@business.com.');
      if (!contact.business_name.trim()) return fail('business_name', 'Enter your business name.');
      for (var i = 0; i < QUESTIONS.length; i++) {
        var q = QUESTIONS[i];
        if (!answers[q.key]) return fail(q.key, 'Pick one.');
        if (q.key === 'lead_main_service' && answers[q.key] === OTHER && otherService.trim().length < 2) return fail(q.key, 'Tell us what you offer.');
      }
      return true;
    }

    function attribution() {
      var a = Object.assign({}, window.LF_ATTR || {}, opts.tags || {});
      var out = {};
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'formsource'].forEach(function (k) { out[k] = clean(a[k]); });
      return out;
    }

    function payload(g) {
      var test = isTest();
      var attr = attribution();
      var id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);
      var p = {
        submission_id: id,
        submitted_at: new Date().toISOString(),
        first_name: clean(contact.first_name),
        last_name: clean(contact.last_name),
        email: clean(contact.email).toLowerCase(),
        phone: phoneE164(contact.phone),
        business_name: clean(contact.business_name),
        lead_main_service: answers.lead_main_service || '',
        lead_team_size: answers.lead_team_size || '',
        lead_revenue: answers.lead_revenue || '',
        lead_ad_spend: answers.lead_ad_spend || '',
        lead_ready_to_invest: answers.lead_ready_to_invest || '',
        lead_other_service: answers.lead_main_service === OTHER ? clean(otherService).slice(0, 200) : '',
        lead_funnel: opts.funnel || 'Apply (Meta ads)',
        grade: g.grade,
        score: g.score,
        qualified: g.grade === 'red' ? 'no' : 'yes'
      };
      Object.keys(attr).forEach(function (k) { p[k] = attr[k]; });
      p.source = clean(opts.source != null ? opts.source : attr.formsource);
      p.landing_url = location.origin + location.pathname;
      p.referrer = clean(document.referrer);
      /* Meta browser ids, for the App's Conversions API match. Never in test mode. */
      p.fbc = test ? '' : clean(cookie('_fbc'));
      p.fbp = test ? '' : clean(cookie('_fbp'));
      p.test = test ? '1' : '';
      p.tags = test ? ['test | lead'] : [];
      return p;
    }

    function post(url, data) {
      function once() {
        var ctl = window.AbortController ? new AbortController() : null;
        var t = ctl ? setTimeout(function () { ctl.abort(); }, 6000) : null;
        return fetch(url, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
          keepalive: true, signal: ctl ? ctl.signal : undefined
        }).then(function (r) { if (t) clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return true; });
      }
      return once().catch(function (e) {
        try { console.warn('[LEADFUSE apply] webhook failed, retrying once:', e && e.message); } catch (x) {}
        return once();
      });
    }

    function nextUrl(g, p) {
      var base = g.grade === 'red' ? (opts.redUrl || '/book-red') : (opts.bookUrl || '/book');
      var u = new URL(base, location.href);
      var q = { first_name: p.first_name, last_name: p.last_name, email: p.email, phone: p.phone, grade: g.grade };
      Object.keys(q).forEach(function (k) { if (q[k]) u.searchParams.set(k, q[k]); });
      ['formsource', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid'].forEach(function (k) {
        if (p[k] && !u.searchParams.has(k)) u.searchParams.set(k, p[k]);
      });
      var s = u.toString();
      if (window.LF_ATTR_APPLY) s = window.LF_ATTR_APPLY(s);
      /* attribution.js carries whatever the ad link had, placeholders too: drop "_____" and unfilled {{...}}. */
      try {
        var v = new URL(s);
        Array.from(v.searchParams.keys()).forEach(function (k) { if (!clean(v.searchParams.get(k))) v.searchParams.delete(k); });
        s = v.toString();
      } catch (e) {}
      if (isTest()) s = window.LF_TEST_URL ? window.LF_TEST_URL(s) : s + (s.indexOf('?') < 0 ? '?' : '&') + 'test=1';
      return s;
    }

    function overlay() {
      if (document.querySelector('.lfa-wait')) return;
      var d = h('div', { class: 'lfa-wait', role: 'status' }, [h('span'), h('div', { text: 'Got it. Checking your answers…' }), h('small', { text: 'Your next step loads in a second.' })]);
      document.body.appendChild(d);
    }

    function submit(f) {
      if (sending) return;
      if (!validate()) return;
      sending = true;
      var btn = f.querySelector('.lfa-go');
      if (btn) btn.setAttribute('disabled', 'disabled');
      var g = grade(answers);
      var p = payload(g);
      var to = nextUrl(g, p);
      overlay();
      var url = webhookUrl();
      var go = function () { window.LF_APPLY_LAST = { payload: p, next: to }; if (!window.LF_APPLY_NO_REDIRECT) location.href = to; };
      if (!url) {
        /* Only reachable in test mode before the App webhook exists: send nothing, show what would have gone. */
        try { console.info('[LEADFUSE apply] test mode, no WEBHOOK_URL yet: nothing sent. Payload:', p); } catch (e) {}
        setTimeout(go, 400);
        return;
      }
      /* Wait for the App (so the contact exists before /book), but never strand the visitor: go after 8s at most. */
      var done = false;
      var finish = function () { if (done) return; done = true; go(); };
      post(url, p).then(finish, function (e) { try { console.error('[LEADFUSE apply] webhook failed:', e && e.message); } catch (x) {} finish(); });
      setTimeout(finish, 8000);
    }

  }

  window.LFApplyForm = { mode: mode, mount: mount, grade: grade, _phone: phoneE164, QUESTIONS: QUESTIONS };
})();
