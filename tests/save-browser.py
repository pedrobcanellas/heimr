from playwright.sync_api import sync_playwright
from pathlib import Path
import os
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox']);
 for mode in ('mock','blocked','write-fail'):
  page=b.new_page(viewport={'width':1000,'height':750});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  source=html
  if mode!='blocked':
   setter='throw new Error("Storage denied")' if mode=='write-fail' else 'm.set(k,String(v))'
   source=html.replace('<body>','<body><script>const m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>{'+setter+'}}})</script>')
  page.set_content('<iframe sandbox="allow-scripts" style="width:100%;height:710px"></iframe>');page.locator('iframe').evaluate('(e,h)=>e.srcdoc=h',source);f=page.frame_locator('iframe');f.locator('#intro-title').wait_for(timeout=3000)
  def click(s):f.locator(s).first.click(timeout=3000)
  def close(s):f.locator(s).wait_for(state='hidden',timeout=3000)
  click('[data-action=welcome-start]');f.locator('#editor').wait_for(state='visible');click('#edit-form [type=submit]');assert f.locator('#editor').evaluate('(e)=>e.open');assert not f.locator('[name=name]').evaluate('(e)=>e.validity.valid')
  f.locator('[name=name]').fill('blabla');f.locator('[name=summary]').fill('projeto riot');f.locator('[name=stack]').fill('jscript java');f.locator('[name=status]').select_option('In progress');click('#edit-form [type=submit]')
  if mode=='write-fail':
   assert f.locator('#editor').evaluate('(e)=>e.open');assert 'Could not save' in f.locator('#form-error').inner_text();assert f.locator('[name=name]').input_value()=='blabla';print(mode, 'visible error, draft retained');assert not errors;page.close();continue
  close('#editor');assert f.locator('#content h1').inner_text()=='blabla';assert f.locator('#world-nav button').count()==1
  if mode=='blocked':assert f.locator('#save-state').inner_text()=='Temporary session'
  click('[data-action=edit-world]');f.locator('[name=name]').fill('riot');f.locator('[name=name]').press('Enter');close('#editor');assert f.locator('#content h1').inner_text()=='riot'
  click('[data-tab=context]');click('[data-action=new-entry]');f.locator('[name=title]').fill('Context');f.locator('[name=body]').fill('Description');click('#edit-form [type=submit]');close('#editor');assert 'Context' in f.locator('.entry-body h3').inner_text()
  f.locator('.tabs').evaluate('(e)=>{window.__testTabs=e}');click('[data-tab=canvas]');assert f.locator('.tabs').evaluate('(e)=>e===window.__testTabs');click('[data-action=new-node]');f.locator('#extra-fields [name=title]').fill('Frontend');click('#extra-submit');close('#extra-editor');assert f.locator('.canvas-node').count()==1
  f.locator('.tabs').evaluate('(e)=>{window.__testTabs=e}');click('[data-tab=profiles]');assert f.locator('.tabs').evaluate('(e)=>e===window.__testTabs');click('[data-action=new-profile]');click('[data-action=save-profile]');f.locator('#extra-fields [name=name]').fill('Profile');click('#extra-submit');close('#extra-editor');assert 'Profile' in f.locator('.view-body').inner_text()
  assert not errors,errors;print(mode, 'create/edit/keyboard/context/canvas/profile passed');page.close()
 b.close()
