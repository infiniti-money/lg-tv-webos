'use strict';
var assert=require('assert'),vm=require('vm'),fs=require('fs'),source=fs.readFileSync('tv/smart-launch-guard.js','utf8');
function fixture(o){
  var calls=[],mod={exports:{}},permitted=true;
  vm.runInNewContext(source,{module:mod,require:function(n){
    if(n==='fs')return {existsSync:function(){return false;}};
    if(n==='./configd-home.js')return {read:function(cb){calls.push('config');cb(null,o.config);}};
    if(n==='./network-safe-probe.js')return {sample:function(cb){calls.push('network');if(o.cancel)permitted=false;cb(null,{powered:true,connected:o.wifi});}};
    if(n==='./legacy-luna.js')return {luna:function(uri,p,cb){if(uri.indexOf('getPowerState')>=0){calls.push('power');return cb(null,{state:o.power});}calls.push('fg');cb(null,{appId:o.fg});}};
    throw Error(n);
  }});
  var result;mod.exports.check(function(){return permitted;},o.expected,function(e){result=e||null;});
  return {ok:result===null,calls:calls.join(',')};
}
var live='com.webos.app.livetv';
assert.deepEqual(fixture({expected:false,config:false,wifi:true,power:'Active',fg:live}),{ok:true,calls:'config,network,power,fg'});
assert.deepEqual(fixture({expected:true,config:false,wifi:true,power:'Active',fg:live}),{ok:false,calls:'config'});
assert.deepEqual(fixture({expected:false,config:false,wifi:false,power:'Active',fg:live}),{ok:false,calls:'config,network'});
assert.deepEqual(fixture({expected:false,config:false,wifi:true,power:'Active',fg:live,cancel:true}),{ok:false,calls:'config,network'});
assert.deepEqual(fixture({expected:false,config:false,wifi:true,power:'Standby',fg:live}),{ok:false,calls:'config,network,power'});
assert.deepEqual(fixture({expected:false,config:false,wifi:true,power:'Active',fg:'com.webos.app.connectionwizard'}),{ok:false,calls:'config,network,power,fg'});
console.log('Smart launch: Configd readback, Wi-Fi, power, foreground and cancellation fixtures passed');
