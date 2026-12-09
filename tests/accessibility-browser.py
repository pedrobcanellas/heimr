"""Targeted accessibility checks, not a WCAG certification or screen-reader audit."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
 for width in (1280,390):
  page=b.new_page(viewport={'width':width,'height':800},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content(html);page.locator('.intro-actions [data-action=welcome-skip]').click()
  assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
  # Verify the visible keyboard shortcut has an accessible focus target.
  page.locator('.skip-link').focus();assert page.locator('.skip-link').evaluate('(e)=>e===document.activeElement');page.keyboard.press('Enter');assert page.locator('#content').evaluate('(e)=>e===document.activeElement')
  page.locator('[data-action=new-world]').last.click();d=page.locator('#editor');expect(d).to_be_visible();expect(d).to_have_accessible_name('New world');expect(d.get_by_label('Name',exact=True)).to_be_focused()
  d.get_by_label('Name',exact=True).fill('Accessibility');d.get_by_role('button',name='Save').click();expect(d).to_be_hidden()
  page.locator('[data-tab=context]').first.click();page.locator('[data-action=new-entry]').click();expect(d).to_have_accessible_name('New context');d.get_by_label('Title').fill('First');d.get_by_label('Content').fill('Content');d.get_by_role('button',name='Save').click();expect(d).to_be_hidden()
  page.keyboard.press('Control+k');palette=page.locator('#palette');expect(palette).to_be_visible();expect(palette).to_have_accessible_name('Search');expect(palette.get_by_role('textbox',name='Search')).to_be_focused();page.keyboard.press('Escape');expect(palette).to_be_hidden()
  page.locator('[data-action=about]').click();about=page.locator('#about-dialog');expect(about).to_have_accessible_name('About Heimr');page.keyboard.press('Escape');expect(about).to_be_hidden()
  # Every visible ordinary form control should have a name; inspect computed ARIA snapshot.
  assert page.evaluate('''() => [...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(e=>e.getClientRects().length).every(e=>e.labels?.length||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby'))''')
  assert not errors,errors;page.close()
 b.close()
print('Desktop/mobile overflow, skip link, labeled dialogs, focus, keyboard search and Escape passed')
