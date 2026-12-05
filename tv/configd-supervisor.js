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
function probeReadiness(cb){
  var p=c.preflight(true);
  if(stopping)p.hard.push('SUPERVISOR_STOPPING');
  if(!c.identity(process.pid))p.hard.push('SUPERVISOR_IDENTITY_MISSING');
  if(p.hard.length||p.wait.length)return cb(p);
  c.read(function(e,v){
    var r=c.preflight(true);if(stopping)r.hard.push('SUPERVISOR_STOPPING');
    if(e)r.wait.push('CONFIGD_READ_NOT_READY');else if(v!==false)r.hard.push('BASELINE_NOT_FALSE');
    if(r.hard.length||r.wait.length)return cb(r);
    var luna=require('./legacy-luna.js').luna;
    luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(e2,power){
      if(e2||power.state!=='Active'){r.wait.push('POWER_NOT_ACTIVE');return cb(r);}
      luna('luna://com.webos.applicationManager/getForegroundAppInfo',{},function(e3,fg){
        var latest=c.preflight(true);if(stopping)latest.hard.push('SUPERVISOR_STOPPING');
        if(e3||!fg||typeof fg.appId!=='string'||!fg.appId.trim()||fg.appId.toUpperCase()==='UNKNOWN')latest.wait.push('FOREGROUND_NOT_READY');
        cb(latest);
      },null,2000);
    },null,2000);
  });
}
function activate(){
  if(stopping||!exists(P))return finish(0);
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
  if(plan==='recover-disarm')return recoverThenExit();
  if(plan==='idle')return finish(0);
  log('adaptive readiness started (90s limit)');
  var settled=false,timeout=setTimeout(function(){settle(new Error('adaptive readiness hard deadline (90s)'));},90000);
  function settle(e){
    if(settled)return;settled=true;clearTimeout(timeout);
    if(e||stopping||!exists(P)){stopping=true;log('no activation: '+(e?e.message:'canceled'));try{disarm();}catch(x){log(x.message);}return finish(1);}
    activate();
  }
  policy.readiness(function(cb){if(settled)return;probeReadiness(function(p){if(!settled)cb(p);});},process.uptime,setTimeout,settle,log,90);
}
if(require.main===module)main();
