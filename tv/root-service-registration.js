'use strict';
// Đăng ký endpoint LS2 thử nghiệm; không sửa ACL, firmware hoặc mở socket TCP.
// Binding webOS 3.x phải được kiểm chứng trước khi cấp quyền thao tác.
var adapter=require('./root-service-adapter.js');
var NAME='com.infinitimoney.tvhome.root.service';
function register(Service,uid){
 if(typeof uid!=='function'||uid()!==0)throw Error('ROOT_REQUIRED');
 if(typeof Service!=='function')throw Error('LS2_UNAVAILABLE');
 var service=new Service(NAME);
 // Giai đoạn P1 chỉ đăng ký endpoint từ chối mọi caller.
 // Không kết nối dispatcher đặc quyền cho tới khi xác minh metadata/ACL.
 adapter.attach(service,function(sender,payload,reply){reply({ok:false,error:'NOT_ACTIVATED'});},adapter.unverifiedIdentity,uid);
 return service;
}
if(require.main===module){
 if(process.argv.length!==3||process.argv[2]!=='--probe-registration')throw Error('EXPLICIT_PROBE_REQUIRED');
 if(typeof process.getuid!=='function'||process.getuid()!==0)throw Error('ROOT_REQUIRED');
 register(require('webos-service'),process.getuid);
 console.log('LS2 registration requested; privileged operations disabled');
}
module.exports={register:register,name:NAME};
