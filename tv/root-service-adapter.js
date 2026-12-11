'use strict';
// Adapter LS2: chỉ dùng metadata sender của Message do binding cung cấp.
// Không dùng payload.sender, appId tự khai báo hoặc tên kết nối chưa xác minh.
// Chưa đăng ký trên TV: phải nghiệm thu binding và ACL webOS 3.x trước.
var APP='com.infinitimoney.tvhome';
function attach(service,dispatch,identity,uid){
 if(typeof uid!=='function'||uid()!==0)throw Error('ROOT_REQUIRED');
 if(!service||typeof service.register!=='function'||typeof identity!=='function'||typeof dispatch!=='function')throw Error('INVALID_BINDING');
 service.register('control',function(message){
  var sent=false;
  function reply(r){if(sent)return;sent=true;message.respond(r);}
  try{
   // identity là adapter tin cậy của nền tảng, không phải dữ liệu từ client.
   if(identity(message)!==APP)return reply({ok:false,error:'ACCESS_DENIED'});
   var v=message.payload;
   if(!v||typeof v!=='object'||Array.isArray(v)||Buffer.byteLength(JSON.stringify(v),'utf8')>1024)return reply({ok:false,error:'INVALID'});
   dispatch(APP,v,reply);
  }catch(e){reply({ok:false,error:'IPC_FAILURE'});}
 });
}
// Không suy đoán message.sender là appId trên firmware cũ.
// Binding chưa được xác minh phải từ chối mọi yêu cầu.
function unverifiedIdentity(){return null;}
module.exports={attach:attach,unverifiedIdentity:unverifiedIdentity};
