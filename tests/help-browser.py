"""Optional help dialog, public feedback destination and preserved navigation."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    for width in (1280,390):
        page=browser.new_page(viewport={'width':width,'height':800},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
        page.locator('.intro-actions [data-action=welcome-skip]').click()
        page.locator('#content [data-action=create-demo]').click()
        expect(page.locator('#content h1')).to_have_text('Heimr — Example')
        page.locator('.tabs [data-tab=memory]').click()
        trigger=page.locator('[data-action=help]')
        trigger.click()
        dialog=page.locator('#help-dialog')
        expect(dialog).to_have_accessible_name('Help & feedback')
        expect(dialog.get_by_role('link',name='View or report issues ↗')).to_have_attribute('href','https://github.com/pedrobcanellas/heimr/issues')
        expect(dialog).to_contain_text('Issues are public')
        assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
        page.keyboard.press('Escape');expect(dialog).to_be_hidden()
        expect(page.locator('.tabs [data-tab=memory]')).to_have_attribute('aria-current','page')
        expect(trigger).to_be_focused()
        trigger.click();dialog.locator('[data-action=help-worlds]').click();expect(dialog).to_be_hidden()
        expect(page.locator('#content h1')).to_have_text('Worlds')
        expect(page.locator('#world-nav button')).to_have_count(1)
        assert not errors,errors
        page.close()
    browser.close()
print('Optional help, public feedback link, Escape, focus and desktop/mobile navigation passed')
