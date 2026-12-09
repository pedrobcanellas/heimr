"""Regression checks using a real localStorage origin, with no mocked storage."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os, json
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
KEY='heimr.workspace.v1'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    context=b.new_context(viewport={'width':1100,'height':800},reduced_motion='reduce')
    # Serve via Playwright routing: real origin/storage, no external network.
    context.route('http://heimr.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
    context.add_init_script("Object.defineProperty(window,'indexedDB',{get(){throw Error('Legacy storage test')}})")
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://heimr.test/')
    page.locator('[data-action=welcome-start]').first.click()
    page.locator('[name=name]').fill('Audit world')
    page.locator('#edit-form [type=submit]').click()
    page.locator('#editor').wait_for(state='hidden')
    assert page.locator('#content h1').inner_text()=='Audit world'
    page.reload();page.locator('[data-action=welcome-skip]').first.click()
    assert page.locator('#world-nav button').inner_text()=='Audit world'
    print('Real localStorage: create and reload passed')
    other=context.new_page();other.goto('http://heimr.test/');other.locator('[data-action=welcome-skip]').first.click()
    page.locator('#world-nav button').click();page.locator('[data-action=edit-world]').click();page.locator('[name=name]').fill('Unsaved draft')
    other.locator('#world-nav button').click();other.locator('[data-action=edit-world]').click();other.locator('[name=name]').fill('Other tab edit');other.locator('#edit-form [type=submit]').click();other.locator('#editor').wait_for(state='hidden')
    page.locator('#edit-form [type=submit]').click()
    assert 'another tab' in page.locator('#form-error').inner_text()
    assert page.locator('[name=name]').input_value()=='Unsaved draft'
    assert json.loads(page.evaluate('(k)=>localStorage.getItem(k)',KEY))['worlds'][0]['name']=='Other tab edit'
    print('Concurrent edit: stale write rejected, draft preserved')
    page.reload();page.locator('[data-action=welcome-skip]').first.click();assert page.locator('#world-nav button').inner_text()=='Other tab edit'
    old=page.evaluate('(k)=>localStorage.getItem(k)',KEY)
    bad=json.loads(old);bad['worlds'][0]['repository']={'name':'owner/repo','description':'','language':'JS','branch':'main','stars':1,'issues':0,'fetchedAt':'bad'}
    page.locator('#restore-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':json.dumps(bad).encode()})
    expect(page.locator('#notice')).to_contain_text('Import failed', timeout=5000)
    assert page.evaluate('(k)=>localStorage.getItem(k)',KEY)==old
    print('Invalid backup rejected; saved data unchanged')
    # Validate inert rendering of user text.
    page.locator('[data-action=new-world]').first.click();page.locator('[name=name]').fill('<img src=x onerror=alert(1)>');page.locator('#edit-form [type=submit]').click();page.locator('#editor').wait_for(state='hidden');assert page.locator('#content h1').inner_text()=='<img src=x onerror=alert(1)>';assert page.locator('#content img').count()==0
    print('HTML-like text rendered as text')
    assert not errors,errors
    b.close()
