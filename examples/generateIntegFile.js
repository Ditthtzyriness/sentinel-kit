const sentinel = require('sentinel-kit');

sentinel.generateIntegFile({
  cwd: process.cwd(),
  listProtectedFileAndFolder: ['./index.js', './config.js', './lib', './plugins'],
  excludeFileAndFolder: [
    './node_modules', './.git', './.env', './.integ',
    './package-lock.json', './sessions', './database', './logs', './tmp'
  ],
  secretKey: process.env.SENTINEL_SECRET
});
