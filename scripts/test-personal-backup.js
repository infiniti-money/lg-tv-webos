'use strict';
var assert=require('assert'),fs=require('fs'),path=require('path'),os=require('os'),b=require('../tv/personal-backup.js');
var d=path.join(os.tmpdir(),'infiniti-personal-test-'+process.pid);fs.mkdirSync(d,448);
var f=path.join(d,'settings.json'),p=path.join(d,'personal-backups');fs.writeFileSync(f,'{"theme":"ocean"}');
function yes(){return true;}function no(){return false;}
try{b.run(d,'backup',yes);fs.writeFileSync(f,'{"theme":"amber"}');b.run(d,'restore',yes);assert.strictEqual(fs.readFileSync(f,'utf8'),'{"theme":"ocean"}');assert(fs.existsSync(path.join(p,'before-restore.json')));assert.throws(function(){b.run(d,'restore',no);});var a=b.capture(d);a.entries['settings.json'].sha256='0';assert.throws(function(){b.decode(a);});a=b.capture(d);a.entries['../hook']=a.entries['settings.json'];assert.throws(function(){b.decode(a);});assert.strictEqual(fs.readFileSync(f,'utf8'),'{"theme":"ocean"}');}
finally{[f,path.join(p,'latest.json'),path.join(p,'before-restore.json')].forEach(function(x){try{fs.unlinkSync(x);}catch(e){}});try{fs.rmdirSync(p);}catch(e){}fs.rmdirSync(d);}
console.log('Sao lưu và phục hồi cá nhân: SHA256, danh sách tệp, chặn trạng thái không an toàn — đạt');
