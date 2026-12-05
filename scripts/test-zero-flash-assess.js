'use strict';
var assert=require('assert'),assess=require('../tv/zero-flash-assess').assess;
var d={version:'05.70.45',mounts:{available:true,homeTargets:[]},
compositor:[{namespace:'mnt:[1]',mountinfoRead:true,homeMounts:[]}],conflicts:[],
decisions:{qmlPanel:'TARGET_MISSING',keyFilters:'BASE_CONFIG_MISSING',executable:'NO_VERIFIED_TARGET'}};
var empty=assess(d,[]);
assert.deepEqual(empty.routes,['KEEP_V9_1_OBSERVER_NO_VERIFIED_SYSTEM_TARGET']);
assert.equal(empty.systemTakeover,'DISABLED');
assert.equal(empty.visualEvidence,'NOT_VERIFIED');
assert.equal(assess({},[]).blockers.length,4);
d.decisions.qmlPanel='STRUCTURE_CANDIDATE';
d.decisions.keyFilters='CONFIG_LIST_PRESENT';
assert.deepEqual(assess(d,[]).routes,['QML_HASH_AND_CONTROLLER_REVIEW','ACTIVE_FILTER_CHAIN_REVIEW']);
d.conflicts=[{path:'/tmp/inputhook'}];
assert.ok(assess(d,[]).blockers.indexOf('EXISTING_MARKERS_REVIEW_REQUIRED')>=0);
var trials=[];
['cold-boot','standby','home','app-exit'].forEach(function(s){for(var i=0;i<3;i++)trials.push({id:s+i,scenario:s,fps:120,ribbonFrames:0,launcherReady:true,blackScreen:false});});
assert.equal(assess(d,trials).visualEvidence,'MANUAL_NO_FLASH_REPORTED_NOT_CERTIFIED');
assert.equal(assess(d,trials).systemTakeover,'DISABLED');
trials[0].ribbonFrames=180;
assert.equal(assess(d,trials).cases[0].maxRibbonMs,1500);
assert.equal(assess(d,trials).visualEvidence,'NOT_VERIFIED');
trials[0].ribbonFrames=0;trials[0].blackScreen=true;
assert.equal(assess(d,trials).cases[0].result,'FLASH_OR_REGRESSION');
trials[0].blackScreen=false;trials.push(trials[0]);
assert.equal(assess(d,trials).invalidSamples,1);
assert.equal(assess(d,trials).visualEvidence,'NOT_VERIFIED');
console.log('Zero Flash assessment fixtures passed; no system writes or hardware certification.');
