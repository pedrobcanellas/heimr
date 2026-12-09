import test from 'node:test';import assert from 'node:assert/strict';import {EMPTY,change,parseState} from '../src/model.mjs';import {repoName,fetchRepository} from '../src/workspace.mjs';
const initial=()=>change(EMPTY(),{type:'create-world',fields:{name:'Test',summary:'',stack:'',status:'Planning'}});
const mutate=(s,type,fields,entryId)=>change(s,{type,worldId:s.worlds[0].id,fields,entryId});
const node={title:'Web',detail:'UI',kind:'Interface',x:40,y:40};
test('old backups migrate without losing data',()=>{const s=initial(),w=s.worlds[0];delete w.profiles;delete w.graph;delete w.repository;const n=parseState(JSON.stringify(s));assert.deepEqual(n.worlds[0].graph,{nodes:[],edges:[]});assert.equal(n.worlds[0].name,'Test');});
test('profiles validate selected IDs and remove stale references',()=>{let s=initial();s=change(s,{type:'create-entry',worldId:s.worlds[0].id,kind:'context',fields:{title:'Rule',body:'Value'}});const id=s.worlds[0].context[0].id;const p={name:'Frontend',includeOverview:true,contextIds:[id],decisionIds:[],task:'Build',format:'markdown'};assert.throws(()=>mutate(s,'create-profile',{...p,contextIds:['unknown']}));s=mutate(s,'create-profile',p);assert.equal(parseState(JSON.stringify(s)).worlds[0].profiles[0].name,'Frontend');s=change(s,{type:'delete-entry',worldId:s.worlds[0].id,kind:'context',entryId:id});assert.deepEqual(s.worlds[0].profiles[0].contextIds,[]);});
test('node movement and edge cascade',()=>{let s=mutate(initial(),'create-node',node);s=mutate(s,'create-node',{...node,title:'API',x:300});const [a,b]=s.worlds[0].graph.nodes;assert.throws(()=>mutate(s,'create-edge',{from:a.id,to:a.id,label:''}));s=mutate(s,'create-edge',{from:a.id,to:b.id,label:'HTTP'});assert.throws(()=>mutate(s,'create-edge',{from:a.id,to:b.id,label:''}));s=mutate(s,'edit-node',{x:75,y:80},a.id);assert.equal(s.worlds[0].graph.nodes[0].x,75);assert.throws(()=>mutate(s,'edit-node',{x:-1},a.id));s=mutate(s,'delete-node',{},a.id);assert.equal(s.worlds[0].graph.edges.length,0);assert.equal(s.worlds[0].graph.nodes.length,1);});
test('reject invalid backup graph',()=>{const s=mutate(initial(),'create-node',node);s.worlds[0].graph.nodes[0].x=900;assert.throws(()=>parseState(JSON.stringify(s)));});
test('GitHub URLs restricted to repository slugs',()=>{assert.equal(repoName('https://github.com/octocat/Hello-World.git'),'octocat/Hello-World');for(const x of ['https://evil.com/a/b','a/b/c','a/..','a/b?q=1','a/%2e'])assert.throws(()=>repoName(x));});
test('public repository metadata and HTTP failures',async()=>{const data={private:false,full_name:'octocat/Hello-World',description:'Test',language:'JS',default_branch:'main',stargazers_count:1,open_issues_count:2};const r=await fetchRepository('octocat/Hello-World',async(url,opts)=>{assert.equal(url,'https://api.github.com/repos/octocat/Hello-World');assert.equal(opts.credentials,'omit');return {ok:true,json:async()=>data};});assert.equal(r.branch,'main');let s=mutate(initial(),'set-repository',r);assert.equal(parseState(JSON.stringify(s)).worlds[0].repository.name,r.name);s=mutate(s,'set-repository',null);assert.equal(s.worlds[0].repository,null);for(const code of [404,403,429,500])await assert.rejects(()=>fetchRepository('a/b',async()=>({ok:false,status:code})));});

