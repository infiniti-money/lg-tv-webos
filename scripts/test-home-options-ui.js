'use strict';
var assert=require('assert'),fs=require('fs'),vm=require('vm'),nodes={},calls=[],window={};
function node(id){if(!nodes[id])nodes[id]={value:'',disabled:false,textContent:'',events:{},attributes:{},addEventListener:function(k,f){this.events[k]=f;},setAttribute:function(k,v){this.attributes[k]=v;}};return nodes[id];}
var state={permanent:false,'smart-return':false,'smart-persistent':false,'permanent-wake':false,wallpaper:false,'auto-update':false,active:false,journal:false,disableHome:false};
function X(){this.status=200;}X.prototype.open=function(m,u){assert.strictEqual(m,'POST');assert.strictEqual(u,'http://127.0.0.1:9091/home-options');};X.prototype.setRequestHeader=function(){};X.prototype.send=function(data){var v=JSON.parse(data);calls.push(v);if(v.op==='set')state[v.key]=v.on;this.responseText=JSON.stringify({state:state});this.onload();};
vm.runInNewContext(fs.readFileSync('app/home-options.js','utf8'),{window:window,document:{getElementById:node},XMLHttpRequest:X,Date:Date});
window.INFINITI_HOME_OPTIONS_TAB(true);assert(node('homeOptPermanent').disabled);node('homeOptionsCode').value='0123456789abcdef01234567';node('homeOptionsRefresh').events.click();assert.strictEqual(calls.length,1);assert.strictEqual(node('homeOptPermanent').attributes['aria-checked'],'false');
node('homeOptPermanent').events.click();assert.strictEqual(calls.length,1);node('homeOptPermanent').events.click();assert.strictEqual(calls.length,2);assert.strictEqual(calls[1].key,'permanent');assert.strictEqual(calls[1].on,true);assert.strictEqual(node('homeOptPermanent').attributes['aria-checked'],'true');
node('homeBackup').events.click();assert.strictEqual(calls.length,2);node('homeBackup').events.click();assert.strictEqual(calls[2].op,'backup');
window.INFINITI_HOME_OPTIONS_TAB(false);assert.strictEqual(node('homeOptionsCode').value,'');assert(node('homeOptPermanent').disabled);node('homeOptPermanent').events.click();assert.strictEqual(calls.length,3);
var html=fs.readFileSync('app/index.html','utf8');assert(html.indexOf('options-session')>=0);assert(html.indexOf('homeOptPersistent')>=0);assert(!/id="homeOpt(Armed|Trial|Enabled|LegacyWake)"/.test(html));
console.log('Công tắc Home: trạng thái thật, xác nhận hai lần và xóa mã khi rời trang — đạt');
