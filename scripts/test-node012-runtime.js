'use strict';
// Run with actual Node 0.12.2. No TV actions: compile all TV JS, import safe modules.
var assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
assert.strictEqual(process.version,'v0.12.2');
fs.readdirSync('tv').filter(function(p){return /\.js$/.test(p);}).forEach(function(p){
  new vm.Script(fs.readFileSync(path.join('tv',p),'utf8').replace(/^#![^\n]*\n/,'\n'),{filename:p});
});
require('../tv/legacy-luna.js');
require('../tv/configd-home.js');
require('./test-luna-lifecycle.js');
require('./test-guardian-progress.js');
require('./test-boot-audit.js');
require('./test-boot-audit-flow.js');
require('./test-network-safe-policy.js');
require('./test-network-safe-launch.js');
require('./test-permanent-monitor.js');
require('./test-smart-return.js');
require('./test-smart-persistent.js');
require('./test-smart-return-handoff.js');
require('./test-smart-return-supervisor.js');
require('./test-smart-launch-guard.js');
require('./test-configd-home.js');
require('./test-permanent-home.js');
require('./test-permanent-recovery.js');
require('./test-adaptive-permanent.js');
require('./test-homebrew-boot-sync.js');
require('./test-adaptive-boot-provenance.js');
require('./test-homebrew-hook-process.js');
console.log('Actual Node 0.12.2 syntax and Configd/Resident fixtures passed');
