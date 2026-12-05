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
module.exports={bootPlan:bootPlan,watchdog:watchdog,residentDeadline:residentDeadline};
