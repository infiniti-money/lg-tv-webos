'use strict';
var assert=require('assert'),fs=require('fs'),vm=require('vm'),policy=require('../tv/permanent-policy.js');
var src=fs.readFileSync('tv/configd-supervisor.js','utf8').replace(/^#![^\n]*\n/,'\n');
var B='348b18c0-9faf-42f7-b1c1-5cd957a85c02',M='/tmp/webosbrew_startup',L=M+'.lock',F='/var/luna/preferences/webosbrew_failsafe',I='/var/lib/webosbrew/init.d',H=I+'/infiniti-configd-supervisor';
var present={},procs={},boot=B;
function reset(){
 present={};present[M]=present[L]=present[F]=true;boot=B;
 procs={10:{parent:1,start:'10',args:['/bin/bash','/var/lib/webosbrew/startup.sh'],fd:true},11:{parent:10,start:'11',args:['/bin/busybox','run-parts',I]},12:{parent:11,start:'12',args:['/bin/sh',H]},13:{parent:12,start:'13',args:['node','capture-hook']}};
}
function missing(){var e=Error('ENOENT');e.code='ENOENT';throw e;}
function snap(ino){return {dev:1,ino:ino,uid:0,isFile:function(){return true;},mtime:new Date(1000)};}
var fake={readlinkSync:function(k){var m=/^\/proc\/(\d+)\/exe$/.exec(k);if(!m||!procs[m[1]])return missing();return '/bin/bash';},existsSync:function(k){return !!present[k];},lstatSync:function(k){if(present[k])return snap(k===L?20:k===M?21:22);var m=/^\/proc\/(\d+)\/fd\/200$/.exec(k);if(!m||!procs[m[1]]||!procs[m[1]].fd)return missing();return {};},statSync:function(k){if(k===L&&present[L])return {dev:1,ino:20};this.lstatSync(k);return {dev:1,ino:20};},readFileSync:function(k){var m=/^\/proc\/(\d+)\/(stat|cmdline)$/.exec(k);if(!m||!procs[m[1]])return missing();var p=procs[m[1]];if(m[2]==='cmdline')return p.args.join('\0')+'\0';var a=['S',String(p.parent)];while(a.length<19)a.push('0');a.push(p.start);return m[1]+' (name with spaces) '+a.join(' ');}};
var mod={exports:{}};
vm.runInNewContext(src,{module:mod,require:function(n){if(n==='./boot-audit.js')return {record:function(){return true;},reason:require('../tv/boot-audit.js').reason};if(n==='fs')return fake;if(n==='child_process')return {};if(n==='./permanent-policy.js')return policy;if(n==='./configd-home.js')return {bootId:function(){return boot;},validBoot:function(b){return /^[0-9a-f-]{36}$/.test(b);}};throw Error(n);},process:{pid:13,getuid:function(){return 0;}}});
var c=mod.exports;reset();var proof=c.capture(13);assert.ok(proof);assert.strictEqual(proof.pid,10);assert.ok(c.initialProof(proof));assert.strictEqual(c.lifecycle(proof).wait[0],'HOME_BREW_STARTUP_IN_PROGRESS');
delete present[F];assert.strictEqual(c.lifecycle(proof).wait.length,1);delete present[L];delete procs[10];assert.strictEqual(c.lifecycle(proof).hard.length+c.lifecycle(proof).wait.length,0);
present[F]=true;assert.strictEqual(c.lifecycle(proof).hard[0],'HOME_BREW_FAILSAFE_CHANGED');reset();proof=c.capture(13);delete procs[10];assert.strictEqual(c.lifecycle(proof).hard[0],'HOME_BREW_FAILSAFE_PERSISTENT');delete present[F];assert.strictEqual(c.lifecycle(proof).hard[0],'HOME_BREW_STARTUP_LOCK_REMAINS');
reset();procs[13].parent=10;assert.strictEqual(c.capture(13),null);
reset();procs[11].fd=true;assert.strictEqual(c.capture(13),null);
reset();procs[13].fd=true;assert.strictEqual(c.capture(13),null);
reset();procs[10].fd=false;assert.strictEqual(c.capture(13),null);
reset();proof=c.capture(13);boot='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';assert.strictEqual(c.lifecycle(proof).hard[0],'HOME_BREW_BOOT_PROOF_INVALID');
reset();proof=c.capture(13);procs[10].start='99';assert.strictEqual(c.lifecycle(proof).hard[0],'HOME_BREW_STARTUP_PID_CHANGED');
reset();proof=c.capture(13);var ticks=0,ended=false;policy.readiness(function(cb){cb(c.lifecycle(proof));},function(){return ticks;},function(fn){ticks++;fn();},function(e){assert.strictEqual(e.message,'adaptive readiness timeout');ended=true;},function(){},90);assert.ok(ended);assert.strictEqual(ticks,90);
var hook=fs.readFileSync('tv/legacy-home.sh','utf8');assert.ok(hook.indexOf('capture-hook >>')>=0);assert.ok(src.indexOf("detached:true,stdio:['ignore',fd,fd]")>=0);
console.log('Homebrew lifecycle: normal ancestry, crash branch, FD200, PID/boot changes, persistent failsafe and 90s timeout passed');

reset();proof=c.capture(13);delete procs[10];present['/proc/10']=true;delete present[F];delete present[L];assert.strictEqual(c.lifecycle(proof).wait[0],'HOME_BREW_STARTUP_EXIT_UNVERIFIED');
