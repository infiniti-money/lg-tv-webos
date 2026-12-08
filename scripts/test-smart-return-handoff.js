'use strict';
// Drive the real Guardian with a synthetic filesystem, clock and delayed Luna.
var assert=require('assert'),fs=require('fs'),vm=require('vm'),EE=require('events').EventEmitter;
var source=fs.readFileSync('tv/configd-home.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack',J=D+'/configd-home-transaction',K='com.webos.surfacemanager.disableHome';
var B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',now=0,tick,pulses=0,reads=0,hold=false,pending,value=false,stops=[];
var present={},fds={},seq=0,network={powered:true,connected:true},auditEvents=[],fg='com.infinitimoney.tvhome',pulseAt=null,rollbackRead=null,interrupt=null,holdRollback=false,proc={pid:124,uptime:function(){return now;},env:{},on:function(sig,fn){if(sig==='SIGTERM')interrupt=fn;},exitCode:0};
[D+'/configd-permanent-enabled',D+'/legacy-v8-ribbon',D+'/legacy-v8-fast',D+'/legacy-v8-smart-return','/var/log/messages',
 '/media/developer/apps/usr/palm/applications/com.infinitimoney.tvhome'].forEach(function(k){present[k]=true;});
function stat(pid){var a=['S',pid===124?'123':'1'];while(a.length<19)a.push('0');a.push(pid===124?'20':'10');return pid+' (fixture) '+a.join(' ');}
var fake={existsSync:function(k){return !!present[k];},
 readFileSync:function(k){if(k==='/proc/sys/kernel/random/boot_id')return B;if(k==='/proc/123/stat')return stat(123);if(k==='/proc/124/stat')return stat(124);throw Error('unexpected read '+k);},
 mkdirSync:function(k){present[k]=true;},rmdirSync:function(k){delete present[k];},
 openSync:function(k,m){fds[++seq]=k;if(m==='wx')present[k]=true;return seq;},
 writeSync:function(){},fsyncSync:function(){},closeSync:function(){},
 unlinkSync:function(k){delete present[k];},
 writeFileSync:function(k){assert.strictEqual(k,'/tmp/infiniti-configd-pulse-124');pulses++;present[k]=true;pulseAt=now;},
 statSync:function(k){return {mtime:new Date(100000+now*1000),size:100};},
 readSync:function(fd,b,len,count,offset){var s='READY: press Home 773\ninput: /dev/input/event1\n';if(offset)return 0;return b.write(s,0,'utf8');}
};
var child=new EE();child.kill=function(){delete present['/tmp/infiniti-legacy-v8-lock/pid'];child.emit('exit',0);};
var mod={exports:{}};
vm.runInNewContext(source+'\nmodule.exports.fixtureGuardian=guardian;',{
 module:mod,Buffer:Buffer,Date:{now:function(){return 100000+now*1000;}},
 process:proc,
 console:{log:function(s){stops.push(s);},error:function(s){throw Error(s);}},
 setInterval:function(fn,ms){assert.strictEqual(ms,1000);tick=fn;return 1;},clearInterval:function(){},
 setTimeout:function(fn){fn();},
 require:function(n){if(n==='fs')return fake;if(n==='./permanent-policy.js')return require('../tv/permanent-policy.js');
  if(n==='./boot-audit.js')return {record:function(event,data){auditEvents.push({event:event,data:data});return false;},reason:require('../tv/boot-audit.js').reason};
  if(n==='./network-safe-probe.js')return {sample:function(cb){cb(null,network);}};
  if(n==='./smart-return.js')return require('../tv/smart-return.js');
  if(n==='./network-safe-policy.js')return require('../tv/network-safe-policy.js');
  if(n==='child_process')return {spawn:function(){present[J+'/heartbeat']=present[D+'/legacy-v8-session']=present['/tmp/infiniti-legacy-v8-lock/pid']=true;return child;}};
  if(n==='./legacy-luna.js')return {luna:function(uri,p,cb){
   if(uri.indexOf('getForegroundAppInfo')>=0)return cb(null,{appId:fg});
   if(uri.indexOf('setConfigs')>=0){value=p.configs[K];return cb(null,{});}
   reads++;if(holdRollback&&value===false){rollbackRead=cb;return;}if(hold){pending=cb;return;}var r={configs:{}};r.configs[K]=value;cb(null,r);
  }};throw Error(n);
 }
});

mod.exports.fixtureGuardian(123,'10',true,B);
assert.ok(present[J+'/active']);assert.strictEqual(value,true);
now=1;tick();
fg=process.argv.indexOf('--wizard')>=0?'com.webos.app.connectionwizard':'com.webos.app.miracast';
holdRollback=true;now=6;tick();
var pulse='/tmp/infiniti-configd-pulse-124',before=pulses;
assert.ok(rollbackRead);assert.strictEqual(value,false);
assert.ok(present[pulse],'pulse survives while rollback readback is outstanding');
now=6.143;assert.strictEqual(require('../tv/permanent-policy.js').watchdog((now-pulseAt)*1000,20000,!!present[pulse],false,true),'wait');
if(process.argv.indexOf('--cancel')>=0)interrupt();
holdRollback=false;var reply={configs:{}};reply.configs[K]=false;rollbackRead(null,reply);
assert.ok(!present[J]);assert.ok(present[pulse],'Guardian must not delete pulse before exit');
assert.strictEqual(pulses,before,'rollback never refreshes watchdog pulse');
assert.strictEqual(proc.exitCode,process.argv.indexOf('--cancel')>=0?0:fg==='com.webos.app.miracast'?43:44);
assert.strictEqual(require('../tv/permanent-policy.js').watchdog(12001,20000,true,false,true),'stop');
console.log('Actual Guardian rollback/handoff race fixture passed: '+fg+' code='+proc.exitCode);
