'use strict';

const core = require('./dist/core.js');

module.exports = {
  generateIntegFile: options => core.generateIntegFile(options),
  verifyIntegrity: options => core.verifyIntegrity(options),
  checkIntegrity: options => core.checkIntegrity(options),
  Protector: function Protector(options) { return new core.Protector(options); }
};