// Repository intelligence: immutable revisions, bounded scans and safe migration.
import {fetchRepositoryStructure,repositoryFileKind,repositoryStructureContext} from '../src/workspace.mjs';
const revision='a'.repeat(40),treeSha='b'.repeat(40);
const repo={name:'owner/repo',description:'',language:'JS',branch:'release/v1',stars:0,issues:0,fetchedAt:'2026-01-01T00:00:00Z'};
const scanMock=(paths,truncated=false)=>async(url,opts)=>{
 assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');
 if(url.endsWith('/commits/release%2Fv1'))return {ok:true,json:async()=>({sha:revision,commit:{tree:{sha:treeSha}}})};
 assert.equal(url,'https://api.github.com/repos/owner/repo/git/trees/'+treeSha+'?recursive=1');return {ok:true,json:async()=>({truncated,tree:[{type:'tree',path:'src'},...paths.map(path=>({type:'blob',path}))]})};
};
test('scan pins commit, deduplicates paths and round-trips through backups',async()=>{
 const structure=await fetchRepositoryStructure(repo,scanMock(['src/app.js','README.md','package.json','src/app.js']));
 assert.equal(structure.commit,revision);assert.deepEqual(structure.paths,['README.md','package.json','src/app.js']);assert.equal(structure.partial,false);
 const s=mutate(initial(),'set-repository',{...repo,structure});assert.deepEqual(parseState(JSON.stringify(s)).worlds[0].repository.structure,structure);
 assert.equal(parseState(JSON.stringify(mutate(initial(),'set-repository',repo))).worlds[0].repository.structure,undefined);
});
test('scan marks incomplete responses and rejects malformed or unsafe paths',async()=>{
 const structure=await fetchRepositoryStructure(repo,scanMock(['../bad','a\nfile','bad\ud800','good.js'],true));assert.deepEqual(structure.paths,['good.js']);assert.equal(structure.partial,true);
 for(const bad of [{...structure,commit:'no'},{...structure,paths:['../bad']},{...structure,paths:['a','a']},{...structure,paths:['bad\ud800']}])assert.throws(()=>mutate(initial(),'set-repository',{...repo,structure:bad}));
 const large=await fetchRepositoryStructure(repo,scanMock(Array.from({length:1501},(_,i)=>`src/${i}.js`)));assert.equal(large.paths.length,1500);assert.equal(large.partial,true);
 for(const status of [403,404,409,429,500])await assert.rejects(()=>fetchRepositoryStructure(repo,async()=>({ok:false,status})));
});
test('classifies manifests and docs and generates bounded honest context',async()=>{
 assert.equal(repositoryFileKind('package.json'),'Dependency manifest');assert.equal(repositoryFileKind('.github/workflows/ci.yml'),'Configuration');assert.equal(repositoryFileKind('docs/README.md'),'Documentation');assert.equal(repositoryFileKind('src/app.js'),'File');
 const paths=Array.from({length:80},(_,i)=>`${'"'.repeat(480)}${i}/README.md`);const structure=await fetchRepositoryStructure(repo,scanMock(paths));const text=repositoryStructureContext({...repo,structure});assert.ok(text.length<20000);assert.ok(text.includes(revision));assert.ok(text.includes('Contents, dependencies and relationships have not been verified'));assert.ok(text.includes('omitted'));
});

import {fetchRepositoryFile,repositoryFileContext} from '../src/workspace.mjs';
test('file import pins revision, validates selection and preserves UTF-8 text',async()=>{
 const path='docs/Guide #1.md',content='Olá <script>test</script>',bytes=new TextEncoder().encode(content);
 const r={...repo,structure:await fetchRepositoryStructure(repo,scanMock([path]))};
 const file=await fetchRepositoryFile(r,path,async(url,opts)=>{
  assert.equal(url,'https://api.github.com/repos/owner/repo/contents/docs/Guide%20%231.md?ref='+revision);assert.equal(opts.credentials,'omit');
  return {ok:true,json:async()=>({type:'file',path,size:bytes.length,encoding:'base64',content:Buffer.from(bytes).toString('base64')})};
 });assert.equal(file.content,content);assert.ok(repositoryFileContext(file).includes('untrusted repository content'));assert.ok(repositoryFileContext(file).includes(content));
 await assert.rejects(()=>fetchRepositoryFile(r,'missing.js',()=>assert.fail('unexpected fetch')));
});
test('file import rejects binary, oversized, mismatched and malformed responses',async()=>{
 const path='README.md',r={...repo,structure:await fetchRepositoryStructure(repo,scanMock([path]))};
 const base={type:'file',path,size:1,encoding:'base64',content:'YQ=='};
 for(const override of [{size:12001},{path:'other'},{type:'dir'},{size:2},{content:'!bad'},{content:'/w=='},{content:'AA=='},{encoding:'none'}])await assert.rejects(()=>fetchRepositoryFile(r,path,async()=>({ok:true,json:async()=>({...base,...override})})));
});
