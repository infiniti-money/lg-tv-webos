'use strict';
// Exact protected apps only; one bounded observation after verified rollback.
var MIR='com.webos.app.miracast', WIZ='com.webos.app.connectionwizard', LIVE='com.webos.app.livetv';
function exitCode(id){return id===MIR?43:id===WIZ?44:0;}
function target(code){return code===43?MIR:code===44?WIZ:null;}
function transition(s,id,now){
  if(!s||now<s.last||now-s.last>8||now>=s.end)return {done:true};
  var next={last:now,end:s.end,target:s.target,seen:s.seen,count:0};
  if(id===s.target){next.seen=true;return next;}
  if(id==='')return s.seen?next:{done:true};
  if(id!==LIVE||!s.seen)return {done:true};
  next.count=s.count+1;next.ready=next.count>=2;return next;
}
function run(d,cb){
  var start=d.now(),s={last:start,end:start+120,target:d.target,seen:d.verifiedHandoff===d.target,count:0},done=false;
  function finish(e,result){if(!done){done=true;cb(e,result||'canceled');}}
  function step(){
    if(done)return;
    if(!exitCode(d.target)||!d.guard()||d.now()>=s.end)return finish(null);
    d.sample(function(e,id){
      if(done)return;
      if(e||!d.guard())return finish(e||null);
      s=transition(s,id,d.now());
      if(s.done)return finish(null);
      if(!s.ready)return d.schedule(step,1000);
      // Consume before asynchronous launch; no retry.
      d.launch(function(err){finish(err,err?'failed':'rendered');});
    });
  }
  step();
}
module.exports={exitCode:exitCode,target:target,transition:transition,run:run};
