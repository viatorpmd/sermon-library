// Sermon Library: the screens. Plain JavaScript, no outside libraries. The finding is done in search.js.
// Pages are told apart by the part of the address after "#/", so the whole site is ordinary files on any web host.
'use strict';
(function () {
  var V = (document.currentScript && (document.currentScript.src.split('?v=')[1] || '')) || '';
  var view = document.getElementById('view');
  var Cat = null, byId = Object.create(null), who = Object.create(null);
  var files = Object.create(null);
  function getJson(name) {
    if (files[name]) return files[name];
    var p = fetch('data/' + name + (V ? '?v=' + V : '')).then(function (r) { if (!r.ok) throw new Error('not found: ' + name); return r.json(); });
    files[name] = p; p.catch(function () { delete files[name]; });
    return p;
  }
  Finder.use(getJson);

  // ---------------------------------------------------------------- small helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function clock(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (s < 10 ? '0' : '') + s; }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function longDate(d) { var p = String(d || '').split('-'); return p.length === 3 ? MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0] : (d || ''); }
  function svc(s) { return {AM: 'morning', PM: 'evening', SR: 'sunrise'}[s] || ''; }
  function when(m) { return longDate(m.date) + (svc(m.svc) ? ', ' + svc(m.svc) : ''); }
  function nameOf(m) { return (m.title || when(m)) + (m.part ? ' (part ' + m.part + ')' : ''); }
  function mins(sec) { var m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + ' hr ' + (m % 60) + ' min' : m + ' min'; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function plural(n, one, many) { return num(n) + ' ' + (n === 1 ? one : (many || one + 's')); }
  function clip(text, n) { var w = text.split(/\s+/); return w.length <= n ? text : w.slice(0, n).join(' ') + ' …'; }
  function enc(s) { return encodeURIComponent(s); }
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function place(g) {          // which message and paragraph a place in the one long list is
    var a = 0, b = Cat.messages.length - 1;
    while (a < b) { var mid = (a + b + 1) >> 1; if (Cat.messages[mid].g0 <= g) a = mid; else b = mid - 1; }
    var m = Cat.messages[a]; return {m: m, n: g - m.g0 + 1};
  }
  function store(key, value) { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch (e) { return null; } }
  var toastTimer = 0;
  function toast(msg) { var t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600); }
  function copyText(s, said) {
    var done = function () { toast(said || 'Copied'); };
    var old = function () { var ta = document.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta);
      ta.select(); try { ta.setSelectionRange(0, s.length); } catch (e) {}
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); if (ok) done(); else toast('Could not copy on this device. Select the words and copy them the usual way.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(done, old); else old();
  }
  function linkTo(m, n) { return location.href.split('#')[0] + '#/m/' + m.id + (n ? '/' + n : ''); }
  function source(m, n, t) {
    return who[m.who].name + ', ' + (m.title ? '“' + m.title + ',” ' : '') + Cat.site.church + ', ' + longDate(m.date) + (svc(m.svc) ? ' (' + svc(m.svc) + ')' : '') +
      (m.part ? ', part ' + m.part : '') + (n ? ', paragraph ' + n : '') + (t > 0 ? ', at ' + clock(t) : '');
  }

  // ---------------------------------------------------------------- counting visits (only when the church has set it up)
  var stats = {ready: false, waiting: []};
  function statsStart() {
    var s = Cat.site.stats; if (!s || !s.website_id) return;
    var el = document.createElement('script'); el.defer = true; el.src = s.script;
    el.setAttribute('data-website-id', s.website_id); el.setAttribute('data-auto-track', 'false');
    el.setAttribute('data-exclude-hash', 'true');   // the address a visit started at is sent with every count: without its #... part, which can hold search words
    el.onload = function () { stats.ready = true; stats.waiting.forEach(function (f) { f(); }); stats.waiting = []; };
    document.head.appendChild(el);
  }
  function statsDo(f) { var s = Cat.site.stats; if (!s || !s.website_id) return; var go = function () { try { if (window.umami) f(window.umami); } catch (e) {} };
    if (stats.ready) go(); else if (stats.waiting.length < 20) stats.waiting.push(go); }
  function countPage(path, title) { statsDo(function (u) { u.track(function (p) { p.url = path; p.title = title; return p; }); }); }
  function countEvent(name, data) { statsDo(function (u) { u.track(name, data || {}); }); }

  // ---------------------------------------------------------------- a paragraph's words, with italics, unsure words and found words laid over each other
  function markup(text, spans, stems) {
    var cuts = [];
    (spans || []).forEach(function (s) { cuts.push([s[0], s[1], s[2] === 'q' ? 'q' : 'i']); });
    if (stems && stems.length) {
      var want = new Set(stems), re = /[A-Za-z0-9À-ɏ]+/g, m;
      while ((m = re.exec(text))) if (want.has(Finder.stem(Finder.plain(m[0])))) cuts.push([m.index, m.index + m[0].length, 'm']);
    }
    if (!cuts.length) return esc(text);
    var pts = {0: 1}; pts[text.length] = 1;
    cuts.forEach(function (c) { c[0] = Math.max(0, Math.min(text.length, c[0])); c[1] = Math.max(0, Math.min(text.length, c[1])); pts[c[0]] = 1; pts[c[1]] = 1; });
    var ps = Object.keys(pts).map(Number).sort(function (a, b) { return a - b; }), out = '';
    for (var i = 0; i + 1 < ps.length; i++) {
      var a = ps[i], b = ps[i + 1], on = {};
      for (var k = 0; k < cuts.length; k++) if (cuts[k][0] <= a && cuts[k][1] >= b) on[cuts[k][2]] = 1;
      var seg = esc(text.slice(a, b));
      if (on.m) seg = '<mark>' + seg + '</mark>';
      if (on.q) seg = '<span class="q" title="Hard to hear on the recording. Not yet checked by ear.">' + seg + '</span>';
      if (on.i) seg = '<i>' + seg + '</i>';
      out += seg;
    }
    return out;
  }
  function pieces(list) { return list.map(function (p) { return p[1] ? '<mark>' + esc(p[0]) + '</mark>' : esc(p[0]); }).join(''); }

  // ---------------------------------------------------------------- lists of places (search results, a passage, a subject), shown twenty at a time
  var lists = Object.create(null), listCount = 0, memory = Object.create(null), shownKey = null;
  function remember(key) { return memory[key] || (memory[key] = {lists: {}}); }
  async function cards(rows, card) {
    var need = {}; rows.forEach(function (r) { r.at = place(r.g); need[r.at.m.id] = 1; });
    var got = {}; await Promise.all(Object.keys(need).map(function (id) { return getJson('m/' + id + '.json').then(function (d) { got[id] = d; }); }));
    return rows.map(function (r) { return card(r, r.at.m, r.at.n, got[r.at.m.id].p[r.at.n - 1]); }).join('');
  }
  function moreButton(id) { var L = lists[id], left = L.rows.length - L.shown;
    return left > 0 ? '<div class="more" data-more-box="' + id + '"><button data-more="' + id + '">Show ' + (L.shown ? Math.min(left, 20) + ' more' : 'them') +
      ' <small>(' + num(left) + ' left)</small></button></div>' : ''; }
  async function listHtml(key, id, rows, card, first) {
    var mem = remember(key), n = Math.max(first, mem.lists[id] || 0), uid = id + '.' + (++listCount);
    lists[uid] = {key: key, id: id, rows: rows, card: card, shown: Math.min(n, rows.length)};
    return '<div data-list="' + uid + '">' + (await cards(rows.slice(0, n), card)) + '</div>' + moreButton(uid);
  }
  async function showMore(id, btn) {
    var L = lists[id]; if (!L) return;
    btn.disabled = true; btn.textContent = 'Loading…';
    var html;
    try { html = await cards(L.rows.slice(L.shown, L.shown + 20), L.card); }
    catch (e) { btn.disabled = false; btn.textContent = 'Show more'; toast('That did not load. Check the internet connection and try again.'); return; }
    if (lists[id] !== L) return;
    L.shown = Math.min(L.rows.length, L.shown + 20); remember(L.key).lists[L.id] = L.shown;
    var box = document.querySelector('[data-list="' + id + '"]'), old = document.querySelector('[data-more-box="' + id + '"]');
    if (box) box.insertAdjacentHTML('beforeend', html);
    if (old) old.outerHTML = moreButton(id);
  }
  function whereLine(m, n, q, extra) {
    return '<div class="where"><a href="#/m/' + m.id + '/' + n + (q ? '?q=' + enc(q) : '') + '">' + esc(nameOf(m)) + '</a> · ' + esc(who[m.who].name) + ' · ' + esc(when(m)) +
      (extra ? ' · ' + extra : '') + '</div>';
  }
  function actsLine(m, n, p, q) {
    return '<div class="acts"><a href="#/m/' + m.id + '/' + n + (q ? '?q=' + enc(q) : '') + '">Open the message here</a>' +
      '<button class="plain" data-play="' + m.id + '" data-t="' + p[3] + '">▶ Listen from here</button></div>';
  }

  // ---------------------------------------------------------------- the pages
  var PAGES = {};

  PAGES.home = async function () {
    var c = Cat.counts, eg = ['last days', 'Romans 8', '"bond slave"'];
    return {title: '', home: true, html:
      '<section class="hero"><h1>' + esc(Cat.site.name) + '</h1>' +
      '<p class="lead">Search, read and listen to messages preached at ' + esc(Cat.site.church) + '.</p>' +
      '<form class="big" role="search" autocomplete="off"><input type="search" id="bigQ" maxlength="200" placeholder="A word, a name or a Bible passage" aria-label="Search the messages" spellcheck="false" enterkeyhint="search">' +
      '<button class="primary" type="submit">Search</button></form>' +
      '<p class="try">Try ' + eg.map(function (x) { return '<a href="#/search?q=' + enc(x) + '">' + esc(x) + '</a>'; }).join(' · ') + '</p></section>' +
      '<section class="ways">' +
      '<a href="#/messages"><b>Messages</b><span>' + plural(c.messages, 'message') + ' to read and hear, by preacher and year.</span></a>' +
      '<a href="#/bible"><b>Bible</b><span>Find where a book or chapter of the Bible was read or taught.</span></a>' +
      '<a href="#/subjects"><b>Subjects</b><span>' + plural(c.subjects, 'subject') + ': find messages about a person, a place or a topic.</span></a></section>' +
      '<p class="tally">' + plural(c.messages, 'message') + ' · about ' + num(c.hours) + ' hours · ' + (c.words >= 1e6 ? (c.words / 1e6).toFixed(1) + ' million' : num(c.words)) + ' words. More are being added.</p>' +
      '<p class="tally"><a class="newHere" href="#/help">New here? See how to use this library</a></p>'};
  };

  PAGES.messages = async function (p) {
    if (!p[0]) {
      var people = Cat.preachers.slice().sort(function (a, b) { return b.messages - a.messages || a.name.localeCompare(b.name); });
      return {title: 'Messages', html: '<h1>Messages</h1><p class="sub">Choose a preacher to see the messages.</p><div class="people">' + people.map(function (x) {
        var mine = Cat.messages.filter(function (m) { return m.who === x.id; }), y0 = mine[0].date.slice(0, 4), y1 = mine[mine.length - 1].date.slice(0, 4);
        return '<a href="#/messages/' + x.id + '"><b>' + esc(x.name) + '</b><span>' + plural(x.messages, 'message') + ' · ' + (y0 === y1 ? y0 : y0 + ' to ' + y1) + '</span></a>'; }).join('') + '</div>'};
    }
    var pr = who[p[0]]; if (!pr) return PAGES.missing();
    var mine = Cat.messages.filter(function (m) { return m.who === pr.id; }).reverse(), years = {}, order = [];   // the catalog is oldest first; show newest first
    mine.forEach(function (m) { var y = m.date.slice(0, 4); if (!years[y]) { years[y] = []; order.push(y); } years[y].push(m); });
    var html = '<p class="crumbs"><a href="#/messages">Messages</a> ›</p><h1>' + esc(pr.name) + '</h1><p class="sub">' + plural(mine.length, 'message') + ', newest first.</p>' +
      (mine.length > 12 ? '<input class="filter" id="rowFilter" type="search" placeholder="Type a title, a month or a year to shorten the list" aria-label="Shorten the list">' : '');
    order.forEach(function (y) {
      html += '<details class="group" open><summary>' + y + '<small>' + plural(years[y].length, 'message') + '</small></summary>' + years[y].map(function (m) {
        return '<a class="row" href="#/m/' + m.id + '" data-find="' + esc((nameOf(m) + ' ' + when(m)).toLowerCase()) + '"><span><b>' + esc(nameOf(m)) + '</b><span class="meta">' + esc(when(m)) +
          '</span></span><span class="side">' + mins(m.dur) + '</span></a>'; }).join('') + '</details>';
    });
    return {title: pr.name, html: html + '<p class="empty" id="noRows" hidden>No message matches that.</p>', after: function () {
      var f = document.getElementById('rowFilter'); if (!f) return;
      f.addEventListener('input', function () {
        var w = f.value.toLowerCase().trim().split(/\s+/).filter(Boolean), any = false;
        [].forEach.call(view.querySelectorAll('.group'), function (g) {
          var left = 0;
          [].forEach.call(g.querySelectorAll('.row'), function (r) { var ok = w.every(function (x) { return r.getAttribute('data-find').indexOf(x) >= 0; }); r.hidden = !ok; if (ok) left++; });
          g.hidden = !left; if (left) any = true; if (w.length) g.open = true;
        });
        document.getElementById('noRows').hidden = any;
      });
    }};
  };

  var Cur = null;            // the message on the page: {m, d}
  var SIZES = [16, 17.5, 19, 21, 23, 26];
  var sizeAt = null;
  function setSize(step) {
    if (sizeAt == null) { var kept = store('ccos-size'); sizeAt = kept != null && +kept >= 0 && +kept < SIZES.length ? Math.round(+kept) : 2; }
    sizeAt = Math.max(0, Math.min(SIZES.length - 1, sizeAt + step)); store('ccos-size', String(sizeAt));
    document.documentElement.style.setProperty('--read', SIZES[sizeAt] + 'px'); }

  PAGES.m = async function (p, query) {
    var m = byId[p[0]]; if (!m) return PAGES.missing();
    var d = await getJson('m/' + m.id + '.json'), n = Math.max(0, Math.min(d.p.length, parseInt(p[1], 10) || 0));
    var stems = query.q ? Finder.plan(query.q).stems : [];
    var parts = m.part ? Cat.messages.filter(function (x) { return x.who === m.who && x.date === m.date && x.svc === m.svc && x.part; }) : [];
    var mine = Cat.messages.filter(function (x) { return x.who === m.who; }), at = mine.indexOf(m), prev = mine[at - 1], next = mine[at + 1];
    var html = '<article class="reader"><p class="crumbs"><a href="#/messages">Messages</a> › <a href="#/messages/' + m.who + '">' + esc(who[m.who].name) + '</a> ›</p>' +
      '<h1>' + esc(nameOf(m)) + '</h1><p class="byline">' + esc(who[m.who].name) + ' · ' + esc(when(m)) + ' · ' + mins(m.dur) + '</p>';
    if (parts.length > 1) html += '<p class="note">This message is in ' + parts.length + ' parts: ' + parts.map(function (x) {
      return x === m ? '<b>Part ' + x.part + '</b>' : '<a href="#/m/' + x.id + '">Part ' + x.part + '</a>'; }).join(' · ') + '</p>';
    html += '<div class="tools"><button class="primary" data-act="listen">▶ Listen</button><button data-act="print">Print</button><button data-act="share">Copy link</button>' +
      '<span class="gap"></span><button data-act="smaller" aria-label="Smaller text" title="Smaller text">A−</button><button data-act="bigger" aria-label="Larger text" title="Larger text">A+</button></div>';
    html += '<p class="note noprint">Click or tap any paragraph to listen from there, copy it, or get a link to it.</p>';
    if (m.unsure) html += '<p class="note">' + plural(m.unsure, 'place') + ' in this message ' + (m.unsure === 1 ? 'was' : 'were') +
      ' hard to hear on the recording. Those words have a dotted line under them.</p>';
    if (d.outline.length) html += '<details class="outline"' + (window.innerWidth >= 700 ? ' open' : '') + '><summary>In this message</summary>' + d.outline.map(function (o) {
      return '<a href="#/m/' + m.id + '/' + o[1] + '"><small>' + clock(d.p[o[1] - 1] ? d.p[o[1] - 1][3] : 0) + '</small>' + esc(o[0]) + '</a>'; }).join('') +
      '<p class="note">These headings are the preacher’s own words, picked out as a guide. They are not part of the message.</p></details>';
    html += '<div id="paras">' + d.p.map(function (x, i) {
      var k = x[0], ref = '';
      if (k === 1 && x[1]) { var r = Finder.parseRef(x[1], Cat.books);
        ref = r ? '<a class="ref" href="#/bible/' + r.book + (r.chapter ? '/' + r.chapter : '') + '">' + esc(x[1]) + '</a>' : '<span class="ref">' + esc(x[1]) + '</span>'; }
      return '<div class="para k' + k + '" id="p' + (i + 1) + '" data-n="' + (i + 1) + '"><button class="time" data-t="' + x[3] + '" title="Listen from here" aria-label="Listen from ' +
        clock(x[3]) + '">' + clock(x[3]) + '</button><p class="ptext">' + ref + markup(x[2], x[4], i + 1 === n ? stems : null) + '</p></div>'; }).join('') + '</div>';
    if (d.subjects.length) html += '<h3>Subjects in this message</h3><div class="chips">' + d.subjects.map(function (s) {
      return '<a class="chip" href="#/subject/' + s[0] + '">' + esc(s[1]) + '</a>'; }).join('') + '</div>';
    html += '<nav class="around" aria-label="Other messages"><span>' + (prev ? '<a href="#/m/' + prev.id + '"><small>← Earlier</small>' + esc(nameOf(prev)) + '</a>' : '') +
      '</span><span class="next">' + (next ? '<a href="#/m/' + next.id + '"><small>Next →</small>' + esc(nameOf(next)) + '</a>' : '') + '</span></nav></article>';
    return {title: nameOf(m) + ' · ' + who[m.who].name, html: html, path: '/m/' + m.id,
      after: function () { Cur = {m: m, d: d}; Player.follow(true); },
      jump: n ? function () { var el = document.getElementById('p' + n); if (!el) return; el.scrollIntoView({block: n > 1 ? 'center' : 'start'});
        el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 2700); } : null};
  };

  function newestFirst(rows) {   // rows with .g, as stored (oldest first): newest message first, the places inside one message in the order they were said
    return rows.map(function (r, i) { return [place(r.g).m.g0, i, r]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  }
  function refRows(refs, ch, from, to) {       // the places a chapter (or some of its verses) was read or mentioned, one row for each paragraph
    var seen = {}, rows = [];
    refs.forEach(function (r) {
      if (ch && r[0] !== ch) return;
      if (from && !(r[1] === 0 || (r[1] <= (to || from) && r[2] >= from))) return;
      var label = (ch ? '' : (r[0] ? 'chapter ' + r[0] + (r[1] ? ', ' : '') : '')) + (r[1] ? (r[2] > r[1] ? 'verses ' + r[1] + '–' + r[2] : 'verse ' + r[1]) : (ch ? 'the chapter' : ''));
      var row = seen[r[4]];
      if (!row) { row = seen[r[4]] = {g: r[4], how: r[3], labels: []}; rows.push(row); }
      row.how = Math.min(row.how, r[3]); if (label && row.labels.indexOf(label) < 0) row.labels.push(label);
    });
    return rows;
  }
  function refCard(r, m, n, p) {
    return '<article class="hit">' + whereLine(m, n, '', (r.how ? 'mentioned' : 'read aloud') + (r.labels.length ? ': ' + esc(r.labels.slice(0, 3).join('; ')) : '')) +
      '<a class="snip' + (p[0] === 1 ? ' scr' : '') + '" href="#/m/' + m.id + '/' + n + '">' + esc(clip(p[2], 60)) + '</a>' + actsLine(m, n, p) + '</article>';
  }
  function kjvBox(verses, from, to) { var out = ''; for (var v = from; v <= Math.min(to, verses.length); v++) out += '<sup>' + v + '</sup>' + esc(verses[v - 1]) + ' ';
    return out ? '<div class="kjv">' + out + '</div>' : ''; }

  PAGES.bible = async function (p, query, key) {
    var book = p[0] ? Cat.books.filter(function (b) { return b.n === +p[0]; })[0] : null;
    if (!book) {
      var grid = function (list) { return '<div class="books">' + list.map(function (b) { return '<a href="#/bible/' + b.n + '"' + (b.places ? '' : ' class="none"') + '>' + esc(b.name) +
        (b.places ? '<small>' + num(b.places) + '</small>' : '') + '</a>'; }).join('') + '</div>'; };
      return {title: 'Bible', cls: 'widePage', html: '<h1>Bible</h1><p class="sub">Pick a Book, then a Chapter to list the instances that text was referenced in a Message. The number indicates the instances of reference.</p>' +
        '<h3>Old Testament</h3>' + grid(Cat.books.filter(function (b) { return b.n <= 39; })) + '<h3>New Testament</h3>' + grid(Cat.books.filter(function (b) { return b.n > 39; }))};
    }
    var refs = book.places ? await getJson('b/' + book.n + '.json') : [], ch = Math.max(0, Math.min(book.chapters, parseInt(p[1], 10) || 0));
    if (!ch) {
      var per = {}; refs.forEach(function (r) { per[r[0]] = (per[r[0]] || 0) + 1; });
      var cells = ''; for (var c = 1; c <= book.chapters; c++) cells += '<a href="#/bible/' + book.n + '/' + c + '" class="' + (per[c] ? 'has' : 'none') + '">' + c + '<small>' + (per[c] ? num(per[c]) : '–') + '</small></a>';
      var whole = refRows(refs.filter(function (r) { return r[0] === 0; }), 0, 0, 0);
      return {title: book.name, html: '<p class="crumbs"><a href="#/bible">Bible</a> ›</p><h1>' + esc(book.name) + '</h1><p class="sub">' +
        (book.places ? 'Choose a chapter. The small number is how many places it was read or mentioned.' : 'Nothing from this book has been found in the messages yet.') + '</p><div class="chapters">' + cells + '</div>' +
        (whole.length ? '<h2>The book as a whole</h2>' + await listHtml(key, 'whole', whole, refCard, 10) : '')};
    }
    var vs = String(p[2] || '').match(/^(\d{1,3})(?:-(\d{1,3}))?$/), from = vs ? +vs[1] : 0, to = vs ? +(vs[2] || vs[1]) : 0;
    var kjv = (await getJson('kjv/' + book.n + '.json'))[ch - 1] || [], rows = refRows(refs, ch, from, to);
    var read = rows.filter(function (r) { return !r.how; }), told = rows.filter(function (r) { return r.how; });
    var label = book.name + ' ' + ch + (from ? ':' + from + (to > from ? '–' + to : '') : '');
    var html = '<p class="crumbs"><a href="#/bible">Bible</a> › <a href="#/bible/' + book.n + '">' + esc(book.name) + '</a> ›' + (from ? ' <a href="#/bible/' + book.n + '/' + ch + '">Chapter ' + ch + '</a> ›' : '') + '</p><h1>' + esc(label) + '</h1>' +
      '<p class="sub">' + (rows.length ? plural(rows.length, 'place') + ' in the messages.' : 'Not found in the messages yet.') + '</p>' +
      (from ? kjvBox(kjv, from, to) : '<details class="fold"><summary>Read ' + esc(book.name + ' ' + ch) + ' (King James Version)</summary>' + kjvBox(kjv, 1, kjv.length) + '</details>');
    if (read.length) html += '<h2>Read aloud <small class="note">(' + num(read.length) + ')</small></h2>' + await listHtml(key, 'read', read, refCard, 10);
    if (told.length) html += '<h2>Mentioned <small class="note">(' + num(told.length) + ')</small></h2>' + await listHtml(key, 'told', told, refCard, 10);
    return {title: label, html: html, path: '/bible/' + book.n + '/' + ch};
  };

  var KINDS = [['', 'Everything'], ['topic', 'Topics'], ['person', 'People'], ['place', 'Places'], ['symbol', 'Symbols and numbers'], ['word', 'Words'], ['story', 'Stories'], ['hymn', 'Hymns']];
  function sortName(s) { return s.toLowerCase().replace(/^(the|a|an) /, ''); }
  PAGES.subjects = async function () {
    var all = (await getJson('subjects.json')).slice().sort(function (a, b) { return sortName(a[1]).localeCompare(sortName(b[1])); });
    var draw = function (kind, text) {
      var w = Finder.plain(text).trim(), letter = '', out = '', n = 0;
      all.forEach(function (s) {
        if (kind && s[2] !== kind) return;
        if (w && s[1].toLowerCase().indexOf(w) < 0 && s[3].toLowerCase().indexOf(w) < 0) return;
        var L = sortName(s[1]).charAt(0).toUpperCase(); if (/[0-9]/.test(L)) L = '#';
        if (L !== letter) { out += (letter ? '</div>' : '') + '<h4>' + (L === '#' ? 'Numbers' : esc(L)) + '</h4><div class="subjects">'; letter = L; }
        out += '<a href="#/subject/' + s[0] + '">' + esc(s[1]) + '<small>' + num(s[4]) + '</small></a>'; n++;
      });
      return n ? out + '</div>' : '<p class="empty">No subject matches that. Try the search box at the top instead: it looks through every word of every message.</p>';
    };
    return {title: 'Subjects', cls: 'widePage', html: '<h1>Subjects</h1><p class="sub">' + plural(all.length, 'subject') + ', each tied to the paragraphs where it is taught. The number is how many places.</p>' +
      '<input class="filter" id="subFilter" type="search" placeholder="Type a name or a word to shorten the list" aria-label="Shorten the list">' +
      '<div class="chips" id="subKinds">' + KINDS.map(function (k, i) { return '<a class="chip' + (i ? '' : ' on') + '" data-kind="' + k[0] + '" role="button" tabindex="0">' + k[1] + '</a>'; }).join('') + '</div>' +
      '<div id="subList">' + draw('', '') + '</div>',
      after: function () {
        var f = document.getElementById('subFilter'), kind = '', again = function () { document.getElementById('subList').innerHTML = draw(kind, f.value); };
        f.addEventListener('input', again);
        var pick = function (e) { var a = e.target.closest('[data-kind]'); if (!a || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); kind = a.getAttribute('data-kind');
          [].forEach.call(document.querySelectorAll('#subKinds .chip'), function (c) { c.classList.toggle('on', c === a); }); again(); };
        document.getElementById('subKinds').addEventListener('click', pick); document.getElementById('subKinds').addEventListener('keydown', pick);
      }};
  };
  PAGES.subject = async function (p, query, key) {
    var all = await getJson('subjects.json'), s = all.filter(function (x) { return x[0] === +p[0]; })[0];
    if (!s) return PAGES.missing();
    var rows = ((await getJson('s/' + (s[0] % Cat.subject_files) + '.json'))[s[0]] || []).map(function (r) { return {g: r[0], quote: r[1]}; }); rows = newestFirst(rows);
    var n = {}; rows.forEach(function (r) { n[place(r.g).m.id] = 1; });
    return {title: s[1], path: '/subject', html: '<p class="crumbs"><a href="#/subjects">Subjects</a> ›</p><h1>' + esc(s[1]) + '</h1><p class="sub">' + plural(rows.length, 'place') + ' in ' +
      plural(Object.keys(n).length, 'message') + ', newest first. The words shown are the preacher’s own.</p>' +
      await listHtml(key, 'main', rows, function (r, m, num_, para) { return '<article class="hit">' + whereLine(m, num_, '') + '<a class="snip" href="#/m/' + m.id + '/' + num_ + '">' +
        esc(r.quote ? '“' + r.quote + '”' : clip(para[2], 50)) + '</a>' + actsLine(m, num_, para) + '</article>'; }, 20) +
      '<p class="note">Looking for a word rather than a subject? <a href="#/search?q=' + enc(s[1].replace(/^the /i, '')) + '">Search every message for “' + esc(s[1].replace(/^the /i, '')) + '”.</a></p>'};
  };

  PAGES.search = async function (p, query, key) {
    var q = (query.q || '').trim().slice(0, 200), whoId = who[+query.who] ? +query.who : 0;
    document.getElementById('q').value = q;
    if (!q) return {title: 'Search', html: '<h1>Search</h1><p class="empty">Type a word, a few words, or a passage such as <span class="eg">John 3:16</span> in the box above.</p>'};
    var got = await Promise.all([Finder.find(q), getJson('subjects.json')]), found = got[0], stems = found.stems;
    var places = whoId ? found.places.filter(function (r) { return place(r.g).m.who === whoId; }) : found.places;
    var main = places.filter(function (r) { return r.how !== 'any'; }), some = places.filter(function (r) { return r.how === 'any'; });
    var html = '<h1>“' + esc(q) + '”</h1>', inMsgs = {}; main.forEach(function (r) { inMsgs[place(r.g).m.id] = 1; });
    var pickWho = Cat.preachers.length > 1 ? '<select class="pick" id="whoPick" aria-label="Whose messages"><option value="">All preachers</option>' + Cat.preachers.map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === whoId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' : '';
    // a passage?
    var ref = Finder.parseRef(q, Cat.books), passage = '';
    if (ref) {
      var book = Cat.books.filter(function (b) { return b.n === ref.book; })[0], refs = book.places ? await getJson('b/' + book.n + '.json') : [];
      var rr = refRows(refs, ref.chapter, ref.from, ref.to); if (whoId) rr = rr.filter(function (r) { return place(r.g).m.who === whoId; });
      var href = '#/bible/' + ref.book + (ref.chapter ? '/' + ref.chapter + (ref.from ? '/' + ref.from + (ref.to > ref.from ? '-' + ref.to : '') : '') : '');
      var verses = ref.from ? kjvBox((await getJson('kjv/' + book.n + '.json'))[ref.chapter - 1] || [], ref.from, Math.min(ref.to, ref.from + 11)) : '';
      passage = '<div class="callout"><b>' + esc(Finder.refLabel(ref)) + '</b> ' + (rr.length ? 'was read aloud or mentioned in ' + plural(rr.length, 'place') + '. <a href="' + href + '">See ' +
        (rr.length === 1 ? 'it' : 'them') + ' →</a>' : 'has not been found as a reading in the messages yet. <a href="' + href + '">Open it in the Bible list →</a>') + verses + '</div>';
    }
    // subjects with these words in the name
    var w = (Finder.plain(q).match(/[a-z0-9']+/g) || []).join(' ');
    var subs = w ? got[1].filter(function (s) { return s[1].toLowerCase().indexOf(w) >= 0 || s[3].toLowerCase().indexOf(w) >= 0; })
      .sort(function (a, b) { return (b[1].toLowerCase() === w) - (a[1].toLowerCase() === w) || b[4] - a[4]; }).slice(0, 8) : [];
    var hit = function (r, m, n, para) { return '<article class="hit">' + whereLine(m, n, q) + '<a class="snip' + (para[0] === 1 ? ' scr' : '') + '" href="#/m/' + m.id + '/' + n + '?q=' + enc(q) + '">' +
      pieces(Finder.excerpt(para[2], stems, 46)) + '</a>' + actsLine(m, n, para, q) + '</article>'; };
    html += '<p class="sub">' + (main.length ? plural(main.length, 'place') + ' in ' + plural(Object.keys(inMsgs).length, 'message') : (some.length ? 'No paragraph has all of these words' : 'Nothing found in the messages')) +
      (whoId ? ' of ' + esc(who[whoId].name) : '') + '. ' + pickWho + '</p>' + passage;
    if (subs.length) html += '<div class="chips"><span class="note">Subjects: </span>' + subs.map(function (s) { return '<a class="chip" href="#/subject/' + s[0] + '">' + esc(s[1]) + '<small>' + num(s[4]) + '</small></a>'; }).join('') + '</div>';
    if (main.length) html += await listHtml(key, 'main', main, hit, 20);
    if (some.length) html += '<p class="divide">' + (main.length ? 'Paragraphs with only some of these words' : 'These paragraphs have some of the words') + ' (' + num(some.length) + '):</p>' +
      await listHtml(key, 'some', some, hit, main.length ? 0 : 20);
    if (!places.length && !ref) html += '<p class="empty">Check the spelling, or try just one or two words. For an exact phrase, put it in quotation marks: <span class="eg">"day of the Lord"</span>.</p>';
    // The title is the fixed word "Search", never the words searched for: the page title goes out with every count
    // and event. The words are sent in one place only, on purpose: the search event's own data, and only when
    // record_search_words is on in site.json.
    return {title: 'Search', html: html, path: '/search',
      event: ['search', Cat.site.stats && Cat.site.stats.record_search_words ? {words: q.slice(0, 80), found: places.length} : {found: places.length ? 'yes' : 'no'}],
      after: function () {
      var sel = document.getElementById('whoPick'); if (sel) sel.addEventListener('change', function () { go('#/search?q=' + enc(q) + (sel.value ? '&who=' + sel.value : '')); }); }};
  };

  PAGES.help = async function () {
    var counting = Cat.site.stats && Cat.site.stats.website_id;
    return {title: 'How to use', html: '<h1>How to use this library</h1><p class="sub">Every message here can be searched, read and listened to. Nothing to sign in to, nothing to install.</p><ol class="steps">' +
      '<li><b>Search</b>Type a word or a few words in the box at the top and press Search: <span class="eg">grace</span> or <span class="eg">last days</span>. ' +
      'To find words exactly as you type them, put them in quotation marks: <span class="eg">"day of the Lord"</span>. A passage works too: <span class="eg">Romans 8</span> or <span class="eg">John 3:16</span>.</li>' +
      '<li><b>Read</b>Each result shows the sentence where your words were found. Click or tap it to open the whole message at that very spot. Use <b style="display:inline;font:inherit;font-weight:600">A+</b> and <b style="display:inline;font:inherit;font-weight:600">A−</b> to make the print larger or smaller.</li>' +
      '<li><b>Listen</b>Press “Listen from here” and the recording starts at that paragraph. In a message, click or tap any paragraph to find the same button; “Listen” at the top plays it from the beginning. The player stays at the bottom of the page while you read, and the paragraph being spoken is shaded.</li>' +
      '<li><b>Browse</b><a href="#/messages">Messages</a> lists everything by preacher and date. <a href="#/bible">Bible</a> shows where each book and chapter was read or taught. ' +
      '<a href="#/subjects">Subjects</a> lists people, places and topics.</li>' +
      '<li><b>Copy, share, print</b>In a message, click or tap any paragraph. You can copy it with where it came from, or copy a link that opens the message at that paragraph, to send to someone. “Print” at the top prints the whole message.</li></ol>' +
      '<h2>Good to know</h2>' +
      '<p>One or two words usually find more than a long sentence. If nothing comes up, try fewer words or another spelling.</p>' +
      '<p>The arrow at the top left of your browser takes you back to where you were, for example from a message back to your search results.</p>' +
      '<p>The text of each message was made from its recording and then checked. Where the text and the recording differ, the recording is right.</p>' +
      '<p>Words with <span class="q">a dotted line under them</span> were hard to hear on the recording and have not yet been checked by ear.</p>' +
      '<p>Words in <i>italics</i> are Scripture. Scripture is quoted from the King James Version.</p>' +
      '<p>Where the church’s list gave a message no title, the title and the section headings are short phrases taken from the message itself, as a guide.</p>' +
      (counting ? '<p>This site keeps a simple count of visits so the church can see how much it is used. It does not use cookies or collect names.</p>' : '')};
  };
  PAGES.missing = async function () { return {title: 'Not found', html: '<h1>That page is not here</h1><p class="empty">The link may be old. <a href="#/">Go to the front page</a> and search from there.</p>'}; };

  // ---------------------------------------------------------------- going from page to page
  var token = 0, fresh = true;
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), path = qi < 0 ? h : h.slice(0, qi), query = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) query[dec(kv.slice(0, i))] = dec(kv.slice(i + 1).replace(/\+/g, ' ')); });
    return {parts: path.split('/').filter(Boolean).map(dec), query: query};
  }
  function go(hash) { fresh = true; if (location.hash === hash) show(); else location.hash = hash; }
  async function show() {
    if (!Cat) return;
    var r = parseHash(), my = ++token, key = location.hash || '#/', wasFresh = fresh, name = r.parts[0] || 'home';
    fresh = false;
    if (shownKey) remember(shownKey).y = window.scrollY;
    shownKey = null; Cur = null;
    var slow = setTimeout(function () { if (my === token) view.innerHTML = '<p class="wait">Loading…</p>'; }, 300);
    var out;
    try { out = await (Object.prototype.hasOwnProperty.call(PAGES, name) ? PAGES[name] : PAGES.missing)(r.parts.slice(1), r.query, key); }
    catch (e) { out = {title: 'Trouble', html: '<h1>This page did not load</h1><p class="empty">Check the internet connection, then <a href="' + esc(key) + '" id="again">try again</a>.</p>',
      after: function () { document.getElementById('again').addEventListener('click', function (ev) { ev.preventDefault(); go(key); }); }}; }
    clearTimeout(slow);
    if (my !== token) return;
    document.body.classList.toggle('home', !!out.home);
    view.className = out.cls || ''; view.innerHTML = out.html;
    Object.keys(lists).forEach(function (id) { if (lists[id].key !== key) delete lists[id]; });
    document.title = (out.title ? out.title + ' · ' : '') + Cat.site.name;
    if (name !== 'search') document.getElementById('q').value = '';
    [].forEach.call(document.querySelectorAll('#nav a'), function (a) { var on = a.getAttribute('data-nav');
      a.classList.toggle('on', on === name || (on === 'messages' && name === 'm') || (on === 'subjects' && name === 'subject')); });
    if (out.after) out.after();
    var mem = remember(key);
    if (!wasFresh && mem.y != null) window.scrollTo(0, mem.y); else if (out.jump) out.jump(); else window.scrollTo(0, 0);
    shownKey = key;
    if (wasFresh && !out.home && !out.jump) view.focus({preventScroll: true});
    countPage(out.path || '/' + r.parts.join('/'), document.title);
    if (wasFresh && out.event) countEvent(out.event[0], out.event[1]);
  }

  // ---------------------------------------------------------------- listening
  var Player = {
    el: null, m: null, d: null, now: 0, wantAt: null, rate: 1,
    box: document.getElementById('player'),
    make: function () {
      var a = this.el = new Audio(), self = this; a.preload = 'none';
      ['timeupdate', 'play', 'pause', 'loadedmetadata', 'ended', 'seeked'].forEach(function (ev) { a.addEventListener(ev, function () { self.tick(); }); });
      a.addEventListener('loadedmetadata', function () { if (self.wantAt != null) { a.currentTime = self.wantAt; self.wantAt = null; } });
      a.addEventListener('error', function () { if (a.getAttribute('src')) toast('The recording could not be played. Please try again in a moment.'); });
    },
    play: function (m, t) {
      if (!this.el) this.make();
      var a = this.el, self = this, same = this.m && this.m.id === m.id && !a.error;
      var dur = same && isFinite(a.duration) && a.duration > 0 ? a.duration : m.dur;
      t = Math.max(0, +t || 0); if (dur && t > dur - 2) t = Math.max(0, dur - 2);       // never past the end: that would start it over
      if (!same) {
        this.m = m; this.d = null; this.now = 0; a.src = Cat.site.audio_base + m.id + '.mp3'; this.wantAt = t;
        getJson('m/' + m.id + '.json').then(function (d) { if (self.m === m) { self.d = d; self.tick(); } }, function () {});
        countEvent('listen', {message: m.id});
      } else if (a.readyState >= 1) a.currentTime = t; else this.wantAt = t;
      this.box.hidden = false; document.body.classList.add('playing');
      a.defaultPlaybackRate = a.playbackRate = this.rate; document.getElementById('pRate').value = String(this.rate);
      var p = a.play(); if (p && p.catch) p.catch(function () {});
      this.tick();
    },
    time: function () { return this.wantAt != null ? this.wantAt : (this.el ? this.el.currentTime : 0); },
    tick: function () {
      if (!this.el || !this.m) return;
      var a = this.el, t = this.time(), dur = isFinite(a.duration) && a.duration > 0 ? a.duration : this.m.dur;
      document.getElementById('pTime').textContent = clock(t); document.getElementById('pDur').textContent = clock(dur);
      var seek = document.getElementById('pSeek'); if (!seek.matches(':active')) seek.value = dur ? Math.round(t / dur * 1000) : 0;
      var btn = document.getElementById('pPlay'); btn.textContent = a.paused ? '▶' : '❚❚'; btn.setAttribute('aria-label', a.paused ? 'Play' : 'Pause');
      var n = 0; if (this.d) for (var i = 0; i < this.d.p.length; i++) if (this.d.p[i][3] <= t + 0.25) n = i + 1;
      var what = document.getElementById('pWhat'); what.textContent = nameOf(this.m) + ' · ' + who[this.m.who].name; what.setAttribute('href', '#/m/' + this.m.id + (n ? '/' + n : ''));
      if (n !== this.now) { this.now = n; this.follow(false); }
    },
    follow: function (pageJustOpened) {           // shade the paragraph being spoken, and keep it in view
      [].forEach.call(document.querySelectorAll('.para.now'), function (x) { x.classList.remove('now'); });
      if (!Cur || !this.m || Cur.m.id !== this.m.id || !this.now) return;
      var el = document.getElementById('p' + this.now); if (!el) return;
      el.classList.add('now');
      if (pageJustOpened || this.el.paused || !document.getElementById('pFollow').checked) return;
      var r = el.getBoundingClientRect(), h = window.innerHeight;
      if (r.top < 70 || r.bottom > h - 150) el.scrollIntoView({block: 'center', behavior: 'smooth'});
    },
    close: function () { if (this.el) { this.el.pause(); } this.box.hidden = true; document.body.classList.remove('playing'); this.now = 0; this.follow(false); this.m = null;
      if (this.el) { this.el.removeAttribute('src'); this.el.load(); } }
  };
  document.getElementById('pPlay').addEventListener('click', function () { var a = Player.el; if (!a) return; if (a.paused) { var p = a.play(); if (p && p.catch) p.catch(function () {}); } else a.pause(); });
  document.getElementById('pBack').addEventListener('click', function () { if (Player.m) Player.play(Player.m, Player.time() - 15); });
  document.getElementById('pFwd').addEventListener('click', function () { if (Player.m) Player.play(Player.m, Player.time() + 15); });
  document.getElementById('pSeek').addEventListener('change', function () { if (!Player.m) return; var a = Player.el, dur = isFinite(a.duration) && a.duration > 0 ? a.duration : Player.m.dur;
    Player.play(Player.m, this.value / 1000 * dur); });
  document.getElementById('pRate').addEventListener('change', function () { Player.rate = +this.value || 1; if (Player.el) Player.el.defaultPlaybackRate = Player.el.playbackRate = Player.rate; });
  document.getElementById('pClose').addEventListener('click', function () { Player.close(); });

  // ---------------------------------------------------------------- clicks
  function paragraphActs(el) {
    var open = view.querySelector('.pacts'), was = open && open.parentNode;
    if (open) { open.parentNode.classList.remove('sel'); open.remove(); }
    if (!el || was === el) return;
    el.classList.add('sel');
    el.insertAdjacentHTML('beforeend', '<div class="pacts"><button data-pact="hear">▶ Listen from here</button><button data-pact="copy">Copy this paragraph</button><button data-pact="link">Copy a link to here</button></div>');
  }
  document.addEventListener('click', function (e) {
    var t = e.target, a;
    if ((a = t.closest('[data-play]'))) { Player.play(byId[a.getAttribute('data-play')], a.getAttribute('data-t')); return; }
    if ((a = t.closest('[data-more]'))) { showMore(a.getAttribute('data-more'), a); return; }
    if ((a = t.closest('[data-act]')) && Cur) {
      var act = a.getAttribute('data-act');
      if (act === 'listen') { if (Player.m && Player.m.id === Cur.m.id && Player.el) { if (Player.el.paused) Player.el.play(); } else Player.play(Cur.m, 0); }
      else if (act === 'print') window.print();
      else if (act === 'share') copyText(linkTo(Cur.m, 0), 'Link copied. Paste it into a message or an email.');
      else if (act === 'bigger') setSize(1); else if (act === 'smaller') setSize(-1);
      return;
    }
    var para = t.closest('.para');
    if (para && Cur) {
      var n = +para.getAttribute('data-n'), p = Cur.d.p[n - 1];
      if (t.closest('.time')) { Player.play(Cur.m, p[3]); return; }
      if ((a = t.closest('[data-pact]'))) {
        var what = a.getAttribute('data-pact');
        if (what === 'hear') Player.play(Cur.m, p[3]);
        else if (what === 'copy') copyText((p[1] ? p[1] + ' ' : '') + p[2] + '\n\n' + source(Cur.m, n, p[3]) + '\n' + linkTo(Cur.m, n), 'Copied, with where it came from');
        else copyText(linkTo(Cur.m, n), 'Link copied. It opens the message at this paragraph.');
        return;
      }
      if (!t.closest('a') && String(window.getSelection ? window.getSelection() : '') === '') paragraphActs(para);
      else if (!t.closest('a')) return;
    }
    if ((a = t.closest('a[href^="#/"]')) && a.getAttribute('href') !== location.hash && e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && !e.defaultPrevented) fresh = true;
  });
  function submitSearch(input) { var q = input.value.trim(); if (!q) { input.focus(); return; } input.blur(); go('#/search?q=' + enc(q)); }
  document.getElementById('searchForm').addEventListener('submit', function (e) { e.preventDefault(); submitSearch(document.getElementById('q')); });
  document.addEventListener('submit', function (e) { if (e.target.classList && e.target.classList.contains('big')) { e.preventDefault(); submitSearch(document.getElementById('bigQ')); } });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !e.metaKey && !e.ctrlKey) {
      var box = document.getElementById('bigQ') || document.getElementById('q'); e.preventDefault(); box.focus(); }
  });
  window.addEventListener('hashchange', show);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // ---------------------------------------------------------------- start
  fetch('data/catalog.json', {cache: 'no-cache'}).then(function (r) { if (!r.ok) throw new Error('no catalog'); return r.json(); }).then(function (c) {
    Cat = c; if (!V) V = String(c.built || '').replace(/[^0-9T-]/g, '');
    c.messages.forEach(function (m) { byId[m.id] = m; }); c.preachers.forEach(function (x) { who[x.id] = x; });
    var link = document.getElementById('churchLink'); if (c.site.church_site) link.href = c.site.church_site; else link.removeAttribute('href');
    setSize(0); statsStart(); show();
  }).catch(function () { view.innerHTML = '<h1>The library did not open</h1><p class="empty">Check the internet connection and load the page again.</p>'; });
})();
