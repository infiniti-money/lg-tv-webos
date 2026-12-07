'use strict';
// Exercise the actual watch renderSession against fake Luna and loopback server; no sockets or TV IO.
var assert=require('assert'),fs=require('fs'),vm=require('vm');
var src=fs.readFileSync('tv/legacy-luna.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack', P=require('../tv/network-safe-policy.js');
function scenario(sequence,closeFirst,expected){
  var calls=[],out,callbackCount=0,timers=[],mod={exports:{}};
  var fakeServer={on:function(){},listen:function(p,h,cb){cb();},address:function(){return {port:12345};},close:function(){}};
  var fakeFs={existsSync:function(p){return p===D+'/legacy-v8-session'||p.indexOf('/media/developer/apps/usr/palm/applications/')===0;}};
  var fakeProcess={env:{},uptime:function(){return 0;}};
  function fakeLuna(uri,p,cb){
    var action=uri.split('/').pop();calls.push(action);
    if(action==='getForegroundAppInfo'){var item=sequence.shift();return cb(item instanceof Error?item:null,{appId:item});}
    if(action==='closeByAppId')return cb(null,{});
    if(action==='launch')return cb(Error('fixture launch stopped'));
    throw Error(action);
  }
  vm.runInNewContext(src+'\nluna=fakeLuna;module.exports.fixture=renderSession;module.exports.fail=fail;',{
    module:mod,process:fakeProcess,fakeLuna:fakeLuna,
    require:function(n){if(n==='fs')return fakeFs;if(n==='child_process')return {};if(n==='http')return {createServer:function(){return fakeServer;}};if(n==='crypto')return {randomBytes:function(){return new Buffer(24);}};if(n==='./network-safe-policy.js')return P;if(n==='./permanent-policy.js')return require('../tv/permanent-policy.js');throw Error(n);},
    console:{log:function(){},error:function(){}},setTimeout:function(fn,ms){if(ms===50||ms===150)timers.push(fn);return 1;},clearTimeout:function(){},clearInterval:function(){},setInterval:function(){throw Error('unexpected poll');}
  });
  mod.exports.fixture('watch',closeFirst,function(e){out=e;callbackCount++;});
  while(timers.length)timers.shift()();
  assert.strictEqual(calls.join(','),expected);assert.strictEqual(callbackCount,1);
  mod.exports.fail(out,true);var intentCode=fakeProcess.exitCode;
  mod.exports.fail(out);assert.strictEqual(fakeProcess.exitCode,1,'boot must fail closed, never skip');
  var known=out.message==='SYSTEM_UI_PROTECTED'&&out.protectedSkip===true;
  assert.strictEqual(intentCode,known?42:1);
  return {message:out.message,code:intentCode};
}
assert.deepEqual(scenario(['com.webos.app.connectionwizard'],false,'getForegroundAppInfo'),{message:'SYSTEM_UI_PROTECTED',code:42});
assert.deepEqual(scenario(['com.webos.app.miracast'],true,'getForegroundAppInfo'),{message:'SYSTEM_UI_PROTECTED',code:42});
assert.deepEqual(scenario(['UNKNOWN'],false,'getForegroundAppInfo'),{message:'SYSTEM_UI_PROTECTED',code:1});
assert.deepEqual(scenario(['com.webos.app.livetv','com.webos.app.connectionwizard'],true,'getForegroundAppInfo,closeByAppId,getForegroundAppInfo'),{message:'SYSTEM_UI_PROTECTED',code:42});
assert.deepEqual(scenario(['com.webos.app.livetv'],false,'getForegroundAppInfo,launch'),{message:'fixture launch stopped',code:1});
console.log('Actual renderSession: protected foreground, unknown state and close-to-launch race fixtures passed');

assert.deepEqual(scenario([Error('Luna down')],false,'getForegroundAppInfo'),{message:'SYSTEM_UI_PROTECTED',code:1});
