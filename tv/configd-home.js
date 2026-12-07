#!/usr/bin/env node
/* Bounded trial and opt-in supervised permanent lease. Node 0.12 / ES5. */
'use strict';
var fs=require('fs'),cp=require('child_process'),luna=require('./legacy-luna.js').luna;
var D='/home/root/lg-tv-vibehack', J=D+'/configd-home-transaction', K='com.webos.surfacemanager.disableHome';
var P=D+'/configd-permanent-enabled', policy=require('./permanent-policy.js'), audit=require('./boot-audit.js');
var LOG, ACTIVE=J+'/active', U='luna://com.webos.service.config/';
function exists(p){return fs.existsSync(p);}
function read(cb){luna(U+'getConfigs',{configNames:[K]},function(e,r){
  if(e)return cb(e);
  var v=r.configs&&r.configs[K];
  if(typeof v!=='boolean')return cb(new Error('disableHome missing or not boolean'));
  cb(null,v);
},null,3000);}
function write(v,cb){var c={};c[K]=v;luna(U+'setConfigs',{configs:c,volatile:true},function(e){if(e)return cb(e);read(function(e2,actual){cb(e2||(actual!==v?new Error('Configd readback mismatch'):null));});},null,3000);}
function procInfo(pid){try{var s=fs.readFileSync('/proc/'+pid+'/stat','utf8'),end=s.lastIndexOf(')');if(end<0)return null;var a=s.slice(end+2).trim().split(/\s+/);if(a[0]==='Z'||a[0]==='X'||!/^\d+$/.test(a[19]||''))return null;return {start:a[19],parent:Number(a[1])};}catch(e){return null;}}
function identity(pid){var info=procInfo(pid);return info?info.start:'';}
function parentProof(pid,start,boot,self){var info=procInfo(pid),mine=procInfo(self||process.pid),current=bootId();return !!(info&&mine&&info.start===start&&mine.parent===pid&&validBoot(boot)&&current===boot);}
function validBoot(s){return typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);}
function live(pid,start){return !!start&&identity(pid)===start;}
function bootId(){try{return fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();}catch(e){return '';}}
function sameBoot(j){var current=bootId();return !current||!j.boot||j.boot===current;}
function save(p,s){var fd=fs.openSync(p,'wx',384);try{fs.writeSync(fd,s);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
function syncDir(p){var fd=fs.openSync(p,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
function remove(p){try{fs.unlinkSync(p);}catch(e){if(e.code!=='ENOENT')throw e;}}
function clean(){['active','stop','heartbeat','guardian-pulse','journal.json'].forEach(function(p){remove(J+'/'+p);});fs.rmdirSync(J);syncDir(D);}
function journal(){return JSON.parse(fs.readFileSync(J+'/journal.json','utf8'));}
function valid(j){return !!(j&&j.original===false&&typeof j.pid==='number'&&j.pid>1&&j.pid%1===0&&typeof j.start==='string'&&/^[0-9]+$/.test(j.start)&&(!j.boot||/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(j.boot)));}
function restore(cb,n){n=n||0;write(false,function(e){if(e&&n<2)return setTimeout(function(){restore(cb,n+1);},1000);cb(e);});}
function report(e){console.error(String(e));process.exitCode=1;}
function preflight(permanent){
  var hard=[],wait=[];
  function present(p,reason,list){if(exists(p))list.push(reason);}
  present('/var/luna/preferences/webosbrew_failsafe','HOME_BREW_FAILSAFE',hard);
  present('/tmp/inputhook','INPUT_HOOK_RUNTIME',hard);
  present('/var/lib/webosbrew/init.d/inputhook','INPUT_HOOK_BOOT',hard);
  present('/var/lib/webosbrew/init.d/97-homekey','LEGACY_HOME_HOOK',hard);
  present(D+'/home-enabled','LEGACY_HOME_ENABLED',hard);
  present(D+'/auto-update-enabled','AUTO_UPDATE_ENABLED',hard);
  present(J,'CONFIGD_JOURNAL_EXISTS',hard);
  present(D+'/personal-backups/lock','PERSONAL_BACKUP_LOCK',hard);
  present('/tmp/infiniti-configd-recovery.lock','RECOVERY_MUTEX',hard);
  ['session','armed','trial','enabled'].forEach(function(k){present(D+'/legacy-v8-'+k,'LEGACY_'+k.toUpperCase(),hard);});
  present('/tmp/infiniti-legacy-v8-lock','OBSERVER_LOCK',hard);
  present('/tmp/infiniti-update-lock','UPDATE_LOCK',wait);
  if(!exists(D+'/legacy-v8-ribbon'))hard.push('RIBBON_NOT_SELECTED');
  if(!exists(D+'/legacy-v8-fast'))hard.push('FAST_NOT_SELECTED');
  if(permanent){
    if(!exists(P))hard.push('PERMANENT_NOT_ARMED');
    if(!validBoot(bootId()))wait.push('BOOT_ID_NOT_READY');
    if(!exists('/media/developer/apps/usr/palm/applications/com.infinitimoney.tvhome')&&!exists('/media/cryptofs/apps/usr/palm/applications/com.infinitimoney.tvhome'))wait.push('APP_PATH_NOT_READY');
    if(!exists('/var/log/messages'))wait.push('SYSTEM_LOG_NOT_READY');
  }
  return {hard:hard,wait:wait};
}
function blocked(){var p=preflight(false);return p.hard.length>0||p.wait.length>0;}
function guardianCheck(parent,start,permanent,boot){
  var p=preflight(permanent);
  if(!live(parent,start))p.hard.push('PARENT_IDENTITY_MISMATCH');
  if(permanent&&!parentProof(parent,start,boot))p.hard.push('SUPERVISOR_PARENT_OR_BOOT_MISMATCH');
  if(!identity(process.pid))p.hard.push('GUARDIAN_IDENTITY_MISSING');
  if(permanent&&(!validBoot(bootId())||bootId()!==boot))p.hard.push('BOOT_ID_CHANGED');
  return p.hard.concat(p.wait);
}
function recover(){
  if(!exists(J)){console.log('No owned Configd transaction; read status separately');return;}
  var j;try{j=journal();if(!valid(j))throw Error('invalid journal');}catch(e){return report('Inspect journal; no blind write: '+e);}
  if(sameBoot(j)&&live(j.pid,j.start)){try{if(!exists(J+'/stop'))save(J+'/stop','stop');}catch(e){return report(e);}return report('Guardian stopping; retry recovery after rollback completes');}
  // A per-boot mutex serializes recovery even when a stale persistent lock exists.
  var mutex='/tmp/infiniti-configd-recovery.lock';
  try{fs.mkdirSync(mutex,448);}catch(e){return report('Recovery mutex busy; inspect owner before retry: '+e);}
  function unlock(){try{fs.rmdirSync(mutex);}catch(e){report(e);}}
  // Serialize manual recoveries; stale same-boot lock needs manual inspection.
  try{
    // Re-read journal while holding mutex; never act on stale pre-lock evidence.
    var current=journal();if(JSON.stringify(current)!==JSON.stringify(j))throw Error('journal changed during recovery');
    if(sameBoot(current)&&live(current.pid,current.start))throw Error('guardian still alive');
    // Only discard an empty old lock when its journal proves a different boot.
    if(j.boot && bootId() && j.boot!==bootId() && exists(J+'/recover-lock'))fs.rmdirSync(J+'/recover-lock');
    fs.mkdirSync(J+'/recover-lock',448);remove(ACTIVE);
  }catch(e){unlock();return report(e);}
  restore(function(e){
    function finish(n){
      try{
        if(!e&&exists('/tmp/infiniti-legacy-v8-lock/pid')&&n<20)return setTimeout(function(){finish(n+1);},250);
        fs.rmdirSync(J+'/recover-lock');
        if(e){audit.record('ROLLBACK_RESULT',{success:false});unlock();return report('ROLLBACK FAILED; journal retained: '+e);}
        if(exists('/tmp/infiniti-legacy-v8-lock/pid')){unlock();return report('Configd restored; observer lock remains; journal retained');}
        clean();unlock();audit.record('ROLLBACK_RESULT',{success:true});console.log('ROLLBACK OK: disableHome=false');
      }catch(x){unlock();report(x);}
    }
    try{remove(D+'/legacy-v8-session');}catch(x){e=e||x;}
    finish(0);
  });
}
function foregroundSafe(cb){luna('luna://com.webos.applicationManager/getForegroundAppInfo',{},function(e,r){cb(!e&&r&&!require('./network-safe-policy.js').protectedForeground(r.appId),!e&&r?r.appId:null);},null,1000);}
function heartbeatFresh(){try{var age=Date.now()-fs.statSync(J+'/heartbeat').mtime.getTime();return age>=0&&age<4000;}catch(e){return false;}}
function guardian(parent,start,permanent,boot,generation){
  if(generation!==undefined&&generation!==0&&(!permanent||typeof generation!=='number'||generation<1||generation>8||generation%1!==0))return report('Invalid Guardian generation');
  var resumed=permanent&&typeof generation==='number'&&generation>=1&&generation<=8&&generation%1===0;
  function resumeAllowed(){if(!resumed)return true;try{var m=JSON.parse(fs.readFileSync(D+'/configd-persistent-session','utf8'));return m.boot===boot&&m.pid===parent&&m.start===start&&exists(P)&&exists(D+'/legacy-v8-smart-return')&&exists(D+'/legacy-v8-smart-persistent')&&exists(D+'/legacy-v8-ribbon')&&exists(D+'/legacy-v8-fast')&&exists('/tmp/infiniti-configd-supervisor.lock')&&!exists(D+'/legacy-v8-wake')&&!exists(D+'/legacy-v8-permanent-wake')&&!exists(J+'/stop')&&live(parent,start)&&bootId()===boot&&require('./smart-launch-guard.js').clear();}catch(e){return false;}}
  audit.record('GUARDIAN_START',{parent:parent,permanent:!!permanent,armed:exists(P)});
  LOG=D+'/configd-home-trial-'+parent+(resumed?'-g'+generation:'')+'.log';
  var watcher=null,watcherExited=false,stopping=false,busy=false,timer=null,deadline=process.uptime()+180,offset=0,tail='',ready=false,opened=false,owned=false,active=false,started=process.uptime(),nextRead=0,networkBaseline=null,networkFailures=0,returnCode=0;
  function log(s){console.log('Configd: '+s);}
  function stop(reason){if(stopping)return;stopping=true;clearInterval(timer);audit.record('GUARDIAN_STOP',{reason:audit.reason(reason),permanent:!!permanent});log('stop: '+reason);
    if(busy)return;finish();
  }
  function finish(){
    // Restore before stopping observer; keep HOME route available during rollback.
    try{remove(ACTIVE);}catch(e){report(e);}
    function done(e){
      // Pulse belongs to the supervising parent until it reaps this child.
      // Do not refresh it during rollback: the existing watchdog deadline still applies.
      if(watcher){try{watcher.kill('SIGTERM');}catch(x){}try{remove(D+'/legacy-v8-session');}catch(x){report(x);}}
      if(e){audit.record('ROLLBACK_RESULT',{success:false});report('ROLLBACK FAILED; journal retained: '+e);return;}
      function cleanupWhenStopped(n){
        if(watcher&&(!watcherExited||exists('/tmp/infiniti-legacy-v8-lock'))){
          if(n<20)return setTimeout(function(){cleanupWhenStopped(n+1);},250);
          return report('Configd restored; observer lock still present; journal retained');
        }
        try{if(owned){clean();audit.record('ROLLBACK_RESULT',{success:true});log('ROLLBACK OK (original false)');if(returnCode&&permanent&&exists(P)&&exists(D+'/legacy-v8-smart-return')&&!process.exitCode){log('Smart Return handoff code='+returnCode);process.exitCode=returnCode;}}}catch(x){report(x);}
      }
      cleanupWhenStopped(0);
    }
    if(owned)restore(done);else done(null);
  }
  function tick(){
    if(stopping)return;
    if(busy)return;
    // A timer firing while Luna is stuck is not forward progress. Let the
    // independent supervisor expire this pulse if a request never closes.
    if(permanent&&owned){try{fs.writeFileSync('/tmp/infiniti-configd-pulse-'+process.pid,'alive');}catch(x){return stop('guardian pulse failed');}}
    if(!permanent&&process.uptime()>=deadline)return stop('lease expired (180s)');
    if(permanent&&!exists(P))return stop('permanent mode disabled');
    if(!live(parent,start))return stop(permanent?'supervisor lost':'SSH parent lost');
    if(exists(J+'/stop'))return stop('manual recovery requested');
    if(exists('/var/luna/preferences/webosbrew_failsafe')||exists('/tmp/inputhook')||exists('/var/lib/webosbrew/init.d/inputhook')||exists('/var/lib/webosbrew/init.d/97-homekey')||exists(D+'/home-enabled')||exists(D+'/auto-update-enabled')||exists('/tmp/infiniti-update-lock'))return stop('Home hook/update conflict');
    // The observer log is local, freshly truncated, and bounded per read.
    if(!active)try{var fd=fs.openSync(LOG,'r'),buf=new Buffer(8192),n;try{n=fs.readSync(fd,buf,0,buf.length,offset);}finally{fs.closeSync(fd);}offset+=n;var lines=(tail+buf.slice(0,n).toString()).split('\n');tail=lines.pop().slice(-4096);lines.forEach(function(line){if(/READY: press Home 773/.test(line))ready=true;if(/input: \/dev\/input\/event[0-9]+/.test(line))opened=true;});}catch(e){return stop('log unavailable: '+e);}
    if(!active){
      if(process.uptime()-started>(permanent?125:20))return stop('observer readiness timeout');
      if(!ready||!opened||!heartbeatFresh()||!exists('/tmp/infiniti-legacy-v8-lock/pid'))return;
      busy=true;
      var activateLease=function(){
      if(stopping){busy=false;return finish();}
      if(!resumeAllowed()){busy=false;return stop('resume permission revoked');}
      write(true,function(e){busy=false;if(stopping)return finish();
        if(!resumeAllowed())return stop('resume permission revoked');
        if(e)return stop('activation failed: '+e);
        try{save(ACTIVE,'verified readback');syncDir(J);active=true;audit.record('LEASE_ACTIVE',{permanent:!!permanent,powered:networkBaseline&&networkBaseline.powered,connected:networkBaseline&&networkBaseline.connected});log(permanent?'disableHome=true; permanent lease active':'disableHome=true; lease active (max 180s)');}catch(x){stop(x);}
      });
      };
      if(!permanent){activateLease();return;}
      require('./network-safe-probe.js').sample(function(e,n){
        if(stopping){busy=false;return finish();}
        if(e){busy=false;return stop('network baseline unavailable');}
        if(resumed&&(!n||!n.powered||!n.connected||!resumeAllowed())){busy=false;return stop('resume network/permission changed');}
        networkBaseline=n;
        function verifyForeground(){foregroundSafe(function(ok,id){
          if(stopping){busy=false;return finish();}
          if(!ok||(resumed&&id!=='com.infinitimoney.tvhome')||!resumeAllowed()||!exists(P)||!live(parent,start)||exists(J+'/stop')||exists('/var/luna/preferences/webosbrew_failsafe')||!heartbeatFresh()){busy=false;return stop('activation safety changed');}
          activateLease();
        });}
        if(!resumed)return verifyForeground();
        read(function(re,v){if(stopping){busy=false;return finish();}if(re||v!==false||!resumeAllowed()){busy=false;return stop('resume baseline changed');}luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(pe,p){if(stopping){busy=false;return finish();}if(pe||!p||p.state!=='Active'||!resumeAllowed()){busy=false;return stop('resume power changed');}verifyForeground();},null,1200);});
      });return;
    }
    if(permanent){try{if(fs.statSync(LOG).size>4*1024*1024)return stop('log size limit; disarm for review');}catch(e){return stop('log unavailable');}}
    if(!heartbeatFresh()||!exists(D+'/legacy-v8-session')||!exists('/tmp/infiniti-legacy-v8-lock/pid'))return stop('observer lost');
    // Keep safety checks frequent; avoid spawning luna-send every timer tick.
    if(process.uptime()<nextRead)return;
    nextRead=process.uptime()+5;
    busy=true;read(function(e,v){
      if(stopping){busy=false;return finish();}
      if(e||v!==true){busy=false;return stop('Configd readback lost');}
      if(!permanent){busy=false;return;}
      require('./network-safe-probe.js').sample(function(ne,n){
        busy=false;if(stopping)return finish();
        if(ne||require('./network-safe-policy.js').degraded(networkBaseline,n))networkFailures++;else {networkFailures=0;networkBaseline.powered=networkBaseline.powered||n.powered;networkBaseline.connected=networkBaseline.connected||n.connected;}
        if(networkFailures>=2)return stop('network degradation; restore owned Configd');
        busy=true;foregroundSafe(function(ok,id){busy=false;if(stopping)return finish();if(!ok){if(exists(D+'/legacy-v8-smart-return')&&exists(P)&&!exists(J+'/stop')&&networkFailures===0)returnCode=require('./smart-return.js').exitCode(id);log('Protected foreground classification: '+(returnCode===43?'MIRACAST':returnCode===44?'CONNECTION_WIZARD':'OTHER_OR_UNKNOWN')+'; handoff candidate='+returnCode);stop('system UI protected; restore owned Configd');}});
      });
    });
  }
  process.on('SIGTERM',function(){returnCode=0;stop('SIGTERM');});process.on('SIGINT',function(){returnCode=0;stop('SIGINT');});process.on('SIGHUP',function(){returnCode=0;stop('SIGHUP');});
  var reasons=guardianCheck(parent,start,permanent,boot);if(!resumeAllowed())reasons.push('RESUME_PERMISSION_INVALID');
  if(reasons.length){audit.record('GUARDIAN_STOP',{reason:reasons.join('_')});return report('Guardian preflight blocked: '+reasons.join(','));}
  if(permanent)log('Guardian supervisor identity and boot verified; parent='+parent);
  read(function(e,v){
    if(stopping)return;
    var reasons=guardianCheck(parent,start,permanent,boot);if(!resumeAllowed())reasons.push('RESUME_PERMISSION_INVALID');
    if(reasons.length){audit.record('GUARDIAN_STOP',{reason:reasons.join('_')});return report('Guardian preflight changed: '+reasons.join(','));}
    if(e||v!==false){audit.record('GUARDIAN_STOP',{reason:e?'CONFIGD_BASELINE_UNAVAILABLE':'BASELINE_NOT_FALSE'});return report(e||'Baseline must be false; restore manual trial first');}
    try{fs.mkdirSync(J,448);save(J+'/journal.json',JSON.stringify({original:false,pid:process.pid,start:identity(process.pid),boot:bootId(),permanent:!!permanent,generation:resumed?generation:0}));syncDir(J);syncDir(D);owned=true;}catch(x){audit.record('GUARDIAN_STOP',{reason:'JOURNAL_CREATE_FAILED'});return report('Cannot create durable journal: '+x);}
    try{var env={};Object.keys(process.env).forEach(function(k){env[k]=process.env[k];});env.INFINITI_CONFIGD_GUARDIAN='1';if(permanent)env.INFINITI_CONFIGD_PERMANENT='1';delete env.INFINITI_CONFIGD_RESUME;if(resumed)env.INFINITI_CONFIGD_RESUME='1';
      watcher=cp.spawn('/bin/sh',[D+'/legacy-home.sh','watch'],{stdio:'inherit',env:env});
      watcher.on('error',function(e){watcherExited=true;stop(e);});watcher.on('exit',function(){watcherExited=true;stop('observer exited');});
      timer=setInterval(tick,1000);tick();
    }catch(x){stop(x);}
  });
}
function trial(){
  if(exists(P)||exists(J)||blocked())return report('Existing transaction or Home mode; recover/disable first');
  LOG=D+'/configd-home-trial-'+process.pid+'.log';
  var fd=fs.openSync(LOG,'w',384),p;
  try{p=cp.spawn('/usr/bin/node',[__filename,'guardian',String(process.pid),identity(process.pid)],{detached:true,stdio:['ignore',fd,fd]});}finally{fs.closeSync(fd);}
  var pos=0,stopping=false;
  function flush(){try{var f=fs.openSync(LOG,'r'),b=new Buffer(8192),n;try{n=fs.readSync(f,b,0,b.length,pos);}finally{fs.closeSync(f);}pos+=n;if(n)process.stdout.write(b.slice(0,n));}catch(e){}}
  function cancel(){if(!stopping){stopping=true;try{p.kill('SIGTERM');}catch(e){}}}
  process.on('SIGINT',cancel);process.on('SIGTERM',cancel);process.on('SIGHUP',cancel);
  var t=setInterval(flush,300);
  p.on('error',function(e){clearInterval(t);report(e);});
  p.on('exit',function(code){clearInterval(t);flush();if(code!==0||exists(J))report('Check journal and run recover; see '+LOG);});
}
function main(){
  if(process.getuid()!==0)return report('Root required');
  var a=process.argv[2];
  if(a==='status')return read(function(e,v){if(e)return report(e);console.log(JSON.stringify({disableHome:v,journal:exists(J),active:exists(ACTIVE),permanent:exists(P)}));});
  if(a==='recover'){try{remove(D+'/legacy-v8-smart-return');remove(D+'/legacy-v8-smart-persistent');remove(D+'/legacy-v8-permanent-wake');}catch(x){return report(x);}audit.record('DISARM_REQUEST',{reason:'MANUAL_RECOVER',armed:exists(P)});try{remove(P);syncDir(D);}catch(e){return report(e);}audit.record('DISARMED',{reason:'MANUAL_RECOVER',armed:exists(P),success:true});return recover();}
  if(a==='trial')return trial();
  if(a==='diagnose')return read(function(e,v){console.log(JSON.stringify({preflight:preflight(true),disableHome:e?null:v,readError:e?String(e):null,boot:bootId(),identity:identity(process.pid)}));if(e)process.exitCode=1;});
  if(a==='identity-probe'&&/^\d+$/.test(process.argv[3]||'')){var ok=parentProof(Number(process.argv[3]),process.argv[4],process.argv[5]);console.log('Supervisor child identity: '+ok);if(!ok)process.exitCode=1;return;}
  if(a==='guardian'&&/^[0-9]+$/.test(process.argv[3]||''))return guardian(Number(process.argv[3]),process.argv[4],process.argv[5]==='permanent',process.argv[6],Number(process.argv[7]||0));
  report('Usage: configd-home.js status|trial|recover');
}
if(require.main===module)main();
module.exports={valid:valid,read:read,bootId:bootId,identity:identity,live:live,sameBoot:sameBoot,recover:recover,preflight:preflight,parentProof:parentProof,validBoot:validBoot,guardianCheck:guardianCheck};
