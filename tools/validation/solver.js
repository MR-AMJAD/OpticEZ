// The root finder on its own (AT.optics.solveRoot): functions with known roots, badly scaled ones, and
// ones it must refuse. For a continuous function ok must mean "this is the root", and every refusal must
// name its reason. No finite number of evaluations can prove continuity, so the last block shows, on
// purpose, jumps the solver cannot see and how a caller's own residual limit (fabs) catches one.
// Usage: node tools/validation/solver.js, or python tests/run_js.py tools/validation/solver.js
const AT = require('../../tests/engine_node.js'), S = AT.optics.solveRoot;
let bad = 0, n = 0;
function t(name, ok, r) { n++; if (!ok) bad++; console.log(`  ${ok ? 'pass' : 'FAIL'}  ${name}: ${r.ok ? 'x = ' + r.x : 'refused'}, ${r.status}, ${r.iterations} halvings, ${r.expanded} widenings`); }
const root = (name, f, lo, hi, x, tol = 1e-11, o) => { const r = S(f, lo, hi, o); t(name, r.ok && Math.abs(r.x - x) <= tol * Math.max(Math.abs(x), x ? 0 : 1), r); };
const no = (name, f, lo, hi, status, o) => { const r = S(f, lo, hi, o); t(name + ', refused as ' + status, !r.ok && Number.isNaN(r.x) && r.status === status, r); };
// Roots that are known.
root('line', x => x - 0.3, 0, 1, 0.3);
root('falling line', x => 0.3 - x, 0, 1, 0.3);
root('cosine', Math.cos, 0, 2, Math.PI / 2);
root('Gaussian to 1/e^2', x => Math.exp(-2 * x * x) - Math.exp(-2), 0, 0.1, 1);
root('root exactly at the lower end', x => x, 0, 1, 0);
root('root exactly at the upper end', x => x - 1, 0, 1, 1);
root('root exactly at the first midpoint', x => x - 0.5, 0, 1, 0.5);
root('bracket widened 10 times', x => x - 700, 0, 1, 700);
root('negative side', x => x + 0.7, -1, 0, -0.7);
// Badly scaled or badly conditioned.
root('root at 1e-80 (review)', x => x / 1e-80 - 1, 0, 1, 1e-80);
root('root at 1e-300', x => x / 1e-300 - 1, 0, 1, 1e-300);
root('values of 1e-200', x => 1e-200 * (x - 0.3), 0, 1, 0.3);
root('values of 1e200', x => 1e200 * (x - 0.3), 0, 1, 0.3);
root('very steep step, continuous', x => Math.atan(1e12 * (x - 0.3)), 0, 1, 0.3);
root('triple root (flat)', x => (x - 0.3) ** 3, 0, 1, 0.3, 1e-4);
root('large offset', x => x - 1e9 - 0.3, 1e9, 1e9 + 1, 1e9 + 0.3, 1e-11);
root('square root, vertical slope at the root', x => Math.sign(x - 0.3) * Math.sqrt(Math.abs(x - 0.3)), 0, 1, 0.3);
// Not solvable: said, never guessed.
no('jump over zero', x => x < 0.3 ? -1 : 1, 0, 1, 'discontinuous');
no('pole met exactly, 1/(x - 0.3)', x => 1 / (x - 0.3), 0, 1, 'nonfinite');
no('pole between two numbers, tan at pi/2', Math.tan, 1, 2, 'discontinuous');
no('jump beside a slope', x => x < 0.3 ? x - 1 : x + 1, 0, 1, 'discontinuous');
no('NaN at the first midpoint (review)', x => x === 0.5 ? NaN : x - 0.6, 0, 1, 'nonfinite');
no('NaN at the lower end', x => x === 0 ? NaN : x - 0.6, 0, 1, 'nonfinite');
no('infinite at the upper end', x => x === 1 ? Infinity : x - 0.6, 0, 1, 'nonfinite');
no('NaN found while widening', x => x > 3 ? NaN : -1, 0, 1, 'nonfinite');
no('no root at all', x => x * x + 1, 0, 1, 'unbracketed');
no('root outside, widening off', x => x - 5, 0, 1, 'unbracketed', { maxExpand: 0 });
no('too few halvings allowed', x => x / 1e-80 - 1, 0, 1, 'iterations', { maxIter: 200 });
no('ends the wrong way round', x => x - 0.3, 1, 0, 'invalid');
no('empty bracket', x => x - 0.3, 0.3, 0.3, 'invalid');
no('infinite bracket', x => x - 0.3, 0, Infinity, 'invalid');
// Third review: a jump hidden by large values at the bracket ends, and a midpoint that overflowed.
const hidden = x => 1e9 * (x - 0.5) + (x < 0.5 ? -1 : 1);
no('jump of 2 on a slope of 1e9 (third review)', hidden, 0, 1, 'discontinuous');
no('the same, falling', x => -hidden(x), 0, 1, 'discontinuous');
no('the same jump away from a midpoint', x => 1e9 * (x - 0.3) + (x < 0.3 ? -1 : 1), 0, 1, 'discontinuous');
root('the same slope without the jump', x => 1e9 * (x - 0.3), 0, 1, 0.3);
root('line on -1e308 to 1e308 (third review)', x => x, -1e308, 1e308, 0);
root('line on the same bracket, root not at a midpoint', x => x / 1e300 - 3e7, -1e308, 1e308, 3e307);
root('widest bracket there is', x => x / 1e300 + 1e7, -Number.MAX_VALUE, Number.MAX_VALUE, -1e307);
root('widening past the largest number', x => x / 1e300 - 1.5e8, 0, 1e308, 1.5e308);
root('widening from a far negative end', x => x / 1e300 - 1e7, -1.7e308, -1e308, 1e307);
no('jump between -1.7e308 and 1.7e308', x => x < 0.3 ? -1.7e308 : 1.7e308, 0, 1, 'discontinuous');
no('residual above the limit the caller set', x => 1e9 * (x - 0.3), 0, 1, 'residual', { fabs: 1e-9 });
root('residual within the limit the caller set', x => 1e9 * (x - 0.3), 0, 1, 0.3, 1e-11, { fabs: 1e-3 });
// What it cannot see (documented in optics.js): not a wish, the known limit. A jump of 2 where the function runs
// from -5e17 to 5e17 is below the noise limit (1e-12 of that) and passes; the caller's limit refuses it. A jump elsewhere in the bracket is never met.
const steep = x => 1e18 * (x - 0.5) + (x < 0.5 ? -1 : 1);
{ const r = S(steep, 0, 1); t('KNOWN LIMIT: a jump of 2 on a slope of 1e18 is taken for a root', r.ok && Math.abs(r.x - 0.5) < 1e-11, r); }
no('the same with a limit from the caller', steep, 0, 1, 'residual', { fabs: 1e-3 });
root('KNOWN LIMIT: a jump elsewhere is not noticed, the root is right', x => x < 0.9 ? x - 0.3 : x + 5, 0, 1, 0.3);
// 2,000 random smooth functions of very different scales.
const r = AT.makeRng(9); let worst = 0, lost = 0;
for (let i = 0; i < 2000; i++) {
  const x0 = Math.pow(10, r.range(-30, 30)), a = Math.pow(10, r.range(-30, 30)) * (r.uniform() < 0.5 ? -1 : 1), p = r.range(0.3, 3);
  const q = S(x => a * (Math.pow(x / x0, p) - 1), 0, x0 * r.range(1.01, 1e3));
  if (!q.ok) lost++; else worst = Math.max(worst, Math.abs(q.x / x0 - 1));
}
n++; if (lost || worst > 1e-11) bad++;
console.log(`  ${lost || worst > 1e-11 ? 'FAIL' : 'pass'}  2,000 random power laws, roots and values from 1e-30 to 1e30: ${lost} refused, worst relative error ${worst.toExponential(1)}`);
let msg = ''; try { AT.optics.rootOf(x => x < 0.3 ? -1 : 1, 0, 1, 'a test tolerance'); } catch (e) { msg = e.message; }
n++; if (!/a test tolerance.*discontinuous/.test(msg)) bad++;
console.log(`  ${/a test tolerance.*discontinuous/.test(msg) ? 'pass' : 'FAIL'}  rootOf stops with the reason: ${msg}`);
msg = ''; try { AT.optics.rootOf(x => 1e9 * (x - 0.3), 0, 1, 'a steep target'); } catch (e) { msg = e.message; }
n++; if (!/a steep target.*residual/.test(msg)) bad++;
console.log(`  ${/a steep target.*residual/.test(msg) ? 'pass' : 'FAIL'}  rootOf holds optical targets to a residual of 1e-9: ${msg}`);
console.log(`${n - bad} of ${n} root finder checks pass`);
process.exit(bad ? 1 : 0);
