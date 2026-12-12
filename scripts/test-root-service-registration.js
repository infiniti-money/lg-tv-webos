'use strict';
var assert=require('assert'),r=require('../tv/root-service-registration.js'),count=0,handler;
function Service(name){count++;assert.strictEqual(name,r.name);this.register=function(method,h){assert.strictEqual(method,'control');handler=h;};}
assert.throws(function(){r.register(Service,function(){return 1000;});},/ROOT_REQUIRED/);
assert.throws(function(){r.register(null,function(){return 0;});},/LS2_UNAVAILABLE/);
assert.strictEqual(count,0);
r.register(Service,function(){return 0;});
assert.strictEqual(count,1);
handler({sender:'com.infinitimoney.tvhome',payload:{op:'rescue',confirm:true},respond:function(v){assert.strictEqual(v.error,'ACCESS_DENIED');}});
console.log('Registration fixtures passed; hardware registration not tested');
