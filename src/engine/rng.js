/* Seeded random numbers, so the same seed always gives the same puzzle. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  AT.makeRng = function (seed) {
    let s = seed >>> 0;
    function uniform() { // mulberry32
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      uniform,
      range: (lo, hi) => lo + (hi - lo) * uniform(),
      gauss: () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
    };
  };
})(globalThis);
