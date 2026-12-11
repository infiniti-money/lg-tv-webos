'use strict';
var assert=require('assert'),p=require('../tv/smart-return.js'),M='com.webos.app.miracast',W='com.webos.app.connectionwizard',L='com.webos.app.livetv';
assert.strictEqual(p.exitCode(M),43);assert.strictEqual(p.exitCode(W),44);assert.strictEqual(p.exitCode(''),0);assert.strictEqual(p.target(44),W);
function scenario(target,seq,expected,cancelAt,failLaunch,verifiedHandoff){
  var t=0,n=0,launches=0,finished=0;
  p.run({target:target,verifiedHandoff:verifiedHandoff,now:function(){return t;},guard:function(){return n!==cancelAt;},sample:function(cb){var v=seq.shift();n++;cb(v instanceof Error?v:null,v);},schedule:function(fn){t+=1;fn();},launch:function(cb){launches++;cb(failLaunch?Error('launch failed'):null);}},function(){finished++;});
  assert.strictEqual(launches,expected);assert.strictEqual(finished,1);
}
scenario(M,[M,M,'',L,L],1);scenario(W,[W,'',L,L],1);
scenario(M,[L,L],0);scenario(M,[M,'UNKNOWN',L,L],0);scenario(M,[M,W,L,L],0);scenario(M,[M,Error('Luna down'),L,L],0);
scenario(M,[M,L,L],0,3);scenario(M,[M,L,L,L],1,undefined,true);
assert.strictEqual(p.transition({last:0,end:120,target:M,seen:true,count:1},L,9).done,true);
assert.strictEqual(p.transition({last:119,end:120,target:M,seen:true,count:1},L,120).done,true);
scenario(M,[L,L],1,undefined,false,M);
scenario(W,[L,L],1,undefined,false,W);
scenario(M,[L,L],0,undefined,false,W);
scenario(M,['UNKNOWN',L,L],0,undefined,false,M);
scenario(M,[L,L],0,2,false,M);
console.log('Smart Return exact-app, rollback observation, cancellation and one-shot fixtures passed');
