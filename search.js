// Sermon Library: finding things. No screens in here, so the same file is tested outside a browser (test_search.js).
// The index was copied out of the Mac version's library, and the word endings are trimmed by the same rules it
// uses, so a search here finds the same places in the same order.
'use strict';

var Finder = (function () {
  // ---------------------------------------------------------------- trimming word endings (as the library's index does)
  function isV(c, yIsVowel) { return c === 'a' || c === 'e' || c === 'i' || c === 'o' || c === 'u' || (yIsVowel && c === 'y'); }
  function gobble(s, from, n, prevCons) {
    var i, cons = prevCons;
    for (i = 0; i < n; i++) { cons = !isV(s[from + i], cons); if (!cons) break; }
    for (i++; i < n; i++) { cons = !isV(s[from + i], cons); if (cons) return i + 1; }
    return 0;
  }
  function mGt0(s, n) { return gobble(s, 0, n, false) > 0; }
  function mGt1(s, n) { var k = gobble(s, 0, n, false); return k > 0 && gobble(s, k, n - k, true) > 0; }
  function mEq1(s, n) { var k = gobble(s, 0, n, false); return k > 0 && gobble(s, k, n - k, true) === 0; }
  function oStar(s, n) {
    var c = s[n - 1]; if (c === 'w' || c === 'x' || c === 'y') return false;
    var mask = 0, cons = false;
    for (var i = 0; i < n; i++) { cons = !isV(s[i], cons); mask = ((mask << 1) + (cons ? 1 : 0)) & 0xffff; }
    return (mask & 7) === 5;
  }
  function hasVowel(s, n) { for (var i = 0; i < n; i++) if (isV(s[i], i > 0)) return true; return false; }
  var STEP2 = [['ational', 'ate'], ['tional', 'tion'], ['enci', 'ence'], ['anci', 'ance'], ['izer', 'ize'], ['logi', 'log'], ['bli', 'ble'],
    ['alli', 'al'], ['entli', 'ent'], ['eli', 'e'], ['ousli', 'ous'], ['ization', 'ize'], ['ation', 'ate'], ['ator', 'ate'], ['alism', 'al'],
    ['iveness', 'ive'], ['fulness', 'ful'], ['ousness', 'ous'], ['aliti', 'al'], ['iviti', 'ive'], ['biliti', 'ble']];
  var STEP3 = [['ical', 'ic'], ['ness', ''], ['icate', 'ic'], ['iciti', 'ic'], ['ful', ''], ['ative', ''], ['alize', 'al']];
  var STEP4 = ['al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant', 'ement', 'ment', 'ent', 'ion', 'ou', 'ism', 'ate', 'iti', 'ous', 'ive', 'ize'];
  function swap(w, list) {
    for (var i = 0; i < list.length; i++) {
      var suf = list[i][0];
      if (w.length > suf.length && w.slice(-suf.length) === suf) {
        var n = w.length - suf.length;
        return mGt0(w, n) ? w.slice(0, n) + list[i][1] : w;
      }
    }
    return w;
  }
  function stem(word) {
    var w = word, n = w.length;
    if (n < 3 || n > 64) return w;
    // 1a
    if (w[n - 1] === 's') {
      if (w[n - 2] === 'e') w = ((n > 4 && w[n - 4] === 's' && w[n - 3] === 's') || (n > 3 && w[n - 3] === 'i')) ? w.slice(0, n - 2) : w.slice(0, n - 1);
      else if (w[n - 2] !== 's') w = w.slice(0, n - 1);
    }
    // 1b
    n = w.length; var cut = false;
    if (w[n - 2] === 'e') {
      if (n > 3 && w.slice(-3) === 'eed') { if (mGt0(w, n - 3)) w = w.slice(0, n - 1); }
      else if (n > 2 && w.slice(-2) === 'ed') { if (hasVowel(w, n - 2)) { w = w.slice(0, n - 2); cut = true; } }
    } else if (w[n - 2] === 'n') {
      if (n > 3 && w.slice(-3) === 'ing') { if (hasVowel(w, n - 3)) { w = w.slice(0, n - 3); cut = true; } }
    }
    if (cut) {
      n = w.length; var two = w.slice(-2);
      if (n > 2 && (two === 'at' || two === 'bl' || two === 'iz')) w += 'e';
      else {
        var c = w[n - 1];
        if (!isV(c, false) && c !== 'l' && c !== 's' && c !== 'z' && c === w[n - 2]) w = w.slice(0, n - 1);
        else if (mEq1(w, n) && oStar(w, n)) w += 'e';
      }
    }
    // 1c
    n = w.length;
    if (w[n - 1] === 'y' && hasVowel(w, n - 1)) w = w.slice(0, n - 1) + 'i';
    w = swap(w, STEP2); w = swap(w, STEP3);
    // 4
    for (var i = 0; i < STEP4.length; i++) {
      var suf = STEP4[i];
      if (w.length > suf.length && w.slice(-suf.length) === suf) {
        var k = w.length - suf.length;
        if (suf === 'ion' ? ((w[k - 1] === 's' || w[k - 1] === 't') && mGt1(w, k)) : mGt1(w, k)) w = w.slice(0, k);
        break;
      }
    }
    // 5
    n = w.length;
    if (w[n - 1] === 'e' && (mGt1(w, n - 1) || (mEq1(w, n - 1) && !oStar(w, n - 1)))) w = w.slice(0, n - 1);
    n = w.length;
    if (n > 1 && w[n - 1] === 'l' && w[n - 2] === 'l' && mGt1(w, n - 1)) w = w.slice(0, n - 1);
    return w;
  }

  // ---------------------------------------------------------------- reading what was typed
  function plain(s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.replace(/[‘’ʼ]/g, "'");
  }
  function tokens(s) { return plain(s).match(/[a-z0-9]+/g) || []; }      // the pieces the index knows
  function typedWords(s) { return plain(s).match(/[a-z0-9']+/g) || []; }  // words as typed: "don't" stays one word
  // What a search asks for, three ways: the exact phrase, every word, any word. Each is a list of phrases;
  // a phrase is a list of trimmed words that must stand side by side.
  function plan(q) {
    var quoted = [];
    var rest = plain(q).replace(/[“”]/g, '"').replace(/"([^"]+)"/g, function (_, x) { quoted.push(tokens(x)); return ' '; });
    var w = typedWords(rest).filter(function (x) { return x.length > 1 || /\d/.test(x); });
    quoted = quoted.filter(function (t) { return t.length; });
    var each = w.map(tokens).filter(function (t) { return t.length; }).concat(quoted);
    var st = function (t) { return t.map(stem); };
    return {
      phrase: w.length > 1 ? [st([].concat.apply([], w.map(tokens)))] : [],
      all: each.map(st),
      any: each.map(st),
      stems: [].concat.apply([], each.map(st)),
      empty: !each.length
    };
  }

  // ---------------------------------------------------------------- the index, fetched a piece at a time
  var getJson = null, map = null, dl = null, pieces = Object.create(null), lists = Object.create(null);
  function shardOf(term, n) {
    var h = 2166136261;
    for (var i = 0; i < term.length; i++) { h ^= term.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % n;
  }
  // a piece that failed to arrive (a dropped connection) is forgotten, so the next search asks for it again
  function piece(name) { if (pieces[name]) return pieces[name]; var p = pieces[name] = getJson('x/' + name + '.json');
    p.catch(function () { delete pieces[name]; }); return p; }
  function open(fetchJson) {
    getJson = fetchJson;
    return Promise.all([getJson('x/map.json'), getJson('x/docs.json')]).then(function (r) { map = r[0]; dl = r[1]; });
  }
  var ready = null;
  function whenReady() { if (ready) return ready; ready = open(getJson); ready.catch(function () { ready = null; }); return ready; }
  // every place a trimmed word stands: {at: [place...], pos: [[position...]...]}
  function list(term) {
    if (lists[term]) return lists[term];
    var own = Object.prototype.hasOwnProperty.call(map.big, term);
    var made = lists[term] = piece(own ? 'b' + map.big[term] : 's' + shardOf(term, map.shards)).then(function (p) {
      var flat = own ? p : (Object.prototype.hasOwnProperty.call(p, term) ? p[term] : []);
      var at = [], pos = [], g = 0, i = 0;
      while (i < flat.length) {
        g += flat[i++]; var n = flat[i++], o = flat[i++], a = [o];
        for (var k = 1; k < n; k++) { o += flat[i++]; a.push(o); }
        at.push(g); pos.push(a);
      }
      return {at: at, pos: pos};
    });
    made.catch(function () { delete lists[term]; });
    return made;
  }
  // every place a phrase stands, and how many times there: {place: count}
  function phraseHits(words) {
    return Promise.all(words.map(list)).then(function (ls) {
      var hits = new Map(), first = ls[0];
      if (ls.length === 1) { for (var i = 0; i < first.at.length; i++) hits.set(first.at[i], first.pos[i].length); return hits; }
      var idx = ls.map(function () { return 0; });
      for (var a = 0; a < first.at.length; a++) {
        var g = first.at[a], ok = true, sets = [];
        for (var j = 1; j < ls.length && ok; j++) {
          var L = ls[j].at, x = idx[j];
          while (x < L.length && L[x] < g) x++;
          idx[j] = x;
          if (x < L.length && L[x] === g) sets.push(ls[j].pos[x]); else ok = false;
        }
        if (!ok) continue;
        var count = 0, p0 = first.pos[a];
        for (var k = 0; k < p0.length; k++) {
          var run = true;
          for (var s = 0; s < sets.length && run; s++) if (sets[s].indexOf(p0[k] + s + 1) < 0) run = false;
          if (run) count++;
        }
        if (count) hits.set(g, count);
      }
      return hits;
    });
  }
  // rank the places the way the library does (the usual "best match" sum: rarer words and shorter paragraphs count for more)
  function ranked(phrases, needAll) {
    if (!phrases.length) return Promise.resolve([]);
    return Promise.all(phrases.map(phraseHits)).then(function (hs) {
      var K1 = 1.2, B = 0.75, score = new Map(), seen = new Map();
      hs.forEach(function (h) {
        var idf = Math.log((map.rows - h.size + 0.5) / (h.size + 0.5)); if (idf <= 0) idf = 1e-6;
        h.forEach(function (f, g) {
          score.set(g, (score.get(g) || 0) + idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * dl[g] / map.avgdl)));
          seen.set(g, (seen.get(g) || 0) + 1);
        });
      });
      var out = [];
      score.forEach(function (s, g) { if (!needAll || seen.get(g) === hs.length) out.push({g: g, score: -s}); });
      out.sort(function (a, b) { return a.score - b.score || a.g - b.g; });
      return out;
    });
  }
  // The search itself: the exact phrase first, then paragraphs with every word, then (only when little was found) any word.
  function find(q) {
    var p = plan(q);
    if (p.empty) return Promise.resolve({places: [], stems: []});
    return whenReady().then(function () { return ranked(p.phrase, true); }).then(function (a) {
      return ranked(p.all, true).then(function (b) {
        var seen = new Set(), places = [];
        var add = function (rows, how) { rows.forEach(function (r) { if (!seen.has(r.g)) { seen.add(r.g); r.how = how; places.push(r); } }); };
        add(a, 'phrase'); add(b, 'all');
        if (places.length >= 8) return {places: places, stems: p.stems};
        return ranked(p.any, false).then(function (c) { add(c, 'any'); return {places: places, stems: p.stems}; });
      });
    });
  }

  // ---------------------------------------------------------------- a passage typed as a search
  // "Ezekiel", "Ezek 37", "1 Cor 13:4-7", "First John 4:8", "Revelation 12"
  function parseRef(q, books) {
    var m = String(q).trim().match(/^((?:[1-3]|i{1,3}|first|second|third)\s+)?([a-z][a-z ]*?)\.?(?:\s+(\d{1,3})(?:\s*[:.,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?)?$/i);
    if (!m) return null;
    var num = m[1] ? ({'1': 1, '2': 2, '3': 3, i: 1, ii: 2, iii: 3, first: 1, second: 2, third: 3}[m[1].trim().toLowerCase()]) : 0;
    var name = m[2].trim().toLowerCase().replace(/\s+/g, ' ');
    if (name === 'psalm') name = 'psalms';
    if (name === 'revelations') name = 'revelation';
    if (name === 'song of songs' || name === 'song') name = 'song of solomon';
    var want = (num ? num + ' ' : '') + name;
    var book = books.filter(function (b) { return b.name.toLowerCase() === want; })[0];
    if (!book && name.length >= 3) {
      var c = books.filter(function (b) { var bn = b.name.toLowerCase();
        return num ? bn.indexOf(num + ' ' + name) === 0 : (!/^[1-3] /.test(bn) && bn.indexOf(name) === 0); });
      if (c.length === 1 || (c.length && m[3])) book = c[0];
    }
    if (!book) return null;
    if (m[3] && +m[3] > book.chapters) return null;
    return {book: book.n, name: book.name, chapter: m[3] ? +m[3] : 0, from: m[4] ? +m[4] : 0, to: m[5] ? +m[5] : (m[4] ? +m[4] : 0)};
  }
  function refLabel(r) { return r.name + (r.chapter ? ' ' + r.chapter + (r.from ? ':' + r.from + (r.to > r.from ? '–' + r.to : '') : '') : ''); }

  // ---------------------------------------------------------------- showing where the words are in a paragraph
  // Returns the paragraph's text cut to about `span` words around the first cluster of found words, as pieces
  // [text, found?] so the screen can mark the found ones.
  function excerpt(text, stems, span) {
    var want = new Set(stems), re = /[A-Za-z0-9À-ɏ]+/g, m, toks = [];
    while ((m = re.exec(text))) toks.push([m.index, m.index + m[0].length, want.has(stem(plain(m[0])))]);
    var from = 0, to = toks.length;
    if (span && toks.length > span) {
      var best = 0, bestAt = 0, run = 0;
      for (var i = 0; i < toks.length; i++) {
        run += toks[i][2] ? 1 : 0; if (i >= span) run -= toks[i - span][2] ? 1 : 0;
        if (run > best) { best = run; bestAt = Math.max(0, i - span + 1); }
      }
      var firstHit = bestAt; while (firstHit < toks.length && !toks[firstHit][2]) firstHit++;
      from = best ? Math.max(0, Math.min(firstHit - Math.floor(span / 4), toks.length - span)) : 0;
      to = Math.min(toks.length, from + span);
    }
    var out = [], at = from ? toks[from][0] : 0, end = to < toks.length ? toks[to - 1][1] : text.length;
    if (from) out.push(['… ', false]);
    for (var j = from; j < to; j++) {
      if (!toks[j][2]) continue;
      if (toks[j][0] > at) out.push([text.slice(at, toks[j][0]), false]);
      out.push([text.slice(toks[j][0], toks[j][1]), true]); at = toks[j][1];
    }
    if (end > at) out.push([text.slice(at, end), false]);
    if (to < toks.length) out.push([' …', false]);
    return out;
  }

  return {use: function (fetchJson) { getJson = fetchJson; }, stem: stem, plan: plan, find: find, parseRef: parseRef, refLabel: refLabel,
    excerpt: excerpt, plain: plain, tokens: tokens, shardOf: shardOf};
})();

if (typeof module !== 'undefined') module.exports = Finder;
