'use strict';
var assert=require('assert'),a=require('../tv/root-service-adapter.js'),handler,calls=0;
var service={register:function(n,h){assert.strictEqual(n,'control');handler=h;}};
var app='com.infinitimoney.tvhome';
function dispatch(s,v,cb){calls++;assert.strictEqual(s,app);cb({ok:true});}
assert.throws(function(){a.attach(service,dispatch,a.unverifiedIdentity,function(){return 1000;});},/ROOT_REQUIRED/);
function invoke(payload,sender,ok){var count=0;handler({payload:payload,metadata:sender,respond:function(r){count++;assert.strictEqual(r.ok,ok);}});assert.strictEqual(count,1);}
a.attach(service,dispatch,a.unverifiedIdentity,function(){return 0;});
invoke({op:'status'},app,false);
// Metadata giả lập của binding, không phải bằng chứng xác thực trên TV.
a.attach(service,dispatch,function(m){return m.metadata;},function(){return 0;});
invoke({op:'status',sender:app},'other',false);
invoke({op:'status'},null,false);
invoke({op:'status'},app,true);
invoke({op:'status',data:new Array(1100).join('x')},app,false);
invoke([],app,false);
assert.strictEqual(calls,1);
console.log('LS2 adapter fixtures passed');
