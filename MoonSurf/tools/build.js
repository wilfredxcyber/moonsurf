// Assembles src/head.html + src/NN-*.js into one self-contained index.html
// usage: node tools/build.js [output-path]   (default: ../index.html)
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','src');
const head=fs.readFileSync(path.join(dir,'head.html'),'utf8');
const js=fs.readdirSync(dir).filter(f=>/^\d+-.*\.js$/.test(f)).sort().map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n');
const out=head.replace('{{SCRIPT}}',()=>js);
const target=process.argv[2]||path.join(__dirname,'..','index.html');
fs.writeFileSync(target,out);
console.log('wrote',target,(out.length/1024).toFixed(1)+' KB');
