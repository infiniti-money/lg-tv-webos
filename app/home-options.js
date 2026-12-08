(function(root){
'use strict';
var $=function(id){return document.getElementById(id);},fields=[['permanent','homeOptPermanent','Khởi động vĩnh viễn'],['smart-return','homeOptReturn','Tự quay về Home'],['smart-persistent','homeOptPersistent','Duy trì Home vĩnh viễn'],['permanent-wake','homeOptWake','Tự mở khi thức dậy'],['wallpaper','homeOptWallpaper','Dịch vụ hình nền'],['auto-update','homeOptUpdate','Cập nhật tự động']],s=null,busy=false,active=false,serial=0,confirmKey='',confirmAt=0;
function render(){fields.forEach(function(f){var b=$(f[1]),on=!!(s&&s[f[0]]);b.disabled=!s||busy||!active;b.setAttribute('aria-checked',on?'true':'false');b.className=on?'homeOptionOn':'';b.textContent=f[2]+': '+(!s?'Chưa rõ':on?'Bật':'Tắt');});$('homeOptionsRefresh').disabled=busy;$('homeOptionsCode').disabled=busy;['homeBackup','homeRestore','homeRescue','homeBackgroundOff'].forEach(function(k){$(k).disabled=!s||busy||!active;});}
function msg(t){$('homeOptionsState').textContent=t;}
function validState(v){return v&&fields.every(function(f){return typeof v[f[0]]==='boolean';})&&typeof v.active==='boolean'&&typeof v.journal==='boolean'&&(v.disableHome===null||typeof v.disableHome==='boolean');}
function request(op,key,on){if(!active||busy)return;var code=$('homeOptionsCode').value;if(!/^[a-f0-9]{24}$/.test(code)){msg('Nhập mã phiên từ SSH.');return;}busy=true;render();var n=++serial,x=new XMLHttpRequest(),data={op:op,code:code},done=false;if(op==='set'){data.key=key;data.on=on;}
 function end(){if(done||n!==serial)return;done=true;busy=false;try{var r=JSON.parse(x.responseText);if(validState(r.state)){s=r.state;msg('Home LG: '+(s.disableHome===null?'Chưa rõ':s.disableHome?'Đang tạm nhường quyền':'Bình thường')+' · Quyền Home Infiniti: '+(s.active?'Đang hoạt động':'Chưa hoạt động')+' · Nhật ký: '+(s.journal?'Có':'Không')+(r.error?' · '+r.error:'')+(r.message?' · '+r.message:''));}else{s=null;msg(r.error||'Phiên bị từ chối hoặc hết hạn.');}}catch(e){s=null;msg('Không kết nối được phiên SSH.');}render();}
 try{x.open('POST','http://127.0.0.1:9091/home-options',true);x.timeout=120000;x.setRequestHeader('Content-Type','text/plain;charset=UTF-8');x.onload=end;x.onerror=end;x.ontimeout=end;x.send(JSON.stringify(data));}catch(e){end();}
}
function confirmChange(key,label,fn){var now=Date.now();if(confirmKey!==key||now<confirmAt||now-confirmAt>=10000){confirmKey=key;confirmAt=now;msg('Nhấn OK lần nữa trong 10 giây để xác nhận '+label+'. Không tự khởi động lại.');return;}confirmKey='';fn();}
fields.forEach(function(f){$(f[1]).addEventListener('click',function(){if(!s||busy||!active)return;var on=!s[f[0]];confirmChange(f[0]+':'+on,f[2]+' '+(on?'bật':'tắt'),function(){request('set',f[0],on);});});});
[['homeBackup','backup','tạo bản sao lưu'],['homeRestore','restore','phục hồi dữ liệu'],['homeRescue','rescue','cứu hộ'],['homeBackgroundOff','background-off','tắt dịch vụ nền']].forEach(function(f){$(f[0]).addEventListener('click',function(){if(!s||busy||!active)return;confirmChange(f[1],f[2],function(){request(f[1]);});});});
$('homeOptionsRefresh').addEventListener('click',function(){confirmKey='';request('status');});
$('homeOptionsCode').addEventListener('input',function(){serial++;busy=false;s=null;confirmKey='';render();});
root.INFINITI_HOME_OPTIONS_TAB=function(v){active=v;serial++;busy=false;s=null;confirmKey='';$('homeOptionsCode').value='';msg('Nhập mã phiên SSH để đọc trạng thái.');render();};
render();
})(window);
