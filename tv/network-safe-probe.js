'use strict';
var cp=require('child_process'), policy=require('./network-safe-policy.js');
// Read existing ConnMan properties only. No scan, connect, enable, restart or DNS changes.
function sample(cb) {
  try {
    cp.execFile('/usr/bin/connmanctl',['technologies'],{timeout:2000,maxBuffer:65536,killSignal:'SIGKILL'},function(e,stdout){
      if(e)return cb(e);
      var value=policy.parseTechnologies(stdout);
      if(!value)return cb(new Error('Wi-Fi technology unverified'));
      cb(null,value);
    });
  } catch(e) { cb(e); }
}
module.exports={sample:sample};
