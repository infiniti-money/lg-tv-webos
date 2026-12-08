'use strict';
var fs=require('fs'),D='/home/root/lg-tv-vibehack',J=D+'/configd-home-transaction';
function exists(p){return fs.existsSync(p);}
function clear(){
  return !['/var/luna/preferences/webosbrew_failsafe','/tmp/inputhook','/var/lib/webosbrew/init.d/inputhook','/var/lib/webosbrew/init.d/97-homekey','/tmp/infiniti-update-lock','/tmp/infiniti-configd-recovery.lock',D+'/personal-backups/lock',D+'/home-enabled',D+'/auto-update-enabled',D+'/legacy-v8-enabled',D+'/legacy-v8-trial',D+'/legacy-v8-armed'].some(exists);
}
function lease(){
  if(!clear()||!exists(D+'/legacy-v8-permanent-wake')||!exists(D+'/configd-permanent-enabled')||!exists(D+'/legacy-v8-session')||!exists(J+'/active')||exists(J+'/stop')||!exists('/tmp/infiniti-configd-supervisor.lock')||!exists('/tmp/infiniti-legacy-v8-lock/pid'))return false;
  try{
    var c=require('./configd-home.js'),j=JSON.parse(fs.readFileSync(J+'/journal.json','utf8')),age=Date.now()-fs.statSync(J+'/heartbeat').mtime.getTime();
    var pulse=Date.now()-fs.statSync('/tmp/infiniti-configd-pulse-'+j.pid).mtime.getTime();
    return pulse>=0&&pulse<=12000&&c.valid(j)&&j.permanent===true&&c.validBoot(j.boot)&&c.bootId()===j.boot&&c.live(j.pid,j.start)&&age>=0&&age<4000;
  }catch(e){return false;}
}
function check(guard,expected,cb){
  var c=require('./configd-home.js'),luna=require('./legacy-luna.js').luna;
  if(!guard())return cb(Error('smart launch canceled'));
  c.read(function(e,v){
    if(e||v!==expected||!guard())return cb(Error('Configd state changed'));
    require('./network-safe-probe.js').sample(function(ne,n){
      if(ne||!n||!n.powered||!n.connected||!guard())return cb(Error('network unverified'));
      luna('luna://com.webos.service.tvpower/power/getPowerState',{},function(pe,p){
        if(pe||!p||p.state!=='Active'||!guard())return cb(Error('power not active'));
        luna('luna://com.webos.applicationManager/getForegroundAppInfo',{},function(fe,f){
          if(fe||!f||f.appId!=='com.webos.app.livetv'||!guard())return cb(Error('foreground changed'));
          cb(null);
        },null,1000);
      },null,1200);
    });
  });
}
module.exports={clear:clear,lease:lease,check:check};
