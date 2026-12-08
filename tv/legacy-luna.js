#!/usr/bin/env node
/* Node 0.12 / ES5. Python on LG lacks json and fcntl. */
'use strict';
var fs = require('fs'), cp = require('child_process'), http = require('http'), crypto = require('crypto');
var policy=require('./permanent-policy.js'), networkPolicy=require('./network-safe-policy.js');
var DATA = '/home/root/lg-tv-vibehack', APP = 'com.infinitimoney.tvhome';
var M = 'luna://com.webos.applicationManager/';
function luna(uri, payload, callback, binary, timeout) {
  var p, done = false, closed = false, exited = false, delivered = false;
  var timer, killTimer, resultError, resultReply, chunks = [], size = 0, errText = '';
  function deliver() {
    if (!done || !closed || delivered) return;
    delivered = true;
    clearTimeout(killTimer);
    callback(resultError, resultReply);
  }
  function finish(err, reply) {
    if (done) return;
    done = true;
    resultError = err; resultReply = reply;
    clearTimeout(timer);
    chunks = [];
    if (p && !closed && !exited) {
      // Only terminate this owned child. A result is not proof its pipes closed.
      try { p.kill('SIGTERM'); } catch(e) {}
      killTimer = setTimeout(function(){
        if (!closed && !exited) { try { p.kill('SIGKILL'); } catch(e) {} }
      },250);
    }
    if (!p) closed = true;
    deliver();
  }
  try {
    p = cp.spawn(binary || '/usr/bin/luna-send', ['-n','1','-f',uri,JSON.stringify(payload)]);
  } catch(e) { finish(e); return; }
  // Keep p.stdin open. EOF causes the legacy luna-send to exit before reply.
  p.stdin.on('error', function(){});
  p.on('error', function(e){finish(e);});
  p.on('exit', function(){exited = true;clearTimeout(killTimer);});
  p.stderr.on('data', function(d){errText = (errText + String(d)).slice(-500);});
  p.stdout.on('data', function(d){
    if (done) return;
    size += d.length;
    if (size > 4*1024*1024) { finish(new Error('oversized Luna reply')); return; }
    chunks.push(d);
    var reply;
    try { reply = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch(e) { return; }
    if (!reply || reply.returnValue !== true) {
      finish(new Error('Luna rejected: ' + JSON.stringify(reply).slice(0,500))); return;
    }
    finish(null, reply);
  });
  p.on('close', function(){
    closed = true;clearTimeout(killTimer);
    if (!done) finish(new Error('Luna exited without affirmative JSON: ' + errText));
    else deliver();
  });
  timer = setTimeout(function(){finish(new Error('Luna timeout'));}, timeout || 8000);
}
function exists(p){return fs.existsSync(p);}
function ribbonConflict() {
  return exists(DATA+'/legacy-v8-ribbon') && (exists('/tmp/inputhook') || exists('/var/lib/webosbrew/init.d/inputhook'));
}
function allowed(mode) {
  if(ribbonConflict()) return false;
  if(mode==='watch'&&process.env.INFINITI_CONFIGD_PERMANENT==='1'&&!exists(DATA+'/configd-permanent-enabled'))return false;
  if(mode==='watch'&&process.env.INFINITI_CONFIGD_RESUME==='1'&&!exists(DATA+'/configd-home-transaction/active'))return false;
  if (exists('/var/luna/preferences/webosbrew_failsafe') ||
      exists('/var/lib/webosbrew/init.d/97-homekey') || exists(DATA+'/home-enabled')) return false;
  if (!exists('/media/developer/apps/usr/palm/applications/'+APP) &&
      !exists('/media/cryptofs/apps/usr/palm/applications/'+APP)) return false;
  if(mode==='watch') return exists(DATA+'/legacy-v8-session');
  if(mode==='trial') return exists(DATA+'/legacy-v8-trial') && !exists(DATA+'/legacy-v8-enabled');
  return mode==='enabled' && exists(DATA+'/legacy-v8-enabled');
}
// Read-only boot readiness: wait for Homebrew to finish, active TV power,
// and a meaningful application-manager foreground response twice in succession.
function bootGuard(mode) {
  if(ribbonConflict()) return 'cancel';
  if(mode==='watch'&&!exists(DATA+'/configd-permanent-enabled'))return 'cancel';
  if (exists('/var/lib/webosbrew/init.d/97-homekey') || exists(DATA+'/home-enabled')) return 'cancel';
  if (mode==='trial' && (!exists(DATA+'/legacy-v8-trial') || exists(DATA+'/legacy-v8-enabled'))) return 'cancel';
  if (mode==='enabled' && !exists(DATA+'/legacy-v8-enabled')) return 'cancel';
  return allowed(mode) ? 'ready' : 'pending';
}
function sampleReady(callback) {
  luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(e,r){
    if(e || r.state!=='Active') return callback(false,'power '+(e?e.message:r.state));
    luna(M+'getForegroundAppInfo',{},function(e,r){
      if(e || typeof r.appId!=='string' || !r.appId.trim()) return callback(false,'foreground unavailable');
      callback(true,r.appId);
    },null,2000);
  },null,2000);
}
function waitReady(guard,sample,callback,options) {
  options=options||{};
  var deadline=process.uptime()+(options.seconds||90), consecutive=0, previous='';
  var interval=typeof options.interval==='number'?options.interval:500;
  function report(message){
    if(message!==previous){previous=message;if(options.log)options.log(message);}
  }
  function again(){setTimeout(step,interval);}
  function step(){
    if(process.uptime()>=deadline) return callback(new Error('boot readiness timeout; no launch'));
    var state=guard();
    if(state==='cancel') return callback(new Error('boot canceled; no launch'));
    if(state!=='ready'){consecutive=0;report('waiting: Homebrew guard or app path');return again();}
    sample(function(ok,detail){
      if(process.uptime()>=deadline) return callback(new Error('boot readiness timeout; no launch'));
      var current=guard();
      if(current==='cancel') return callback(new Error('boot canceled; no launch'));
      if(!ok || current!=='ready'){
        consecutive=0;report('waiting: '+detail);return again();
      }
      consecutive++;
      report('Luna ready sample '+consecutive+'/2: '+detail);
      if(consecutive>=2) return callback(null,detail);
      again();
    });
  }
  step();
}
// A per-launch challenge, available only on the TV loopback interface.
function renderSession(mode, closeFirst, callback, options) {
  options=options||{};
  function permitted(){return mode==='smart'?typeof options.guard==='function'&&options.guard():allowed(mode);}
  var token=crypto.randomBytes(24).toString('hex'), server, timer, poll, done=false;
  var rendered=false, foreground=false, launchOK=false, checking=false, start=process.uptime();
  function finish(e){
    if(done)return;done=true;clearTimeout(timer);clearInterval(poll);
    if(server){try{server.close();}catch(x){}}
    callback(e);
  }
  function complete(){
    if(rendered && foreground && launchOK){
      if(mode==='smart'&&!permitted())return finish(Error('launch canceled'));
      console.log('RENDER OK; foreground: '+APP+'; '+(process.uptime()-start).toFixed(1)+'s');
      finish(null);
    }
  }
  function check(){
    if(done || checking)return;
    if(!permitted())return finish(new Error('launch canceled'));
    checking=true;
    luna(M+'getForegroundAppInfo',{},function(e,r){
      checking=false;if(done)return;
      foreground=!e && r.appId===APP;complete();
    },null,1200);
  }
  server=http.createServer(function(req,res){
    // No CORS grant, no filesystem, no commands, no arbitrary URL.
    var match=/^\/render\/([a-f0-9]{48})\/([0-9]{1,4})$/.exec(req.url||'');
    if(req.method!=='GET' || !match || match[1]!==token || !permitted()){
      res.writeHead(404,{'Connection':'close'});res.end();return;
    }
    rendered=true;
    console.log('UI render acknowledgement: '+match[2]+' rendered tiles');
    res.writeHead(204,{'Connection':'close','Cache-Control':'no-store'});res.end();
    complete();
  });
  server.on('error',finish);
  server.on('connection',function(socket){socket.setTimeout(2500,function(){socket.destroy();});});
  timer=setTimeout(function(){finish(new Error('render/foreground timeout; no automatic retry'));},options.deadline||18000);
  server.listen(0,'127.0.0.1',function(){
    if(done)return;
    function protect(next){
      if(done || !permitted())return finish(new Error('launch canceled'));
      if(mode==='smart')return options.preLaunch(function(e){if(done)return;if(e||!permitted())return finish(e||Error('smart launch canceled'));next();});
      if(mode!=='watch')return next();
      luna(M+'getForegroundAppInfo',{},function(e,r){
        if(done || !permitted())return finish(new Error('launch canceled'));
        if(e || !r || networkPolicy.protectedForeground(r.appId)){
          var blocked=new Error('SYSTEM_UI_PROTECTED');
          blocked.protectedSkip=!e&&!!r&&networkPolicy.knownProtectedForeground(r.appId);
          return finish(blocked);
        }
        next();
      },null,1000);
    }
    function launch(){
      protect(function(){
      luna(M+'launch',{id:APP,params:{infinitiRenderToken:token,infinitiRenderPort:server.address().port,infinitiResident:options.resident===true}},function(e){
        if(done)return;
        if(e)return finish(e);
        launchOK=true;check();complete();
        if(!done)poll=setInterval(check,350);
      },null,options.launchTimeout||4000);
      });
    }
    if(closeFirst){
      protect(function(){
      // Keep the known-working close/relaunch on physical Home, but shorten the delay.
      luna(M+'closeByAppId',{id:APP},function(e){
        if(done)return;
        if(e)console.log('close: '+e.message);
        setTimeout(launch, !e && exists(DATA+'/legacy-v8-ribbon') && exists(DATA+'/legacy-v8-fast') ? 50 : 150);
      },null,1500);
      });
    }else launch();
  });
}
// Home: first attempt a normal foreground launch with a fresh render proof.
 // The stock LG ribbon is not represented reliably by the foreground app ID.
 // If a fresh proof is absent, use the existing close/relaunch once.
