/**
 * Distoria players and feedback. Paste this whole file into your Google Sheet: Extensions > Apps Script.
 * The line below limits this script to this one Sheet. It cannot see your Gmail, Drive or other files.
 * @OnlyCurrentDoc
 */
const TABS = {
  Players: ['ID', 'Name', 'Email', 'First played', 'Last played', 'Checkpoints passed', 'C1 seconds', 'C2 seconds', 'C3 seconds', 'C4 seconds', 'C5 seconds', 'Total time', 'Achievements'],
  Feedback: ['Date', 'Name', 'Checkpoint', 'Rating (1-5)', 'Comment', 'Bug'],
};
const ACHIEVEMENTS = ['First steps', 'Halfway home', 'Full size again', 'Sharp eyes', 'Untouched', 'Friend of Qubit'];

// The game sends something to save.
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const text = e.postData.contents;
    if (text.length > 6000) return reply_({ ok: false });
    const d = JSON.parse(text), cache = CacheService.getScriptCache();
    if (!/^[a-f0-9-]{32,40}$/.test(d.id) || !/^[a-f0-9-]{32,40}$/.test(d.event)) return reply_({ ok: false });
    lock.waitLock(15000);
    if (cache.get(d.event)) return reply_({ ok: true }); // already saved
    if (tooMany_(cache, 'p' + d.id, 40) || tooMany_(cache, 'all', 1500)) return reply_({ ok: false, busy: true }); // per hour
    if (d.type === 'player') savePlayer_(d);
    if (d.type === 'result') saveResult_(d);
    if (d.type === 'feedback') saveFeedback_(d);
    cache.put(d.event, '1', 21600);
    cache.remove('stats');
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

// The Stats page. Sends names, achievements and times only: never emails or IDs.
function doGet() {
  const cache = CacheService.getScriptCache();
  let out = cache.get('stats');
  if (!out) {
    const rows = tab_('Players').getDataRange().getValues().slice(1).filter((r) => r[0]);
    const list = rows.map((r) => ({ name: String(r[1]), passed: Number(r[5]) || 0, time: total_(r), achievements: String(r[12]).split(', ').filter(Boolean) }));
    list.sort((a, b) => b.passed - a.passed || a.time - b.time);
    out = JSON.stringify({ ok: true, players: list.length, finished: list.filter((p) => p.passed === 5).length, list: list.slice(0, 100) });
    if (out.length < 90000) cache.put('stats', out, 60);
  }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function savePlayer_(d) {
  const name = clean_(d.name, 24), email = clean_(d.email, 80);
  if (!name) return;
  const sheet = tab_('Players'), row = find_(sheet, d.id), now = new Date();
  if (row) sheet.getRange(row.at, 2, 1, 4).setValues([[name, email, row.values[3], now]]);
  else sheet.appendRow([d.id, name, email, now, now, 0, '', '', '', '', '', '', '']);
}

function saveResult_(d) {
  const sheet = tab_('Players'), row = find_(sheet, d.id), n = Number(d.n), time = Math.round(Number(d.time));
  if (!row || !(n >= 1 && n <= 5 && n % 1 === 0) || !(time >= 20 && time <= 172800)) return;
  const v = row.values, best = Number(v[5 + n]);
  v[5 + n] = best ? Math.min(best, time) : time; // keeps the best time
  const got = String(v[12]).split(', ').concat(Array.isArray(d.achievements) ? d.achievements : []);
  const passed = [6, 7, 8, 9, 10].filter((i) => v[i] !== '').length, t = total_(v);
  sheet.getRange(row.at, 5, 1, 9).setValues([[new Date(), passed, v[6], v[7], v[8], v[9], v[10],
    Math.floor(t / 3600) + 'h ' + Math.floor(t % 3600 / 60) + 'm ' + t % 60 + 's', ACHIEVEMENTS.filter((a) => got.indexOf(a) >= 0).join(', ')]]);
}

function saveFeedback_(d) {
  const row = find_(tab_('Players'), d.id), n = Number(d.n), rating = Number(d.rating);
  tab_('Feedback').appendRow([new Date(), row ? clean_(row.values[1], 24) : 'Unknown', n >= 1 && n <= 5 ? n : '', rating >= 1 && rating <= 5 ? rating : '', clean_(d.comment, 1500), clean_(d.bug, 1500)]);
}

// ----- helpers -----
function tab_(name) {
  const doc = SpreadsheetApp.getActive();
  let sheet = doc.getSheetByName(name);
  if (!sheet) { sheet = doc.insertSheet(name); sheet.appendRow(TABS[name]); sheet.setFrozenRows(1); }
  return sheet;
}
function find_(sheet, id) {
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (rows[i][0] === id) return { at: i + 1, values: rows[i] };
  return null;
}
function total_(row) { return [6, 7, 8, 9, 10].reduce((sum, i) => sum + (Number(row[i]) || 0), 0); }
// plain text only: a value starting with = or similar would otherwise run as a formula in your Sheet
function clean_(value, max) {
  const s = String(value == null ? '' : value).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max);
  return s ? "'" + s : ''; // the ' tells Sheets this is text, so 1/2 does not become a date
}
function tooMany_(cache, key, limit) {
  const k = key + Math.floor(Date.now() / 3600000), n = Number(cache.get(k)) || 0;
  cache.put(k, String(n + 1), 3700);
  return n >= limit;
}
function reply_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
