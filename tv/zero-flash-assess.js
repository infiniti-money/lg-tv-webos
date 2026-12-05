#!/usr/bin/env node
/* Công cụ đánh giá ngoại tuyến, ES5/Node 0.12. Không điều khiển TV. */
'use strict';
var fs=require('fs');
var CASES=['cold-boot','standby','home','app-exit'];
function finite(n){return typeof n==='number'&&isFinite(n);}
function assess(discovery, trials){
  var d=discovery||{}, decisions=d.decisions||{}, blockers=[], routes=[];
  if (!d.version) blockers.push('FIRMWARE_UNKNOWN');
  if (!d.mounts||d.mounts.available!==true) blockers.push('MOUNT_INVENTORY_UNKNOWN');
  if (d.mounts&&d.mounts.homeTargets&&d.mounts.homeTargets.length) blockers.push('EXISTING_HOME_MOUNT');
  if (!Array.isArray(d.compositor)||!d.compositor.length) blockers.push('COMPOSITOR_UNKNOWN');
  else if (d.compositor.some(function(c){return !c.mountinfoRead||c.namespace==='unverified'||!Array.isArray(c.homeMounts)||c.homeMounts.length;})) blockers.push('COMPOSITOR_MOUNT_UNVERIFIED_OR_PRESENT');
  if (!Array.isArray(d.conflicts)) blockers.push('CONFLICT_INVENTORY_UNKNOWN');
  else if (d.conflicts.length) blockers.push('EXISTING_MARKERS_REVIEW_REQUIRED');
  if (decisions.qmlPanel==='STRUCTURE_CANDIDATE') routes.push('QML_HASH_AND_CONTROLLER_REVIEW');
  if (decisions.keyFilters==='CONFIG_LIST_PRESENT') routes.push('ACTIVE_FILTER_CHAIN_REVIEW');
  if (decisions.executable==='FILE_PRESENT_ONLY') routes.push('HOME_EXECUTABLE_AND_SAM_REVIEW');
  if (!routes.length) routes.push('KEEP_V9_1_OBSERVER_NO_VERIFIED_SYSTEM_TARGET');
  var rows=Array.isArray(trials)?trials:[], invalid=0, seen={};
  var cases=CASES.map(function(c){
    var valid=[];
    rows.forEach(function(t){
      if (!t||t.scenario!==c) return;
      if (typeof t.id!=='string'||!t.id||seen[t.id]||
        !finite(t.fps)||t.fps<60||t.fps>1000||
        !finite(t.ribbonFrames)||t.ribbonFrames<0||Math.floor(t.ribbonFrames)!==t.ribbonFrames||
        typeof t.launcherReady!=='boolean'||typeof t.blackScreen!=='boolean') {invalid++;return;}
      seen[t.id]=true;valid.push(t);
    });
    var failures=valid.filter(function(t){return t.ribbonFrames>0||!t.launcherReady||t.blackScreen;}).length;
    return {scenario:c,samples:valid.length,failures:failures,
      maxRibbonMs:valid.length?Math.max.apply(null,valid.map(function(t){return t.ribbonFrames*1000/t.fps;})):null,
      result:failures?'FLASH_OR_REGRESSION':valid.length>=3?'NO_FLASH_REPORTED':'INSUFFICIENT_SAMPLES'};
  });
  rows.forEach(function(t){if(!t||CASES.indexOf(t.scenario)<0)invalid++;});
  return {scope:'offline analysis; manual frame counts are not independently verified',
    routes:routes,blockers:blockers,systemTakeover:'DISABLED',physicalInjection:'DISABLED',
    cases:cases,invalidSamples:invalid,
    visualEvidence:!invalid&&cases.every(function(c){return c.result==='NO_FLASH_REPORTED';})?'MANUAL_NO_FLASH_REPORTED_NOT_CERTIFIED':'NOT_VERIFIED'};
}
module.exports={assess:assess};
if(require.main===module){
  try{
    if(process.argv.length<3||process.argv.length>4)throw Error('Usage: node zero-flash-assess.js discovery.json [trials.json]');
    var read=function(p){if(fs.statSync(p).size>1024*1024)throw Error('Input too large');return JSON.parse(fs.readFileSync(p,'utf8'));};
    console.log(JSON.stringify(assess(read(process.argv[2]),process.argv[3]?read(process.argv[3]):null),null,2));
  }catch(e){console.error(e.message);process.exit(2);}
}
