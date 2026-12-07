'use strict';
// Run actual capture-hook idle/rejection paths. No TV, shell or Luna IO.
var fs=require('fs'),vm=require('vm'),assert=require('assert'),audit=require('../tv/boot-audit.js');
var source=fs.readFileSync('tv/configd-supervisor.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack',P=D+'/configd-permanent-enabled';
function scenario(armed,failAudit){
  var trace=[],files={},mod={exports:{}},proc={pid:333,exitCode:0,getuid:function(){return 0;}};
  if(armed)files[P]=true;
  var fake={existsSync:function(p){return !!files[p];},unlinkSync:function(p){trace.push({event:'UNLINK_FLAG'});delete files[p];},
    openSync:function(p){assert.strictEqual(p,D);return 1;},fsyncSync:function(){trace.push({event:'SYNC'});},closeSync:function(){},readFileSync:function(){throw Error('fixture proc unavailable');}};
  vm.runInNewContext(source+'\nmodule.exports.fixtureCapture=captureAndLaunch;',{
    module:mod,process:proc,clearInterval:function(){},clearTimeout:function(){},console:{log:function(){}},
    require:function(n){
      if(n==='fs')return fake;
      if(n==='child_process')return {spawn:function(){throw Error('must not activate or spawn');}};
      if(n==='./boot-audit.js')return {reason:audit.reason,record:function(e,d){trace.push({event:e,data:d});return !failAudit;}};
      if(n==='./configd-home.js')return {bootId:function(){return 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';},validBoot:function(){return true;}};
      if(n==='./permanent-policy.js')return require('../tv/permanent-policy.js');throw Error(n);
    }
  });
  mod.exports.fixtureCapture();return {trace:trace,armed:!!files[P],exit:proc.exitCode};
}
var r=scenario(false,false);assert.strictEqual(r.trace.map(function(e){return e.event;}).join(','),'HOOK_ENTER,HOOK_IDLE');assert.strictEqual(r.trace[0].data.armed,false);assert.strictEqual(r.exit,0);
r=scenario(true,false);var names=r.trace.map(function(e){return e.event;});
assert.strictEqual(names[0],'HOOK_ENTER');assert.ok(names.indexOf('CAPTURE_REJECTED')>0);
assert.ok(names.indexOf('DISARM_REQUEST')<names.indexOf('UNLINK_FLAG'));
assert.ok(names.indexOf('DISARMED')>names.indexOf('SYNC'));
assert.strictEqual(r.armed,false);assert.strictEqual(r.exit,1);
r=scenario(true,true);assert.strictEqual(r.armed,false,'logging failure cannot block disarm');
var controller=fs.readFileSync('tv/legacy-home.sh','utf8');
var hook=controller.split("<<'HOOK'")[1].split('\nHOOK')[0];
assert.ok(hook.indexOf('capture-hook >>')>=0);assert.ok(hook.indexOf('|| exit 0')<0,'hook must reach the audit even when disarmed');
assert.ok(/for f in boot-audit\.js /.test(fs.readFileSync('install.sh','utf8')));
console.log('Boot audit actual capture: missing flag recorded, rejected ancestry recorded before disarm, disk failure preserves safety.');
