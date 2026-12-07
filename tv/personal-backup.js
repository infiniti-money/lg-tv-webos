'use strict';
// Sao lưu cá nhân; không sao lưu quyền root, hook, khóa hoặc journal.
var fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
var D='/home/root/lg-tv-vibehack',N=['settings.json','wallpaper.jpg'],MAX=12*1024*1024;
function hash(b){return crypto.createHash('sha256').update(b).digest('hex');}
function read(f,max,optional){var s;try{s=fs.lstatSync(f);}catch(e){if(optional&&e.code==='ENOENT')return null;throw e;}if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error('Tệp không hợp lệ hoặc quá lớn');return fs.readFileSync(f);}
function check(n,b){if(!Buffer.isBuffer(b)||b.length>MAX)throw Error('Dữ liệu không hợp lệ');if(n==='settings.json'){var x=JSON.parse(b.toString('utf8'));if(!x||typeof x!=='object'||Array.isArray(x)||b.length>262144)throw Error('Cấu hình không hợp lệ');}else if(n==='wallpaper.jpg'){if(b.length<4||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('Ảnh JPEG không hợp lệ');}else throw Error('Tên tệp không được phép');}
function capture(dir){var entries={};N.forEach(function(n){var b=read(path.join(dir,n),MAX,true);if(b!==null){check(n,b);entries[n]={data:b.toString('base64'),sha256:hash(b)};}});return {schema:1,created:new Date().toISOString(),entries:entries};}
function decode(obj){if(!obj||obj.schema!==1||!obj.entries||typeof obj.entries!=='object'||Array.isArray(obj.entries))throw Error('Bản sao không hợp lệ');var out={};Object.keys(obj.entries).forEach(function(n){if(N.indexOf(n)<0)throw Error('Tệp không được phép');var e=obj.entries[n];if(!e||typeof e.data!=='string'||e.data.length>MAX*2||!/^[a-f0-9]{64}$/.test(e.sha256))throw Error('Dữ liệu bản sao không hợp lệ');var b=new Buffer(e.data,'base64');if(b.toString('base64')!==e.data||hash(b)!==e.sha256)throw Error('Sai mã SHA256');check(n,b);out[n]=b;});return out;}
function syncDir(d){var fd=fs.openSync(d,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
function atomic(f,b){var tmp=f+'.new-'+crypto.randomBytes(8).toString('hex'),fd;try{fd=fs.openSync(tmp,'wx',384);try{var offset=0;while(offset<b.length){var n=fs.writeSync(fd,b,offset,b.length-offset,null);if(n<=0)throw Error('Ghi tệp không hoàn tất');offset+=n;}fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(tmp,f);syncDir(path.dirname(f));}catch(e){try{fs.unlinkSync(tmp);}catch(x){}throw e;}}
function store(dir,name,obj){atomic(path.join(dir,name),new Buffer(JSON.stringify(obj),'utf8'));}
function root(dir){var d=path.join(dir,'personal-backups');try{fs.mkdirSync(d,448);}catch(e){if(e.code!=='EEXIST')throw e;}var st=fs.lstatSync(d);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Thư mục sao lưu không hợp lệ');return d;}
function restore(dir,values){N.forEach(function(n){var f=path.join(dir,n);read(f,MAX,true);if(Object.prototype.hasOwnProperty.call(values,n))atomic(f,values[n]);else try{fs.unlinkSync(f);syncDir(dir);}catch(e){if(e.code!=='ENOENT')throw e;}});}
function run(dir,mode,guard){var d=root(dir),lock=path.join(d,'lock');fs.mkdirSync(lock,448);try{
 if(!guard())throw Error('Trạng thái không an toàn');
 if(mode==='backup'){var o=capture(dir);store(d,'latest.json',o);decode(JSON.parse(read(path.join(d,'latest.json'),MAX*2,false).toString('utf8')));return o.created;}
 if(mode!=='restore')throw Error('Thao tác không hợp lệ');
 var target=decode(JSON.parse(read(path.join(d,'latest.json'),MAX*2,false).toString('utf8'))),before=capture(dir);
 store(d,'before-restore.json',before);if(!guard())throw Error('Trạng thái đã thay đổi');
 try{restore(dir,target);if(!guard())throw Error('Trạng thái đã thay đổi');}catch(e){restore(dir,decode(before));throw e;}
 return 'Đã phục hồi cấu hình và ảnh nền';
 }finally{fs.rmdirSync(lock);}}
function safe(){return !['configd-permanent-enabled','configd-home-transaction','legacy-v8-session','legacy-v8-armed','legacy-v8-trial','legacy-v8-enabled','legacy-v8-wallpaper','boot-services-enabled','auto-update-enabled'].some(function(n){return fs.existsSync(path.join(D,n));})&&!['/tmp/infiniti-configd-supervisor.lock','/tmp/infiniti-legacy-v8-lock','/tmp/infiniti-update-lock','/var/luna/preferences/webosbrew_failsafe'].some(fs.existsSync);}
if(require.main===module){try{if(process.getuid()!==0)throw Error('Cần quyền root');var mode=process.argv[2];require('./configd-home.js').read(function(e,v){try{if(e||v!==false)throw Error('Chưa xác nhận Home LG an toàn');console.log(run(D,mode,safe));if(mode==='restore'){cp.execFile('/usr/bin/node',[D+'/sync.js','--settings-only'],{timeout:10000},function(err){if(err){console.error('Đã phục hồi tệp nhưng chưa đồng bộ giao diện');process.exitCode=2;}});}}catch(x){console.error(x.message);process.exitCode=1;}});}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={capture:capture,decode:decode,run:run};
