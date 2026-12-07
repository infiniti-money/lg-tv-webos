'use strict';
var assert=require('assert'),p=require('../tv/persistent-return.js'),sr=require('../tv/smart-return.js');
assert(p.budget([],0));assert(!p.budget([1,2,3],4));assert(p.budget([1,2,3],601));assert(!p.budget([1,2,3,4,5,6,7,8],700));assert(!p.budget([2,1],3));assert(!p.budget([3],2));
function gate(fail,cancel){var t=0,n=0,calls=0,error;p.stable(function(cb){n++;cb(null,n!==fail);},function(){return n!==cancel;},function(){return t;},function(fn,ms){t+=ms/1000;fn();},function(e){calls++;error=e;});assert.strictEqual(calls,1);return {n:n,error:error,t:t};}
var r=gate();assert.ifError(r.error);assert.strictEqual(r.n,3);assert.strictEqual(r.t,5);assert(gate(2).error);assert(gate(0,2).error);
function trace(seq,fail){var result,t=0;sr.run({target:'com.webos.app.miracast',now:function(){return t;},guard:function(){return true;},sample:function(cb){cb(null,seq.shift());},schedule:function(fn){t++;fn();},launch:function(cb){cb(fail?Error('render'):null);}},function(e,s){result=s;});return result;}
assert.strictEqual(trace(['com.webos.app.livetv']),'canceled');assert.strictEqual(trace(['com.webos.app.miracast','com.webos.app.livetv','com.webos.app.livetv']),'rendered');assert.strictEqual(trace(['com.webos.app.miracast','com.webos.app.livetv','com.webos.app.livetv'],true),'failed');
console.log('Persistent Return policy: explicit render, bounded admission, cancellation and rate limits passed');
