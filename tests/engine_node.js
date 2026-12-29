// Loads the physics engine (src/engine) into Node.js, without the browser, for scripts and validation.
// Usage: const AT = require('./tests/engine_node.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const ENGINE = ['optics', 'rng', 'config', 'par_table', 'score', 'expert', 'observer', 'bench', 'lens', 'relay', 'hard', 'extra', 'more', 'coach', 'explain'];
const ctx = { console, Math, Float64Array, Array, Object, JSON, Number, isFinite, isNaN };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const n of ENGINE) {
  const f = path.join(__dirname, '..', 'src', 'engine', n + '.js');
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
}
module.exports = ctx.AT;
