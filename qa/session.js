'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
function save(file,session){
 if(!session||!/^[a-f0-9]{40}$/.test(session.commit||'')||typeof session.device!=='string'||!Array.isArray(session.checks))throw Error('Phiên không hợp lệ');
 const tmp=file+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';
 const fd=fs.openSync(tmp,'wx',0o600);
 try{fs.writeFileSync(fd,JSON.stringify(session,null,2));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 try{fs.renameSync(tmp,file);}catch(e){fs.unlinkSync(tmp);throw e;}
}
function resume(file,commit,device){
 const s=JSON.parse(fs.readFileSync(file,'utf8'));
 if(s.commit!==commit||s.device!==device||!Array.isArray(s.checks))throw Error('Phiên không khớp commit hoặc thiết bị');
 return {...s,checks:s.checks.map(c=>({...c,previousStatus:c.status,status:'RETEST'}))};
}
module.exports={save,resume};
