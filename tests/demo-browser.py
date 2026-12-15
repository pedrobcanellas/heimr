"""An explicit demo copy preserves existing projects and survives reload."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
 c=b.new_context(viewport={'width':1200,'height':850},reduced_motion='reduce')
 c.route('http://heimr.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://heimr.test/')
 page.locator('.intro-actions [data-action=welcome-start]').click()
 page.locator('#fields [name=name]').fill('My project')
 page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
 page.locator('.nav.home').click()
 page.locator('#content [data-action=create-demo]').click()
 expect(page.locator('#content h1')).to_have_text('Heimr — Example')
 expect(page.locator('#world-nav button')).to_have_count(2)
 page.locator('.tabs [data-tab=profiles]').click()
 expect(page.locator('[data-action=use-profile]')).to_have_count(3)
 page.locator('[data-action=use-profile]').last.click()
 expect(page.locator('#export-architecture')).to_be_checked()
 assert '2.0 beta release' in page.locator('#export-preview').input_value()
 page.reload();page.locator('.intro-actions [data-action=welcome-skip]').click()
 expect(page.locator('#world-nav button')).to_have_count(2)
 expect(page.locator('#world-nav').get_by_role('button',name='My project',exact=True)).to_be_visible()
 page.locator('#world-nav').get_by_role('button',name='Heimr — Example',exact=True).click()
 expect(page.locator('#content h1')).to_have_text('Heimr — Example')
 assert not errors,errors
 b.close()
print('Example addition, profile export and persistence without replacing existing worlds passed')
