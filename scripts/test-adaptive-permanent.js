'use strict';
var assert=require('assert'),p=require('../tv/permanent-policy.js'),c=require('../tv/configd-home.js'),cp=require('child_process');
function check(sequence,limit,expected){
 var i=0,t=0,logs=[],done=0;
 p.readiness(function(cb){var n=sequence[Math.min(i++,sequence.length-1)];cb(n);},function(){return t;},function(fn){t++;fn();},function(e){done++;assert.strictEqual(e?e.message:'ok',expected);},function(s){logs.push(s);},limit);
 assert.strictEqual(done,1);return logs;
}
var ok={hard:[],wait:[]},wait={hard:[],wait:['POWER_NOT_ACTIVE']},hard={hard:['HOME_BREW_FAILSAFE'],wait:[]};
assert.strictEqual(check([ok,wait,ok,ok],90,'ok').join('|'),'readiness sample 1/2|waiting: POWER_NOT_ACTIVE|readiness sample 1/2|readiness sample 2/2');
check([wait],3,'adaptive readiness timeout');
check([ok,hard],90,'blocked: HOME_BREW_FAILSAFE');
check([{hard:['INPUT_HOOK_RUNTIME'],wait:['BOOT_ID_NOT_READY']}],90,'blocked: INPUT_HOOK_RUNTIME');
var start=c.identity(process.pid),boot=c.bootId();
assert.ok(start&&c.validBoot(boot));
assert.strictEqual(c.parentProof(process.pid,start,boot),false);
var cases=[[start,boot,0],['0',boot,1],[start,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',1]],done=0;
cases.forEach(function(x){
 var child=cp.spawn(process.execPath,['-e','var c=require("./tv/configd-home.js");process.exit(c.parentProof(Number(process.argv[1]),process.argv[2],process.argv[3])?0:1)',String(process.pid),x[0],x[1]],{stdio:'inherit'});
 child.on('error',function(e){throw e;});
 child.on('exit',function(code){assert.strictEqual(code,x[2]);done++;if(done===cases.length)console.log('Adaptive readiness and real cross-process PID/start/boot proof passed');});
});
process.on('exit',function(){assert.strictEqual(done,cases.length);});

/* Execute actual preflight/guardianCheck using synthetic filesystem and proc stat. */
var vm=require('vm'),fs=require('fs'),src=fs.readFileSync('tv/configd-home.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack',B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
function preflightFixture(extra,missing,parent,start,boot){
 var present={};
 [D+'/legacy-v8-ribbon',D+'/legacy-v8-fast',D+'/configd-permanent-enabled','/var/log/messages','/media/developer/apps/usr/palm/applications/com.infinitimoney.tvhome'].concat(extra).forEach(function(x){present[x]=true;});
 missing.forEach(function(x){delete present[x];});
 var fake={existsSync:function(x){return !!present[x];},readFileSync:function(x){
   if(x==='/proc/sys/kernel/random/boot_id')return B;
   if(x==='/proc/123/stat'||x==='/proc/124/stat'){var a=['S',x==='/proc/124/stat'?String(parent):'1'];while(a.length<19)a.push('0');a.push(x==='/proc/123/stat'?start:'20');return '123 (name with spaces) '+a.join(' ');}
   throw Error('missing');
 }};
 var mod={exports:{}};
 vm.runInNewContext(src,{require:function(n){if(n==='./boot-audit.js')return {record:function(){return true;},reason:require('../tv/boot-audit.js').reason};if(n==='fs')return fake;if(n==='child_process')return {};if(n==='./legacy-luna.js')return {luna:function(){throw Error('no Luna IO');}};if(n==='./permanent-policy.js')return p;throw Error(n);},module:mod,process:{pid:124}});
 return {pre:mod.exports.preflight(true),guardian:mod.exports.guardianCheck(123,'10',true,boot)};
}
var r=preflightFixture([],[],123,'10',B);
assert.strictEqual(r.pre.hard.length+r.pre.wait.length+r.guardian.length,0);
r=preflightFixture(['/var/luna/preferences/webosbrew_failsafe','/tmp/inputhook'],['/var/log/messages'],123,'10',B);
assert.strictEqual(r.pre.hard.join(','),'HOME_BREW_FAILSAFE,INPUT_HOOK_RUNTIME');
assert.strictEqual(r.pre.wait.join(','),'SYSTEM_LOG_NOT_READY');
r=preflightFixture(['/tmp/infiniti-update-lock'],[],123,'10',B);
assert.strictEqual(r.pre.wait.join(','),'UPDATE_LOCK');
r=preflightFixture([],[],1,'10',B);assert.ok(r.guardian.indexOf('SUPERVISOR_PARENT_OR_BOOT_MISMATCH')>=0);
r=preflightFixture([],[],123,'11',B);assert.ok(r.guardian.indexOf('PARENT_IDENTITY_MISMATCH')>=0);
r=preflightFixture([],[],123,'10','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');assert.ok(r.guardian.indexOf('BOOT_ID_CHANGED')>=0);
console.log('Actual preflight/guardian diagnostics fixtures passed without TV IO');
