'use strict';
// Real shell, flock, run-parts, process ancestry, FD200, detached worker on Linux.
// All paths and Luna are isolated; no root or hardware access.
var fs=require('fs'),cp=require('child_process'),assert=require('assert'),os=require('os'),path=require('path');
var dir=path.join(os.tmpdir(),'infiniti-hook-test-'+process.pid),init=dir+'/init.d',startup=dir+'/startup.sh',hook=init+'/infiniti-configd-supervisor',mark=dir+'/webosbrew_startup',flag=dir+'/failsafe',data=dir+'/data',log=dir+'/supervisor.log',guard=dir+'/guardian-ran',early=dir+'/early',policy=path.resolve('tv/permanent-policy.js');
fs.mkdirSync(dir,448);fs.mkdirSync(init,448);fs.mkdirSync(data,448);
function write(p,s,mode){fs.writeFileSync(p,s);if(mode)fs.chmodSync(p,mode);}
var source=fs.readFileSync('tv/configd-supervisor.js','utf8');
[['/home/root/lg-tv-vibehack',data],['/tmp/webosbrew_startup',mark],['/var/luna/preferences/webosbrew_failsafe',flag],['/var/lib/webosbrew/init.d',init],['/var/lib/webosbrew/startup.sh',startup],['/tmp/infiniti-configd-supervisor.lock',dir+'/supervisor.lock'],['/tmp/infiniti-configd-boot-proof.json',dir+'/proof.json'],['/tmp/infiniti-configd-supervisor.log',log],['/tmp/infiniti-configd-pulse-',dir+'/pulse-'],['/usr/bin/node',process.execPath],["require('./permanent-policy.js')","require("+JSON.stringify(policy)+")"]].forEach(function(p){source=source.split(p[0]).join(p[1]);});
source=source.replace(/process\.getuid\(\)!==0/g,'false');
write(data+'/configd-supervisor.js',source);
write(data+'/boot-audit.js','module.exports=require('+JSON.stringify(path.resolve('tv/boot-audit.js'))+').create({directory:'+JSON.stringify(data+'/audit')+'});module.exports.reason=require('+JSON.stringify(path.resolve('tv/boot-audit.js'))+').reason;');
write(data+'/configd-permanent-enabled','armed');
write(data+'/network-safe-policy.js',fs.readFileSync('tv/network-safe-policy.js','utf8'));
write(data+'/network-safe-probe.js',"exports.sample=function(cb){cb(null,{powered:true,connected:true});};");
write(data+'/legacy-luna.js',"exports.luna=function(u,p,cb){cb(null,{state:'Active',appId:'test.app'});};");
write(data+'/configd-home.js',"var fs=require('fs');exports.bootId=function(){return fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();};exports.validBoot=function(b){return /^[0-9a-f-]{36}$/.test(b);};exports.identity=function(p){return '1';};exports.preflight=function(){return {hard:[],wait:[]};};exports.read=function(cb){cb(null,false);};if(require.main===module){if(fs.existsSync("+JSON.stringify(flag)+")||fs.existsSync("+JSON.stringify(mark+'.lock')+")){fs.writeFileSync("+JSON.stringify(early)+",'bad');process.exit(1);}fs.writeFileSync("+JSON.stringify(guard)+",'ok');}");
write(hook,'#!/bin/sh\n"'+process.execPath+'" "'+data+'/configd-supervisor.js" capture-hook >> "'+log+'" 2>&1 </dev/null\nexit $?\n',448);
var runParts=process.env.INFINITI_TEST_BUSYBOX==='1'?'busybox run-parts':'run-parts';
write(startup,'#!/bin/bash\nset -e\nexec 200>"'+mark+'.lock"\nflock -x -n 200\ntrap \'rm -f "'+mark+'.lock"\' EXIT\ntouch "'+mark+'" "'+flag+'"\n'+runParts+' "'+init+'" 200>&-\ntest ! -e "'+guard+'"\nsleep 2\ntest ! -e "'+guard+'"\nrm -f "'+flag+'"\n',448);
var child=cp.spawn('/bin/bash',[startup],{stdio:'ignore'}),done=false,attempt=0;
function cleanup(){try{cp.spawnSync('rm',['-rf',dir]);}catch(e){}}
child.on('error',function(e){cleanup();throw e;});
child.on('exit',function(code){
 try{assert.strictEqual(code,0,'startup must return without deadlock');}catch(e){if(fs.existsSync(log))console.error(fs.readFileSync(log,'utf8'));cleanup();throw e;}
 function poll(){
  if(fs.existsSync(guard)){
   var l=fs.readFileSync(log,'utf8');assert.ok(l.indexOf('normal Homebrew startup verified')>=0);assert.ok(l.indexOf('readiness sample 2/2')>=0);assert.ok(!fs.existsSync(early));
   // Wait until detached worker has finished its bounded recovery.
   if(!fs.existsSync(dir+'/supervisor.lock')){done=true;cleanup();console.log('Real Homebrew hook process ('+runParts+'): detached, FD200 released, startup returns, guardian only after readiness 2/2');return;}
  }
  if(++attempt>100){if(fs.existsSync(log))console.error(fs.readFileSync(log,'utf8'));cleanup();throw Error('real hook worker timed out');}
  setTimeout(poll,100);
 }
 poll();
});
process.on('exit',function(){assert.ok(done,'hook process fixture incomplete');});
