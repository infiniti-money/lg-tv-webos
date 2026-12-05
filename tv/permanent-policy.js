'use strict';
// Pure policy shared with offline fault fixtures. No TV IO.
function bootPlan(journal, valid, sameBoot, ownerLive, enabled){
  if(journal){
    if(!valid)return 'blocked';
    if(sameBoot && ownerLive)return 'busy';
    return 'recover-disarm';
  }
  return enabled?'activate':'idle';
}
function watchdog(age, started, pulse, childExited, enabled){
  if(childExited)return 'recover';
  if(!enabled)return 'stop';
  if(pulse ? age<0||age>12000 : started>15000)return 'stop';
  return 'wait';
}
function residentDeadline(app){return app==='com.webos.app.livetv'?4500:2500;}
// One monotonic deadline; hard conflicts cancel immediately, transient readiness resets streak.
function readiness(probe,now,schedule,callback,log,seconds){
  var end=now()+(seconds||90),streak=0,finished=false,last='';
  function finish(err){if(!finished){finished=true;callback(err);}}
  function step(){
    if(finished)return;
    if(now()>=end)return finish(new Error('adaptive readiness timeout'));
    probe(function(result){
      if(finished)return;
      if(result.hard.length)return finish(new Error('blocked: '+result.hard.join(',')));
      if(now()>=end)return finish(new Error('adaptive readiness timeout'));
      if(result.wait.length){streak=0;var msg='waiting: '+result.wait.join(',');if(msg!==last){last=msg;log(msg);}}
      else {streak++;log('readiness sample '+streak+'/2');if(streak===2)return finish(null);}
      schedule(step,1000);
    });
  }
  step();
}
module.exports={bootPlan:bootPlan,watchdog:watchdog,residentDeadline:residentDeadline,readiness:readiness};
