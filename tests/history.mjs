// Reads every past run on GitHub, leaving none out, and answers two questions:
//   1. do nine runs out of ten finish within five minutes?   2. which checks changed their mind?
// Use: node history.mjs [days, 7 if left out]        (needs the gh tool, signed in)
import { execFileSync } from 'node:child_process';
const REPO = process.env.REPO || 'founderLKH/in-k', days = +process.argv[2] || 7, since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19) + 'Z';
const gh = p => JSON.parse(execFileSync('gh', ['api', p], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const pages = (p, key) => { const out = []; for (let n = 1; ; n++) { const got = gh(`${p}${p.includes('?') ? '&' : '?'}per_page=100&page=${n}`)[key]; out.push(...got); if (got.length < 100) return out; } };
const runs = pages(`repos/${REPO}/actions/runs?created=%3E%3D${since}`, 'workflow_runs'), rows = [], unread = [], minds = new Map(), byCommit = new Map();
const note = (check, why) => { if (!minds.has(check)) minds.set(check, new Set()); minds.get(check).add(why); };
for (const r of runs) for (let a = 1; a <= r.run_attempt; a++) {
  const jobs = pages(`repos/${REPO}/actions/runs/${r.id}/attempts/${a}/jobs`, 'jobs'), checks = jobs.filter(j => /^(검사|되풀이) \(/.test(j.name)), where = `run ${r.run_number}${a > 1 ? ` try ${a}` : ''} (${r.head_sha.slice(0, 7)})`;
  if (/검사 후 공개/.test(r.name) && checks.length && checks.every(j => ['success', 'failure', 'timed_out'].includes(j.conclusion))) rows.push({ where, url: r.html_url, minutes: (Math.max(...checks.map(j => +new Date(j.completed_at))) - +new Date(a === 1 ? r.created_at : Math.min(...jobs.map(j => +new Date(j.created_at))))) / 6e4, ok: checks.every(j => j.conclusion === 'success') });
  for (const j of checks) {
    if (j.conclusion === 'cancelled' || j.conclusion === 'skipped') { unread.push(`${where} ${j.name}: ${j.conclusion}`); continue; }
    const id = j.check_run_url.split('/').pop(), line = gh(`repos/${REPO}/check-runs/${id}/annotations?per_page=100`).find(x => x.title === 'IN-K checks'); if (!line) { unread.push(`${where} ${j.name}: ${j.conclusion}, no summary (stopped before the checks ended?)`); continue; }
    let s; try { s = JSON.parse(line.message); } catch { unread.push(`${where} ${j.name}: ${j.conclusion}, the summary is cut off`); continue; }
    if (s.cut) unread.push(`${where} ${j.name}: ${s.cut} checks failed, only ${s.failed.length} are named here; open the log`);
    for (const f of s.flaky) note(f, where);
    const k = r.head_sha + '#' + s.part.replace('hunt-', ''); if (!s.cut) byCommit.set(k, [...(byCommit.get(k) || []), { failed: new Set(s.failed), where }]);      // the weekly hunt and the ordinary check look at the same files
  }
}
for (const list of byCommit.values()) for (const x of list) for (const f of x.failed) if (list.some(y => !y.failed.has(f))) note(f, `${x.where}: failed here, passed in another run of the same files`);
const t = rows.map(r => r.minutes).sort((a, b) => a - b), p90 = t.length ? t[Math.ceil(t.length * .9) - 1] : null;
console.log(`Runs since ${since.slice(0, 10)}: ${runs.length} in all, ${rows.length} with finished checks, ${rows.filter(r => !r.ok).length} of them failed`);
console.log(p90 === null ? 'No finished checks yet' : `Nine out of ten finished within ${p90.toFixed(1)} minutes (goal 5.0) ${p90 <= 5 ? 'GOAL MET' : 'TOO SLOW'}; slowest ${t.at(-1).toFixed(1)}`);
for (const r of [...rows].sort((a, b) => b.minutes - a.minutes).slice(0, 5)) console.log(`  ${r.minutes.toFixed(1)} min  ${r.ok ? 'passed' : 'FAILED'}  ${r.where}  ${r.url}`);
console.log(minds.size ? `Checks that changed their mind: ${minds.size}` : 'No check changed its mind'); for (const [f, w] of minds) console.log(`  ${f}\n    ${[...w].join('\n    ')}`);
console.log(unread.length ? `Could not be read: ${unread.length}` : 'Every run could be read'); for (const u of unread) console.log('  ' + u);
