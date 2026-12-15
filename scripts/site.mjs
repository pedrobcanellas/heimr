import {mkdir,cp,copyFile,rm} from 'node:fs/promises';
const root=new URL('../',import.meta.url),site=new URL('dist/',root);
await rm(site,{recursive:true,force:true});await mkdir(site,{recursive:true});
for(const f of ['index.html','example-workspace.json'])await copyFile(new URL(f,root),new URL(f,site));
for(const f of ['src','assets'])await cp(new URL(f+'/',root),new URL(f+'/',site),{recursive:true});
await import('node:fs/promises').then(fs=>fs.writeFile(new URL('.nojekyll',site),''));
console.log('Static site generated in dist/');
