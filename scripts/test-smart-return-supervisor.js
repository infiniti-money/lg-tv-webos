'use strict';
var assert=require('assert'),fs=require('fs'),vm=require('vm'),EE=require('events').EventEmitter;
var source=fs.readFileSync('tv/configd-supervisor.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack',P=D+'/configd-permanent-enabled',J=D+'/configd-home-transaction',pulse='/tmp/infiniti-configd-pulse-124';
function scenario(o){
 var present={},proc={pid:123,uptime:function(){return now;},exitCode:0},now=0,tick,delays=[],handoff=null,child=new EE(),signals=[],mod={exports:{}};
 present[P]=present[D+'/legacy-v8-smart-return']=present[pulse]=true;
 child.pid=124;child.kill=function(sig){signals.push(sig);};
 var fake={existsSync:function(k){return !!present[k];},openSync:function(){return 1;},closeSync:function(){},fsyncSync:function(){},unlinkSync:function(k){if(!present[k]){var e=Error('missing');e.code='ENOENT';throw e;}delete present[k];},statSync:function(){return {mtime:new Date(100000+(o.stale?0:now)*1000)};}};
 function FakeDate(){return new Date(100000+now*1000);}
 FakeDate.now=function(){return 100000+now*1000;};
 vm.runInNewContext(source+'\nlifecycle=function(){return {hard:[],wait:[]};};smartReturn=function(t){fixtureHandoff(t);};module.exports.fixture=activate;',{
 module:mod,process:proc,Date:FakeDate,console:{log:function(){}},fixtureHandoff:function(t){handoff=t;},
 setInterval:function(fn){tick=fn;return 1;},clearInterval:function(){},setTimeout:function(fn,ms){delays.push({fn:fn,ms:ms});return delays.length;},clearTimeout:function(){},
 require:function(n){if(n==='fs')return fake;if(n==='child_process')return {spawn:function(){return child;}};if(n==='./boot-audit.js')return {record:function(){},reason:function(){return 'TEST';}};
 if(n==='./configd-home.js')return {preflight:function(){return {hard:[],wait:[]};},identity:function(){return '10';},bootId:function(){return 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';},validBoot:function(){return true;},read:function(cb){cb(null,o.baseline===true);}};
 if(n==='./permanent-policy.js')return require('../tv/permanent-policy.js');if(n==='./smart-return.js')return require('../tv/smart-return.js');throw Error(n);}
 });
 mod.exports.fixture();now=20;
 if(o.disarm)delete present[P];
 tick();
 if(o.journal)present[J]=true;
 child.emit('exit',o.code,o.signal||null);
 assert.strictEqual(!!present[pulse],false,'supervisor removes pulse after exit');
 if(!o.journal)delays.filter(function(x){return x.ms===4000;}).forEach(function(x){x.fn();});
 return {handoff:handoff,signals:signals};
}
assert.strictEqual(scenario({code:43}).handoff,'com.webos.app.miracast');
assert.strictEqual(scenario({code:44}).handoff,'com.webos.app.connectionwizard');
assert.strictEqual(scenario({code:0}).handoff,null);
assert.strictEqual(scenario({code:43,disarm:true}).handoff,null);
assert.strictEqual(scenario({code:43,stale:true}).handoff,null);
assert.strictEqual(scenario({code:43,signal:'SIGTERM'}).handoff,null);
assert.strictEqual(scenario({code:43,baseline:true}).handoff,null);
assert.strictEqual(scenario({code:43,journal:true}).handoff,null);
console.log('Actual Supervisor: pulse cleanup, exact exit handoff, watchdog and rollback readback gates passed');
