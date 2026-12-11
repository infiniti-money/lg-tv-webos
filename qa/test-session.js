'use strict';
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),s=require('./session');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'infiniti-qa-')),f=path.join(d,'session.json'),commit='a'.repeat(40);
try{
 s.save(f,{commit,device:'fixture',checks:[{id:'NETWORK_ONLINE',status:'PASS'}]});
 assert.equal(s.resume(f,commit,'fixture').checks[0].status,'RETEST');
 assert.throws(()=>s.resume(f,commit,'other'));
 assert.throws(()=>s.resume(f,'b'.repeat(40),'fixture'));
 console.log('Session fixtures passed');
}finally{fs.unlinkSync(f);fs.rmdirSync(d);}
