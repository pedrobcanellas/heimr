from pathlib import Path
import os
from playwright.sync_api import sync_playwright
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    for reduced in ('no-preference','reduce'):
        page=browser.new_page(reduced_motion=reduced,viewport={'width':1280,'height':850})
        page.set_content(html)
        page.locator('.intro-actions [data-action=welcome-skip]').click()
        page.locator('[data-action=about]').click()
        dialog=page.locator('#about-dialog')
        assert dialog.evaluate('(e)=>getComputedStyle(e).animationDuration') == ('0.62s' if reduced=='no-preference' else '0s')
        dialog.locator('[data-action=close-about]').evaluate('(e)=>e.click()')
        if reduced=='no-preference':
            assert dialog.evaluate('(e)=>e.open && e.classList.contains("closing")')
            assert dialog.evaluate('(e)=>e.getAnimations().some(a=>a.effect.getTiming().duration===380)')
        dialog.wait_for(state='hidden')
        page.locator('[data-action=search]').first.click()
        assert page.locator('#palette').evaluate('(e)=>getComputedStyle(e).animationDuration') == ('0.58s' if reduced=='no-preference' else '0s')
        page.keyboard.press('Escape');page.locator('#palette').wait_for(state='hidden')
        page.close()
    browser.close()
print('Motion timing, animated dismissal, search and reduced motion: passed')
