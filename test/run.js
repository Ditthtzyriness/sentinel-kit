'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sentinel = require('../');
const KEY = 'local-test-secret-key-which-is-long-enough';
let passed = 0;
function test(name, fn) { fn(); passed++; process.stdout.write(`✔ ${name}\n`); }
function fixture() {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'sentinel-kit-'));
  fs.mkdirSync(path.join(cwd, 'lib'));
  fs.writeFileSync(path.join(cwd, 'index.js'), 'console.log("hello");\n');
  fs.writeFileSync(path.join(cwd, 'lib', 'app.js'), 'module.exports = 42;\n');
  const options = { cwd, listProtectedFileAndFolder: ['./index.js', './lib'], excludeFileAndFolder: [], secretKey: KEY, outputFile: '.integ' };
  sentinel.generateIntegFile(options);
  return { cwd, options, cleanup: () => fs.rmSync(cwd, { recursive: true, force: true }) };
}

let f = fixture();
test('valid manifest verifies', () => assert.equal(sentinel.verifyIntegrity(f.options).ok, true));
f.cleanup();

f = fixture();
test('modified file is detected', () => {
  fs.appendFileSync(path.join(f.cwd, 'index.js'), '// changed');
  assert.throws(() => sentinel.verifyIntegrity(f.options), e => e.code === 'ERR_SENTINEL_INTEGRITY' && e.details.modified.includes('index.js'));
}); f.cleanup();

f = fixture();
test('missing file is detected', () => {
  fs.unlinkSync(path.join(f.cwd, 'lib', 'app.js'));
  assert.throws(() => sentinel.verifyIntegrity(f.options), e => e.code === 'ERR_SENTINEL_INTEGRITY' && e.details.missing.includes('lib/app.js'));
}); f.cleanup();

f = fixture();
test('new file is detected', () => {
  fs.writeFileSync(path.join(f.cwd, 'lib', 'new.js'), 'new');
  assert.throws(() => sentinel.verifyIntegrity(f.options), e => e.code === 'ERR_SENTINEL_INTEGRITY' && e.details.added.includes('lib/new.js'));
}); f.cleanup();

f = fixture();
test('wrong secret is rejected', () => assert.throws(() => sentinel.verifyIntegrity({ ...f.options, secretKey: 'different-secret-key-long-enough' }), e => e.code === 'ERR_SENTINEL_SIGNATURE'));
f.cleanup();

f = fixture();
test('tampered manifest is rejected', () => {
  const p = path.join(f.cwd, '.integ'); const m = JSON.parse(fs.readFileSync(p)); m.files[0].size += 1; fs.writeFileSync(p, JSON.stringify(m));
  assert.throws(() => sentinel.verifyIntegrity(f.options), e => e.code === 'ERR_SENTINEL_SIGNATURE');
}); f.cleanup();

f = fixture();
test('path traversal in signed manifest is rejected', () => {
  const p = path.join(f.cwd, '.integ'); const m = JSON.parse(fs.readFileSync(p));
  m.files[0].path = '../outside.js'; delete m.mac;
  const { _internals } = require('../dist/core');
  m.mac = require('node:crypto').createHmac('sha512', KEY).update(_internals.canonical(m)).digest('hex');
  fs.writeFileSync(p, JSON.stringify(m));
  assert.throws(() => sentinel.verifyIntegrity(f.options), e => e.code === 'ERR_SENTINEL_PATH_ESCAPE');
}); f.cleanup();

test('short secret is rejected', () => assert.throws(() => sentinel.generateIntegFile({ listProtectedFileAndFolder: ['./'], secretKey: 'short' }), e => e.code === 'ERR_SENTINEL_SECRET'));
test('console redactor masks common secrets', () => {
  const redacted = require('../dist/core')._internals.redactText('api_key=abc123 Authorization: Bearer abc.def.ghi');
  assert.ok(redacted.includes('[REDACTED]'));
  assert.ok(!redacted.includes('abc123'));
});

test('manifest includes SHA-256 and SHA-512 digests', () => {
  const x = fixture();
  try {
    const item = JSON.parse(fs.readFileSync(path.join(x.cwd, '.integ'))).files[0];
    assert.match(item.sha256, /^[a-f0-9]{64}$/);
    assert.match(item.sha512, /^[a-f0-9]{128}$/);
  } finally { x.cleanup(); }
});

test('file-count limit is enforced', () => {
  const x = fixture();
  try {
    assert.throws(() => sentinel.generateIntegFile({ ...x.options, maxFiles: 1 }), e => e.code === 'ERR_SENTINEL_FILE_COUNT');
  } finally { x.cleanup(); }
});

test('symlink is rejected', () => {
  const x = fixture();
  try {
    fs.symlinkSync(path.join(x.cwd, 'index.js'), path.join(x.cwd, 'lib', 'linked.js'));
    assert.throws(() => sentinel.verifyIntegrity(x.options), e => e.code === 'ERR_SENTINEL_SYMLINK');
  } finally { x.cleanup(); }
});

test('nested object secret fields are redacted', () => {
  const safe = require('../dist/core')._internals.redactValue({ config: { api_key: 'secret-value', mode: 'prod' } });
  assert.equal(safe.config.api_key, '[REDACTED]');
  assert.equal(safe.config.mode, 'prod');
});
test('Protector restores console methods on stop', () => {
  const before = console.log;
  const p = new sentinel.Protector({ requireNpmStart: false }).init();
  assert.notEqual(console.log, before);
  p.stop();
  assert.equal(console.log, before);
});
console.log(`\n${passed} tests passed.`);
