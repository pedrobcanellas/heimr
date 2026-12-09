from pathlib import Path
import os
from playwright.sync_api import sync_playwright
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    for mobile in (False,True):
        page=browser.new_page(viewport={'width':390 if mobile else 1280,'height':740 if mobile else 820}, reduced_motion='reduce' if mobile else 'no-preference')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        source=html.replace('<body>','<body><script>const m=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}})</script>')
        page.set_content('<iframe sandbox="allow-scripts" style="display:block;border:0;width:100%;height:100vh"></iframe>');page.locator('iframe').evaluate('(e,h)=>e.srcdoc=h',source)
        frame=page.frame_locator('iframe');frame.locator('.intro-actions [data-action=welcome-start]').click();frame.locator('[name=name]').fill('Heimr');frame.locator('#edit-form [type=submit]').click();frame.locator('#editor').wait_for(state='hidden');frame.locator('[data-tab=context]').first.click()
        about=frame.locator('[data-action=about]');dialog=frame.locator('#about-dialog')
        about.click();dialog.wait_for();assert frame.locator('.shell').is_visible();assert not frame.locator('#intro').is_visible();assert dialog.evaluate('(e)=>e.getBoundingClientRect().width <= innerWidth - 20');assert 'independent' in dialog.inner_text()
        if not mobile and os.getenv('HEIMR_SCREENSHOTS'):page.wait_for_timeout(500);page.screenshot(path='/mnt/data/heimr-rc5-about.png')
        dialog.locator('[data-action=close-about]').click();dialog.wait_for(state='hidden');assert about.evaluate('(e)=>e===document.activeElement');assert frame.locator('.tabs .active').inner_text()=='Context'
        about.click();dialog.wait_for();page.keyboard.press('Escape');dialog.wait_for(state='hidden');assert about.evaluate('(e)=>e===document.activeElement')
        frame.locator('[data-action=theme]').click();about.click();dialog.wait_for();assert frame.locator('html').get_attribute('data-theme')=='dark';dialog.locator('[data-action=welcome]').click();frame.locator('#intro-title').wait_for();assert not dialog.is_visible();frame.locator('.intro-actions [data-action=welcome-skip]').click();assert frame.locator('#content h1').inner_text()=='Heimr';assert frame.locator('.tabs .active').inner_text()=='Context';assert not errors,errors
        page.close()
    browser.close()
    print('About: sandboxed browser, desktop/mobile, light/dark, close button, Escape, focus restoration, reduced motion, preserved project and section: passed')
