from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':1440,'height':900})
    page=context.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    def load(target, values=None):
        injection='<script>window.testStorage=new Map('+json.dumps(values or [])+');Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:k=>window.testStorage.get(k)??null,setItem:(k,v)=>window.testStorage.set(k,String(v))}})</script>'
        target.set_content(html.replace('<body>','<body>'+injection))
    load(page);page.locator('#intro-title').wait_for();page.wait_for_timeout(1200)
    assert not page.locator('.shell').is_visible()
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    if os.getenv('HEIMR_SCREENSHOTS'):page.screenshot(path='/mnt/data/heimr-rc4-desktop.png')
    page.locator('.intro-nav a[href="#context-info"]').click();assert page.evaluate('location.hash')=='#context-info'
    page.locator('.intro-actions [data-action=welcome-skip]').click();page.locator('.home-empty').wait_for();assert not page.locator('#intro').is_visible()
    page.locator('[data-action=about]').click();page.locator('#about-dialog').wait_for();page.locator('#about-dialog [data-action=welcome]').click();page.locator('#intro-title').wait_for()
    page.locator('.intro-actions [data-action=welcome-start]').click();page.locator('#editor').wait_for(state='visible')
    page.locator('[name=name]').fill('Heimr');page.locator('[name=summary]').fill('A workspace for software projects.');page.locator('#edit-form [type=submit]').click();page.locator('#editor').wait_for(state='hidden');assert page.locator('#content h1').inner_text()=='Heimr'
    page.locator('[data-action=add-overview-entry]').first.click();page.locator('[name=title]').fill('Design');page.locator('[name=body]').fill('Keep the interface quiet.');page.locator('#edit-form [type=submit]').click();page.locator('#editor').wait_for(state='hidden')
    values=page.evaluate('Array.from(window.testStorage.entries())');page.close();page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));load(page,values)
    page.locator('.intro-header [data-action=welcome-start]').click();page.locator('#world-nav button').first.wait_for();assert not page.locator('#editor').is_visible();assert page.locator('#world-nav button').count()==1
    page.locator('#world-nav button').click();page.locator('[data-tab=context]').first.click();assert 'Design' in page.locator('.entry-body').inner_text()
    page.locator('[data-action=theme]').click();page.locator('[data-action=about]').click();page.locator('#about-dialog').wait_for();page.locator('#about-dialog [data-action=welcome]').click();page.locator('#intro-title').wait_for();assert page.locator('#intro').is_visible();assert page.evaluate('getComputedStyle(document.querySelector(".intro-page")).backgroundColor')=='rgb(255, 255, 255)';page.locator('.intro-actions [data-action=welcome-skip]').click();assert page.locator('html').get_attribute('data-theme')=='dark';assert not errors,errors
    mobile=browser.new_page(viewport={'width':390,'height':740},reduced_motion='reduce');load(mobile);mobile.locator('#intro-title').wait_for();assert mobile.evaluate('document.documentElement.scrollWidth === innerWidth');
    if os.getenv('HEIMR_SCREENSHOTS'):mobile.screenshot(path='/mnt/data/heimr-rc4-mobile.png',full_page=True)
    mobile.locator('.intro-actions [data-action=welcome-start]').click();mobile.locator('#editor').wait_for(state='visible');mobile.locator('[name=name]').fill('Mobile');mobile.locator('#edit-form [type=submit]').click();mobile.locator('#editor').wait_for(state='hidden');assert mobile.locator('#content h1').inner_text()=='Mobile'
    print('Landing navigation, workspace, first world, existing workspace, simulated persistence, dark theme, mobile, reduced motion: passed')
    browser.close()