function redirectHome(mode, session, guard, callback, report) {
  report=report||function(){};
  if(!guard(mode))return callback(new Error('launch canceled'));
  report('Home fast relaunch: no close');
  session(mode,false,function(e){
    if(!e)return callback(null);
    if(e.message==='SYSTEM_UI_PROTECTED')return callback(e);
    if(!guard(mode))return callback(new Error('launch canceled'));
    report('Home fast relaunch fallback: '+e.message);
    session(mode,true,callback);
  },{deadline:2500,launchTimeout:1200});
}
// A successful render beacon cannot distinguish LG's native ribbon overlay.
// Prefer the known close/relaunch path when already foreground or unknown.
function redirectFromForeground(mode, probe, session, guard, callback, report) {
  report=report||function(){};
  if(!guard(mode))return callback(new Error('launch canceled'));
  probe(function(e,r){
    if(!guard(mode))return callback(new Error('launch canceled'));
    var appId=!e && r && typeof r.appId==='string'?r.appId.trim():'';
    if(!appId || appId.toUpperCase()==='UNKNOWN' || appId===APP){
      report('Home foreground recovery: close and relaunch ('+(appId===APP?'already Tân Dev':'foreground unknown')+')');
      return session(mode,true,callback);
    }
    report('Home foreground: '+appId);
    redirectHome(mode,session,guard,callback,report);
  });
}
// The observer supplies a fresh correlated HIDDEN event; verify Configd again.
function resident(mode, probe, config, session, guard, callback, report) {
  report=report||function(){};
  if(!guard(mode))return callback(new Error('launch canceled'));
  config(function(e,v){
    if(!guard(mode))return callback(new Error('launch canceled'));
    if(e||v!==true)return session(mode,true,callback);
    probe(function(e2,r){
      if(!guard(mode))return callback(new Error('launch canceled'));
      if(e2||!r||typeof r.appId!=='string'||!r.appId.trim()||r.appId.toUpperCase()==='UNKNOWN')return session(mode,true,callback);
      // Experimental no-close preference, not proof of native ribbon absence.
      // Re-use the existing window and ask for a fresh render proof without a UI rebuild.
      report('Smart HOME: resident no-close, foreground='+r.appId);
      session(mode,false,function(err){
        if(!err)return callback(null);
        if(err.message==='SYSTEM_UI_PROTECTED')return callback(err);
        if(!guard(mode))return callback(new Error('launch canceled'));
        // Recheck lease after timeout; never treat missing ACK as success.
        config(function(e3,active){
          if(!guard(mode)||e3||active!==true)return callback(new Error('Configd lease lost before close fallback'));
          report('Smart HOME: bounded close fallback ('+err.message+')');
          session(mode,true,callback);
        });
      },{deadline:policy.residentDeadline(r.appId),launchTimeout:1200,resident:r.appId===APP});
    });
  });
}
function boot(mode) {
  var start=process.uptime();
  console.log('BOOT: adaptive Luna readiness (90s limit)');
  waitReady(function(){return bootGuard(mode);},sampleReady,function(e){
    if(e)return fail(e);
    if(!allowed(mode))return fail('boot canceled before launch');
    console.log('BOOT READY after '+(process.uptime()-start).toFixed(1)+'s');
    // One launch or relaunch with a fresh challenge, never close on boot.
    renderSession(mode,false,function(err){if(err)fail(err);});
  },{interval:500,log:function(s){console.log(s);}});
}
function syncCatalog(mode) {
  if(!allowed(mode))return;
  var lock='/tmp/infiniti-v8-sync.lock';
  try{fs.mkdirSync(lock,448);}catch(e){return;}
  var child,timer,done=false;
  function finish(){
    if(done)return;done=true;clearTimeout(timer);
    try{fs.rmdirSync(lock);}catch(e){}
  }
  try{
    child=cp.spawn('/usr/bin/node',[DATA+'/sync.js','--catalog-only'],{stdio:'inherit',env:process.env});
    child.on('error',finish);
    child.on('close',finish);
    timer=setTimeout(function(){try{child.kill();}catch(e){}},50000);
  }catch(e){finish();}
}
function smartRender(guard,expected,cb){
  var g=require('./smart-launch-guard.js');
  if(!guard())return cb(Error('smart launch canceled'));
  renderSession('smart',false,cb,{guard:guard,preLaunch:function(next){g.check(guard,expected,next);},resident:true,deadline:10000});
}
var SYSTEM_UI_SKIP_EXIT=42;
function fail(e,allowSkip){
  console.error(String(e));
  process.exitCode=allowSkip===true&&e&&e.message==='SYSTEM_UI_PROTECTED'&&e.protectedSkip===true?SYSTEM_UI_SKIP_EXIT:1;
}
function run(action) {
  if(/^boot-(trial|enabled|watch)$/.test(action)){
    if(action==='boot-watch' && (!exists(DATA+'/configd-permanent-enabled') || !exists(DATA+'/configd-home-transaction/journal.json')))return fail('permanent boot not armed');
    boot(action.slice(5));
  } else if(action==='lsm-state'){
    luna('luna://com.webos.surfacemanager/getCurrentState',{},function(e,r){if(e)return fail(e);console.log(JSON.stringify(r));},null,2000);
  } else if(action==='probe' || action==='catalog'){
    luna(M+(action==='probe'?'getForegroundAppInfo':'listApps'),{},function(e,r){
      if(e) return fail(e);
      if(action==='catalog' && !Array.isArray(r.apps)) return fail('listApps missing apps array');
      console.log(JSON.stringify(r));
    },null,action==='catalog'?20000:8000);
  } else if(action==='power'||action==='power-permanent'){
    luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(e,r){
      if(e) return fail(e);
      var state=r.state;
      process.exitCode=state==='Active'?0:(
        (action==='power-permanent'?['Standby','Active Standby','Suspend']:['Standby','Active Standby','Suspend','Screen Off']).indexOf(state)!==-1?3:1);
    },null,1200);
  } else if(/^sync-(watch|trial|enabled)$/.test(action)){
    syncCatalog(action.slice(5));
  } else if(action==='redirect-resident-watch'){
    var dir=DATA+'/configd-home-transaction',lease=dir+'/active';
    var liveLease = function(){
      try{
        var j=JSON.parse(fs.readFileSync(dir+'/journal.json','utf8'));
        if(j.boot && fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim()!==j.boot)return false;
        if(j.original!==false||typeof j.pid!=='number'||j.pid<=1||j.pid%1!==0||!exists(lease)||!exists(dir+'/heartbeat'))return false;
        var s=fs.readFileSync('/proc/'+j.pid+'/stat','utf8'),a=s.slice(s.lastIndexOf(')')+2).split(' ');
        var age=Date.now()-fs.statSync(dir+'/heartbeat').mtime.getTime();
        return a[0]!=='Z'&&a[19]===j.start&&age>=0&&age<4000;
      }catch(e){return false;}
    };
    resident('watch',function(cb){luna(M+'getForegroundAppInfo',{},cb,null,1000);},
      function(cb){
        if(!liveLease())return cb(null,false);
        luna('luna://com.webos.service.config/getConfigs',{configNames:['com.webos.surfacemanager.disableHome']},function(e,r){
          cb(e,!e&&liveLease()&&r.configs&&r.configs['com.webos.surfacemanager.disableHome']===true);
        },null,1500);
      },renderSession,allowed,function(e){if(e)fail(e,true);},function(s){console.log(s);});
  } else if(/^redirect-repeat-(watch|trial|enabled)$/.test(action)){
    var repeatMode=action.slice(16);
    if(!allowed(repeatMode))return fail('V8 disabled or conflicting hook');
    console.log('Home repeat recovery: close and relaunch');
    renderSession(repeatMode,true,function(e){if(e)fail(e,repeatMode==='watch');});
  } else if(/^redirect-(watch|trial|enabled)$/.test(action)){
    var mode=action.slice(9);
    if(!allowed(mode))return fail('V8 disabled or conflicting hook');
    redirectFromForeground(mode,function(cb){luna(M+'getForegroundAppInfo',{},cb,null,1000);},
      renderSession,allowed,function(e){if(e)fail(e,mode==='watch');},function(s){console.log(s);});
  } else if(action==='wake-watch'){
    var wakeGuard=require('./smart-launch-guard.js').lease;
    if(!wakeGuard()){process.exitCode=43;return;}
    smartRender(wakeGuard,true,function(e){if(e){console.log('Permanent wake canceled: '+e.message);process.exitCode=43;}});
  } else if(action==='wake-enabled'){
    if(!allowed('enabled') || !exists(DATA+'/legacy-v8-wake'))return fail('wake disabled');
    renderSession('enabled',false,function(e){if(e)fail(e);});
  } else { fail('Unknown V8 helper action'); }
}
if(require.main===module) run(process.argv[2]||'');
module.exports={luna:luna,waitReady:waitReady,redirectHome:redirectHome,redirectFromForeground:redirectFromForeground,resident:resident,smartRender:smartRender};
