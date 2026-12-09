"""Audit regressions in a restricted preview with simulated storage."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os,json
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
key='heimr.workspace.v1'
source=html.replace('<body>','<body><script>window.auditStorage=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>auditStorage.get(k)??null,setItem:(k,v)=>auditStorage.set(k,String(v))}})</script>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1100,'height':800},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<iframe sandbox="allow-scripts" style="width:100%;height:750px"></iframe>');page.locator('iframe').evaluate('(e,h)=>e.srcdoc=h',source);f=page.frame_locator('iframe')
 def click(s):f.locator(s).first.click()
 click('[data-action=welcome-start]');f.locator('[name=name]').fill('<img src=x onerror=alert(1)>');click('#edit-form [type=submit]');f.locator('#editor').wait_for(state='hidden');assert f.locator('#content h1').inner_text()=='<img src=x onerror=alert(1)>';assert f.locator('#content img').count()==0
 print('HTML-like text safely displayed')
 frame=page.frames[1];old=frame.evaluate('(k)=>localStorage.getItem(k)',key);bad=json.loads(old);bad['worlds'][0]['repository']={'name':'owner/repo','description':'','language':'JS','branch':'main','stars':1,'issues':0,'fetchedAt':'bad'}
 f.locator('#restore-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(bad).encode()});expect(f.locator('#notice')).to_contain_text('Import failed');assert frame.evaluate('(k)=>localStorage.getItem(k)',key)==old
 print('Invalid backup rejected; original storage retained')
 click('[data-action=edit-world]');f.locator('[name=name]').fill('Unsaved draft');new=json.loads(old);new['worlds'][0]['name']='Other tab edit';frame.evaluate('([k,v])=>localStorage.setItem(k,v)',[key,json.dumps(new)]);click('#edit-form [type=submit]');expect(f.locator('#form-error')).to_contain_text('another tab');assert f.locator('[name=name]').input_value()=='Unsaved draft';assert json.loads(frame.evaluate('(k)=>localStorage.getItem(k)',key))['worlds'][0]['name']=='Other tab edit'
 print('Stale write rejected, draft retained')
 assert not errors,errors;b.close()
