"""Native storage migration, persistence and concurrency; no external network."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
html=(root/'heimr.html').read_text()
legacy=(root/'example-workspace.json').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
 c=b.new_context(reduced_motion='reduce'); c.route('http://heimr.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
 c.add_init_script('''(() => {if(!localStorage.getItem('test-seeded')){localStorage.setItem('heimr.workspace.v1',%s);localStorage.setItem('test-seeded','yes')}})()''' % json.dumps(legacy))
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://heimr.test/')
 page.locator('.intro-actions [data-action=welcome-skip]').click()
 expect(page.locator('#world-nav button')).to_have_count(len(json.loads(legacy)['worlds']))
 assert page.evaluate("localStorage.getItem('heimr.storage.backend')")=='indexeddb'
 assert page.evaluate("localStorage.getItem('heimr.workspace.v1')")==legacy
 page.locator('#world-nav button').first.click();page.locator('[data-action=edit-world]').click();page.locator('[name=name]').fill('Native persistence');page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
 page.reload();page.locator('.intro-actions [data-action=welcome-skip]').click();expect(page.locator('#world-nav button').first).to_have_text('Native persistence')
 other=c.new_page();other.goto('http://heimr.test/');other.locator('.intro-actions [data-action=welcome-skip]').click()
 for tab in [page,other]:
  tab.locator('#world-nav button').first.click();tab.locator('[data-action=edit-world]').click()
 page.locator('[name=name]').fill('First save');other.locator('[name=name]').fill('Stale draft')
 page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden();other.locator('#edit-form [type=submit]').click();expect(other.locator('#form-error')).to_contain_text('another tab');expect(other.locator('[name=name]')).to_have_value('Stale draft')
 other.reload();other.locator('.intro-actions [data-action=welcome-skip]').click();expect(other.locator('#world-nav button').first).to_have_text('First save');assert not errors,errors
 print('Native IndexedDB migration, reload, two-tab conflict and draft preservation passed');b.close()
