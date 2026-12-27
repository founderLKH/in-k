// Leaves one line per run on GitHub that the weekly care can read back: which checks changed their mind, which failed, and how long the slowest took.
import fs from 'node:fs';
export default class {
  tests = new Map(); begin = Date.now();
  onTestEnd(t, r) { const k = t.titlePath().slice(2).join(' > '); const x = this.tests.get(k) || { tries: [], ms: 0 }; x.tries.push(r.status); const ms = t.annotations.concat(r.annotations || []).filter(a => a.type === 'ms').at(-1); if (ms) x.tap = +ms.description; if (r.error) x.why = String(r.error.message || '').replace(/\x1b\[[0-9;]*m/g, '').split('\n')[0].slice(0, 160); x.ms = Math.max(x.ms, r.duration); this.tests.set(k, x); }
  onEnd() {
    const all = [...this.tests], good = s => s === 'passed' || s === 'skipped', flaky = all.filter(([, x]) => x.tries.some(good) && !x.tries.every(good)).map(([k]) => k), failed = all.filter(([, x]) => !x.tries.some(good)).map(([k]) => k), slow = all.sort((a, b) => b[1].ms - a[1].ms).slice(0, 5).map(([k, x]) => `${(x.ms / 1000).toFixed(1)}s ${k}`);
    const sum = { part: process.env.PART || 'local', n: all.length, seconds: Math.round((Date.now() - this.begin) / 1000), flaky, failed, why: all.filter(([, x]) => x.why).slice(0, 10).map(([k, x]) => `${k}: ${x.why}`), taps: Object.fromEntries(all.filter(([, x]) => x.tap).map(([k, x]) => [k.split(' > ').slice(1).join(' > ').replace(/: under.*/, ''), x.tap])), slow }; console.log('\nSUMMARY ' + JSON.stringify(sum));
    // GitHub cuts long notes. Shorten the extras first, and say so if even the names of the failed checks do not fit: a list with holes would hide something.
    const size = () => JSON.stringify(sum).length; if (size() > 3500) { sum.slow = []; sum.why = sum.why.slice(0, 3); } if (size() > 3500) sum.why = []; if (size() > 3500) { sum.cut = sum.failed.length; sum.failed = sum.failed.slice(0, 20); }
    if (process.env.GITHUB_ACTIONS) { const esc = s => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'); console.log(`::notice title=IN-K checks::${esc(JSON.stringify(sum))}`); fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${sum.part}: ${all.length} checks, ${sum.seconds} s\n${failed.length ? '**Failed:** ' + failed.join(', ') + '\n' : ''}${flaky.length ? '**Changed their mind on a second try:** ' + flaky.join(', ') + '\n' : ''}\nSlowest: ${slow.join(' / ')}\n`); }
  }
}
