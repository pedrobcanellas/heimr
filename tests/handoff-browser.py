"""Structured handoff and opt-in architecture export through existing UI."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright,expect
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    page=b.new_page(viewport={'width':1280,'height':900},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
    page.locator('.intro-actions [data-action=welcome-start]').click()
    page.locator('#fields [name=name]').fill('Handoff test')
    page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
    page.locator('.tabs [data-tab=canvas]').click()
    page.locator('[data-action=new-node]').click()
    page.locator('#extra-fields [name=title]').fill('Frontend')
    page.locator('#extra-submit').click();expect(page.locator('#extra-editor')).to_be_hidden()
    page.locator('.tabs [data-tab=memory]').click()
    page.locator('[data-action=new-handoff]').click()
    page.locator('#fields [name=title]').fill('Session 1')
    page.locator('#fields [name=progress]').fill('Built frontend')
    page.locator('#fields [name=next]').fill('Add tests')
    page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
    page.locator('[data-action=prepare-handoff]').click()
    page.locator('#export-format').select_option('json')
    packet=json.loads(page.locator('#export-preview').input_value())
    assert 'Built frontend' in packet['memory'][0]['body'] and 'Add tests' in packet['memory'][0]['body']
    assert 'architecture' not in packet
    page.locator('#export-architecture').check()
    packet=json.loads(page.locator('#export-preview').input_value())
    assert packet['architecture']['nodes'][0]['title']=='Frontend'
    page.locator('#export-clear').click()
    assert 'architecture' not in json.loads(page.locator('#export-preview').input_value())
    assert not errors,errors
    b.close()
print('Structured handoff, opt-in architecture and clear selection passed')
