'use strict';
var assert=require('assert'),p=require('./permanent-monitor-sample.js');
assert.deepEqual(p.cpu('cpu 10 2 3 30 5 1 2 0\ncpu0 0'),{total:53,idle:35});
assert.strictEqual(p.percent({total:100,idle:80},{total:200,idle:160}),20);
assert.strictEqual(p.percent({total:100,idle:80},{total:100,idle:80}),null);
assert.strictEqual(p.cpu('bad'),null);
var good={disableHome:true,journal:true,active:true,permanent:true,guardianAlive:true,heartbeatFresh:true,wifiPowered:true,wifiConnected:true,wake:false,sameBoot:true,gapSeconds:10,memAvailableKiB:400000};
assert.strictEqual(p.healthy(good),true);
Object.keys(good).forEach(function(k){
  var x={};Object.keys(good).forEach(function(y){x[y]=good[y];});
  x[k]=k==='wake'?true:k==='gapSeconds'?21:k==='memAvailableKiB'?null:false;
  assert.strictEqual(p.healthy(x),false,k);
});
console.log('Permanent monitor read-only classification fixtures passed');
