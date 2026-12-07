'use strict';
// Execute real recover() logic in VM with a fake filesystem/Luna; no TV or root.
var assert=require('assert'),vm=require('vm'),fs=require('fs'),path=require('path');
var src=fs.readFileSync('tv/configd-home.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack',J=D+'/configd-home-transaction',K='com.webos.surfacemanager.disableHome';
var A='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
function fixture(o){
 var files={},dirs={},writes=[],messages=[],value=true,p={exitCode:0},fds={},seq=0;
 dirs[D]=dirs[J]=true;files[J+'/journal.json']=JSON.stringify(o.journal||{original:false,pid:123,start:'9',boot:A});
 files[J+'/active']='yes';files[D+'/legacy-v8-session']='yes';
 if(o.lock)dirs[J+'/recover-lock']=true;
 if(o.mutex)dirs['/tmp/infiniti-configd-recovery.lock']=true;
 function err(code){var e=Error(code);e.code=code;throw e;}
 var fake={
   existsSync:function(k){return !!dirs[k]||Object.prototype.hasOwnProperty.call(files,k);},
   readFileSync:function(k){if(k==='/proc/sys/kernel/random/boot_id')return o.boot||B;if(k==='/proc/123/stat'&&o.live){var a=['S'];while(a.length<19)a.push('0');a.push('9');return '123 (guardian) '+a.join(' ');}if(!this.existsSync(k))return err('ENOENT');return files[k];},
   mkdirSync:function(k){if(this.existsSync(k))return err('EEXIST');dirs[k]=true;},
   rmdirSync:function(k){if(!dirs[k])return err('ENOENT');var prefix=k+'/';if(Object.keys(files).concat(Object.keys(dirs)).some(function(x){return x.indexOf(prefix)===0;}))return err('ENOTEMPTY');delete dirs[k];},
   unlinkSync:function(k){if(!Object.prototype.hasOwnProperty.call(files,k))return err('ENOENT');delete files[k];},
   openSync:function(k,mode){if(mode==='wx'&&this.existsSync(k))return err('EEXIST');if(mode==='wx')files[k]='';fds[++seq]=k;return seq;},
   writeSync:function(fd,s){files[fds[fd]]=s;},fsyncSync:function(){},closeSync:function(){}
 };
 function luna(uri,data,cb){if(uri.indexOf('setConfigs')>=0){writes.push(data.configs[K]);if(o.fail)return cb(Error('Configd unavailable'));value=data.configs[K];return cb(null,{});}var r={configs:{}};r.configs[K]=o.mismatch?true:value;cb(null,r);}
 var mod={exports:{}},req=function(n){if(n==='./boot-audit.js')return {record:function(){return true;},reason:require('../tv/boot-audit.js').reason};if(n==='fs')return fake;if(n==='child_process')return {};if(n==='./legacy-luna.js')return {luna:luna};if(n==='./permanent-policy.js')return require('../tv/permanent-policy.js');throw Error(n);};
 vm.runInNewContext(src,{require:req,module:mod,process:p,console:{log:function(s){messages.push(s);},error:function(s){messages.push(s);}},setTimeout:function(fn){fn();}});
 mod.exports.recover();
 return {writes:writes,journal:fake.existsSync(J),stop:fake.existsSync(J+'/stop'),active:fake.existsSync(J+'/active'),exit:p.exitCode,value:value,messages:messages};
}
var r=fixture({live:true,boot:B,lock:true});
assert.strictEqual(r.writes.length,1);assert.strictEqual(r.value,false);assert.strictEqual(r.journal,false);
r=fixture({live:true,boot:A});assert.strictEqual(r.writes.length,0);assert.strictEqual(r.stop,true);assert.strictEqual(r.journal,true);
r=fixture({fail:true});assert.strictEqual(r.writes.length,3);assert.strictEqual(r.journal,true);assert.strictEqual(r.exit,1);
r=fixture({mismatch:true});assert.strictEqual(r.writes.length,3);assert.strictEqual(r.journal,true);
r=fixture({journal:{original:true,pid:123,start:'9'}});assert.strictEqual(r.writes.length,0);assert.strictEqual(r.journal,true);
r=fixture({boot:A,lock:true});assert.strictEqual(r.writes.length,0);assert.strictEqual(r.journal,true);
r=fixture({mutex:true,lock:true});assert.strictEqual(r.writes.length,0);assert.strictEqual(r.journal,true);
console.log('Actual recover() fault fixtures: power loss/new boot, reused PID, live guardian, stale lock, Configd failure and invalid journal.');
