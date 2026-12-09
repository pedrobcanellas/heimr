"""Public GitHub scan and context capture with deterministic mocked API responses."""
from pathlib import Path
import os, json, base64
from playwright.sync_api import sync_playwright, expect
html=(Path(__file__).resolve().parents[1]/'heimr.html').read_text()
sha='a'*40; tree='b'*40
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    c=b.new_context(viewport={'width':1100,'height':800},reduced_motion='reduce')
    c.route('http://heimr.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body=html))
    data={'private':False,'full_name':'owner/repo','description':'Sample','language':'JavaScript','default_branch':'main','stargazers_count':2,'open_issues_count':0}
    paths=['README.md','package.json','src/app.js','<img src=x onerror=alert(1)>.js','.github/workflows/ci.yml']
    calls=[]
    def api(r):
        calls.append(r.request.url)
        url=r.request.url
        payload={'type':'file','path':'package.json','size':2,'encoding':'base64','content':base64.b64encode(b'{}').decode()} if '/contents/' in url else {'sha':sha,'commit':{'tree':{'sha':tree}}} if '/commits/' in url else {'truncated':False,'tree':[{'type':'blob','path':x} for x in paths]} if '/git/trees/' in url else data
        r.fulfill(status=200,headers={'access-control-allow-origin':'*'},content_type='application/json',body=json.dumps(payload))
    c.route('https://api.github.com/repos/**',api)
    page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://heimr.test/')
    page.locator('.intro-actions [data-action=welcome-start]').click();page.locator('[name=name]').fill('Repository test');page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden()
    page.locator('[data-tab=repository]').click();page.locator('[data-action=link-repo]').click();page.locator('#extra-fields [name=name]').fill('owner/repo');page.locator('#extra-submit').click();expect(page.locator('#extra-editor')).to_be_hidden()
    page.locator('[data-action=scan-repo]').click();expect(page.locator('#repo-file-count')).to_have_text('5 matches');expect(page.locator('#repo-file-list img')).to_have_count(0)
    page.locator('#repo-file-filter').fill('src/');expect(page.locator('#repo-file-count')).to_have_text('1 match');expect(page.locator('#repo-file-list a')).to_have_text('src/app.js')
    page.locator('#repo-file-filter').clear();page.locator('#repo-file-kind').select_option('Dependency manifest');expect(page.locator('#repo-file-list a')).to_have_text('package.json')
    page.locator('[data-action=repo-to-context]').click()
    assert sha in page.locator('#fields [name=body]').input_value();page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden();expect(page.locator('.entry-body h3')).to_have_text('Repository structure')
    page.reload();page.locator('.intro-actions [data-action=welcome-skip]').click();page.locator('#world-nav button').click();page.locator('[data-tab=repository]').click();expect(page.locator('#repo-file-count')).to_have_text('5 matches')
    page.locator('#repo-file-filter').fill('package.json');page.locator('[data-action=repo-file-context]').click();expect(page.locator('#editor')).to_be_visible();assert 'untrusted repository content' in page.locator('#fields [name=body]').input_value();assert '{}' in page.locator('#fields [name=body]').input_value();page.locator('#edit-form [type=submit]').click();expect(page.locator('#editor')).to_be_hidden();expect(page.locator('.entry-body h3').first).to_have_text('File: package.json')
    assert len(calls)==4,calls;assert not errors,errors
    print('Repository scan, filtering, safe rendering, context capture and reload: passed');b.close()
