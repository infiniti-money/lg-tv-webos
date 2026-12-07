'use strict';
// Exact captured TV topology replay; no TV I/O.
var fs=require('fs'),vm=require('vm'),assert=require('assert'),policy=require('../tv/permanent-policy.js');
var fixture=require('./fixtures/lg-webos-boot-ancestry-v187.json');
var source=fs.readFileSync('tv/configd-supervisor.js','utf8').replace(/^#![^\n]*\n/,'\n');
var M='/tmp/webosbrew_startup',L=M+'.lock',F='/var/luna/preferences/webosbrew_failsafe',procs,files,boot;
function reset(){
 procs={};files={};boot=fixture.bootId;
 fixture.ancestry.forEach(function(p){procs[p.pid]=JSON.parse(JSON.stringify(p));});
 files[M]=JSON.parse(JSON.stringify(fixture.marker));files[L]=JSON.parse(JSON.stringify(fixture.startupLock));files[F]=JSON.parse(JSON.stringify(fixture.failsafe));
}
function missing(code){var e=Error(code||'ENOENT');e.code=code||'ENOENT';throw e;}
function get(p){var m=/^\/proc\/(\d+)(?:\/(.*))?$/.exec(p);if(!m||!procs[m[1]])return missing();return {p:procs[m[1]],kind:m[2]};}
function stat(k){if(files[k]){var p=files[k];return {dev:p.dev,ino:p.ino,uid:p.uid,mtime:new Date(p.mtime),isFile:function(){return p.mode===33188;}};}var x=get(k);if(x.kind==='fd/200'){var d=x.p.fd200;if(d.error)return missing(d.error);return {dev:d.dev,ino:d.ino,uid:d.uid,isFile:function(){return d.regular===true;}};}if(!x.kind)return {};return missing();}
var fake={existsSync:function(k){try{stat(k);return true;}catch(e){return false;}},lstatSync:stat,statSync:stat,readlinkSync:function(k){var x=get(k);if(x.kind==='exe')return x.p.exe;return missing();},readFileSync:function(k){var x=get(k),p=x.p;if(x.kind==='cmdline')return p.cmdline.join('\0')+'\0';if(x.kind==='stat'){var a=[p.state,String(p.ppid)];while(a.length<19)a.push('0');a.push(p.start);return p.pid+' ('+p.comm+') '+a.join(' ');}return missing();}};
var mod={exports:{}};
vm.runInNewContext(source,{module:mod,require:function(n){if(n==='./boot-audit.js')return {record:function(){return true;},reason:require('../tv/boot-audit.js').reason};if(n==='fs')return fake;if(n==='child_process')return {};if(n==='./permanent-policy.js')return policy;if(n==='./configd-home.js')return {bootId:function(){return boot;},validBoot:function(v){return /^[0-9a-f-]{36}$/.test(v);}};throw Error(n);},process:{pid:3500,getuid:function(){return 0;}}});
var c=mod.exports,p;
function restored(pid,dev,ino,regular,uid){procs[pid].fd200={dev:dev,ino:ino,regular:regular!==false,uid:uid===undefined?0:uid};}
function correct(pid){restored(pid,files[L].dev,files[L].ino,true,files[L].uid);}
function proof(){reset();var v=c.capture(3500);assert.ok(v);assert.strictEqual(v.method,'HOMEBREW_SERVICE');assert.ok(c.initialProof(v));return v;}
// Replay the exact handoff failure: capture with FD200 absent, then the same owner restores it.
p=proof();correct(3430);assert.ok(c.initialProof(p),'legitimate BusyBox restoration before worker verification');
assert.strictEqual(c.lifecycle(p).wait[0],'HOME_BREW_STARTUP_IN_PROGRESS');
delete files[F];assert.strictEqual(c.lifecycle(p).wait[0],'HOME_BREW_STARTUP_IN_PROGRESS');
delete files[L];assert.strictEqual(c.lifecycle(p).wait[0],'HOME_BREW_STARTUP_IN_PROGRESS','unlinked original lock held until owner exits');
delete procs[3430];assert.strictEqual(c.lifecycle(p).hard.length+c.lifecycle(p).wait.length,0);
p=proof();restored(3430,files[L].dev,files[L].ino+1);assert.strictEqual(c.initialProof(p),false);assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_STARTUP_PROVENANCE_CHANGED');
p=proof();restored(3430,files[L].dev+1,files[L].ino);assert.strictEqual(c.initialProof(p),false);
p=proof();restored(3430,files[L].dev,files[L].ino,false);assert.strictEqual(c.initialProof(p),false);
p=proof();restored(3430,files[L].dev,files[L].ino,true,1000);assert.strictEqual(c.initialProof(p),false);
p=proof();procs[3430].fd200.error='EACCES';assert.strictEqual(c.initialProof(p),false);
p=proof();correct(3430);correct(3429);assert.strictEqual(c.initialProof(p),false);
p=proof();correct(3430);correct(3029);assert.strictEqual(c.initialProof(p),false);
p=proof();correct(3430);correct(1153);assert.strictEqual(c.initialProof(p),false);
p=proof();correct(3430);correct(3500);assert.strictEqual(c.initialProof(p),false);assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_BOOT_PROOF_INVALID');
p=proof();correct(3430);files[L].ino++;assert.strictEqual(c.initialProof(p),false);assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_STARTUP_LOCK_CHANGED');
p=proof();correct(3430);procs[3430].start='9999';assert.strictEqual(c.initialProof(p),false);
p=proof();correct(3430);delete procs[3430];assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_FAILSAFE_PERSISTENT');
p=proof();assert.strictEqual(p.pid,3430);assert.strictEqual(c.lifecycle(p).wait[0],'HOME_BREW_STARTUP_IN_PROGRESS');
delete files[F];assert.strictEqual(c.lifecycle(p).wait.length,1);delete files[L];delete procs[3430];assert.strictEqual(c.lifecycle(p).wait.length+c.lifecycle(p).hard.length,0);
files[F]=fixture.failsafe;assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_FAILSAFE_CHANGED');
p=proof();files[L].ino++;assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_STARTUP_LOCK_CHANGED');
p=proof();delete files[L];assert.strictEqual(c.lifecycle(p).wait.length,1);files[L]=fixture.startupLock;assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_STARTUP_LOCK_CHANGED');
p=proof();files[M].ino++;assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_BOOT_PROOF_INVALID');
p=proof();procs[3430].start='9999';assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_STARTUP_PID_CHANGED');
p=proof();procs[3029].start='9999';assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_STARTUP_PROVENANCE_CHANGED');
p=proof();boot='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_BOOT_PROOF_INVALID');
p=proof();delete procs[3430];assert.strictEqual(c.lifecycle(p).hard[0],'HOME_BREW_FAILSAFE_PERSISTENT');
reset();procs[3500].ppid=3430;assert.strictEqual(c.capture(3500),null); // crash branch has no hook
reset();procs[3029].exe='/bin/sh';assert.strictEqual(c.capture(3500),null);
reset();procs[3029].cmdline=['fake'];assert.strictEqual(c.capture(3500),null);
reset();procs[1153].ppid=2;assert.strictEqual(c.capture(3500),null);
reset();procs[3429].cmdline[2]='/tmp/startup.sh';assert.strictEqual(c.capture(3500),null);
reset();procs[3430].fd200.error='EACCES';assert.strictEqual(c.capture(3500),null);
reset();procs[3497].fd200.error='EACCES';assert.strictEqual(c.capture(3500),null);
reset();files[L].uid=1000;assert.strictEqual(c.capture(3500),null);
reset();files[F].mode=41471;assert.strictEqual(c.capture(3500),null);
p=proof();var ticks=0,done=false;policy.readiness(function(cb){cb(c.lifecycle(p));},function(){return ticks;},function(fn){ticks++;fn();},function(e){assert.strictEqual(e.message,'adaptive readiness timeout');done=true;},function(){},90);assert.ok(done);assert.strictEqual(ticks,90);
p=proof();var sequence=0,completed=false,logs=[];
policy.readiness(function(cb){sequence++;if(sequence===2){delete files[F];delete files[L];delete procs[3430];}cb(c.lifecycle(p));},function(){return sequence;},function(fn){fn();},function(e){assert.ifError(e);completed=true;},function(l){logs.push(l);},90);
assert.ok(completed);assert.strictEqual(sequence,3);assert.ok(logs.indexOf('readiness sample 1/2')>=0);assert.ok(logs.indexOf('readiness sample 2/2')>=0);
console.log('LG webOS exact BusyBox 1.22.1 topology fixture: service proof, FD200 absent vs unreadable, marker/lock identity, PID reuse, crash branch, timeout passed');
