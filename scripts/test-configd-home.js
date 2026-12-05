'use strict';
var assert=require('assert'),fs=require('fs'),h=require('../tv/legacy-luna.js'),c=require('../tv/configd-home.js');
assert(c.valid({original:false,pid:123,start:'123'}));
assert(!c.valid({original:true,pid:123,start:'123'}));
assert(!c.valid({original:false,pid:1,start:'123'}));
assert(!c.valid({original:false,pid:123,start:''}));
function scenario(value,err,fg,expected,results){
  var calls=[],done=0;
  h.resident('watch',function(cb){cb(null,{appId:fg});},function(cb){cb(err,value);},function(m,close,cb){calls.push(close);cb(results.shift()||null);},function(){return true;},function(e){assert.ifError(e);done++;});
  assert.strictEqual(JSON.stringify(calls),JSON.stringify(expected));assert.strictEqual(done,1);
}
scenario(true,null,'com.infinitimoney.tvhome',[false],[]);
scenario(false,null,'com.infinitimoney.tvhome',[true],[]);
scenario(true,Error('readback failed'),'com.infinitimoney.tvhome',[true],[]);
scenario(true,null,'UNKNOWN',[true],[]);
scenario(true,null,'unknown',[true],[]);
scenario(true,null,' ',[true],[]);
scenario(true,null,'youtube.leanback.v4',[false],[]);
scenario(true,null,'com.infinitimoney.tvhome',[false,true],[Error('no ACK')]);
var src=fs.readFileSync('tv/configd-home.js','utf8');
assert(src.indexOf('syncDir(D);owned=true')>=0);
assert(src.indexOf('syncDir(D);owned=true')<src.indexOf('watcher=cp.spawn'));
assert(src.indexOf('!heartbeatFresh()')>=0);
assert(src.indexOf('process.uptime()+180')>=0);
assert(src.indexOf('ROLLBACK FAILED; journal retained')>=0);
assert(src.indexOf('Baseline must be false')>=0);
console.log('Configd journal validation and resident routing fixtures passed; lifecycle hardware unverified.');

var calls=[],checks=0;
h.resident('watch',function(cb){cb(null,{appId:'com.infinitimoney.tvhome'});},
  function(cb){checks++;cb(null,checks===1);},
  function(m,close,cb){calls.push(close);cb(Error('no ACK'));},
  function(){return true;},function(e){assert.ok(e);assert.strictEqual(JSON.stringify(calls),'[false]');});
