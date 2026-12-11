'use strict';
// Bộ điều phối IPC độc lập transport. Adapter phải lấy sender từ LS2 đã xác thực,
// không lấy từ payload. Không đăng ký HTTP hoặc tự cấp quyền root.
var APP='com.infinitimoney.tvhome';
var policy=require('./home-options.js');
function create(d){
 var busy=false;
 return function(sender,v,cb){
  if(sender!==APP)return cb({ok:false,error:'ACCESS_DENIED'});
  if(!v||typeof v!=='object'||Array.isArray(v))return cb({ok:false,error:'INVALID'});
  var keys=Object.keys(v).sort().join(','),cmd=null;
  if(keys==='op'&&v.op==='status')return d.state(function(e,s){cb(e?{ok:false,error:'STATE_UNAVAILABLE'}:{ok:true,state:s});});
  if(busy)return cb({ok:false,error:'BUSY'});
  if(keys==='key,on,op'&&v.op==='set')cmd=policy.action(v.key,v.on);
  if(keys==='confirm,op'&&v.confirm===true&&['backup','restore','rescue','background-off'].indexOf(v.op)>=0)cmd={'backup':'personal-backup','restore':'personal-restore','rescue':'rescue','background-off':'background-off'}[v.op];
  if(!cmd)return cb({ok:false,error:'INVALID'});
  busy=true;
  function finish(r){busy=false;cb(r);}
  d.state(function(e,s){
   if(e||!s||s.backupBusy||s.updating)return finish({ok:false,error:'STATE_OR_LOCK'});
   if(v.op==='set'&&(!policy.allowed(v.key,v.on,s)||(v.on&&d.failsafe())))return finish({ok:false,error:'GUARD'});
   if((v.op==='backup'||v.op==='restore')&&(s.permanent||s.active||s.journal||s.supervisor||s.persistentSession||s.wallpaper||s.background||s['auto-update']))return finish({ok:false,error:'GUARD'});
   d.run(cmd,function(err){d.state(function(se,z){finish({ok:!err&&!se,state:se?null:z,error:err||se?'VERIFY_REQUIRED':null});});});
  });
 };
}
module.exports={create:create};
