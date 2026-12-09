"""Project memory create, select, export and persistence."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright, expect
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    c=b.new_context(viewport={'width':1200,'height':850},reduced_motion='reduce')
    c.route('http://heimr.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
    page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://heimr.test/')
    page.locator('.intro-actions [data-action=welcome-start]').click();page.locator('#fields [name=name]').fill('Memory test');page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
    page.locator('[data-tab=memory]').click();page.locator('[data-action=new-entry]').click();page.locator('#fields [name=title]').fill('Session one');page.locator('#fields [name=body]').fill('Next: test export');page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden();expect(page.locator('.entry-body h3')).to_have_text('Session one')
    page.locator('[data-action=export-world]').click();page.locator('#export-format').select_option('json');assert 'memory' not in json.loads(page.locator('#export-preview').input_value());page.locator('[data-export-kind=memory]').check();assert json.loads(page.locator('#export-preview').input_value())['memory'][0]['title']=='Session one'
    page.locator('[data-action=save-profile]').click();page.locator('#extra-fields [name=name]').fill('Handoff');page.locator('#extra-submit').click();expect(page.locator('#extra-editor')).to_be_hidden()
    page.reload();page.locator('.intro-actions [data-action=welcome-skip]').click();page.locator('#world-nav button').click();page.locator('[data-tab=memory]').click();expect(page.locator('.entry-body h3')).to_have_text('Session one');page.locator('[data-tab=profiles]').click();page.locator('[data-action=use-profile]').click();expect(page.locator('[data-export-kind=memory]')).to_be_checked();assert not errors,errors
    print('Project memory creation, opt-in export, saved profile and reload: passed');b.close()
