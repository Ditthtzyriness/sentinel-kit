const sentinel = require('sentinel-kit');

sentinel.verifyIntegrity({
  cwd: process.cwd(),
  listProtectedFileAndFolder: ['./index.js', './config.js', './lib', './plugins'],
  excludeFileAndFolder: [
    './node_modules', './.git', './.env', './.integ',
    './package-lock.json', './sessions', './database', './logs', './tmp'
  ],
  secretKey: process.env.SENTINEL_SECRET
});

// Optional: redact common credentials from console output.
new sentinel.Protector({ requireNpmStart: true }).init();

console.log('Sentinel-Kit v2 integrity verified.');
