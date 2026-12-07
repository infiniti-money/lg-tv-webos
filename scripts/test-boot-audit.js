'use strict';
// Real temporary files and concurrent children. No TV paths or credentials.
var assert=require('assert'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
var audit=require('../tv/boot-audit.js'),B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
var dir=path.join(os.tmpdir(),'boot-audit-test-'+process.pid+'-'+Date.now());fs.mkdirSync(dir,448);
assert.strictEqual(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));
function writer(name,boot,pid,io){return audit.create({directory:path.join(dir,name),boot:function(){return boot||B;},pid:pid||123,fs:io});}
function files(root){return fs.readdirSync(root).map(function(n){return path.join(root,n);});}
function rows(p){return fs.readFileSync(p,'utf8').trim().split('\n').map(function(s){return JSON.parse(s);});}
function remove(p){var s=fs.lstatSync(p);if(s.isDirectory()&&!s.isSymbolicLink()){files(p).forEach(remove);fs.rmdirSync(p);}else fs.unlinkSync(p);}
var w=writer('basic');
assert.ok(w.record('ARMED',{armed:true,reason:'MANUAL_ARM',password:'do-not-record',ssid:'private-network',error:'sensitive text'}));
assert.ok(w.record('DISARMED',{armed:false,success:true,reason:'password=do-not-record'}));
assert.strictEqual(w.record('FREE_FORM_EVENT_WITH_SECRET',{}),false);
var p=files(path.join(dir,'basic',B))[0],r=rows(p);
assert.strictEqual(r.length,2);assert.strictEqual(r[0].boot,B);assert.strictEqual(r[0].armed,true);
assert.strictEqual(r[1].armed,false);assert.strictEqual(r[1].reason,undefined);
assert.ok(fs.readFileSync(p,'utf8').indexOf('do-not-record')<0);
assert.ok(fs.readFileSync(p,'utf8').indexOf('private-network')<0);
if(process.platform!=='win32')assert.strictEqual(fs.statSync(p).mode&511,384);
// A new writer on another boot retains the prior boot's evidence.
var A='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';assert.ok(writer('basic',A).record('HOOK_ENTER',{armed:false}));assert.strictEqual(rows(p).length,2);
['cccccccc','dddddddd','eeeeeeee','ffffffff'].forEach(function(prefix){assert.ok(writer('basic',prefix+'-aaaa-aaaa-aaaa-aaaaaaaaaaaa').record('HOOK_IDLE',{}));});
assert.strictEqual(files(path.join(dir,'basic')).length,4,'retain four boot directories');
var limited=writer('limited'),count=0;while(limited.record('READINESS',{reason:'POWER_NOT_ACTIVE'}))count++;
assert.ok(count>50);p=files(path.join(dir,'limited',B))[0];assert.ok(fs.statSync(p).size<=32768);assert.strictEqual(rows(p).length,count);
for(var i=0;i<16;i++)assert.ok(writer('slots',B,100+i).record('HOOK_IDLE',{}));
assert.strictEqual(writer('slots',B,200).record('HOOK_IDLE',{}),false);assert.strictEqual(files(path.join(dir,'slots',B)).length,16);
assert.strictEqual(writer('full',B,123,{mkdirSync:function(){var e=Error('private filesystem details');e.code='ENOSPC';throw e;}}).record('DISARMED',{}),false);
var conflict=path.join(dir,'not-a-directory');fs.writeFileSync(conflict,'preserve');
assert.strictEqual(audit.create({directory:conflict,boot:function(){return B;}}).record('HOOK_IDLE',{}),false);
assert.strictEqual(fs.readFileSync(conflict,'utf8'),'preserve');
assert.strictEqual(audit.reason('network degradation; restore owned Configd'),'NETWORK_DEGRADED');
assert.strictEqual(audit.reason('private text / password'),'OTHER');
console.log('Boot audit: private fields, reboot retention, file/slot limits, full disk and invalid path passed.');

var finished=0,total=6,modulePath=path.resolve('tv/boot-audit.js'),parallel=path.join(dir,'parallel');
for(i=0;i<total;i++){
  var code='var a=require('+JSON.stringify(modulePath)+').create({directory:'+JSON.stringify(parallel)+',boot:function(){return '+JSON.stringify(B)+';}});if(!a.record("HOOK_ENTER",{armed:false})||!a.record("HOOK_IDLE",{armed:false}))process.exit(1);';
  var child=cp.spawn(process.execPath,['-e',code],{stdio:'inherit'});
  child.on('error',function(e){throw e;});
  child.on('close',function(exit){
    assert.strictEqual(exit,0);finished++;
    if(finished===total){var all=files(path.join(parallel,B));assert.strictEqual(all.length,total);all.forEach(function(f){assert.strictEqual(rows(f).length,2);});remove(dir);console.log('Boot audit: six concurrent writers retain independent complete records on '+process.version);}
  });
}
process.on('exit',function(){assert.strictEqual(finished,total);});
