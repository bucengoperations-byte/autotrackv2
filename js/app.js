/* AutoTrack v2 — front end. Plain JavaScript, no build step.
   Every value from the API is written with textContent, never as HTML. */
(function () {
  'use strict';
  var CFG = window.AUTOTRACK_CONFIG || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var byId = function (id) { return document.getElementById(id); };
  var text = function (id, v) { var el = byId(id); if (el) el.textContent = v; return el; };
  var clone = function (id) { return byId(id).content.firstElementChild.cloneNode(true); };
  var has = function (v) { return v !== null && v !== undefined && v !== '' && !isNaN(v); };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ICON = {
    check: 'M5 12.5l4.5 4.5L19 7.5',
    bang: 'M12 6v8 M12 18v0.5',
    ask: 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14 M12 18v0.5',
    clock: 'M12 7v5l3 2 M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
    up: 'M12 19V5 M6 11l6-6 6 6'
  };
  var DEPT_CODE = { Chemical: 'CHE', Civil: 'CE', Electrical: 'EE', Geodetic: 'GE', Mechanical: 'ME', Mining: 'EM' };
  var FOLDER_COLORS = ['f-lime', 'f-cobalt', 'f-cream', 'f-pink'];

  /* The entry year decides the shape: 2024 onward is 2026-01-12345 (11 digits), 2023 and earlier is
     2022-0001-12345 (13). Dashes go in once the number is complete; typed dashes are left alone. */
  function sidLen(d) { return Number(d.slice(0, 4)) >= 2024 ? 11 : 13; }
  function groupSid(d) { var mid = d.length === 13 ? 8 : 6; return d.slice(0, 4) + '-' + d.slice(4, mid) + '-' + d.slice(mid); }
  function dashSid(el) {
    var v = el.value.replace(/[‐-―]/g, '-'), was = el._sid || '', d = v.replace(/-/g, '');
    var ours = v.indexOf('-') < 0 || (el._auto && v.indexOf(was) === 0);
    var atEnd = el.selectionStart === null || el.selectionStart === el.value.length;
    if (ours && atEnd && v.length > was.length && /^\d+$/.test(d) && (d.length === sidLen(d) || d.length === 13)) {
      v = groupSid(d); el._auto = true;
    } else if (!ours || !v) el._auto = false;
    if (v !== el.value) el.value = v;
    el._sid = v;
  }

  function tidySid(v) { v = String(v).replace(/[‐-―]/g, '-').replace(/\s+/g, '').toUpperCase(); return /^(\d{11}|\d{13})$/.test(v) ? groupSid(v) : v; }

  function peso(n, whole) {
    if (!has(n)) return '—';
    var cents = Math.round(Number(n) * 100) % 100 !== 0;
    var w = whole === true || (whole === 'auto' && !cents);
    return '₱' + Number(n).toLocaleString('en-US', { minimumFractionDigits: w ? 0 : 2, maximumFractionDigits: w ? 0 : 2 });
  }
  function count(n) { return Number(n || 0).toLocaleString('en-US'); }
  function fmtDate(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? MONTHS[Number(m[2]) - 1].slice(0, 3) + ' ' + Number(m[3]) + ', ' + m[1] : '';
  }
  function monthLabel(key) {
    var m = String(key).match(/^(\d{4})-(\d{2})/);
    if (!m) return { name: String(key), short: String(key), year: '' };
    var name = MONTHS[Number(m[2]) - 1];
    return { name: name, short: name.slice(0, 3).toUpperCase(), year: m[1] };
  }
  function statusInfo(s) {
    var k = String(s || '').toLowerCase();
    if (k === 'approved') return { key: 'approved', label: 'Approved', icon: ICON.check, level: 3 };
    if (k === 'pending' || k === 'under review') return { key: 'pending', label: 'Under review', icon: ICON.clock, level: 2 };
    if (k === 'submitted') return { key: 'submitted', label: 'Submitted', icon: ICON.up, level: 1 };
    return { key: k || 'filed', label: s || 'Filed', icon: ICON.up, level: 0 };
  }
  function blurWord(event) {
    var words = String(event || '').toUpperCase().replace(/[^A-Z0-9' -]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 2 && w !== 'THE'; });
    return words.sort(function (a, b) { return b.length - a.length; })[0] || 'REPORT';
  }
  function shortName(event) {
    return String(event || '').split(/[:—–|]/)[0].replace(/^the\s+/i, '').trim() || String(event || '');
  }
  function mailto(subject) {
    return CFG.contactEmail ? 'mailto:' + CFG.contactEmail + '?subject=' + encodeURIComponent(subject) : '#/fee';
  }

  /* ------------------------------------------------------------ API */
  function api(action, body, timeoutMs) {
    if (!CFG.apiUrl || /PASTE_/.test(CFG.apiUrl)) return Promise.reject(new Error('not_configured'));
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 20000);
    var req = body
      ? fetch(CFG.apiUrl, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: action }, body)), signal: ctrl && ctrl.signal, credentials: 'omit', cache: 'no-store' })
      : fetch(CFG.apiUrl + (CFG.apiUrl.indexOf('?') < 0 ? '?' : '&') + 'action=' + encodeURIComponent(action), { method: 'GET', redirect: 'follow', signal: ctrl && ctrl.signal, credentials: 'omit' });
    return req.then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('http_' + r.status); return r.json(); })
      .catch(function (e) { clearTimeout(timer); throw e; });
  }

  var fundP = null, fundData = null;
  function getFund(force) {
    if (!fundP || force) {
      fundP = api('fund').then(function (d) { if (!d || !d.ok) throw new Error((d && d.error) || 'bad'); fundData = d; freshness(d); applyFeatures(); return d; });
      fundP.catch(function (e) { freshness(null, e); fundP = null; });
    }
    return fundP;
  }
  var updatesP = null;
  function getUpdates() {
    if (!updatesP) updatesP = api('updates').then(function (d) { return (d && d.ok && d.posts) || []; }).catch(function () { updatesP = null; return []; });
    return updatesP;
  }

  function freshness(d, err) {
    var el = byId('fresh');
    el.classList.remove('is-live', 'is-off');
    if (d) { var up = fmtDate(d.updated).split(', '); el.textContent = 'Updated ' + up[0]; if (up[1]) { var y = document.createElement('span'); y.className = 'fresh__y'; y.textContent = ', ' + up[1]; el.appendChild(y); } el.classList.add('is-live'); }
    else { el.textContent = err && err.message === 'not_configured' ? 'Not connected' : 'Offline'; el.classList.add('is-off'); }
  }

  /* ------------------------------------------------------------ shared bits */
  $$('[data-ay]').forEach(function (el) { el.textContent = String(CFG.ay || '').replace(/^(\d{4})(\D+)\d{2}(\d{2})$/, '$1$2$3'); });
  function wireContacts() {
    $$('.js-contact').forEach(function (a) { if (!a.hasAttribute('data-subject')) a.setAttribute('href', mailto('AutoTrack question')); });
  }
  wireContacts();

  function viewState(view, state) {
    var v = $('[data-view="' + view + '"]');
    $$('[data-loading]', v).forEach(function (e) { e.hidden = state !== 'loading'; });
    $$('[data-error]', v).forEach(function (e) { e.hidden = state !== 'error'; });
    $$('[data-body]', v).forEach(function (e) { e.hidden = state !== 'body'; });
  }
  function withFund(view, render) {
    if (fundData) { viewState(view, 'body'); render(fundData); return; }
    viewState(view, 'loading');
    getFund().then(function (d) { viewState(view, 'body'); render(d); }).catch(function () { viewState(view, 'error'); });
  }
  $$('[data-retry]').forEach(function (b) {
    b.addEventListener('click', function () { getFund(true).then(route, route); route(); });
  });

  function allReports(d) {
    var out = [];
    (d.months || []).forEach(function (m) { (m.reports || []).forEach(function (r) { out.push(Object.assign({ month: m.key }, r)); }); });
    return out;
  }

  /* ------------------------------------------------------------ router */
  var current = null;
  function parse() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var name = parts[0] || 'home';
    var alias = { status: 'fee', updates: 'home', help: 'home' };
    name = alias[name] || name;
    if (['home', 'fee', 'fund', 'receipts', 'report'].indexOf(name) < 0) name = 'home';
    return { name: name, arg: parts.slice(1).join('/') };
  }
  function route() {
    var r = parse();
    current = r;
    $$('.view').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== r.name; });
    var navName = r.name === 'report' ? 'receipts' : r.name;
    $$('[data-route]').forEach(function (a) {
      if (a.getAttribute('data-route') === navName) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var titles = { home: 'Home', fee: 'My fee', fund: 'Council fund', receipts: 'Liquidation reports', report: 'Liquidation report' };
    document.title = titles[r.name] + ' · AutoTrack v2 · BUCENG-CSC';
    if (r.name === 'home') renderHome();
    if (r.name === 'fee') renderFeeLines();
    if (r.name === 'fund') withFund('fund', renderFund);
    if (r.name === 'receipts') withFund('receipts', renderReceipts);
    if (r.name === 'report') withFund('report', function (d) { renderReport(d, decodeURIComponent(r.arg || '')); });
  }
  window.addEventListener('hashchange', function () {
    cancelEvalTimer();
    route(); window.scrollTo(0, 0);
    var m = byId('main'); if (m) m.focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------ HOME */
  function renderHome() {
    getFund().then(function (d) {
      byId('home-err').hidden = true;
      var fee = (d.fee || []).reduce(function (s, l) { return s + (Number(l.amount) || 0); }, 0);
      if (fee) text('h-fee', peso(fee, true));
      var r = d.report || {};
      text('h-fund', peso(r.ending, true));
      text('h-fund-sub', has(r.outflow) ? 'Council fund, after ' + peso(r.outflow, true) + ' spent this sem' : 'Council fund');
      var c = d.collection || { paid: 0, total: 0, pct: 0 };
      text('h-paid', c.pct + '%');
      byId('h-paid-bar').style.setProperty('--w', (c.total ? c.paid / c.total * 100 : 0).toFixed(1) + '%');
      text('h-paid-sub', count(c.paid) + ' of ' + count(c.total) + ' · ' + count(c.total - c.paid) + ' to go');
      var reps = allReports(d);
      var backed = reps.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
      text('h-rep', String(reps.length));
      text('h-rep-sub', reps.length ? peso(backed, true) + ' backed by receipts · Latest: ' + reps[reps.length - 1].event : 'No reports published yet');
    }).catch(function () { byId('home-err').hidden = false; });

    getUpdates().then(function (posts) {
      var banner = byId('banner'), list = byId('uplist');
      if (!posts.length) { banner.hidden = true; list.hidden = true; return; }
      var p = posts[0];
      text('banner-tag', p.type || 'Update');
      text('banner-title', p.title);
      setLink(banner, p.link);
      banner.hidden = false;
      list.textContent = '';
      posts.slice(1, 4).forEach(function (q) {
        var li = clone('tpl-update');
        $('time', li).textContent = fmtDate(q.date).replace(/, \d{4}$/, '');
        $('time', li).setAttribute('datetime', q.date);
        var a = $('a', li); a.textContent = q.title; setLink(a, q.link);
        $('.b', li).textContent = q.body;
        list.appendChild(li);
      });
      list.hidden = posts.length < 2;
    });
  }
  function setLink(a, link) {
    a.removeAttribute('target'); a.removeAttribute('rel');
    if (/^#\//.test(link || '')) a.setAttribute('href', link);
    else if (/^https:\/\//.test(link || '')) { a.setAttribute('href', link); a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    else a.removeAttribute('href');
  }

  /* ------------------------------------------------------------ MY FEE */
  var form = byId('lookup'), sidEl = byId('sid'), lnEl = byId('lname'), btn = byId('lookup-btn'), errBox = byId('lookup-err');
  var ID_RE = /^\d{4}-(?:[A-Z]{2,5}-|\d{2,4}-)?\d{4,6}$/;
  var SID_HELP = 'Like 2026-01-12345 or 2022-0001-12345. Dashes are added for you.';

  function renderFeeLines(lines) {
    var go = function (ls) {
      if (!ls || !ls.length) return;
      var box = byId('fee-lines'); box.textContent = '';
      var total = 0;
      ls.forEach(function (l) {
        var row = clone('tpl-li');
        $('.k', row).textContent = l.label; $('.v', row).textContent = peso(l.amount, 'auto');
        total += Number(l.amount) || 0;
        box.appendChild(row);
      });
      text('fee-total', peso(total, 'auto'));
    };
    if (lines) return go(lines);
    getFund().then(function (d) { go(d.fee); }).catch(function () { /* the static total stays */ });
  }

  function fieldErr(input, helpId, msg, normal) {
    var help = byId(helpId);
    if (msg) { input.setAttribute('aria-invalid', 'true'); help.textContent = msg; help.classList.add('is-err'); }
    else { input.removeAttribute('aria-invalid'); help.textContent = normal || ''; help.classList.remove('is-err'); }
  }
  function formErr(msg, withContact) {
    errBox.textContent = '';
    if (!msg) { errBox.hidden = true; return; }
    errBox.appendChild(document.createTextNode(msg + ' '));
    if (withContact && (concernsOn() || CFG.contactEmail)) {
      var a = document.createElement('a'); a.href = concernsOn() ? '#/fee' : mailto('AutoTrack: my record is missing');
      a.textContent = concernsOn() ? 'Report a wrong record' : 'Message the council';
      if (concernsOn()) a.addEventListener('click', function (ev) { ev.preventDefault(); openConcern({ sid: sidEl.value.trim(), issue: 'missing' }, a); });
      errBox.appendChild(a);
    }
    errBox.hidden = false;
  }
  sidEl.addEventListener('input', function () {
    dashSid(sidEl);
    if (sidEl.hasAttribute('aria-invalid')) fieldErr(sidEl, 'sid-help', '', SID_HELP);
  });
  lnEl.addEventListener('input', function () { if (lnEl.hasAttribute('aria-invalid')) fieldErr(lnEl, 'lname-help', ''); });

  var ERRORS = {
    bad_input: 'Check your Student No. It needs its dashes, like 2026-01-12345 or 2022-0001-12345.',
    too_many: 'Too many tries for this Student No. Wait 10 minutes, then try again.',
    busy: 'AutoTrack is busy right now. Try again in a minute.',
    not_configured: 'AutoTrack isn’t connected to the council records yet.',
    network: 'We couldn’t reach the council records. Check your connection and try again.'
  };
  function setLoading(on) {
    btn.disabled = on;
    btn.textContent = '';
    if (on) { var s = document.createElement('span'); s.className = 'spin'; s.setAttribute('aria-hidden', 'true'); btn.appendChild(s); }
    var t = document.createElement('span'); t.id = 'lookup-label'; t.textContent = on ? 'Checking the list…' : 'Check payment status'; btn.appendChild(t);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var sid = tidySid(sidEl.value), ln = lnEl.value.trim();
    var bad = false;
    formErr('');
    if (!sid) { fieldErr(sidEl, 'sid-help', 'Enter your Student No.'); bad = true; }
    else if (!ID_RE.test(sid)) { fieldErr(sidEl, 'sid-help', 'Include the dashes, like 2026-01-12345 or 2022-0001-12345.'); bad = true; }
    else fieldErr(sidEl, 'sid-help', '', SID_HELP);
    if (!ln) { fieldErr(lnEl, 'lname-help', 'Enter your last name as registered.'); bad = true; }
    else fieldErr(lnEl, 'lname-help', '');
    if (bad) { (sidEl.hasAttribute('aria-invalid') ? sidEl : lnEl).focus(); return; }
    setLoading(true);
    api('status', { sid: sid, lastName: ln }).then(function (r) {
      if (!r.ok) return formErr(ERRORS[r.error] || ERRORS.network);
      if (!r.found) return formErr('We couldn’t find that Student No. and last name together. Check the dashes and the spelling on your registration form. Still nothing?', true);
      showResult(r);
    }).catch(function (x) {
      formErr(x && x.message === 'not_configured' ? ERRORS.not_configured : ERRORS.network);
    }).then(function () { setLoading(false); });
  });

  function showResult(r) {
    var total = (r.fee || []).reduce(function (s, l) { return s + (Number(l.amount) || 0); }, 0);
    var mode = r.mode ? r.mode.charAt(0).toUpperCase() + r.mode.slice(1) : '';
    var code = DEPT_CODE[r.department] || String(r.department || '').slice(0, 3).toUpperCase();
    var updated = fmtDate(r.updated);
    var V = {
      paid: { cls: 'v-paid', pill: 'Paid', icon: ICON.check, title: 'Bayad ka na.',
        sub: 'Your council fee is recorded' + (mode ? ' (paid ' + mode.toLowerCase() + ')' : '') + '. Nothing left to pay this school year.',
        pass: 'paid', stamp: 'PAID', stampSub: (mode || 'RECORDED').toUpperCase(), tail: code + (mode ? ' · ' + mode.toUpperCase() : ''), fine: 'SHOW THIS AT CSC EVENTS',
        rows: [['Balance', '₱0 of ' + peso(total, 'auto')], mode ? ['Paid via', mode] : null, ['Department', r.department], ['List updated', updated]],
        help: '' },
      unpaid: { cls: 'v-unpaid', pill: 'Not paid', icon: ICON.bang, title: 'Not paid yet.',
        sub: 'Pay ' + peso(total, 'auto') + ' at the CSC office or online, then check again. The list is updated every day.',
        pass: 'unpaid', stamp: 'NOT PAID', stampSub: peso(total, 'auto') + ' DUE', tail: code + ' · UNPAID', fine: 'PAY AT THE CSC OFFICE OR ONLINE',
        rows: [['Balance', peso(total, 'auto') + ' due'], ['Pay at', 'CSC office or online'], ['Department', r.department], ['List updated', updated]],
        help: 'Already paid? Send the council your receipt' },
      norecord: { cls: 'v-norecord', pill: 'No record yet', icon: ICON.ask, title: 'No record yet.',
        sub: 'You’re on the list, but nothing is recorded for A.Y. ' + r.ay + ' yet.',
        pass: 'norecord', stamp: 'NO RECORD', stampSub: 'ASK THE CSC', tail: code + ' · NO RECORD', fine: 'ASK THE TREASURER TO CHECK',
        rows: [['Status', 'Nothing recorded yet'], ['Department', r.department], ['List updated', updated]],
        help: 'Ask the council to check your record' }
    }[r.status];
    if (!V) return formErr(ERRORS.network);

    var vd = byId('verdict'); vd.className = 'card verdict ' + V.cls;
    text('v-pill-txt', V.pill); byId('v-icon').setAttribute('d', V.icon);
    text('v-ay', 'A.Y. ' + r.ay);
    text('v-title', V.title); text('v-sub', V.sub);

    var pass = byId('pass');
    pass.setAttribute('class', 'pass pass--' + V.pass);
    text('pass-t', 'Fee pass: ' + V.pill.toLowerCase() + ', ' + r.masked);
    text('pass-sub', 'council fee pass · A.Y. ' + r.ay);
    text('pass-stamp', V.stamp); text('pass-stampsub', V.stampSub);
    text('pass-id', r.masked); text('pass-tail', V.tail); text('pass-fine', V.fine);
    byId('passwrap').classList.toggle('is-paid', r.status === 'paid');

    var rows = byId('r-rows'); rows.textContent = '';
    V.rows.filter(Boolean).forEach(function (kv) {
      if (!kv[1]) return;
      var row = clone('tpl-li'); $('.k', row).textContent = kv[0]; $('.v', row).textContent = kv[1]; rows.appendChild(row);
    });
    var help = byId('r-help');
    lastLookup = { sid: sidEl.value.replace(/\s+/g, '').toUpperCase(), ay: r.ay, status: r.status };
    if (V.help) { text('r-help-txt', V.help); help.setAttribute('href', concernsOn() ? '#/fee' : mailto('AutoTrack: fee status (' + r.masked + ')')); help.hidden = false; }
    else help.hidden = true;

    renderFeeLines(r.fee);
    byId('fee-form-view').hidden = true; byId('fee-result-view').hidden = false;
    sidEl.value = ''; lnEl.value = '';           // nothing personal lingers in the form
    window.scrollTo(0, 0);
    byId('v-title').focus({ preventScroll: true });
    afterResult();
  }
  byId('again').addEventListener('click', function () {
    cancelEvalTimer();
    byId('fee-result-view').hidden = true; byId('fee-form-view').hidden = false; formErr(''); sidEl.focus();
  });
  byId('r-help').addEventListener('click', function (ev) {
    if (!concernsOn()) return;                       // falls back to the email link
    ev.preventDefault();
    openConcern({ sid: lastLookup.sid, issue: lastLookup.status === 'unpaid' ? 'paid' : 'missing' }, this);
  });

  /* ------------------------------------------------------------ FUND */
  function renderFund(d) {
    var r = d.report || {};
    var sem = String(r.title || '').match(/(First|Second|1st|2nd|Mid-?year|Summer)\s*(Semester|Term)?/i);
    text('f-period', sem ? 'From the ' + sem[0].replace(/\b\w/g, function (c) { return c.toUpperCase(); }) + ' Financial Report' : 'From the latest Financial Report');
    var end = byId('f-ending'); end.textContent = '';
    if (has(r.ending)) {
      var whole = Math.floor(Number(r.ending)), cents = Math.round((Number(r.ending) - whole) * 100);
      end.appendChild(document.createTextNode(peso(whole, true)));
      var sm = document.createElement('small'); sm.textContent = '.' + ('0' + cents).slice(-2); end.appendChild(sm);
    } else end.textContent = '—';
    var out = Number(r.outflow) || 0, left = Number(r.ending) || 0, all = out + left;
    byId('f-split-a').style.setProperty('--a', String(out || 0.0001));
    byId('f-split-b').style.setProperty('--b', String(left || 0.0001));
    text('f-out-k', 'Spent' + (all ? ' · ' + Math.round(out / all * 100) + '%' : ''));
    text('f-left-k', 'Left' + (all ? ' · ' + Math.round(left / all * 100) + '%' : ''));
    text('f-out-v', peso(r.outflow)); text('f-left-v', peso(r.ending));
    text('t-begin', peso(r.beginning)); text('t-in', peso(r.inflow)); text('t-out', peso(r.outflow)); text('t-left', peso(r.ending));
    var rem = (r.remitted || []).filter(function (x) { return has(x.amount) && x.amount; });
    var remEl = byId('t-remit');
    if (rem.length) {
      var sum = rem.reduce(function (s, x) { return s + Number(x.amount); }, 0);
      remEl.textContent = 'Cash out includes ' + peso(sum) + ' of collected fees passed on to the university: ' + rem.map(function (x) { return x.name.replace(/\s*Fee$/i, ' fee') + ' ' + peso(x.amount); }).join(', ') + '.';
      remEl.hidden = false;
    } else remEl.hidden = true;
    var reps = allReports(d);
    var backed = reps.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
    text('trace-h', reps.length ? peso(backed, 'auto') + ' of cash out has receipts' : 'No receipts published yet');
    text('trace-sub', reps.length + (reps.length === 1 ? ' published liquidation report' : ' published liquidation reports'));

    var c = d.collection || { paid: 0, total: 0, pct: 0, departments: [] };
    var fee = (d.fee || []).reduce(function (s, l) { return s + (Number(l.amount) || 0); }, 0);
    text('c-cap', 'Who has paid the ' + (fee ? peso(fee, 'auto') + ' ' : '') + 'council fee, from the fee list');
    text('c-pct', c.pct + '%');
    byId('c-bar').style.setProperty('--w', (c.total ? c.paid / c.total * 100 : 0).toFixed(1) + '%');
    text('c-paid', count(c.paid)); text('c-left', count(c.total - c.paid)); text('c-total', count(c.total));
    var box = byId('c-depts'); box.textContent = '';
    (c.departments || []).forEach(function (dep) {
      var row = clone('tpl-dept');
      $('.n', row).textContent = dep.name;
      if (!dep.total) {
        row.removeChild($('.bar', row)); row.removeChild($('.p', row));
        var none = document.createElement('span'); none.className = 'none'; none.textContent = 'Not counted yet'; row.appendChild(none);
      } else {
        $('.bar i', row).style.setProperty('--w', (dep.paid / dep.total * 100).toFixed(1) + '%');
        $('.p b', row).textContent = dep.pct + '%';
        $('.p span', row).textContent = count(dep.paid) + '/' + count(dep.total);
        row.setAttribute('aria-label', dep.name + ': ' + dep.pct + '% paid, ' + dep.paid + ' of ' + dep.total);
      }
      box.appendChild(row);
    });
    drawTrend(d.history || [], c);
    text('fund-foot', 'From the BUCENG-CSC Financial Report and fee list · Updated ' + fmtDate(d.updated) + '.');
  }

  function drawTrend(hist, c) {
    var pts = hist.map(function (h) { return { date: h.date, pct: h.total ? h.paid / h.total * 100 : 0 }; });
    var ok = pts.length >= 2;
    byId('trend-ghost').style.display = ok ? 'none' : '';
    byId('trend-axis').hidden = !ok;
    if (!ok) { byId('trend-line').setAttribute('d', ''); text('trend-note', 'This line starts filling after the first nightly count, one point a day.'); return; }
    var W = 320, H = 90, P = 4;
    var y = function (v) { return H - P - (Math.max(0, Math.min(100, v)) / 100) * (H - 2 * P); };
    var xy = pts.map(function (p, i) { return [P + i * (W - 2 * P) / (pts.length - 1), y(p.pct)]; });
    var d = 'M' + xy[0][0].toFixed(1) + ' ' + xy[0][1].toFixed(1);
    for (var i = 0; i < xy.length - 1; i++) {
      var p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
      d += ' C' + [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]].map(function (n) { return n.toFixed(1); }).join(' ');
    }
    byId('trend-line').setAttribute('d', d);
    var short = function (s) { return fmtDate(s).replace(/, \d{4}$/, ''); };
    text('trend-x0', short(pts[0].date)); text('trend-x1', short(pts[pts.length - 1].date));
    text('trend-note', 'Share of students paid, one point per nightly count: ' + Math.round(pts[0].pct) + '% on ' + short(pts[0].date) + ' → ' + c.pct + '% now.');
    byId('trend-svg').setAttribute('aria-label', 'Share of students paid went from ' + Math.round(pts[0].pct) + '% on ' + short(pts[0].date) + ' to ' + Math.round(pts[pts.length - 1].pct) + '% on ' + short(pts[pts.length - 1].date) + '.');
  }

  /* ------------------------------------------------------------ RECEIPTS: one folder stack per month */
  var recState = { status: 'all', front: {} };
  function renderReceipts(d) {
    var r = d.report || {};
    var reps = allReports(d);
    var backed = reps.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
    var out = Number(r.outflow) || 0;
    text('r-backed', peso(backed, 'auto'));
    text('r-of', out ? 'of ' + peso(out) + ' spent' : '');
    byId('r-bar').style.setProperty('--w', (out ? Math.min(100, backed / out * 100) : 0).toFixed(1) + '%');
    var rest = Math.round((out - backed) * 100) / 100;
    var rem = (r.remitted || []).reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
    text('r-rest', !out ? '' : rest <= 0.5 ? 'Every peso of cash out has a published report.'
      : 'The other ' + peso(rest) + (rem ? ' includes ' + peso(rem) + ' of fees passed on to the university (USC fee, insurance) and reports still being prepared.' : ' is in reports still being prepared or not yet published.'));

    // status filter chips (only statuses that exist)
    var counts = {}; reps.forEach(function (x) { var k = statusInfo(x.status).key; counts[k] = (counts[k] || 0) + 1; });
    if (recState.status !== 'all' && !counts[recState.status]) recState.status = 'all';
    var chips = byId('filters'); chips.textContent = '';
    [['all', 'All']].concat([['approved', 'Approved'], ['pending', 'Under review'], ['submitted', 'Submitted']].filter(function (s) { return counts[s[0]]; })).forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip';
      b.textContent = s[1] + ' · ' + (s[0] === 'all' ? reps.length : counts[s[0]]);
      b.setAttribute('aria-pressed', recState.status === s[0] ? 'true' : 'false');
      b.addEventListener('click', function () { recState.status = (recState.status === s[0] && s[0] !== 'all') ? 'all' : s[0]; renderReceipts(d); });
      chips.appendChild(b);
    });
    chips.hidden = !reps.length; byId('r-hint').hidden = !reps.length;

    var months = (d.months || []).slice().reverse();      // newest first
    var color = {}; var ci = 0;
    months.forEach(function (m) { m.reports.forEach(function (x) { color[x.no] = FOLDER_COLORS[ci++ % FOLDER_COLORS.length]; }); });
    var box = byId('months'); box.textContent = '';
    var shown = 0;
    months.forEach(function (m) {
      var items = m.reports.filter(function (x) { return recState.status === 'all' || statusInfo(x.status).key === recState.status; });
      if (!items.length) return;
      shown += items.length;
      box.appendChild(monthStack(m, items, color));
    });
    var empty = byId('r-empty');
    empty.hidden = shown > 0;
    text('r-empty-txt', reps.length ? 'No reports with this status yet.' : 'No liquidation reports are published yet. They appear here once the treasurer publishes them.');
    byId('r-reset').hidden = !reps.length;
  }
  byId('r-reset').addEventListener('click', function () { recState.status = 'all'; if (fundData) renderReceipts(fundData); });

  function monthStack(m, items, color) {
    var lab = monthLabel(m.key);
    var g = clone('tpl-month');
    $('.mn', g).textContent = lab.name; $('.month__yr', g).textContent = lab.year;
    var total = items.reduce(function (s, x) { return s + (Number(x.cashOut) || 0); }, 0);
    $('.sum', g).textContent = items.length + (items.length === 1 ? ' report · ' : ' reports · ') + peso(total, 'auto') + ' out';
    g.setAttribute('aria-label', lab.name + ' ' + lab.year + ': ' + items.length + (items.length === 1 ? ' report' : ' reports'));
    var stack = $('.folders', g);
    var frontNo = items.some(function (x) { return x.no === recState.front[m.key]; }) ? recState.front[m.key] : items[0].no;
    var n = items.length, FH = 236, k = 0;
    var tabLeft = function (i) { return n > 1 ? 'calc(12px + ' + (i / (n - 1)).toFixed(4) + ' * (100% - 136px))' : '12px'; };
    items.forEach(function (x, i) {
      if (x.no === frontNo) return;
      var f = clone('tpl-folder-back');
      f.classList.add(color[x.no]);
      f.style.top = (28 + k * 30) + 'px'; k++;
      var tab = $('.folder__tab', f);
      tab.textContent = shortName(x.event);
      tab.style.left = tabLeft(i);
      tab.setAttribute('aria-label', 'Bring forward: ' + x.event);
      tab.addEventListener('click', function () {
        recState.front[m.key] = x.no;
        var fresh = monthStack(m, items, color); $('.folder:last-child', fresh).classList.add('is-pulled');
        g.parentNode.replaceChild(fresh, g);
        var t = $('.folder:last-child .folder__body h3', fresh); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); }
      });
      stack.appendChild(f);
    });
    var x = items.filter(function (it) { return it.no === frontNo; })[0], i = items.indexOf(x);
    var st = statusInfo(x.status);
    var f = clone('tpl-folder-front');
    f.classList.add(color[x.no]);
    f.style.top = (28 + k * 30) + 'px';
    var tab = $('.folder__tab', f); tab.textContent = shortName(x.event); tab.style.left = tabLeft(i);
    $('.folder__blur span', f).textContent = blurWord(x.event);
    $('.pill', f).classList.add('pill--' + st.key); $('.pill path', f).setAttribute('d', st.icon); $('.pill .st', f).textContent = st.label;
    $('h3', f).textContent = x.event;
    $('p', f).textContent = x.note || (x.held ? 'Held ' + x.held + '.' : '');
    $('.amt', f).textContent = peso(x.cashOut, 'auto');
    var a = $('a', f); a.setAttribute('href', '#/report/' + encodeURIComponent(x.no)); a.setAttribute('aria-label', 'Open report: ' + x.event);
    stack.appendChild(f);
    stack.style.height = (28 + k * 30 + FH) + 'px';
    return g;
  }

  /* ------------------------------------------------------------ REPORT DETAIL */
  function renderReport(d, no) {
    var x = allReports(d).filter(function (r) { return r.no === no; })[0];
    byId('rep-missing').hidden = !!x;
    if (!x) { viewState('report', 'none'); return; }
    var lab = monthLabel(x.month), st = statusInfo(x.status), r = d.report || {};
    document.title = x.event + ' · Liquidation report · AutoTrack v2';
    byId('rep-cover').className = 'cover f-cream';
    text('rep-month', lab.short + ' ' + lab.year);
    text('rep-blur', blurWord(x.event));
    byId('rep-pill').className = 'pill pill--' + st.key; byId('rep-icon').setAttribute('d', st.icon); text('rep-status', st.label);
    text('rep-title', x.event);
    text('rep-desc', x.note || (x.held ? 'Held ' + x.held + '.' : ''));
    $$('#rep-steps li').forEach(function (li, i) { li.classList.toggle('done', i < st.level); if (i === st.level - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    text('rep-roles', 'Prepared by the ' + (x.preparedBy || 'CSC Treasurer') + '. Noted by the ' + (x.notedBy || 'CSC Adviser') + '.');

    var figs = byId('rep-figs'); figs.textContent = '';
    var add = function (k, v, total) { var row = clone('tpl-li'); if (total) row.classList.add('li--total'); $('.k', row).textContent = k; $('.v', row).textContent = v; figs.appendChild(row); };
    if (x.held) add('Held', x.held);
    if (has(x.cashIn)) add('Cash in', peso(x.cashIn));
    add('Cash out', peso(x.cashOut));
    if (has(x.cashIn)) add('Left', peso(Math.round((x.cashIn - x.cashOut) * 100) / 100), true);
    if (has(r.outflow) && r.outflow) add('Share of semester cash out', Math.round(x.cashOut / r.outflow * 100) + '%');

    var grid = byId('rep-lines'); grid.textContent = '';
    var lines = x.lines || [], note = byId('rep-lines-note');
    if (lines.length) {
      ['No.', 'Item', 'Amount'].forEach(function (h, i) { var s = document.createElement('span'); s.className = 'hd' + (i === 2 ? ' amt' : ''); s.textContent = h; grid.appendChild(s); });
      var sum = 0;
      lines.forEach(function (l) {
        [['no', l.receipt || '—'], ['', l.item + (l.qty ? ' · ' + l.qty : '')], ['amt', peso(l.amount)]].forEach(function (c) {
          var s = document.createElement('span'); if (c[0]) s.className = c[0]; s.textContent = c[1]; grid.appendChild(s);
        });
        sum += Number(l.amount) || 0;
      });
      [['tot', ''], ['tot', 'Total of receipts'], ['tot amt', peso(sum)]].forEach(function (c) { var s = document.createElement('span'); s.className = c[0]; s.textContent = c[1]; grid.appendChild(s); });
      var diff = Math.abs(sum - (Number(x.cashOut) || 0)) > 0.5;
      note.textContent = diff ? 'The receipt lines add up to ' + peso(sum) + '; the report lists ' + peso(x.cashOut) + ' cash out. The signed PDF has the full breakdown.' : '';
      note.hidden = !diff;
    } else {
      note.textContent = 'The receipt lines for this report are in the signed PDF.'; note.hidden = false;
    }
    var pdf = byId('rep-pdf');
    if (/^https:\/\//.test(x.pdf || '')) { pdf.setAttribute('href', x.pdf); pdf.hidden = false; text('rep-pdf-note', 'Opens the scanned copy with signatures.'); }
    else { pdf.removeAttribute('href'); pdf.hidden = true; text('rep-pdf-note', 'The signed copy hasn’t been uploaded yet.'); }
    byId('rep-title').focus({ preventScroll: true });
  }

  /* ============================================================ pop-ups: shared */
  var lastLookup = { sid: '', ay: '', status: '' };
  function features() { return (fundData && fundData.features) || {}; }
  function concernsOn() { return !!features().concerns; }
  function evalOn() { return !!features().eval; }
  var opener = null;
  function openSheet(dlg, from) {
    opener = from || document.activeElement;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    document.documentElement.classList.add('modal-open');
    dlg.scrollTop = 0;
  }
  function closeSheet(dlg) { if (dlg.open) dlg.close(); }
  $$('dialog.sheet').forEach(function (dlg) {
    dlg.addEventListener('close', function () {
      document.documentElement.classList.remove('modal-open');
      if (dlg.id === 'evaldlg') evalClosed();
      if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
    });
    $$('[data-close]', dlg).forEach(function (b) { b.addEventListener('click', function () { closeSheet(dlg); }); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) closeSheet(dlg); });   // tap on the dimmed backdrop
  });
  function sending(btn, on, idle, busy) {
    btn.disabled = on; btn.textContent = '';
    if (on) { var sp = document.createElement('span'); sp.className = 'spin'; sp.setAttribute('aria-hidden', 'true'); btn.appendChild(sp); }
    var t = document.createElement('span'); t.textContent = on ? busy : idle; btn.appendChild(t);
  }
  function setErr(scope, key, msg) {
    var el = $('[data-err="' + key + '"]', scope);
    if (!el) return;
    if (el.classList.contains('fhelp')) {
      if (!el.hasAttribute('data-help')) el.setAttribute('data-help', el.textContent);
      el.textContent = msg || el.getAttribute('data-help'); el.classList.toggle('is-err', !!msg);
    } else el.textContent = msg || '';
  }
  function markInvalid(el, bad) { if (!el) return; if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
  function applyFeatures() {
    var on = evalOn() && evalState().s !== 'done';
    $$('.js-rate-wrap').forEach(function (w) { w.hidden = !on; });
    $$('[data-concern]').forEach(function (a) { a.setAttribute('href', concernsOn() ? '#/fee' : mailto('AutoTrack: wrong fee record')); });
    var inv = byId('eval-invite'); if (inv) inv.hidden = !(on && evalState().s !== 'never');
  }

  /* ============================================================ REPORT A WRONG RECORD */
  var cdlg = byId('concern'), cform = byId('cform'), cOpened = 0, cFile = null;
  var ISSUE_LABEL = { paid: 'I paid, but it says not paid', missing: 'My record is missing', wrong: 'Wrong department or payment mode', other: 'Something else' };
  function currentStartYear() {
    var m = String(lastLookup.ay || (fundData && fundData.ay) || CFG.ay || '').match(/(\d{4})/);
    return m ? Number(m[1]) : new Date().getFullYear();
  }
  function renderYears(keepChecked) {
    var box = byId('c-years'), start = currentStartYear();
    var sid = byId('c-sid').value.trim(), entry = Number((sid.match(/^(\d{4})/) || [])[1]) || start;
    var from = Math.max(Math.min(entry, start), start - 3), was = {};
    $$('input', box).forEach(function (i) { was[i.value] = i.checked; });
    box.textContent = '';
    for (var y = start; y >= from; y--) {
      var val = y + '-' + (y + 1), lab = document.createElement('label'), inp = document.createElement('input'), sp = document.createElement('span');
      lab.className = 'yr'; inp.type = 'checkbox'; inp.name = 'years'; inp.value = val;
      inp.checked = keepChecked && Object.prototype.hasOwnProperty.call(was, val) ? was[val] : y === start;
      sp.textContent = 'A.Y. ' + y + '–' + String(y + 1).slice(2);
      lab.appendChild(inp); lab.appendChild(sp); box.appendChild(lab);
    }
    var help = byId('c-years-help');
    help.setAttribute('data-help', from === start ? 'Only this year: your Student No. shows you enrolled in ' + start + '.' : 'Years since you enrolled (' + Math.max(from, entry) + ').');
    if (!help.classList.contains('is-err')) help.textContent = help.getAttribute('data-help');
  }
  function payboxSync() { var v = (cform.issue && cform.issue.value) || ''; byId('c-pay').hidden = !(v === 'paid' || v === 'missing' || v === 'wrong'); }
  function openConcern(pre, from) {
    cancelEvalTimer();
    cform.reset(); cFile = null; fileUI();
    $$('[data-err]', cform).forEach(function (e) { setErr(cform, e.getAttribute('data-err'), ''); });
    $$('[aria-invalid]', cform).forEach(function (e) { markInvalid(e, false); });
    byId('c-err').hidden = true;
    byId('c-sid').value = (pre && pre.sid) || lastLookup.sid || '';
    if (pre && pre.issue) { var r = $('input[name=issue][value="' + pre.issue + '"]', cform); if (r) r.checked = true; }
    renderYears(false); payboxSync(); byId('c-count').textContent = '0/500';
    byId('c-date').max = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    cform.hidden = false; byId('c-done').hidden = true;
    sending(byId('c-send'), false, 'Send to the treasurer');
    cOpened = Date.now();
    openSheet(cdlg, from);
    var first = $('input[name=issue]:checked', cform) || $('input[name=issue]', cform); if (first) first.focus();
  }
  $$('[data-concern]').forEach(function (a) { a.addEventListener('click', function (ev) { if (!concernsOn()) return; ev.preventDefault(); openConcern({}, a); }); });
  byId('c-sid').addEventListener('input', function () {
    dashSid(this);
    markInvalid(this, false); setErr(cform, 'sid', ''); renderYears(true);
  });
  $$('input[name=issue]', cform).forEach(function (r) { r.addEventListener('change', function () { payboxSync(); markInvalid(byId('c-issue'), false); setErr(cform, 'issue', ''); }); });
  byId('c-years').addEventListener('change', function () { setErr(cform, 'years', ''); });
  ['c-name', 'c-email', 'c-date'].forEach(function (id) { byId(id).addEventListener('input', function () { markInvalid(this, false); setErr(cform, { 'c-name': 'name', 'c-email': 'email', 'c-date': 'datePaid' }[id], ''); }); });
  byId('c-consent').addEventListener('change', function () { markInvalid(byId('c-consent-wrap'), false); setErr(cform, 'consent', ''); });
  byId('c-details').addEventListener('input', function () { byId('c-count').textContent = this.value.length + '/500'; });

  // Receipt photo: shrunk in the browser to a JPEG of at most 1600 px; PDFs pass through. Max 3 MB.
  var MAX_FILE = 3 * 1024 * 1024;
  function fileUI() {
    byId('c-file-info').hidden = !cFile;
    byId('c-file-label').textContent = cFile ? 'Change the attachment' : 'Attach receipt photo (optional)';
    if (cFile) byId('c-file-name').textContent = cFile.name + ' · ' + Math.max(1, Math.round(cFile.size / 1024)) + ' KB';
  }
  function readAsDataURL(file) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(file); });
  }
  function shrinkImage(dataUrl) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        var q = 0.82, out = c.toDataURL('image/jpeg', q);
        while (out.length * 0.75 > MAX_FILE && q > 0.4) { q -= 0.12; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = function () { rej(new Error('decode')); };
      img.src = dataUrl;
    });
  }
  byId('c-file').addEventListener('change', function () {
    var f = this.files && this.files[0], input = this;
    setErr(cform, 'attachment', '');
    if (!f) return;
    var isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (isPdf && f.size > MAX_FILE) { setErr(cform, 'attachment', 'That PDF is over 3 MB. Send a photo of the receipt instead.'); input.value = ''; return; }
    if (!isPdf && f.size > 25 * 1024 * 1024) { setErr(cform, 'attachment', 'That file is too large. Pick a photo under 25 MB.'); input.value = ''; return; }
    readAsDataURL(f).then(function (url) { return isPdf ? url : shrinkImage(url); }).then(function (url) {
      var data = String(url).split(',')[1] || '';
      if (data.length * 0.75 > MAX_FILE) throw new Error('big');
      cFile = { name: f.name.replace(/\.(heic|heif|png|webp)$/i, '.jpg'), type: isPdf ? 'application/pdf' : 'image/jpeg', data: data, size: Math.round(data.length * 0.75) };
      fileUI();
    }).catch(function () {
      cFile = null; fileUI(); input.value = '';
      setErr(cform, 'attachment', 'We couldn’t read that file. Use a JPG or PNG photo, or a PDF under 3 MB.');
    });
  });
  byId('c-file-x').addEventListener('click', function () { cFile = null; byId('c-file').value = ''; fileUI(); byId('c-file').focus(); });

  function concernValues() {
    return {
      issue: (cform.issue && cform.issue.value) || '',
      years: $$('#c-years input:checked').map(function (i) { return i.value; }),
      sid: tidySid(byId('c-sid').value),
      name: byId('c-name').value.trim(),
      email: byId('c-email').value.trim(),
      mode: (cform.mode && cform.mode.value) || '',
      datePaid: byId('c-pay').hidden ? '' : byId('c-date').value,
      refNo: byId('c-pay').hidden ? '' : byId('c-ref').value.trim(),
      details: byId('c-details').value.trim(),
      consent: byId('c-consent').checked
    };
  }
  var C_MSG = {
    issue: 'Pick what went wrong.', sid: 'Include the dashes, like 2026-01-12345 or 2022-0001-12345.', years: 'Pick at least one school year.',
    name: 'Enter your first and last name.', email: 'Enter an email the treasurer can reply to.', datePaid: 'Pick a date that isn’t in the future.',
    consent: 'Tick this so the treasurer may use your details.', attachment: 'That file couldn’t be sent. Try a smaller photo, or remove it.', mode: 'Pick Online or Onsite.'
  };
  var C_EL = { issue: 'c-issue', sid: 'c-sid', name: 'c-name', email: 'c-email', datePaid: 'c-date', consent: 'c-consent-wrap' };
  function showConcernErrors(fields) {
    fields.forEach(function (f) { setErr(cform, f, C_MSG[f] || 'Check this field.'); markInvalid(byId(C_EL[f]), true); });
    var first = fields.map(function (f) { return byId(C_EL[f]); }).filter(Boolean)[0];
    if (first) { var focusable = first.matches('input, textarea') ? first : $('input', first); (focusable || first).focus(); }
    else if (fields.indexOf('years') >= 0) { var y = $('#c-years input'); if (y) y.focus(); }
  }
  cform.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = concernValues(), bad = [];
    byId('c-err').hidden = true;
    if (!v.issue) bad.push('issue');
    if (!ID_RE.test(v.sid)) bad.push('sid');
    if (!v.years.length) bad.push('years');
    if (v.name.split(/\s+/).filter(function (w) { return /[A-Za-zÀ-ž]/.test(w); }).length < 2) bad.push('name');
    if (!/^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i.test(v.email)) bad.push('email');
    if (v.datePaid && v.datePaid > byId('c-date').max) bad.push('datePaid');
    if (!v.consent) bad.push('consent');
    if (bad.length) return showConcernErrors(bad);
    var body = Object.assign({ website: byId('c-website').value, t: Date.now() - cOpened }, v);
    if (cFile) body.attachment = { name: cFile.name, type: cFile.type, data: cFile.data };
    var btn = byId('c-send');
    sending(btn, true, 'Send to the treasurer', cFile ? 'Sending (with photo)…' : 'Sending…');
    api('concern', body, cFile ? 60000 : 25000).then(function (r) {
      if (r && r.ok) {
        text('c-done-email', v.email); text('c-done-ref', r.ref); text('c-done-issue', ISSUE_LABEL[v.issue]);
        text('c-done-years', v.years.map(function (y) { return 'A.Y. ' + y.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1–$2'); }).join(', '));
        cform.hidden = true; byId('c-done').hidden = false; cdlg.scrollTop = 0; byId('c-done-h').focus();
        return;
      }
      if (r && r.error === 'bad_input' && r.fields && r.fields.length) return showConcernErrors(r.fields);
      var msg = {
        too_many: 'You’ve sent 3 reports for this Student No. in the last hour. The treasurer has them; wait for their reply.',
        busy: 'Too many reports are coming in right now. Try again in a few minutes.',
        not_configured: 'Reports can’t be sent from the site right now.'
      }[r && r.error] || 'It didn’t go through. Nothing was sent, and what you typed is still here. Try again in a minute.';
      cErr(msg);
    }).catch(function () { cErr('It didn’t go through. Check your connection; what you typed is still here.'); })
      .then(function () { sending(btn, false, 'Send to the treasurer'); });
  });
  function cErr(msg) {
    var box = byId('c-err'); box.textContent = msg + ' ';
    if (CFG.contactEmail) { var a = document.createElement('a'); a.href = mailto('AutoTrack: wrong fee record'); a.textContent = 'Or email the council at ' + CFG.contactEmail + '.'; box.appendChild(a); }
    box.hidden = false; box.scrollIntoView({ block: 'nearest' });
  }

  /* ============================================================ EVALUATION */
  // Placeholder items: keep in step with AT.EVAL_QUESTIONS in Code.gs.
  var EVAL_QS = [
    'It was easy to check my fee status.',
    'The result clearly told me whether I’ve paid.',
    'The Fund page helped me understand where council money goes.',
    'The liquidation reports made the council’s spending more transparent.',
    'I trust the information on AutoTrack.',
    'Overall, I’m satisfied with AutoTrack.'
  ];
  var EVAL_NA = [2, 3], WORDS = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];
  var edlg = byId('evaldlg'), eform = byId('eform'), eOpened = 0, eTimer = null, eAuto = false;
  var EKEY = 'at-eval-v1';
  function evalState() { try { return JSON.parse(window.localStorage.getItem(EKEY) || '{}') || {}; } catch (e) { return memEval; } }
  var memEval = {};
  function saveEval(st) { memEval = st; try { window.localStorage.setItem(EKEY, JSON.stringify(st)); } catch (e) { /* private mode: remember for this visit only */ } }
  function deviceId() {
    var id = null;
    try { id = window.localStorage.getItem('at-dev'); } catch (e) { id = null; }
    if (!id || !/^[a-z0-9]{8,40}$/.test(id)) {
      var a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a);
      id = Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
      try { window.localStorage.setItem('at-dev', id); } catch (e) { /* fine */ }
    }
    return id;
  }
  function sessionSeen() { try { return window.sessionStorage.getItem('at-eval-auto') === '1'; } catch (e) { return memSession; } }
  var memSession = false;
  function markSession() { memSession = true; try { window.sessionStorage.setItem('at-eval-auto', '1'); } catch (e) { /* fine */ } }

  (function buildEvalForm() {
    var dept = byId('e-dept'), level = byId('e-level');
    ['ChE', 'CE', 'EE', 'GE', 'ME', 'EM'].forEach(function (d) { dept.appendChild(optBtn('dept', d, d)); });
    ['1st', '2nd', '3rd', '4th', '5th'].forEach(function (l) { level.appendChild(optBtn('level', l, l)); });
    var box = byId('e-qs');
    EVAL_QS.forEach(function (q, i) {
      var f = clone('tpl-q'), lk = $('.likert', f);
      f.id = 'e-q' + i;
      $('.qn', f).textContent = (i + 1) + '.'; $('.qt', f).textContent = q;
      lk.setAttribute('aria-label', q);
      [1, 2, 3, 4, 5].forEach(function (n) { var b = optBtn('q' + i, String(n), String(n)); $('input', b).setAttribute('aria-label', n + ', ' + WORDS[n - 1]); lk.appendChild(b); });
      if (EVAL_NA.indexOf(i) >= 0) { lk.classList.add('has-na'); var na = optBtn('q' + i, 'NA', 'N/A'); na.classList.add('na'); $('input', na).setAttribute('aria-label', 'Not applicable: I didn’t open it'); lk.appendChild(na); }
      $('.ferr', f).setAttribute('data-err', 'q' + (i + 1));
      box.appendChild(f);
    });
  })();
  function optBtn(name, value, label) {
    var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
    l.className = 'opt-btn'; i.type = 'radio'; i.name = name; i.value = value; s.textContent = label;
    l.appendChild(i); l.appendChild(s); return l;
  }
  function answered() { return EVAL_QS.filter(function (q, i) { return !!$('input[name="q' + i + '"]:checked', eform); }).length; }
  eform.addEventListener('change', function (ev) {
    text('e-progress', answered() + ' of ' + EVAL_QS.length + ' answered');
    var n = ev.target && ev.target.name;
    if (/^q\d$/.test(n || '')) { var f = byId('e-' + n); markInvalid(f, false); setErr(eform, 'q' + (Number(n.slice(1)) + 1), ''); }
    if (n === 'dept' || n === 'level') setErr(eform, 'profile', '');
  });

  function cancelEvalTimer() { if (eTimer) { clearTimeout(eTimer); eTimer = null; } }
  function canAutoAsk() {
    var st = evalState();
    if (!evalOn() || st.s === 'done' || st.s === 'never') return false;
    if ((st.n || 0) >= 2 || sessionSeen()) return false;     // at most twice per device, once per visit
    return true;
  }
  function afterResult() {
    applyFeatures();
    cancelEvalTimer();
    if (!canAutoAsk()) return;
    eTimer = setTimeout(function () {
      eTimer = null;
      var onResult = parse().name === 'fee' && !byId('fee-result-view').hidden;
      if (!onResult || cdlg.open || edlg.open || !canAutoAsk()) return;
      var st = evalState(); st.n = (st.n || 0) + 1; saveEval(st); markSession();
      openEval(true);
    }, Number(CFG.evalDelayMs) >= 0 && CFG.evalDelayMs !== undefined ? Number(CFG.evalDelayMs) : 6000);
  }
  function openEval(auto, from) {
    if (!evalOn()) return;
    cancelEvalTimer();
    eAuto = !!auto;
    eform.reset(); eform.hidden = false; byId('e-done').hidden = true; byId('e-err').hidden = true;
    $$('[data-err]', eform).forEach(function (e) { setErr(eform, e.getAttribute('data-err'), ''); });
    $$('[aria-invalid]', eform).forEach(function (e) { markInvalid(e, false); });
    text('e-lead', auto ? 'Before you go: 1 minute, anonymous (no name, no Student No.).' : 'Anonymous: no name, no Student No. Takes about a minute.');
    text('e-progress', '0 of ' + EVAL_QS.length + ' answered');
    sending(byId('e-send'), false, 'Send my rating');
    eOpened = Date.now(); evalOutcome = 'later';
    openSheet(edlg, from);
    var first = $('input[name=dept]', eform); if (first) first.focus();
  }
  var evalOutcome = 'later';
  function evalClosed() {
    var st = evalState();
    if (evalOutcome === 'done') st.s = 'done';
    else if (evalOutcome === 'never') st.s = 'never';
    else if (st.s !== 'done' && st.s !== 'never') st.s = 'later';
    saveEval(st); applyFeatures();
  }
  $$('[data-open-eval]').forEach(function (b) { b.addEventListener('click', function (ev) { ev.preventDefault(); openEval(false, b); }); });
  byId('invite-x').addEventListener('click', function () { var st = evalState(); if (st.s !== 'done') { st.s = 'later'; saveEval(st); } byId('eval-invite').hidden = true; });
  byId('e-later').addEventListener('click', function () { evalOutcome = 'later'; closeSheet(edlg); });
  byId('e-never').addEventListener('click', function () { evalOutcome = 'never'; closeSheet(edlg); });
  eform.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var dept = $('input[name=dept]:checked', eform), level = $('input[name=level]:checked', eform), bad = [];
    var answers = EVAL_QS.map(function (q, i) { var c = $('input[name="q' + i + '"]:checked', eform); return c ? (c.value === 'NA' ? 'NA' : Number(c.value)) : null; });
    if (!dept || !level) bad.push('profile');
    answers.forEach(function (a, i) { if (a === null) bad.push('q' + (i + 1)); });
    if (bad.length) {
      bad.forEach(function (k) { setErr(eform, k, k === 'profile' ? 'Pick your department and year level.' : 'Pick a number from 1 to 5.'); if (k !== 'profile') markInvalid(byId('e-q' + (Number(k.slice(1)) - 1)), true); });
      var firstBad = bad[0] === 'profile' ? $('input[name=dept]', eform) : $('input', byId('e-q' + (Number(bad[0].slice(1)) - 1)));
      if (firstBad) firstBad.focus();
      return;
    }
    var btn = byId('e-send');
    sending(btn, true, 'Send my rating', 'Sending…');
    api('evaluate', { device: deviceId(), dept: dept.value, level: level.value, answers: answers, improve: byId('e-improve').value.trim(), liked: byId('e-liked').value.trim(), website: byId('e-website').value, t: Date.now() - eOpened })
      .then(function (r) {
        if (r && r.ok) { evalOutcome = 'done'; saveEval(Object.assign(evalState(), { s: 'done' })); eform.hidden = true; byId('e-done').hidden = false; edlg.scrollTop = 0; byId('e-done-h').focus(); return; }
        var msg = { closed: 'The evaluation has closed. Thank you for wanting to help!', too_many: 'We already have your rating from this device. Salamat!', busy: 'Lots of ratings are coming in. Try again in a few minutes.' }[r && r.error] || 'It didn’t go through. Your answers are still here; try again in a minute.';
        var box = byId('e-err'); box.textContent = msg; box.hidden = false; box.scrollIntoView({ block: 'nearest' });
        if (r && (r.error === 'closed' || r.error === 'too_many')) { evalOutcome = r.error === 'too_many' ? 'done' : 'never'; if (fundData && fundData.features && r.error === 'closed') fundData.features.eval = false; }
      }).catch(function () { var box = byId('e-err'); box.textContent = 'It didn’t go through. Check your connection; your answers are still here.'; box.hidden = false; })
      .then(function () { sending(btn, false, 'Send my rating'); });
  });

  route();
  getFund().catch(function () { /* each view shows its own error */ });
})();
