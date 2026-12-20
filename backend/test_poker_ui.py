from playwright.sync_api import sync_playwright
import os
from pathlib import Path
base='http://127.0.0.1:8863/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 errors=[]
 def player(w,h):
  t=b.new_page(ignore_https_errors=True,viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
  t.on('pageerror',lambda e: (errors.append(str(e)),print('ERROR',e)))
  t.set_default_timeout(30000)
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   if r.request.resource_type not in ['document','fetch']:
    f=Path(r.request.url[len(base):].split('?')[0])
    if f.is_file():return r.fulfill(path=f)
   return r.continue_()
  t.route('**/*',route)
  t.add_init_script("localStorage.setItem('editions.welcome.v1', JSON.stringify({revision:6,complete:true,likes:[]}))")
  t.goto(base+'?v=73',wait_until='load')
  t.locator('#code').fill(os.environ['DEMO_CODE'])
  with t.expect_navigation(wait_until='domcontentloaded'):t.click('button[type=submit]')
  t.wait_for_function('typeof window.finishIntro==="function"')
  t.evaluate('finishIntro()')
  t.click('#sections [data-section=poker]')
  t.wait_for_selector('.pkRow')
  return t
 def shot(t,name):
  t.wait_for_timeout(650)
  if name.endswith('small'):
   for button in t.locator('.pkPrimary:visible').all():
    assert button.bounding_box()['y']+button.bounding_box()['height']<=t.locator('#sections').bounding_box()['y']
  assert t.evaluate('document.documentElement.scrollWidth===innerWidth')
 def click(t,act): t.click('[data-pk='+act+']')

 a=player(390,844)
 shot(a,'lobby')
 click(a,'solo')
 a.click('[data-home=draw]')
 a.click('[data-home=tables]')
 a.wait_for_selector('.pkRow')
 b2=player(320,568)
 shot(b2,'lobbysmall')
 group=[a,b2]
 for w,h in [(400,675),(375,780),(360,710),(410,810)]:
  group.append(player(w,h))
 assert '10 GRAM' in a.inner_text('[data-pk=create]')
 click(a,'create')
 a.wait_for_selector('[data-market=createTable]')
 assert "12'490 GRAM" in a.inner_text('#marketSheet')
 a.click('#marketSheet [data-market=close]')
 click(a,'create')
 a.locator('input[name=stake][value="500"]').check()
 shot(a,'fee')
 a.click('[data-market=createTable]')
 a.wait_for_selector('.pkCopy')
 a.click('#sections [data-section=profile]')
 assert a.inner_text('.vaultTotal b')=="12'490"
 a.click('.vaultTotal')
 assert a.inner_text('.eventRow:first-child strong')=='−10 GRAM'
 assert 'Private poker table' in a.inner_text('.eventRow:first-child')
 a.click('#marketSheet [data-market=close]')
 a.click('#sections [data-section=poker]')
 a.wait_for_selector('.pkCopy')
 print('fee confirmed')
 code=a.inner_text('.pkCopy').strip()
 shot(a,'waiting')
 for user in group[1:]:
  click(user,'code')
  user.fill('.pkJoin input',code)
  user.click('.pkJoin button.pkPrimary')
  user.wait_for_selector('.pkGame')
 n=len(group)
 for t in group:
  t.wait_for_selector('.pkCenter:has-text("'+str(n)+' / 6")')
  assert '5 GRAM' in t.inner_text('[data-pk=deal]')
 print('joined')
 shot(a,'seats')
 for t in group:click(t,'deal')
 a.wait_for_selector('.pkCards')
 a.click('[data-index="1"]')
 a.click('[data-index="3"]')
 assert a.inner_text('[data-pk=draw]')=='Draw 3'
 shot(a,'hand')
 b2.wait_for_selector('.pkCards')
 shot(b2,'handsmall')
 b2.click('#sections [data-section=profile]')
 b2.click('#sections [data-section=poker]')
 b2.wait_for_selector('.pkCards')
 print('restored')
 def draw(t):
  t.click('[data-index="0"]')
  t.click('[data-index="4"]')
  click(t,'draw')
 for t in group[1:]:draw(t)
 a.wait_for_selector('.pkCoin svg')
 assert a.inner_text('[data-pk=draw]')=='Draw 3'
 click(a,'draw')
 a.wait_for_selector('.pkResults')
 b2.wait_for_selector('.pkResults')
 shot(a,'result')
 shot(b2,'resultsmall')
 assert a.locator('.pkScore').count()==n
 assert a.locator('.pkMoney b').all_inner_texts()==['30','1.5','28.5']
 print('results',a.inner_text('.pkResults').splitlines()[:3])
 for t in group:
  t.wait_for_selector('.pkResults')
  click(t,'deal')
 a.wait_for_selector('.pkCards')
 assert 'Hand 2' in a.inner_text('.pkRound')
 for t in group:draw(t)
 a.wait_for_selector('.pkResults')
 print('rematch ok')
 for t in group:
  click(t,'leave')
  t.wait_for_selector('.pkRow')
 assert not errors,errors
 print('PASS seats, draw selection, return to game, showdown, leave')
 b.close()
