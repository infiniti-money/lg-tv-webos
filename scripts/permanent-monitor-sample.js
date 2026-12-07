'use strict';
// Read-only host-delivered script: no writes on TV, no scan, no rollback or reboot.
// ES5 / Node 0.12.2. Uses installed v1.8.12 read-only helpers.
var fs=require('fs');
var D='/home/root/lg-tv-vibehack',J=D+'/configd-home-transaction';
function cpu(raw){
  var a=String(raw).split('\n')[0].trim().split(/\s+/).slice(1,9).map(Number);
  if(a.length!==8||a.some(function(n){return !isFinite(n)||n<0;}))return null;
  return {total:a.reduce(function(x,y){return x+y;},0),idle:a[3]+a[4]};
}
function percent(a,b){
  if(!a||!b||b.total<=a.total||b.idle<a.idle||b.idle-a.idle>b.total-a.total)return null;
  return Math.round(10000*(1-(b.idle-a.idle)/(b.total-a.total)))/100;
}
function healthy(x){
  return x.disableHome===true&&x.journal===true&&x.active===true&&x.permanent===true&&
    x.guardianAlive===true&&x.heartbeatFresh===true&&x.wifiPowered===true&&x.wifiConnected===true&&
    x.wake===false&&x.sameBoot===true&&x.gapSeconds<=20&&x.memAvailableKiB!==null;
}
function run(){
  var c=require(D+'/configd-home.js'),net=require(D+'/network-safe-probe.js');
  var started=process.uptime(),last=null,prev=null,boot=c.bootId(),samples=0,bad=0,maxGap=0;
  function read(p){try{return fs.readFileSync(p,'utf8');}catch(e){return '';}}
  function age(p){try{return Date.now()-fs.statSync(p).mtime.getTime();}catch(e){return null;}}
  function sample(){
    var t=process.uptime(),gap=last===null?0:t-last;last=t;maxGap=Math.max(maxGap,gap);
    var nowCpu=cpu(read('/proc/stat')),mem=/^MemAvailable:\s+(\d+)\s+kB/m.exec(read('/proc/meminfo'));
    var x={type:'sample',utc:new Date().toISOString(),elapsedSeconds:Math.round(t-started),gapSeconds:Math.round(gap*100)/100,
      sameBoot:c.validBoot(boot)&&c.bootId()===boot,cpuPct:percent(prev,nowCpu),memAvailableKiB:mem?Number(mem[1]):null,
      disableHome:null,journal:fs.existsSync(J),active:fs.existsSync(J+'/active'),permanent:fs.existsSync(D+'/configd-permanent-enabled'),
      wake:fs.existsSync(D+'/legacy-v8-wake')||fs.existsSync(D+'/legacy-v8-permanent-wake'),guardianAlive:false,heartbeatFresh:false,wifiPowered:null,wifiConnected:null};
    prev=nowCpu;
    try{var j=JSON.parse(read(J+'/journal.json')),a=age(J+'/heartbeat');
      x.guardianAlive=!!(c.valid(j)&&j.permanent===true&&j.boot===boot&&c.live(j.pid,j.start));
      x.heartbeatFresh=a!==null&&a>=0&&a<4000;
    }catch(e){}
    c.read(function(e,v){
      if(!e)x.disableHome=v;
      net.sample(function(ne,n){
        if(!ne&&n){x.wifiPowered=n.powered;x.wifiConnected=n.connected;}
        x.healthy=healthy(x);samples++;if(!x.healthy)bad++;
        console.log(JSON.stringify(x));
        if(t-started>=1800){
          var pass=bad===0&&samples>=90&&maxGap<=20;
          console.log(JSON.stringify({type:'summary',elapsedSeconds:Math.round(t-started),samples:samples,unhealthy:bad,maxGapSeconds:Math.round(maxGap*100)/100,sampledPass:pass}));
          process.exitCode=pass?0:1;return;
        }
        setTimeout(sample,Math.max(0,10000-(process.uptime()-t)*1000));
      });
    });
  }
  console.log(JSON.stringify({type:'start',boot:boot,durationSeconds:1800,intervalSeconds:10}));
  sample();
}
module.exports={cpu:cpu,percent:percent,healthy:healthy};
// Node -e has no parent; requiring this module in offline tests is inert.
if(!module.parent)run();
