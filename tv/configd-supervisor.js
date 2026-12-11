#!/usr/bin/env node
/* Independent Homebrew boot supervisor. Bounded sequential generations; fail closed. */
'use strict';
var fs=require('fs'),cp=require('child_process'),c=require('./configd-home.js'),policy=require('./permanent-policy.js'),audit=require('./boot-audit.js');
var D='/home/root/lg-tv-vibehack',J=D+'/configd-home-transaction',P=D+'/configd-permanent-enabled',L='/tmp/infiniti-configd-supervisor.lock';
var helper=D+'/configd-home.js',child=null,timer=null,killTimer=null,stopping=false,locked=false,recovering=false;
var F=D+'/legacy-v8-smart-persistent',S=D+'/configd-persistent-session',generation=0,history=[],persistentMode=false,markerOwned=false,handoffTimer=null;
function exists(p){return fs.existsSync(p);}
function log(s){console.log(new Date().toISOString()+' Supervisor: '+s);if(/^waiting: [A-Z0-9_,]+$/.test(s))audit.record('READINESS',{reason:s.slice(9).replace(/,/g,'_')});}
function snapshot(){return {armed:exists(P),journal:exists(J),failsafe:exists('/var/luna/preferences/webosbrew_failsafe'),startupLock:exists('/tmp/webosbrew_startup.lock')};}
function disarm(reason){audit.record('DISARM_REQUEST',{reason:reason||'UNSPECIFIED',armed:exists(P)});try{fs.unlinkSync(P);}catch(e){if(e.code!=='ENOENT')throw e;}var fd=fs.openSync(D,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}audit.record('DISARMED',{reason:reason||'UNSPECIFIED',armed:exists(P),success:true});}
function finish(code){clearInterval(timer);clearTimeout(killTimer);clearTimeout(handoffTimer);if(markerOwned&&!exists(P)&&!exists(J)){try{fs.unlinkSync(S);var fd=fs.openSync(D,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}markerOwned=false;}catch(e){log('persistent marker retained: '+e.message);code=1;}}if(locked){try{fs.rmdirSync(L);}catch(e){log(e.message);code=1;}locked=false;}process.exitCode=code;}
function readReady(cb){var deadline=process.uptime()+90;function attempt(){c.read(function(e,v){if(!e)return cb(null,v);if(process.uptime()>=deadline)return cb(e);setTimeout(attempt,1000);});}attempt();}
function persistentGuard(){
  if(!persistentMode||!markerOwned||!locked||!exists(L)||stopping||recovering||child||!exists(P)||!exists(F)||!exists(S)||!exists(D+'/legacy-v8-smart-return')||exists(D+'/legacy-v8-wake')||exists(D+'/legacy-v8-permanent-wake')||exists(J)||exists(D+'/legacy-v8-session')||exists('/tmp/infiniti-legacy-v8-lock'))return false;
  var life=lifecycle(proof),pre=c.preflight(true);
  return !life.hard.length&&!life.wait.length&&!pre.hard.length&&!pre.wait.length&&require('./smart-launch-guard.js').clear();
}
function persistentFail(reason){if(recovering)return;stopping=true;clearTimeout(handoffTimer);log('Persistent Return stopped: '+reason);audit.record('PERSISTENT_STOP',{reason:reason});recoverThenExit();}
function startPersistent(target){
  if(!persistentGuard())return persistentFail('HANDOFF_GUARD');
  var p=require('./persistent-return.js'),now=process.uptime();
  if(!p.budget(history,now))return persistentFail('RATE_LIMIT');
  history.push(now);clearTimeout(handoffTimer);handoffTimer=setTimeout(function(){persistentFail('HANDOFF_DEADLINE');},150000);audit.record('PERSISTENT_SUSPEND',{generation:generation});log('Persistent Return suspended generation '+generation);
  setTimeout(function(){if(!persistentGuard())return persistentFail('SETTLE_GUARD');c.read(function(e,v){if(e||v!==false||!persistentGuard())return persistentFail('BASELINE_OR_GUARD');smartReturn(target,true);});},4000);
}
function resumePersistent(){
  if(!persistentGuard())return persistentFail('RESUME_GUARD');
  var p=require('./persistent-return.js'),luna=require('./legacy-luna.js').luna;
  function sample(cb){c.read(function(e,v){if(e||v!==false||!persistentGuard())return cb(e||Error('baseline changed'));require('./network-safe-probe.js').sample(function(ne,n){if(ne||!n||!n.powered||!n.connected||!persistentGuard())return cb(ne||Error('network changed'));luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(pe,power){if(pe||!power||power.state!=='Active'||!persistentGuard())return cb(pe||Error('power changed'));luna('luna://com.webos.applicationManager/getForegroundAppInfo',{},function(fe,fg){cb(fe,!!(fg&&fg.appId==='com.infinitimoney.tvhome'&&persistentGuard()));},null,1000);},null,1200);});});}
  p.stable(sample,persistentGuard,process.uptime,setTimeout,function(e){if(e||!persistentGuard())return persistentFail('RESUME_READINESS');generation++;audit.record('PERSISTENT_RESUME',{generation:generation});log('Persistent Return new Guardian generation '+generation);activate();});
}
function recoverThenExit(handoff){
  if(recovering)return;recovering=true;
  clearInterval(timer);clearTimeout(killTimer);clearTimeout(handoffTimer);
  try{disarm('RECOVERY');try{fs.unlinkSync(D+'/legacy-v8-permanent-wake');}catch(w){if(w.code!=='ENOENT')throw w;}}catch(e){log('disarm failed: '+e);return finish(1);}
  // Let a previously submitted Luna request settle before the recovery write.
  setTimeout(function(){
    if(!exists(J))return readReady(function(e,v){log(!e&&v===false?'baseline false; disarmed':'baseline unknown/true; manual recovery required');if(!e&&v===false&&handoff&&!stopping)return smartReturn(handoff);finish(!e&&v===false?0:1);});
    readReady(function(e){
      if(e){log('Configd unavailable; journal retained');return finish(1);}
      var p=cp.spawn('/usr/bin/node',[helper,'recover'],{stdio:'inherit'});
      p.on('error',function(x){log(x.message);finish(1);});
      p.on('exit',function(code){c.read(function(err,v){var ok=code===0&&!err&&v===false&&!exists(J);log(ok?'rollback verified; disarmed':'recovery incomplete; journal retained if present');finish(ok?0:1);});});
    });
  },4000);
}
function smartReturn(target,persistent){
  var guardModule=require('./smart-launch-guard.js'),flag=D+'/legacy-v8-smart-return',luna=require('./legacy-luna.js'),start=process.uptime();
  function guard(){var life=lifecycle(proof);return !stopping&&locked&&process.uptime()-start<120&&exists(flag)&&(persistent?persistentGuard():!exists(P))&&!exists(J)&&!exists(D+'/legacy-v8-session')&&!exists('/tmp/infiniti-legacy-v8-lock')&&guardModule.clear()&&!life.hard.length&&!life.wait.length;}
  function sample(cb){require('./network-safe-probe.js').sample(function(e,n){if(e||!n||!n.powered||!n.connected||!guard())return cb(Error('network/guard unavailable'));luna.luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(pe,p){if(pe||!p||p.state!=='Active'||!guard())return cb(Error('power/guard unavailable'));luna.luna('luna://com.webos.applicationManager/getForegroundAppInfo',{},function(fe,f){if(fe||!f||typeof f.appId!=='string')return cb(Error('foreground unavailable'));cb(null,f.appId);},null,1000);},null,1200);});}
  log('Smart Return: bounded post-rollback observation '+target);
  require('./smart-return.js').run({target:target,verifiedHandoff:target,now:process.uptime,guard:guard,sample:sample,schedule:setTimeout,launch:function(cb){luna.smartRender(guard,false,cb);}},function(e,result){log(e?'Smart Return canceled: '+e.message:'Smart Return observation finished: '+result);if(persistent){if(e||result!=='rendered')return persistentFail('NO_RENDER_PROOF');return resumePersistent();}finish(0);});
}
function stop(reason){
  if(stopping)return;stopping=true;log('stop: '+reason);
  try{disarm(audit.reason(reason));}catch(e){log(e.message);}
  if(!child){if(persistentMode&&!recovering)return persistentFail('STOP_REQUEST');return;}
  try{child.kill('SIGTERM');}catch(e){log(e.message);}
  killTimer=setTimeout(function(){if(child){log('guardian unresponsive; kill owned child only');try{child.kill('SIGKILL');}catch(e){log(e.message);}}},15000);
}
// Capture only from Homebrew normal run-parts, before hook returns.
var MARK='/tmp/webosbrew_startup',HBLOCK=MARK+'.lock',FAIL='/var/luna/preferences/webosbrew_failsafe';
var INIT='/var/lib/webosbrew/init.d',HOOK=INIT+'/infiniti-configd-supervisor';
var startupPaths=['/var/lib/webosbrew/startup.sh','/media/developer/apps/usr/palm/services/org.webosbrew.hbchannel.service/startup.sh','/media/cryptofs/apps/usr/palm/services/org.webosbrew.hbchannel.service/startup.sh'];
var proof=null, T='/tmp/infiniti-configd-boot-proof.json';
var captureError='';
function proc(pid){
  try{var raw=fs.readFileSync('/proc/'+pid+'/stat','utf8'),a=raw.slice(raw.lastIndexOf(')')+2).trim().split(/\s+/);
    if(a[0]==='Z'||a[0]==='X'||!/^\d+$/.test(a[19]||''))return null;
    return {pid:pid,parent:Number(a[1]),start:a[19],exe:fs.readlinkSync('/proc/'+pid+'/exe'),args:fs.readFileSync('/proc/'+pid+'/cmdline','utf8').split('\0').filter(Boolean)};
  }catch(e){return null;}
}
function fdState(pid){try{fs.lstatSync('/proc/'+pid+'/fd/200');return 'present';}catch(e){return e.code==='ENOENT'?'absent':'unknown';}}
function hasFd(pid){return fdState(pid)!=='absent';}
function ownsLock(pid){try{var a=fs.statSync(HBLOCK),b=fs.statSync('/proc/'+pid+'/fd/200');return a.dev===b.dev&&a.ino===b.ino;}catch(e){return false;}}
function marker(path){try{var a=fs.lstatSync(path);if(!a.isFile()||a.uid!==process.getuid())return null;return {dev:a.dev,ino:a.ino,mtime:a.mtime.getTime()};}catch(e){return null;}}
function sameMarker(a,b){return !!(a&&b&&a.dev===b.dev&&a.ino===b.ino&&a.mtime===b.mtime);}
function absent(path){try{fs.lstatSync(path);return false;}catch(e){return e.code==='ENOENT';}}
function startupArg(p){return p.args.some(function(a){return startupPaths.indexOf(a)>=0;});}
function runPartsArg(p){return p.args.some(function(a){return /(^|\/)run-parts$/.test(a);})&&p.args.indexOf(INIT)>=0;}
function equalArgs(p,a){return !!p&&p.args.length===a.length&&p.args.every(function(v,i){return v===a[i];});}
function sameProc(a,b){return !!(a&&b&&a.pid===b.pid&&a.parent===b.parent&&a.start===b.start&&a.exe===b.exe&&equalArgs(a,b.args));}
function busy(p){return !!p&&p.exe==='/bin/busybox.nosuid';}
function ordered(a,b){return !!(a&&b&&a.parent===b.pid&&Number(a.start)>=Number(b.start));}
function serviceChain(owner,wrapper,service,hub){
  return busy(owner)&&busy(wrapper)&&
    owner.args.length===2&&owner.args[0]==='/bin/bash'&&startupPaths.indexOf(owner.args[1])>=0&&
    equalArgs(wrapper,['/bin/sh','-c',owner.args[1]])&&
    !!service&&service.exe==='/usr/bin/node'&&equalArgs(service,['org.webosbrew.hbchannel.service'])&&
    !!hub&&hub.exe==='/usr/sbin/ls-hubd'&&equalArgs(hub,['/usr/sbin/ls-hubd','--conf','/etc/luna-service2/ls-hubd.conf'])&&hub.parent===1&&
    ordered(owner,wrapper)&&ordered(wrapper,service)&&ordered(service,hub);
}
function reject(reason){captureError=reason;return null;}
function capture(self){
  captureError='';
  var boot=c.bootId(),me=proc(self),m=marker(MARK),l=marker(HBLOCK),f=marker(FAIL);
  if(!c.validBoot(boot)||!me)return reject('BOOT_OR_CAPTURE_IDENTITY');
  if(!m||!l||!f)return reject('STARTUP_MARKERS_UNVERIFIED');
  if(hasFd(self))return reject('CAPTURE_FD200_NOT_CLOSED');
  var hook=proc(me.parent),run=hook&&proc(hook.parent),owner=run&&proc(run.parent);
  if(!ordered(me,hook)||!hook||hook.args.indexOf(HOOK)<0||hasFd(hook.pid))return reject('HOOK_ANCESTRY_OR_FD200');
  if(!ordered(hook,run)||!runPartsArg(run)||hasFd(run.pid))return reject('RUN_PARTS_ANCESTRY_OR_FD200');
  if(!ordered(run,owner)||!startupArg(owner))return reject('STARTUP_ANCESTRY');
  var p={boot:boot,pid:owner.pid,start:owner.start,owner:owner,marker:m,lock:l,failsafe:f,method:'FD200'};
  if(ownsLock(owner.pid))return p;
  // LG BusyBox 1.22.1 closes FD200 on the startup shell itself. Only
  // the exact observed service ancestry is eligible for this alternative.
  if(fdState(owner.pid)!=='absent')return reject('STARTUP_FD200_MISMATCH_OR_UNREADABLE');
  var wrapper=proc(owner.parent),service=wrapper&&proc(wrapper.parent),hub=service&&proc(service.parent);
  if(!busy(hook)||!busy(run)||!equalArgs(hook,['/bin/sh',HOOK])||!equalArgs(run,['run-parts',INIT])||
    !serviceChain(owner,wrapper,service,hub))return reject('HOMEBREW_SERVICE_CHAIN_UNVERIFIED');
  if(hasFd(wrapper.pid)||hasFd(service.pid)||hasFd(hub.pid))return reject('SERVICE_CHAIN_FD200_UNEXPECTED');
  p.method='HOMEBREW_SERVICE';p.wrapper=wrapper;p.service=service;p.hub=hub;return p;
}
function validProof(p){return !!(p&&c.validBoot(p.boot)&&p.boot===c.bootId()&&typeof p.pid==='number'&&p.pid>1&&p.pid%1===0&&typeof p.start==='string'&&/^\d+$/.test(p.start)&&p.owner&&p.owner.pid===p.pid&&p.owner.start===p.start&&p.marker&&p.lock&&p.failsafe&&(p.method==='FD200'||p.method==='HOMEBREW_SERVICE'));}
// BusyBox can restore the startup shell's FD200 after run-parts returns.
// Only the captured startup owner may do so, and only to the original lock inode.
// Never allow descriptor inheritance by capture, worker or service ancestors.
function serviceOwnerFdMatches(p){
  var state=fdState(p.pid);
  if(state==='absent')return true;
  if(state!=='present')return false;
  try{
    var fd=fs.statSync('/proc/'+p.pid+'/fd/200');
    return fd.isFile()&&fd.dev===p.lock.dev&&fd.ino===p.lock.ino&&fd.uid===process.getuid()&&
      (absent(HBLOCK)||sameMarker(p.lock,marker(HBLOCK)));
  }catch(e){return false;}
}
function ownerMatches(p,owner){
  if(!sameProc(p.owner,owner))return false;
  if(p.method==='FD200')return !exists(HBLOCK)||ownsLock(p.pid);
  var w=p.wrapper&&proc(p.wrapper.pid),s=p.service&&proc(p.service.pid),h=p.hub&&proc(p.hub.pid);
  return sameProc(p.wrapper,w)&&sameProc(p.service,s)&&sameProc(p.hub,h)&&serviceChain(owner,w,s,h)&&
    serviceOwnerFdMatches(p)&&!hasFd(w.pid)&&!hasFd(s.pid)&&!hasFd(h.pid);
}
function initialProof(p){
  return validProof(p)&&sameMarker(p.marker,marker(MARK))&&sameMarker(p.lock,marker(HBLOCK))&&sameMarker(p.failsafe,marker(FAIL))&&
    ownerMatches(p,proc(p.pid))&&!hasFd(process.pid);
}
function lifecycle(p){
  var r={hard:[],wait:[]};
  if(hasFd(process.pid)||!validProof(p)||!sameMarker(p.marker,marker(MARK))){r.hard.push('HOME_BREW_BOOT_PROOF_INVALID');return r;}
  if(!absent(HBLOCK)&&(!sameMarker(p.lock,marker(HBLOCK))||p.lockClearSeen)){r.hard.push('HOME_BREW_STARTUP_LOCK_CHANGED');return r;}
  if(absent(HBLOCK))p.lockClearSeen=true;
  if(!absent(FAIL)&&(!sameMarker(p.failsafe,marker(FAIL))||p.clearSeen)){r.hard.push('HOME_BREW_FAILSAFE_CHANGED');return r;}
  if(absent(FAIL))p.clearSeen=true;
  var owner=proc(p.pid);
  if(owner){
    if(!sameProc(p.owner,owner)){r.hard.push('HOME_BREW_STARTUP_PID_CHANGED');return r;}
    if(!ownerMatches(p,owner)){r.hard.push('HOME_BREW_STARTUP_PROVENANCE_CHANGED');return r;}
    r.wait.push('HOME_BREW_STARTUP_IN_PROGRESS');return r;
  }
  if(!absent('/proc/'+p.pid)){r.wait.push('HOME_BREW_STARTUP_EXIT_UNVERIFIED');return r;}
  if(!absent(FAIL)){r.hard.push('HOME_BREW_FAILSAFE_PERSISTENT');return r;}
  if(!absent(HBLOCK)){r.hard.push('HOME_BREW_STARTUP_LOCK_REMAINS');return r;}
  return r;
}
function captureAndLaunch(){
  if(process.getuid()!==0)return finish(1);
  audit.record('HOOK_ENTER',snapshot());
  if(!exists(P)&&!exists(J)){audit.record('HOOK_IDLE',snapshot());return finish(0);}
  var p=capture(process.pid),fd,worker;
  if(!p){audit.record('CAPTURE_REJECTED',{reason:captureError});log('normal Homebrew hook ancestry unverified: '+captureError+'; no activation');try{disarm(captureError);}catch(e){log(e.message);}return finish(1);}
  audit.record('CAPTURE_VERIFIED',{method:p.method,parent:p.pid});
  var proofFd,owned=false;
  function discard(){if(owned){try{fs.unlinkSync(T);}catch(e){}owned=false;}}
  try{
    proofFd=fs.openSync(T,'wx',384);owned=true;
    try{fs.writeSync(proofFd,JSON.stringify(p));}finally{fs.closeSync(proofFd);}
    fd=fs.openSync('/tmp/infiniti-configd-supervisor.log','a',384);
    worker=cp.spawn('/usr/bin/node',[__filename,'boot',JSON.stringify(p)],{detached:true,stdio:['ignore',fd,fd]});
    worker.on('error',function(e){discard();log('supervisor spawn failed: '+e);try{disarm('SUPERVISOR_SPAWN_FAILED');}catch(x){log(x.message);}process.exitCode=1;});
    audit.record('WORKER_SPAWNED',{child:worker.pid});
    worker.unref();
  }catch(e){discard();log('capture launch failed: '+e);try{disarm('CAPTURE_LAUNCH_FAILED');}catch(x){log(x.message);}return finish(1);}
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
        if(latest.hard.length||latest.wait.length)return cb(latest);
        if(require('./network-safe-policy.js').protectedForeground(fg.appId)){latest.wait.push('SYSTEM_UI_PROTECTED');return cb(latest);}
        require('./network-safe-probe.js').sample(function(e4){
          var final=c.preflight(true), current=lifecycle(proof);
          final.hard=final.hard.concat(current.hard);final.wait=final.wait.concat(current.wait);
          if(stopping)final.hard.push('SUPERVISOR_STOPPING');
          if(e4)final.wait.push('NETWORK_STATE_UNVERIFIED');
          cb(final);
        });
      },null,2000);
    },null,2000);
  });
}
function activate(){
  if(stopping||!exists(P)){if(persistentMode)return persistentFail('ACTIVATION_CANCELED');return finish(0);}
  if(generation>0&&!persistentGuard())return persistentFail('ACTIVATION_GUARD');
  var life=lifecycle(proof),pre=c.preflight(true);
  if(life.hard.length||life.wait.length||pre.hard.length||pre.wait.length){audit.record('READINESS',{reason:life.hard.concat(life.wait,pre.hard,pre.wait).join('_')});log('activation recheck blocked: '+life.hard.concat(life.wait,pre.hard,pre.wait).join(','));try{disarm('ACTIVATION_RECHECK_BLOCKED');}catch(e){log(e.message);}return finish(1);}
  var started=process.uptime(),fd,start=c.identity(process.pid),boot=c.bootId();
  if(!start||!c.validBoot(boot)){log('Supervisor identity unavailable; disarm');return recoverThenExit();}
  clearTimeout(handoffTimer);
  log('launch guardian; pid='+process.pid+' start='+start+' boot='+boot);
  audit.record('GUARDIAN_LAUNCH',{parent:process.pid,armed:exists(P)});
  try{
    fd=fs.openSync(D+'/configd-home-trial-'+process.pid+(generation?'-g'+generation:'')+'.log','w',384);
    var args=[helper,'guardian',String(process.pid),start,'permanent',boot];if(generation)args.push(String(generation));
    child=cp.spawn('/usr/bin/node',args,{stdio:['ignore',fd,fd]});
  }catch(e){log(e.message);return recoverThenExit();}finally{if(typeof fd==='number')fs.closeSync(fd);}
  var ownedChild=child,pid=child.pid,pulsePath='/tmp/infiniti-configd-pulse-'+pid,reaped=false;
  function exited(handoff){
    if(reaped||child!==ownedChild)return;reaped=true;
    // Only the supervisor removes its owned child's pulse, after exit.
    clearInterval(timer);clearTimeout(killTimer);
    try{fs.unlinkSync(pulsePath);}catch(e){if(e.code!=='ENOENT'){log('pulse cleanup failed; no handoff');handoff=null;}}
    child=null;if(persistentMode){if(handoff)return startPersistent(handoff);return persistentFail('GUARDIAN_EXIT_WITHOUT_HANDOFF');}recoverThenExit(handoff);
  }
  child.on('error',function(e){log(e.message);exited();});
  child.on('exit',function(code,signal){audit.record('GUARDIAN_EXIT',{code:code});log('guardian exited '+code+' '+signal);var target=null;if((code===43||code===44)&&!signal&&!stopping&&exists(P)&&exists(D+'/legacy-v8-smart-return')&&!exists(J))target=require('./smart-return.js').target(code);if(code===43||code===44)log('Smart Return handoff '+(target?'accepted: '+target:'rejected'));exited(target);});
  timer=setInterval(function(){
    if(reaped||child!==ownedChild)return;
    var pulse=false,age=0;try{age=Date.now()-fs.statSync(pulsePath).mtime.getTime();pulse=true;}catch(e){}
    if(policy.watchdog(age,(process.uptime()-started)*1000,pulse,false,exists(P))==='stop')stop('guardian heartbeat or enable flag lost');
  },1000);
}
function main(){
  if(process.getuid()!==0)return finish(1);
  audit.record('SUPERVISOR_START',snapshot());
  try{fs.mkdirSync(L,448);locked=true;}catch(e){log('supervisor lock exists; no duplicate activation');return finish(1);}
  process.on('SIGTERM',function(){stop('SIGTERM');});process.on('SIGINT',function(){stop('SIGINT');});
  var present=exists(J),j=null,valid=false;
  if(present){try{j=JSON.parse(fs.readFileSync(J+'/journal.json','utf8'));valid=c.valid(j);}catch(e){}}
  var plan=policy.bootPlan(present,valid,j&&c.sameBoot(j),j&&c.live(j.pid,j.start),exists(P));
  if(present&&!c.bootId()){log('boot identity unavailable; no automatic recovery');try{disarm('BOOT_ID_UNAVAILABLE');}catch(e){log(e.message);}return finish(1);}
  log('boot plan: '+plan);
  audit.record('BOOT_PLAN',{reason:plan.toUpperCase().replace(/-/g,'_'),armed:exists(P),journal:present});
  if(plan==='busy')return finish(1);
  if(plan==='blocked'){try{disarm('BOOT_PLAN_BLOCKED');}catch(e){log(e.message);}return finish(1);}
  if(plan==='idle')return finish(0);
  if(!present&&exists(S)){try{disarm('STALE_PERSISTENT_SESSION');}catch(e){log(e.message);}return finish(1);}
  try{
    // One-time handoff from capture; a bare manual invocation cannot start a lease.
    if(process.argv[2]==='boot'&&fs.readFileSync(T,'utf8')===process.argv[3]){proof=JSON.parse(process.argv[3]);fs.unlinkSync(T);}
  }catch(e){proof=null;}
  if(!initialProof(proof)){log('normal Homebrew boot proof rejected; no activation/recovery write');try{disarm('BOOT_PROOF_REJECTED');}catch(e){log(e.message);}return finish(1);}
  log('normal Homebrew startup verified; method='+proof.method+' pid='+proof.pid+' start='+proof.start+' boot='+proof.boot);
  log('adaptive readiness started (90s limit)');
  var recoveringBoot=plan==='recover-disarm';
  var settled=false,timeout=setTimeout(function(){settle(new Error('adaptive readiness hard deadline (90s)'));},90000);
  function settle(e){
    if(settled)return;settled=true;clearTimeout(timeout);
    if(e||stopping||(!recoveringBoot&&!exists(P))){stopping=true;if(e&&/^blocked: [A-Z0-9_,]+$/.test(e.message))audit.record('READINESS',{reason:e.message.slice(9).replace(/,/g,'_')});log('no activation: '+(e?e.message:'canceled'));try{disarm(e?'READINESS_FAILED':'ACTIVATION_CANCELED');}catch(x){log(x.message);}return finish(1);}
    if(recoveringBoot){var life=lifecycle(proof);if(life.hard.length||life.wait.length){log('recovery lifecycle changed; journal retained');try{disarm('RECOVERY_LIFECYCLE_CHANGED');}catch(e){log(e.message);}return finish(1);}return recoverThenExit();}
    if(exists(F)){
      if(!exists(D+'/legacy-v8-smart-return')||exists(D+'/legacy-v8-wake')||exists(D+'/legacy-v8-permanent-wake')){try{disarm('PERSISTENT_OPTION_CONFLICT');}catch(x){log(x.message);}return finish(1);}
      try{var fd=fs.openSync(S,'wx',384);markerOwned=true;try{fs.writeSync(fd,JSON.stringify({boot:c.bootId(),pid:process.pid,start:c.identity(process.pid)}));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fd=fs.openSync(D,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}persistentMode=true;log('Persistent Return enabled; bounded sequential generations');}catch(x){log('persistent session marker failed: '+x);return persistentFail('MARKER_FAILED');}
    }
    activate();
  }
  policy.readiness(function(cb){if(settled)return;if(recoveringBoot){var r=lifecycle(proof);if(stopping)r.hard.push('SUPERVISOR_STOPPING');return cb(r);}probeReadiness(function(p){if(!settled)cb(p);});},process.uptime,setTimeout,settle,log,90);
}
if(require.main===module){if(process.argv[2]==='capture-hook')captureAndLaunch();else main();}
module.exports={capture:capture,initialProof:initialProof,lifecycle:lifecycle};
