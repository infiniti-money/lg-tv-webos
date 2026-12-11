'use strict';
const fs=require('fs'),cp=require('child_process'),crypto=require('crypto'),path=require('path');
const ids=['VERSION_READ','CONFIGD_READ','HOME_READ','NETWORK_ONLINE','RAM_READ','BOOT_READ'];
// All six checks measure live device state, not immutable source properties.
function evaluate(changes,baseline,context){
 const groups=require('./dependencies.json').groups;
 const unknown=changes.some(p=>!groups.some(g=>g.paths.some(prefix=>p.startsWith(prefix)))&&p!=='qa/QA-SEQUENCE.md');
 const hardware=groups.map(g=>({id:g.id,status:'RETEST',reason:unknown?'Thay đổi chưa phân loại':changes.some(p=>g.paths.some(prefix=>p.startsWith(prefix)))?'Có ảnh hưởng trực tiếp hoặc gián tiếp':'Cần xác minh trạng thái phần cứng'}));
 return hardware.concat(ids.map(id=>({id,status:'RETEST',reason:'Trạng thái thiết bị thay đổi theo thời gian; không kế thừa phép đọc trực tiếp'}))).concat(
 (Array.isArray(baseline.checks)?baseline.checks:[]).filter(c=>c&&c.id==='SMART_RETURN_UNIT').map(c=>{
 let reason=''; 
 if(context.dirty)reason='Cây làm việc chưa sạch';
 else if(c.status!=='PASS'||c.commit!==context.base)reason='Kết quả gốc không hợp lệ';
 else if(changes.some(p=>!/^qa\/(?:QA-SEQUENCE\.md)$/.test(p)))reason='Có thay đổi mã hoặc ảnh hưởng chưa xác định';
 else if(!context.verify(c))reason='Thiếu bằng chứng hoặc SHA256 không khớp';
 return {id:c.id,status:reason?'RETEST':'INHERITED_CANDIDATE',reason:reason||'Chỉ thay đổi tài liệu thứ tự QA; cần xác nhận nguồn bằng chứng'};
 }));
}
function main(){
 const file=process.argv[2];if(!file)throw Error('Cần đường dẫn baseline JSON');
 const b=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!/^[a-f0-9]{40}$/.test(b.commit||''))throw Error('Commit baseline không hợp lệ');
 const git=(...a)=>cp.execFileSync('git',a,{encoding:'utf8'});
 const head=git('rev-parse','HEAD').trim();
 git('merge-base','--is-ancestor',b.commit,head);
 const changes=git('diff','--no-renames','--name-only','-z',b.commit,head).split('\0').filter(Boolean);
 const dirty=!!git('status','--porcelain').trim();
 const verify=c=>{
  try{
   if(!/^[a-f0-9]{64}$/.test(c.sha256||'')||typeof c.evidence!=='string')return false;
   const root=fs.realpathSync(path.dirname(path.resolve(file))),p=fs.realpathSync(path.resolve(root,c.evidence));
   if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())return false;
   return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')===c.sha256;
  }catch(e){return false;}
 };
 console.log(JSON.stringify({base:b.commit,head,changes,dirty,results:evaluate(changes,b,{base:b.commit,dirty,verify})},null,2));
}
module.exports={evaluate};
if(require.main===module){try{main();}catch(e){console.error(e.message);process.exitCode=2;}}
