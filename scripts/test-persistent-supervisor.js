'use strict';
// Thực thi Supervisor thật trong máy ảo JS. Không gọi TV, không ghi hệ thống.
var assert=require('assert'),fs=require('fs'),vm=require('vm'),EE=require('events').EventEmitter;
var src=fs.readFileSync('tv/configd-supervisor.js','utf8').replace(/^#![^\n]*\n/,'\n');
var D='/home/root/lg-tv-vibehack',P=D+'/configd-permanent-enabled',S=D+'/configd-persistent-session',F=D+'/legacy-v8-smart-persistent',L='/tmp/infiniti-configd-supervisor.lock';
var B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',M='com.webos.app.miracast',W='com.webos.app.connectionwizard',LIVE='com.webos.app.livetv',HOME='com.infinitimoney.tvhome';
function fixture(o){
 var now=20,files={},children=[],tasks=[],signals=[],renders=0,fg=[],last=HOME,stuck=false,mod={exports:{}},proc={pid:123,uptime:function(){return now;},exitCode:0};
 [P,S,F,L,D+'/legacy-v8-smart-return'].forEach(function(k){files[k]=true;});
 function FakeDate(){return new Date(100000+now*1000);}FakeDate.now=function(){return 100000+now*1000;};
 function clear(t){if(t)t.canceled=true;}
 function schedule(fn,ms){var t={at:now+ms/1000,fn:fn,canceled:false};tasks.push(t);return t;}
 function drain(){var n=0;while(tasks.length){assert(++n<200,'timer loop');tasks.sort(function(a,b){return a.at-b.at;});var t=tasks.shift();if(t.canceled)continue;now=t.at;t.fn();}}
 var fake={existsSync:function(k){return !!files[k];},openSync:function(k,m){return 1;},closeSync:function(){},fsyncSync:function(){},unlinkSync:function(k){if(!files[k]){var e=Error('missing');e.code='ENOENT';throw e;}delete files[k];},rmdirSync:function(k){delete files[k];},statSync:function(){return {mtime:new Date(100000+now*1000)};}};
 var cfg={preflight:function(){return {hard:[],wait:[]};},identity:function(){return '10';},bootId:function(){return B;},validBoot:function(){return true;},read:function(cb){cb(null,false);}};
 function spawn(bin,args){assert(!children.some(function(c){return !c.exited;}),'không có hai Guardian');assert.strictEqual(args[1],'guardian');var c=new EE();c.pid=124+children.length;c.args=args;c.exited=false;c.kill=function(sig){signals.push(sig);};children.push(c);files['/tmp/infiniti-configd-pulse-'+c.pid]=true;return c;}
 function luna(uri,v,cb){if(uri.indexOf('getPowerState')>=0)return cb(null,{state:'Active'});if(stuck)return;last=fg.length?fg.shift():last;cb(null,{appId:last});}
 var req=function(n){if(n==='fs')return fake;if(n==='child_process')return {spawn:spawn};if(n==='./configd-home.js')return cfg;if(n==='./boot-audit.js')return {record:function(){},reason:function(){return 'TEST';}};if(n==='./smart-launch-guard.js')return {clear:function(){return true;}};if(n==='./network-safe-probe.js')return {sample:function(cb){cb(null,{powered:true,connected:!o.networkFail});}};if(n==='./legacy-luna.js')return {luna:luna,smartRender:function(guard,expected,cb){assert.strictEqual(expected,false);assert(guard());renders++;last=HOME;cb(o.renderFail?Error('render fail'):null);}};if(n==='./permanent-policy.js'||n==='./smart-return.js'||n==='./persistent-return.js')return require('../tv/'+n.slice(2));throw Error(n);};
 vm.runInNewContext(src+'\nlifecycle=function(){return {hard:[],wait:[]};};locked=true;markerOwned=true;persistentMode=true;module.exports.fixture=activate;module.exports.stop=stop;',{module:mod,process:proc,Date:FakeDate,console:{log:function(){}},setInterval:function(){return {};},clearInterval:clear,setTimeout:schedule,clearTimeout:clear,require:req});
 mod.exports.fixture();
 function handoff(code,target){var c=children[children.length-1];c.exited=true;fg=o.noProof?[HOME]:o.earlyExit?[LIVE,LIVE]:[target,LIVE,LIVE];last=target;stuck=!!o.stuck;c.emit('exit',code,null);assert(!files['/tmp/infiniti-configd-pulse-'+c.pid]);if(o.cancel)delete files[P];drain();}
 return {handoff:handoff,children:children,files:files,renders:function(){return renders;},stop:mod.exports.stop};
}
var a=fixture({});a.handoff(43,M);assert.strictEqual(a.children.length,2);assert.strictEqual(a.children[1].args[6],'1');assert(a.files[P]);a.handoff(44,W);assert.strictEqual(a.children.length,3);assert.strictEqual(a.children[2].args[6],'2');a.handoff(43,M);assert.strictEqual(a.children.length,4);a.handoff(44,W);assert.strictEqual(a.children.length,4);assert(!a.files[P]);assert.strictEqual(a.renders(),3);
[{cancel:true},{networkFail:true},{noProof:true},{renderFail:true},{stuck:true}].forEach(function(o){var x=fixture(o);x.handoff(44,W);assert.strictEqual(x.children.length,1);assert(!x.files[P]);assert(!x.files[S]);});
[43,44].forEach(function(code){var x=fixture({earlyExit:true});x.handoff(code,code===43?M:W);assert.strictEqual(x.children.length,2);assert.strictEqual(x.renders(),1);assert(x.files[P]);});
a=fixture({});a.handoff(0,M);assert.strictEqual(a.children.length,1);assert(!a.files[P]);assert.strictEqual(a.renders(),0);
console.log('Supervisor thật: nhiều thế hệ tuần tự, mã 43/44, giới hạn, hủy, mất mạng, lỗi render, treo Luna — đạt');
