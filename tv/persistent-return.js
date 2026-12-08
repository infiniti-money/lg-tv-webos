'use strict';
// Pure policy, monotonic time. Never creates flags or writes Configd.
function budget(h,t){if(!Array.isArray(h)||h.length>=8||typeof t!=='number'||!isFinite(t)||t<0)return false;var last=-1,n=0;for(var i=0;i<h.length;i++){if(typeof h[i]!=='number'||!isFinite(h[i])||h[i]<0||h[i]<last||h[i]>t)return false;last=h[i];if(t-h[i]<600)n++;}return n<3;}
function stable(sample,guard,now,schedule,cb){var start=now(),last=start,n=0,done=false;function end(e){if(!done){done=true;cb(e);}}function step(){if(done)return;var t=now();if(!guard()||t<last||t-start>=15)return end(Error('resume guard/deadline'));sample(function(e,ok){if(done)return;var t=now();if(e||ok!==true||!guard()||t<last||t-start>=15)return end(e||Error('resume sample failed'));last=t;n++;if(n>=3&&t-start>=5)return end(null);schedule(step,2500);});}step();}
module.exports={budget:budget,stable:stable};
