import {readFile,writeFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const [html,css,extras,model,motion,context,storage,app]=await Promise.all(['index.html','src/styles.css','src/workspace.mjs','src/model.mjs','src/motion.mjs','src/context.mjs','src/storage.mjs','src/app.mjs'].map(read));
const code=extras.replace(/^export /gm,'')+'\n'+model.replace(/^export /gm,'').replace(/^import .*\n/gm,'')+'\n'+motion.replace(/^export /gm,'')+'\n'+context.replace(/^export /gm,'')+'\n'+storage.replace(/^export /gm,'')+'\n'+app.replace(/^import .*\n/gm,'');
const standalone=html.replace('<link rel="icon" href="assets/favicon.svg">','').replace('<link rel="stylesheet" href="src/styles.css">',()=>`<style>${css}</style>`).replace('<script type="module" src="src/app.mjs"></script>',()=>`<script type="module">${code}</script>`);
await writeFile(new URL('../heimr.html',import.meta.url),standalone);
