'use strict';
var assert=require('assert'), p=require('../tv/network-safe-policy.js');
['','UNKNOWN',null,'com.webos.app.connectionwizard','com.webos.app.miracast','com.webos.app.settings','com.webos.app.networksettings'].forEach(function(id){assert.strictEqual(p.protectedForeground(id),true);});
['com.webos.app.livetv','com.infinitimoney.tvhome','youtube.leanback.v4'].forEach(function(id){assert.strictEqual(p.protectedForeground(id),false);});
function fixture(power,connected){return '/net/connman/technology/wifi\n Powered = '+power+'\n Connected = '+connected+'\n/net/connman/technology/ethernet\n Powered = True\n Connected = True';}
assert.deepEqual(p.parseTechnologies(fixture('True','False')),{powered:true,connected:false});
assert.deepEqual(p.parseTechnologies(fixture('False','False')),{powered:false,connected:false});
assert.strictEqual(p.parseTechnologies('bad'),null);
assert.strictEqual(p.degraded({powered:true,connected:true},{powered:true,connected:false}),true);
assert.strictEqual(p.degraded({powered:true,connected:false},{powered:true,connected:false}),false);
assert.strictEqual(p.degraded({powered:false,connected:false},{powered:false,connected:false}),false);
assert.strictEqual(p.degraded(null,null),true);
console.log('Network safe policy fixtures passed');
