'use strict';
var assert=require('assert'),p=require('../tv/permanent-policy.js'),c=require('../tv/configd-home.js'),cp=require('child_process');
function check(sequence,limit,expected){
 var i=0,t=0,logs=[],done=0;
 p.readiness(function(cb){var n=sequence[Math.min(i++,sequence.length-1)];cb(n);},function(){return t;},function(fn){t++;fn();},function(e){done++;assert.strictEqual(e?e.message:'ok',expected);},function(s){logs.push(s);},limit);
 assert.strictEqual(done,1);return logs;
}
var ok={hard:[],wait:[]},wait={hard:[],wait:['POWER_NOT_ACTIVE']},hard={hard:['HOME_BREW_FAILSAFE'],wait:[]};
assert.strictEqual(check([ok,wait,ok,ok],90,'ok').join('|'),'readiness sample 1/2|waiting: POWER_NOT_ACTIVE|readiness sample 1/2|readiness sample 2/2');
check([wait],3,'adaptive readiness timeout');
check([ok,hard],90,'blocked: HOME_BREW_FAILSAFE');
check([{hard:['INPUT_HOOK_RUNTIME'],wait:['BOOT_ID_NOT_READY']}],90,'blocked: INPUT_HOOK_RUNTIME');
var start=c.identity(process.pid),boot=c.bootId();
assert.ok(start&&c.validBoot(boot));
assert.strictEqual(c.parentProof(process.pid,start,boot),false);
var cases=[[start,boot,0],['0',boot,1],[start,'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',1]],done=0;
cases.forEach(function(x){
 var child=cp.spawn(process.execPath,['-e','var c=require("./tv/configd-home.js");process.exit(c.parentProof(Number(process.argv[1]),process.argv[2],process.argv[3])?0:1)',String(process.pid),x[0],x[1]],{stdio:'inherit'});
 child.on('error',function(e){throw e;});
 child.on('exit',function(code){assert.strictEqual(code,x[2]);done++;if(done===cases.length)console.log('Adaptive readiness and real cross-process PID/start/boot proof passed');});
});
process.on('exit',function(){assert.strictEqual(done,cases.length);});
