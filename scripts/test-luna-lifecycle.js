'use strict';
// Execute the actual helper with controlled child events, then real Node children.
// ES5 / Node 0.12 compatible; no Luna bus, TV paths or shell commands.
var assert=require('assert'),fs=require('fs'),vm=require('vm'),EventEmitter=require('events').EventEmitter;
var cp=require('child_process'),policy=require('../tv/permanent-policy.js');
var source=fs.readFileSync('tv/legacy-luna.js','utf8').replace(/^#![^\n]*\n/,'\n');
function load(spawn,schedule,cancel){
  var mod={exports:{}};
  vm.runInNewContext(source,{module:mod,Buffer:Buffer,console:console,
    setTimeout:schedule||setTimeout,clearTimeout:cancel||clearTimeout,
    require:function(n){if(n==='child_process')return {spawn:spawn};if(n==='./permanent-policy.js')return policy;if(n==='./network-safe-policy.js')return require('../tv/network-safe-policy.js');return require(n);}});
  return mod.exports;
}
function fixture(){
  var child=new EventEmitter(),signals=[],timers=[],calls=[];
  child.stdin=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();
  child.kill=function(s){signals.push(s);};
  var helper=load(function(){return child;},function(fn,ms){var t={fn:fn,ms:ms};timers.push(t);return t;},function(t){if(t)t.canceled=true;});
  helper.luna('fixture',{},function(e,r){calls.push({error:e,reply:r});},null,1000);
  return {child:child,signals:signals,calls:calls,fire:function(ms){
    var t=timers.filter(function(x){return !x.canceled&&!x.fired&&x.ms===ms;})[0];
    assert.ok(t,'missing live timer '+ms);t.fired=true;t.fn();
  }};
}
var f=fixture();
f.child.stdout.emit('data',new Buffer('{"returnValue":true}'));
assert.strictEqual(f.calls.length,0,'JSON must not release the next request');
assert.strictEqual(f.signals.join(','),'SIGTERM');
f.fire(250);assert.strictEqual(f.signals.join(','),'SIGTERM,SIGKILL');
assert.strictEqual(f.calls.length,0,'SIGKILL is not proof of close');
f.child.emit('exit',0);assert.strictEqual(f.calls.length,0);
f.child.emit('close',0);assert.strictEqual(f.calls.length,1);assert.ifError(f.calls[0].error);
f.child.emit('close',0);f.child.emit('error',Error('late error'));assert.strictEqual(f.calls.length,1);
f=fixture();f.fire(1000);assert.strictEqual(f.calls.length,0);f.fire(250);
f.child.emit('close',null,'SIGKILL');assert.ok(/timeout/.test(f.calls[0].error.message));
f=fixture();f.child.stdout.emit('data',new Buffer('{"returnValue":false}'));
f.child.emit('close',0);assert.ok(/rejected/.test(f.calls[0].error.message));
f=fixture();f.child.emit('error',Error('ENOENT'));assert.strictEqual(f.calls.length,0);
f.child.emit('close',-1);assert.ok(/ENOENT/.test(f.calls[0].error.message));
f=fixture();f.child.emit('exit',0);f.child.emit('close',0);
assert.ok(/without affirmative JSON/.test(f.calls[0].error.message));assert.strictEqual(f.signals.length,0);
f=fixture();f.child.stdout.emit('data',new Buffer('{"returnValue":true}'));f.child.emit('exit',0);
f.child.emit('close',0);assert.strictEqual(f.signals.join(','),'SIGTERM');
f=fixture();f.child.stdout.emit('data',new Buffer(4*1024*1024+1));f.child.emit('close',0);
assert.ok(/oversized/.test(f.calls[0].error.message));
var thrown=0;
load(function(){throw Error('spawn threw');}).luna('fixture',{},function(e){assert.ok(e);thrown++;});
assert.strictEqual(thrown,1);
console.log('Luna event faults: close gating, SIGKILL escalation, timeout, rejection, spawn failure and oversized output passed.');

var cases=[
  {code:'process.stdin.resume();process.stdin.on("end",function(){process.exit(4);});setTimeout(function(){process.stdout.write("{\\"returnValue\\":true}");},30);setInterval(function(){},1000);',ok:true},
  {code:'process.stdout.write("{\\"returnValue\\":false}");setInterval(function(){},1000);',ok:false},
  {code:'process.on("SIGTERM",function(){});process.stdout.write("{\\"returnValue\\":true}");setInterval(function(){},1000);',ok:true,stubborn:true},
  {code:'process.exit(0);',ok:false},
  {code:'setInterval(function(){},1000);',ok:false,timeout:60},
  {missing:true,ok:false}
],completed=0,live=0;
function next(){
  if(completed===cases.length){assert.strictEqual(live,0);console.log('Luna real child/pipe lifecycle passed on '+process.version);return;}
  var c=cases[completed],closed=false,signals=[];
  var helper=load(function(){
    assert.strictEqual(live,0,'previous child must close before another starts');live++;
    var child=c.missing?cp.spawn('__infiniti_missing_luna_fixture__',[]):cp.spawn(process.execPath,['-e',c.code]);
    var kill=child.kill;child.kill=function(s){signals.push(s);return kill.call(child,s);};
    child.on('close',function(){closed=true;live--;});return child;
  });
  helper.luna('fixture',{},function(e){
    assert.ok(closed,'callback must follow actual pipe close');assert.strictEqual(!e,c.ok);
    if(c.stubborn&&process.platform!=='win32')assert.ok(signals.indexOf('SIGKILL')>=0,'unresponsive child must be escalated');
    completed++;next();
  },null,c.timeout||3000);
}
next();
process.on('exit',function(){assert.strictEqual(completed,cases.length);assert.strictEqual(live,0);});
