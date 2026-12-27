// Tidak membutuhkan database.
process.env.JWT_SECRET ||= 'rahasia-tes';
const test = require('node:test');
const assert = require('node:assert/strict');
const spec = require('../docs/openapi');
const router = require('../routes/api');

test('Swagger mendokumentasikan tepat semua endpoint di router', () => {
  const nyata = router.stack.filter((l) => l.route).flatMap((l) => Object.keys(l.route.methods)
    .map((m) => `${m} ${l.route.path.replace(/:(\w+)/g, '{$1}')}`));
  const tertulis = Object.entries(spec.paths).flatMap(([p, ops]) => Object.keys(ops).map((m) => `${m} ${p}`));
  assert.deepEqual(tertulis.sort(), nyata.sort());
});

test('Semua $ref di Swagger menunjuk ke schema yang ada', () => {
  const refs = JSON.stringify(spec).match(/#\/components\/schemas\/\w+/g);
  refs.forEach((r) => assert.ok(spec.components.schemas[r.split('/').pop()], r));
});
