const fs = require('node:fs');
const read = file=>fs.readFileSync(__dirname+'/'+file,'utf8');
let html=read('ui.html').replace(/@@([\w.-]+)/g, (_,name)=>{
 if(name.endsWith('.png'))return 'data:image/png;base64,'+fs.readFileSync(__dirname+'/'+name).toString('base64');
 if(name==='three.min.js')return '/*\n'+read('three-LICENSE.txt')+'*/\n'+'!'+read(name).replace(/^console\.warn.*\n/,'');
 return read(name);
});
fs.writeFileSync(__dirname+'/../index.html',html);


