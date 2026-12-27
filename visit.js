// IN-K visitor count: how many people came, never who. No cookie, no name, no number for a person. The sums are kept in the operator's own Google Sheet.
// Sent once a day per browser: which part was opened (home, app or pdf), the language, and whether it is a first visit, a return, or the first time this month.
// Not counted: robots, browsers that ask not to be tracked, private windows, and anyone who said no on the privacy page or opened the site once with ?nocount at the end (?count undoes it).
(() => {
  const url = (window.INK_SET || {}).visits, KEY = 'ink-visit', here = /\/app\//.test(location.pathname) ? 'app' : /\/cheatsheet\//.test(location.pathname) ? 'pdf' : 'home';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, write = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } };
  const ask = new URLSearchParams(location.search); if (ask.has('nocount')) write({off:1}); if (ask.has('count')) write({});
  const SAY = {en:['Do not count this browser', 'This browser is not counted. Count it again'], ko:['이 브라우저는 세지 않기', '이 브라우저는 세지 않아요. 다시 세기'], km:['កុំរាប់កម្មវិធីរុករកនេះ', 'កម្មវិធីរុករកនេះមិនត្រូវបានរាប់ទេ។ រាប់ឡើងវិញ'], my:['ဤဘရောက်ဇာကို မရေတွက်ရန်', 'ဤဘရောက်ဇာကို မရေတွက်ပါ။ ပြန်လည်ရေတွက်ရန်']};
  const words = b => { const off = !!read().off; b.textContent = (SAY[b.closest('[lang]').lang] || SAY.en)[+off]; b.setAttribute('aria-pressed', off); };
  for (const b of document.querySelectorAll('.nocount')) { words(b); b.addEventListener('click', () => { write(read().off ? {} : {off:1}); document.querySelectorAll('.nocount').forEach(words); }); }   // on the privacy page
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '') || navigator.globalPrivacyControl || navigator.doNotTrack === '1' || (navigator.webdriver && !window.__countMe)) return;
  const count = async () => {
    const was = read(); if (was.off) return;
    const day = new Date(Date.now() + 324e5).toISOString().slice(0, 10), month = day.slice(0, 7), same = was.day === day, seen = same ? was.seen || [] : []; if (seen.includes(here)) return;   // the day in Korea
    const days = was.month === month ? was.days + (same ? 0 : 1) : 1, now = {day, seen:[...seen, here], month, days};
    if (!write(now)) return;
    const q = {w:here, l:document.documentElement.lang || 'en'}; if (!same) { q.d = 1; q[was.day ? 'r' : 'n'] = 1; if (days === 1) q.m = 1; if (days === 2) q.b = 1; }
    try { await fetch(url, {method:'POST', mode:'no-cors', keepalive:true, credentials:'omit', referrerPolicy:'no-referrer', headers:{'Content-Type':'text/plain'}, body:JSON.stringify(q)}); } catch (e) { write(was); }   // no internet: count it next time
  };
  let left = 3, t = setInterval(() => { if (document.visibilityState !== 'visible') return; if (--left < 1) { clearInterval(t); count(); } }, 1000);   // three seconds on the screen, so a slip of the finger is not a visit
})();
