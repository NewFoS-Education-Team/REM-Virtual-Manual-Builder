"""Exercise the real browser UI and downloads against a loopback-only server."""
import argparse, functools, hashlib, http.server, json, pathlib, tempfile, threading, zipfile
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
C=json.loads((ROOT/'catalog.json').read_text(encoding='utf-8')); M=json.loads((ROOT/'resource_manifest.json').read_text(encoding='utf-8'))
BY={a['id']:a for a in C['assets']}; MODULES={m['id']:m for m in C['modules']}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def verify_download(page, ids):
    page.locator('#review').click()
    expect(page.locator('#review-dialog')).to_be_visible()
    with page.expect_download(timeout=60000) as event: page.locator('#download').click()
    download=event.value
    with tempfile.TemporaryDirectory() as td:
        dest=pathlib.Path(td)/'package.zip';download.save_as(dest)
        expected={M[i]['path']:M[i]['sha256'] for i in ids}
        with zipfile.ZipFile(dest) as z:
            assert z.testzip() is None
            assert len(z.namelist())==len(expected)==len(set(z.namelist()))
            assert {n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}==expected
    page.locator('[data-close="review-dialog"]').click()

def pick(page,id):
    a=BY[id]; mod=MODULES[a['moduleId']]; details=page.locator('#component-'+mod['id']); details.evaluate('(e)=>e.open=true');return details.get_by_role('checkbox',name='Include '+a['title']+' from '+mod['name'],exact=True)

def main():
    p=argparse.ArgumentParser();p.add_argument('--browser',choices=['chromium','firefox'],default='chromium');p.add_argument('--executable');a=p.parse_args()
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw:
            opts={'headless':True};
            if a.executable:opts['executable_path']=a.executable
            if a.browser=='chromium':opts['args']=['--no-sandbox']
            browser=getattr(pw,a.browser).launch(**opts);page=browser.new_page(accept_downloads=True,viewport={'width':1440,'height':900});page.set_default_timeout(15000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url,wait_until='load',timeout=30000);expect(page.locator('#builder')).to_be_visible()
            for mode,count in [('full',31),('summer',25),('placement',16)]:
                page.locator('#mode-'+mode).click();ids=[x['id'] for x in C['assets'] if x['presets'][mode]];assert len(ids)==count;verify_download(page,ids)
            # Protected custom selection: matching automatically includes scoring and selection guide.
            page.locator('#mode-custom').click();expect(page.locator('#protect-dependencies')).to_be_checked();pick(page,'matching-offers').check();expect(pick(page,'review-scoring')).to_be_checked();expect(pick(page,'review-scoring')).to_be_disabled();expect(pick(page,'selection-guide')).to_be_checked();verify_download(page,['matching-offers','review-scoring','selection-guide'])
            # Unprotected custom selection: one workbook must download alone.
            page.locator('#protect-dependencies').uncheck();pick(page,'review-scoring').uncheck();pick(page,'selection-guide').uncheck();verify_download(page,['matching-offers'])
            page.locator('#save').click();page.reload();page.locator('#resume').click();expect(page.locator('#protect-dependencies')).not_to_be_checked();expect(pick(page,'matching-offers')).to_be_checked();verify_download(page,['matching-offers'])
            page.locator('#search').fill('matching and offer tracker');expect(pick(page,'matching-offers')).to_be_visible();page.locator('#clear-search').click()
            page.locator('#mode-full').click();page.locator('#example').click();expect(page.locator('#slides-dialog')).to_be_visible();expect(page.locator('#slides-body')).to_contain_text('35 hr/week');
            for _ in range(14):page.locator('#next-slide').click()
            expect(page.locator('#slides-body')).to_contain_text('4 hours per week');expect(page.locator('#next-slide')).to_be_disabled();page.locator('[data-close="slides-dialog"]').click();assert not errors,errors
            browser.close();print(f'{a.browser}: 6 real UI ZIP downloads verified; dependency toggle, draft, search and 15-slide Full REM example passed.')
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
