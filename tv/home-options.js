'use strict';
// Phiên điều khiển cục bộ do root cấp, không mở LAN và không chạy lệnh tùy ý.
var fs=require('fs'),http=require('http'),crypto=require('crypto'),cp=require('child_process');
var D='/home/root/lg-tv-vibehack',F=D+'/legacy-v8-',P=D+'/configd-permanent-enabled',J=D+'/configd-home-transaction',S=D+'/configd-persistent-session',L='/tmp/infiniti-configd-supervisor.lock';
var controls={'permanent':['permanent-arm','permanent-off'],'smart-return':['smart-return-on','smart-return-off'],'smart-persistent':['smart-persistent-on','smart-persistent-off'],'permanent-wake':['permanent-wake-on','permanent-wake-off'],'wallpaper':['wallpaper-on','wallpaper-off'],'auto-update':['auto-update-on','auto-update-off']};
function action(k,on){return typeof k==='string'&&typeof on==='boolean'&&Object.prototype.hasOwnProperty.call(controls,k)?controls[k][on?0:1]:null;}
function snapshot(exists){var s={};['armed','trial','enabled','wake','smart-return','smart-persistent','permanent-wake','wallpaper','ribbon','fast'].forEach(function(k){s[k]=exists(F+k);});s.permanent=exists(P);s.active=exists(J+'/active');s.journal=exists(J);s.supervisor=exists(L);s.persistentSession=exists(S);s['auto-update']=exists(D+'/auto-update-enabled');s.background=exists(D+'/boot-services-enabled');s.updating=exists('/tmp/infiniti-update-lock');s.backupBusy=exists(D+'/personal-backups/lock');return s;}
function allowed(k,on,s){if(!action(k,on))return false;if(!on)return true;if(s.backupBusy)return false;
 if(k==='auto-update')return !s.permanent&&!s.active&&!s.journal&&!s.supervisor&&!s.persistentSession&&!s.armed&&!s.trial&&!s.enabled&&!s.updating;
 if(k==='permanent')return !s['auto-update']&&!s.updating&&!s.active&&!s.journal&&!s.supervisor&&!s.armed&&!s.trial&&!s.enabled;
 if(k==='smart-return')return s.permanent&&!s.armed&&!s.trial&&!s.enabled;
 if(k==='smart-persistent')return s.permanent&&s['smart-return']&&!s.active&&!s.journal&&!s.supervisor&&!s.persistentSession&&!s.wake&&!s['permanent-wake'];
 if(k==='permanent-wake')return s.permanent&&!s['smart-persistent']&&!s.persistentSession&&!s.wake;
 return k==='wallpaper';
}
function serve(){
 if(process.getuid()!==0)throw Error('Cần quyền root');
 var code=crypto.randomBytes(12).toString('hex'),until=process.uptime()+600,busy=false,fail=0,server;
 function same(a,b){if(typeof a!=='string'||a.length!==b.length)return false;var x=0;for(var i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
 function state(cb){require('./configd-home.js').read(function(e,v){var s=snapshot(fs.existsSync);s.disableHome=e?null:v;cb(s);});}
 server=http.createServer(function(req,res){
  function send(c,v){res.writeHead(c,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'null','Connection':'close'});res.end(JSON.stringify(v));}
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:9091'||req.headers.origin!=='null'||req.method!=='POST'||req.url!=='/home-options'||process.uptime()>=until||fail>=5)return send(403,{error:'Phiên không khả dụng'});
  var chunks=[],len=0,done=false;req.socket.setTimeout(4000,function(){req.socket.destroy();});
  req.on('data',function(b){if(done)return;len+=b.length;if(len>1024){done=true;send(413,{error:'Yêu cầu quá lớn'});return;}chunks.push(b);});
  req.on('end',function(){if(done)return;done=true;if(process.uptime()>=until||fail>=5)return send(403,{error:'Phiên hết hạn'});
   var v;try{v=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch(e){return send(400,{error:'Yêu cầu không hợp lệ'});}
   if(!v||!same(v.code,code)){fail++;return send(403,{error:'Mã không đúng'});}
   if(busy)return send(409,{error:'Đang xử lý'});
   // Thời hạn đọc thân yêu cầu khác thời hạn thao tác đã xác thực.
   req.socket.setTimeout(120000);
   if(v.op==='status'&&Object.keys(v).length===2){busy=true;return state(function(s){busy=false;send(200,{state:s});});}
   if(Object.keys(v).length===2&&['backup','restore','rescue','background-off'].indexOf(v.op)>=0){
     var a={'backup':'personal-backup','restore':'personal-restore','rescue':'rescue','background-off':'background-off'}[v.op],ss=snapshot(fs.existsSync);
     if(ss.backupBusy)return send(409,{error:'Đang sao lưu hoặc phục hồi; không thực hiện thao tác đồng thời'});
     if(ss.updating)return send(409,{error:'Đang cài cập nhật; không ngắt giữa chừng'});
     if(v.op==='backup'||v.op==='restore'){if(ss.permanent||ss.active||ss.journal||ss.supervisor||ss.wallpaper||ss.background||ss['auto-update'])return send(409,{error:'Tắt Home và dịch vụ nền trước'});}
     busy=true;return cp.execFile('/bin/sh',[D+'/legacy-home.sh',a],{maxBuffer:65536},function(e,stdout){state(function(z){busy=false;send(e?409:200,{state:z,error:e?'Chưa hoàn tất; xem nhật ký qua SSH':null,message:e?null:(v.op==='backup'?'Đã tạo bản sao lưu':v.op==='restore'?'Đã phục hồi; mở lại ứng dụng để xem thay đổi':v.op==='rescue'?'Đã thực hiện cứu hộ; xác minh trạng thái Home':'Đã tắt dịch vụ nền')});});});
   }
   if(v.op!=='set'||Object.keys(v).length!==4||!action(v.key,v.on))return send(400,{error:'Không hỗ trợ thao tác này'});
   if(!allowed(v.key,v.on,snapshot(fs.existsSync)))return send(409,{error:'Xung đột chế độ'});
   if(v.on&&fs.existsSync('/var/luna/preferences/webosbrew_failsafe'))return send(409,{error:'Đang ở chế độ phục hồi an toàn'});
   busy=true;cp.execFile('/bin/sh',[D+'/legacy-home.sh',action(v.key,v.on)],{maxBuffer:16384},function(e){state(function(s){busy=false;send(e?409:200,{state:s,error:e?'Lệnh bị chặn hoặc đang phục hồi':null});});});
  });
 });
 server.on('error',function(e){clearTimeout(t);console.error('Không mở được phiên tùy chọn: '+e.message);process.exitCode=1;});
 server.listen(9091,'127.0.0.1',function(){console.log('Mã phiên tùy chọn: '+code+' (10 phút; chỉ trên TV; Ctrl+C để đóng)');});
 var t=setTimeout(function(){server.close();},600000);
 server.on('close',function(){clearTimeout(t);});
}
if(require.main===module)serve();
module.exports={action:action,snapshot:snapshot,allowed:allowed};
