"""Context filtering, selection, advisory budget and complete preview."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright, expect
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    page=b.new_page(viewport={'width':1200,'height':850},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
    page.locator('.intro-actions [data-action=welcome-start]').click()
    page.locator('#fields [name=name]').fill('Builder test')
    page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
    page.locator('.tabs [data-tab=context]').click()
    for title,body in [('Architecture','IndexedDB notes'),('Private note','x'*5000)]:
        page.locator('[data-action=new-entry]').click()
        page.locator('#fields [name=title]').fill(title);page.locator('#fields [name=body]').fill(body)
        page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
    page.locator('[data-action=export-world]').click()
    page.locator('#export-format').select_option('json')
    preview=page.locator('#export-preview')
    original=preview.input_value()
    assert len(json.loads(original)['context'])==2
    page.locator('#export-search').fill('indexeddb')
    expect(page.locator('.export-item:visible')).to_have_count(1)
    assert preview.input_value()==original
    page.locator('#export-budget').select_option('4000')
    expect(page.locator('#export-budget-status')).to_contain_text('over budget')
    assert preview.input_value()==original
    page.locator('#export-clear').click()
    assert json.loads(preview.input_value())=={'world':'Builder test'}
    page.locator('.export-item:visible input').check()
    assert json.loads(preview.input_value())['context']==[{'title':'Architecture','body':'IndexedDB notes'}]
    page.locator('#export-search').clear()
    page.locator('#export-selected-only').check()
    expect(page.locator('.export-item:visible')).to_have_count(1)
    expect(page.locator('#export-budget-status')).to_contain_text('remaining')
    assert not errors,errors
    b.close()
print('Context title/body search, selection independence, clear, selected-only and advisory budget passed')
