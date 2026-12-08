'use strict';
// Mô phỏng HTTP thực tế, không mở cổng, không gọi lệnh root.
var fs=require('fs'),vm=require('vm'),assert=require('assert'),EE=require('events').EventEmitter,src=fs.readFileSync('tv/home-options.js','utf8'),calls=[],handler,mod={exports:{}},proc={getuid:function(){return 0;},uptime:function(){return time;}},time=0,code='0123456789abcdef01234567',server=new EE();
server.listen=function(port,host,cb){assert.strictEqual(port,9091);assert.strictEqual(host,'127.0.0.1');cb();};server.close=function(){};
var req=function(n){if(n==='fs')return {existsSync:function(){return false;}};if(n==='http')return {createServer:function(cb){handler=cb;return server;}};if(n==='crypto')return {randomBytes:function(){return new Buffer(code,'hex');}};if(n==='child_process')return {execFile:function(bin,args,opt,cb){calls.push([bin,args]);cb(null,'');}};if(n==='./configd-home.js')return {read:function(cb){cb(null,false);}};throw Error(n);};
vm.runInNewContext(src+'\nserve();',{module:mod,require:req,process:proc,Buffer:Buffer,console:{log:function(){},error:function(){}},setTimeout:function(){return 1;},clearTimeout:function(){}});
function send(body,opt){opt=opt||{};var r=new EE(),res={},out;r.method=opt.method||'POST';r.url='/home-options';r.headers={host:opt.host||'127.0.0.1:9091',origin:opt.origin||'null'};r.socket={remoteAddress:opt.ip||'127.0.0.1',setTimeout:function(){},destroy:function(){}};res.writeHead=function(c){out={status:c};};res.end=function(v){out.data=JSON.parse(v);};handler(r,res);r.emit('data',new Buffer(JSON.stringify(body)));r.emit('end');return out;}
assert.strictEqual(send({op:'status',code:code},{ip:'192.168.2.2'}).status,403);
assert.strictEqual(send({op:'status',code:code},{origin:'https://example.com'}).status,403);
assert.strictEqual(send({op:'status',code:'bad'}).status,403);
assert.strictEqual(send({op:'status',code:code}).status,200);
assert.strictEqual(send({op:'set',code:code,key:'reboot',on:true}).status,400);
assert.strictEqual(send({op:'set',code:code,key:'smart-persistent',on:true}).status,409);
assert.strictEqual(send({op:'set',code:code,key:'permanent',on:true}).status,200);
assert.strictEqual(calls.length,1);assert.strictEqual(calls[0][0],'/bin/sh');assert.strictEqual(calls[0][1][1],'permanent-arm');
time=601;assert.strictEqual(send({op:'status',code:code}).status,403);assert.strictEqual(calls.length,1);
console.log('Phiên tùy chọn: từ chối LAN, origin, mã sai, lệnh lạ, xung đột và hết hạn — đạt');
