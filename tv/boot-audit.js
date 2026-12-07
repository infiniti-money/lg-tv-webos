#!/usr/bin/env node
'use strict';
// Transition-only persistent evidence. Importing this module performs no I/O.
var fs=require('fs'),path=require('path');
var D='/home/root/lg-tv-vibehack',UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
var LIMIT=32768,SLOTS=16,BOOTS=4;
var EVENTS=['HOOK_ENTER','HOOK_IDLE','CAPTURE_REJECTED','CAPTURE_VERIFIED','WORKER_SPAWNED','SUPERVISOR_START','BOOT_PLAN','READINESS','GUARDIAN_LAUNCH','GUARDIAN_EXIT','DISARM_REQUEST','DISARMED','GUARDIAN_START','GUARDIAN_STOP','LEASE_ACTIVE','ROLLBACK_RESULT','ARM_INTENT','ARMED','DISABLE_INTENT','DISABLED','RECOVERY_INTENT','RECOVERY_DONE','PERSISTENT_SUSPEND','PERSISTENT_RESUME','PERSISTENT_STOP'];
function reason(s){
  var known={
    'network degradation; restore owned Configd':'NETWORK_DEGRADED',
    'system UI protected; restore owned Configd':'SYSTEM_UI_PROTECTED',
    'guardian heartbeat or enable flag lost':'GUARDIAN_HEARTBEAT_OR_FLAG_LOST',
    'network baseline unavailable':'NETWORK_BASELINE_UNAVAILABLE',
    'activation safety changed':'ACTIVATION_SAFETY_CHANGED',
    'Configd readback lost':'CONFIGD_READBACK_LOST',
    'observer lost':'OBSERVER_LOST','observer exited':'OBSERVER_EXITED',
    'observer readiness timeout':'OBSERVER_READINESS_TIMEOUT',
    'permanent mode disabled':'PERMANENT_DISABLED','manual recovery requested':'MANUAL_RECOVERY',
    'supervisor lost':'SUPERVISOR_LOST','SSH parent lost':'SSH_PARENT_LOST',
    'Home hook/update conflict':'HOOK_OR_UPDATE_CONFLICT',
    'guardian pulse failed':'GUARDIAN_PULSE_FAILED','SIGTERM':'SIGTERM','SIGINT':'SIGINT','SIGHUP':'SIGHUP',
    'lease expired (180s)':'LEASE_EXPIRED','log size limit; disarm for review':'LOG_LIMIT'
  };
  return known[s]||'OTHER';
}
function create(options){
  options=options||{};
  var io=options.fs||fs,root=options.directory||D+'/boot-audit',file=null,used=0,warned=false;
  var pid=options.pid||process.pid;
  function syncDir(p){if(process.platform==='win32')return;var fd=io.openSync(p,'r');try{io.fsyncSync(fd);}finally{io.closeSync(fd);}}
  function directory(p){try{io.mkdirSync(p,448);}catch(e){if(e.code!=='EEXIST')throw e;}var st=io.lstatSync(p);if(!st.isDirectory()||st.isSymbolicLink())throw Error('AUDIT_DIRECTORY_INVALID');}
  function boot(){var b;try{b=options.boot?options.boot():io.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();}catch(e){}return UUID.test(b||'')?b:'unknown';}
  function prune(current){
    var old=io.readdirSync(root).filter(function(n){return n!==current&&(UUID.test(n)||n==='unknown');}).filter(function(n){var s=io.lstatSync(path.join(root,n));return s.isDirectory()&&!s.isSymbolicLink();});
    old.sort(function(a,b){return io.statSync(path.join(root,b)).mtime.getTime()-io.statSync(path.join(root,a)).mtime.getTime();});
    old.slice(BOOTS-1).forEach(function(n){
      var dir=path.join(root,n);
      io.readdirSync(dir).forEach(function(f){if(/^slot-[0-9]{2}\.jsonl$/.test(f))io.unlinkSync(path.join(dir,f));});
      io.rmdirSync(dir);
    });
  }
  function record(event,data){
    if(EVENTS.indexOf(event)<0)return false;
    var row={schema:1,time:new Date().toISOString(),boot:boot(),pid:pid,event:event};data=data||{};
    ['armed','journal','active','failsafe','startupLock','success','permanent','powered','connected'].forEach(function(k){if(typeof data[k]==='boolean')row[k]=data[k];});
    ['parent','child','code','generation'].forEach(function(k){if(typeof data[k]==='number'&&isFinite(data[k]))row[k]=data[k];});
    ['reason','method'].forEach(function(k){if(typeof data[k]==='string'&&/^[A-Z0-9_]{1,120}$/.test(data[k]))row[k]=data[k];});
    var line=JSON.stringify(row)+'\n',fd=null;
    try{
      if(!file){
        directory(root);syncDir(path.dirname(root));var dir=path.join(root,row.boot);directory(dir);prune(row.boot);
        for(var i=0;i<SLOTS;i++){
          var candidate=path.join(dir,'slot-'+('0'+i).slice(-2)+'.jsonl');
          try{fd=io.openSync(candidate,'wx',384);file=candidate;break;}catch(e){if(e.code!=='EEXIST')throw e;}
        }
        if(!file)throw Error('AUDIT_SLOTS_FULL');
        syncDir(dir);syncDir(root);
      }else fd=io.openSync(file,'a',384);
      var buffer=new Buffer(line,'utf8');
      if(used+buffer.length>LIMIT)throw Error('AUDIT_FILE_FULL');
      var written=io.writeSync(fd,buffer,0,buffer.length,null);
      if(written!==buffer.length)throw Error('AUDIT_SHORT_WRITE');
      used+=written;io.fsyncSync(fd);return true;
    }catch(e){
      // Evidence failures must never prevent disarm or Configd rollback.
      if(!warned){warned=true;console.error('BOOT_AUDIT_UNAVAILABLE: '+(e.code||(/^AUDIT_[A-Z_]+$/.test(e.message)?e.message:'IO_ERROR')));}
      return false;
    }finally{if(fd!==null)try{io.closeSync(fd);}catch(e){}}
  }
  return {record:record};
}
var writer=create();
function state(){return {armed:fs.existsSync(D+'/configd-permanent-enabled'),journal:fs.existsSync(D+'/configd-home-transaction'),failsafe:fs.existsSync('/var/luna/preferences/webosbrew_failsafe'),startupLock:fs.existsSync('/tmp/webosbrew_startup.lock')};}
if(require.main===module){
  var allowed={ARM_INTENT:true,ARMED:true,DISARM_REQUEST:true,DISARMED:true,DISABLE_INTENT:true,DISABLED:true,RECOVERY_INTENT:true,RECOVERY_DONE:true};
  var event=process.argv[2];if(!allowed[event]||!writer.record(event,state()))process.exitCode=1;
}
module.exports={record:writer.record,create:create,reason:reason};
