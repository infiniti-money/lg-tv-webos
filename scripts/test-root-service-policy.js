'use strict';
var assert=require('assert'),p=require('../tv/root-service-policy.js'),app='com.infinitimoney.tvhome',calls=[],state={},fail=false;
var run=p.create({state:function(cb){cb(null,state);},failsafe:function(){return fail;},run:function(cmd,cb){calls.push(cmd);cb(null);}});
function test(sender,v,ok){run(sender,v,function(r){assert.strictEqual(r.ok,ok);});}
test('other',{op:'status'},false);
test(app,{op:'status'},true);
test(app,{op:'set',key:'constructor',on:true},false);
test(app,{op:'set',key:'wallpaper',on:true,command:'sh'},false);
fail=true;test(app,{op:'set',key:'wallpaper',on:true},false);
fail=false;test(app,{op:'set',key:'wallpaper',on:true},true);
test(app,{op:'rescue'},false);
state.updating=true;test(app,{op:'rescue',confirm:true},false);
state={permanent:true};test(app,{op:'restore',confirm:true},false);
state={};test(app,{op:'rescue',confirm:true},true);
assert.deepStrictEqual(calls,['wallpaper-on','rescue']);
console.log('Root IPC policy fixtures passed');
