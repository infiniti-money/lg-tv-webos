#!/usr/bin/env node
/* Independent Homebrew boot supervisor. One activation per boot; fail closed. */
'use strict';
var fs=require('fs'),cp=require('child_process'),c=require('./configd-home.js'),policy=require('./permanent-policy.js');
var D='/home/root/lg-tv-vibehack',J=D+'/configd-home-transaction',P=D+'/configd-permanent-enabled',L='/tmp/infiniti-configd-supervisor.lock';
var helper=D+'/configd-home.js',child=null,timer=null,killTimer=null,stopping=false,locked=false,recovering=false;
function exists(p){return fs.existsSync(p);}
function log(s){console.log(new Date().toISOString()+' Supervisor: '+s);}
function disarm(){try{fs.unlinkSync(P);}catch(e){if(e.code!=='ENOENT')throw e;}var fd=fs.openSync(D,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
function finish(code){clearInterval(timer);clearTimeout(killTimer);if(locked){try{fs.rmdirSync(L);}catch(e){log(e.message);code=1;}locked=false;}process.exitCode=code;}
function readReady(cb){var deadline=process.uptime()+90;function attempt(){c.read(function(e,v){if(!e)return cb(null,v);if(process.uptime()>=deadline)return cb(e);setTimeout(attempt,1000);});}attempt();}
function recoverThenExit(){
  if(recovering)return;recovering=true;
  clearInterval(timer);clearTimeout(killTimer);
  try{disarm();}catch(e){log('disarm failed: '+e);return finish(1);}
  // Let a previously submitted Luna request settle before the recovery write.
  setTimeout(function(){
    if(!exists(J))return readReady(function(e,v){log(!e&&v===false?'baseline false; disarmed':'baseline unknown/true; manual recovery required');finish(!e&&v===false?0:1);});
    readReady(function(e){
      if(e){log('Configd unavailable; journal retained');return finish(1);}
      var p=cp.spawn('/usr/bin/node',[helper,'recover'],{stdio:'inherit'});
      p.on('error',function(x){log(x.message);finish(1);});
      p.on('exit',function(code){c.read(function(err,v){var ok=code===0&&!err&&v===false&&!exists(J);log(ok?'rollback verified; disarmed':'recovery incomplete; journal retained if present');finish(ok?0:1);});});
    });
  },4000);
}
function stop(reason){
  if(stopping)return;stopping=true;log('stop: '+reason);
  try{disarm();}catch(e){log(e.message);}
  if(!child)return;
  try{child.kill('SIGTERM');}catch(e){log(e.message);}
  killTimer=setTimeout(function(){if(child){log('guardian unresponsive; kill owned child only');try{child.kill('SIGKILL');}catch(e){log(e.message);}}},15000);
}
// Capture only from Homebrew normal run-parts, before hook returns.
var MARK='/tmp/webosbrew_startup',HBLOCK=MARK+'.lock',FAIL='/var/luna/preferences/webosbrew_failsafe';
var INIT='/var/lib/webosbrew/init.d',HOOK=INIT+'/infiniti-configd-supervisor';
var startupPaths=['/var/lib/webosbrew/startup.sh','/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service/startup.sh','/media/cryptofs/apps/usr/palm/services/org.webosbrew.hbchannel.service/startup.sh'];
var proof=null, T='/tmp/infiniti-configd-boot-proof.json';
function proc(pid){
  try{var raw=fs.readFileSync('/proc/'+pid+'/stat','utf8'),a=raw.slice(raw.lastIndexOf(')')+2).trim().split(/\s+/);
    if(a[0]==='Z'||a[0]==='X'||!/^\d+$/.test(a[19]||''))return null;
    return {pid:pid,parent:Number(a[1]),start:a[19],args:fs.readFileSync('/proc/'+pid+'/cmdline','utf8').split('\0').filter(Boolean)};
  }catch(e){return null;}
}
function hasFd(pid){try{fs.lstatSync('/proc/'+pid+'/fd/200');return true;}catch(e){return e.code!=='ENOENT';}}
function ownsLock(pid){try{var a=fs.statSync(HBLOCK),b=fs.statSync('/proc/'+pid+'/fd/200');return a.dev===b.dev&&a.ino===b.ino;}catch(e){return false;}}
function startupArg(p){return p.args.some(function(a){return startupPaths.indexOf(a)>=0;});}
function runPartsArg(p){return p.args.some(function(a){return /(^|\/)run-parts$/.test(a);})&&p.args.indexOf(INIT)>=0;}
function capture(self){
  var boot=c.bootId(),me=proc(self),chain=[],p=me,i;
  if(!c.validBoot(boot)||!me||!exists(MARK)||!exists(FAIL)||!exists(HBLOCK)||hasFd(self))return null;
  for(i=0;i<8&&p&&p.parent>1;i++){p=proc(p.parent);if(p)chain.push(p);}
  var hook=-1,run=-1;
  for(i=0;i<chain.length;i++){
    p=chain[i];
    if(hook<0&&p.args.indexOf(HOOK)>=0&&!hasFd(p.pid)){hook=i;continue;}
    if(hook>=0&&run<0&&runPartsArg(p)&&!hasFd(p.pid)){run=i;continue;}
    if(run>=0&&startupArg(p)&&ownsLock(p.pid))return {boot:boot,pid:p.pid,start:p.start};
  }
  return null;
}
function validProof(p){return !!(p&&c.validBoot(p.boot)&&p.boot===c.bootId()&&typeof p.pid==='number'&&p.pid>1&&p.pid%1===0&&typeof p.start==='string'&&/^\d+$/.test(p.start));}
function initialProof(p){var owner=p&&proc(p.pid);return validProof(p)&&owner&&owner.start===p.start&&startupArg(owner)&&ownsLock(p.pid)&&exists(MARK)&&exists(FAIL)&&!hasFd(process.pid);}
function lifecycle(p){
  var r={hard:[],wait:[]};
  if(!validProof(p)||!exists(MARK)){r.hard.push('HOME_BREW_BOOT_PROOF_INVALID');return r;}
  var owner=proc(p.pid);
  if(owner){
    if(owner.start!==p.start||!startupArg(owner)){r.hard.push('HOME_BREW_STARTUP_PID_CHANGED');return r;}
    if(exists(HBLOCK)&&!ownsLock(p.pid)){r.hard.push('HOME_BREW_STARTUP_LOCK_CHANGED');return r;}
    r.wait.push('HOME_BREW_STARTUP_IN_PROGRESS');return r;
  }
  // A missing/unreadable cmdline is not evidence of exit. Wait for /proc to disappear.
  if(exists('/proc/'+p.pid)){r.wait.push('HOME_BREW_STARTUP_EXIT_UNVERIFIED');return r;}
  if(exists(FAIL)){r.hard.push('HOME_BREW_FAILSAFE_PERSISTENT');return r;}
  if(exists(HBLOCK)){r.hard.push('HOME_BREW_STARTUP_LOCK_REMAINS');return r;}
  return r;
}
function captureAndLaunch(){
  if(process.getuid()!==0)return finish(1);
  if(!exists(P)&&!exists(J))return finish(0);
  var p=capture(process.pid),fd,worker;
  if(!p){log('normal Homebrew hook ancestry unverified; no activation');try{disarm();}catch(e){log(e.message);}return finish(1);}
  var proofFd,owned=false;
  function discard(){if(owned){try{fs.unlinkSync(T);}catch(e){}owned=false;}}
  try{
    proofFd=fs.openSync(T,'wx',384);owned=true;
    try{fs.writeSync(proofFd,JSON.stringify(p));}finally{fs.closeSync(proofFd);}
    fd=fs.openSync('/tmp/infiniti-configd-supervisor.log','a',384);
    worker=cp.spawn('/usr/bin/node',[__filename,'boot',JSON.stringify(p)],{detached:true,stdio:['ignore',fd,fd]});
    worker.on('error',function(e){discard();log('supervisor spawn failed: '+e);try{disarm();}catch(x){log(x.message);}process.exitCode=1;});
    worker.unref();
  }catch(e){discard();log('capture launch failed: '+e);try{disarm();}catch(x){log(x.message);}return finish(1);}
  finally{if(typeof fd==='number')fs.closeSync(fd);}
}
function probeReadiness(cb){
  var life=lifecycle(proof),p=c.preflight(true);
  // Only proven normal startup permits read-only waiting; Guardian stays strict.
  if(life.wait.length&&!life.hard.length)p.hard=p.hard.filter(function(k){return k!=='HOME_BREW_FAILSAFE';});
  p.hard=p.hard.concat(life.hard);p.wait=p.wait.concat(life.wait);
  if(stopping)p.hard.push('SUPERVISOR_STOPPING');
  if(!c.identity(process.pid))p.hard.push('SUPERVISOR_IDENTITY_MISSING');
  if(p.hard.length||p.wait.length)return cb(p);
  c.read(function(e,v){
    var r=c.preflight(true);if(stopping)r.hard.push('SUPERVISOR_STOPPING');
    if(e)r.wait.push('CONFIGD_READ_NOT_READY');else if(v!==false)r.hard.push('BASELINE_NOT_FALSE');
    if(r.hard.length||r.wait.length)return cb(r);
    var luna=require('./legacy-luna.js').luna;
    luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(e2,power){
      if(e2||!power||power.state!=='Active'){r.wait.push('POWER_NOT_ACTIVE');return cb(r);}
      luna('luna://com.webos.applicationManager/getForegroundAppInfo',{},function(e3,fg){
        var latest=c.preflight(true),life=lifecycle(proof);latest.hard=latest.hard.concat(life.hard);latest.wait=latest.wait.concat(life.wait);if(stopping)latest.hard.push('SUPERVISOR_STOPPING');
        if(e3||!fg||typeof fg.appId!=='string'||!fg.appId.trim()||fg.appId.toUpperCase()==='UNKNOWN')latest.wait.push('FOREGROUND_NOT_READY');
        cb(latest);
      },null,2000);
    },null,2000);
  });
}
function activate(){
  if(stopping||!exists(P))return finish(0);
  var life=lifecycle(proof),pre=c.preflight(true);
  if(life.hard.length||life.wait.length||pre.hard.length||pre.wait.length){log('activation recheck blocked: '+life.hard.concat(life.wait,pre.hard,pre.wait).join(','));try{disarm();}catch(e){log(e.message);}return finish(1);}
  var started=process.uptime(),fd,start=c.identity(process.pid),boot=c.bootId();
  if(!start||!c.validBoot(boot)){log('Supervisor identity unavailable; disarm');return recoverThenExit();}
  log('launch guardian; pid='+process.pid+' start='+start+' boot='+boot);
  try{
    fd=fs.openSync(D+'/configd-home-trial-'+process.pid+'.log','w',384);
    child=cp.spawn('/usr/bin/node',[helper,'guardian',String(process.pid),start,'permanent',boot],{stdio:['ignore',fd,fd]});
  }catch(e){log(e.message);return recoverThenExit();}finally{if(typeof fd==='number')fs.closeSync(fd);}
  var pid=child.pid,pulsePath='/tmp/infiniti-configd-pulse-'+pid;
  function exited(){try{fs.unlinkSync(pulsePath);}catch(e){}child=null;recoverThenExit();}
  child.on('error',function(e){log(e.message);exited();});
  child.on('exit',function(code,signal){log('guardian exited '+code+' '+signal);exited();});
  timer=setInterval(function(){
    var pulse=false,age=0;try{age=Date.now()-fs.statSync(pulsePath).mtime.getTime();pulse=true;}catch(e){}
    if(policy.watchdog(age,(process.uptime()-started)*1000,pulse,false,exists(P))==='stop')stop('guardian heartbeat or enable flag lost');
  },1000);
}
function main(){
  if(process.getuid()!==0)return finish(1);
  try{fs.mkdirSync(L,448);locked=true;}catch(e){log('supervisor lock exists; no duplicate activation');return finish(1);}
  process.on('SIGTERM',function(){stop('SIGTERM');});process.on('SIGINT',function(){stop('SIGINT');});
  var present=exists(J),j=null,valid=false;
  if(present){try{j=JSON.parse(fs.readFileSync(J+'/journal.json','utf8'));valid=c.valid(j);}catch(e){}}
  var plan=policy.bootPlan(present,valid,j&&c.sameBoot(j),j&&c.live(j.pid,j.start),exists(P));
  if(present&&!c.bootId()){log('boot identity unavailable; no automatic recovery');try{disarm();}catch(e){log(e.message);}return finish(1);}
  log('boot plan: '+plan);
  if(plan==='busy')return finish(1);
  if(plan==='blocked'){try{disarm();}catch(e){log(e.message);}return finish(1);}
  if(plan==='idle')return finish(0);
  try{
    // One-time handoff from capture; a bare manual invocation cannot start a lease.
    if(process.argv[2]==='boot'&&fs.readFileSync(T,'utf8')===process.argv[3]){proof=JSON.parse(process.argv[3]);fs.unlinkSync(T);}
  }catch(e){proof=null;}
  if(!initialProof(proof)){log('normal Homebrew boot proof rejected; no activation/recovery write');try{disarm();}catch(e){log(e.message);}return finish(1);}
  log('normal Homebrew startup verified; pid='+proof.pid+' start='+proof.start+' boot='+proof.boot);
  log('adaptive readiness started (90s limit)');
  var recoveringBoot=plan==='recover-disarm';
  var settled=false,timeout=setTimeout(function(){settle(new Error('adaptive readiness hard deadline (90s)'));},90000);
  function settle(e){
    if(settled)return;settled=true;clearTimeout(timeout);
    if(e||stopping||(!recoveringBoot&&!exists(P))){stopping=true;log('no activation: '+(e?e.message:'canceled'));try{disarm();}catch(x){log(x.message);}return finish(1);}
    if(recoveringBoot){var life=lifecycle(proof);if(life.hard.length||life.wait.length){log('recovery lifecycle changed; journal retained');try{disarm();}catch(e){log(e.message);}return finish(1);}return recoverThenExit();}
    activate();
  }
  policy.readiness(function(cb){if(settled)return;if(recoveringBoot){var r=lifecycle(proof);if(stopping)r.hard.push('SUPERVISOR_STOPPING');return cb(r);}probeReadiness(function(p){if(!settled)cb(p);});},process.uptime,setTimeout,settle,log,90);
}
if(require.main===module){if(process.argv[2]==='capture-hook')captureAndLaunch();else main();}
module.exports={capture:capture,initialProof:initialProof,lifecycle:lifecycle};
