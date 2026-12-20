from playwright.sync_api import sync_playwright
import os
base='http://127.0.0.1:8863/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 errors=[]
 def player(w,h):
  t=b.new_page(ignore_https_errors=True,viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
  t.on('pageerror',lambda e: (errors.append(str(e)),print('ERROR',e)))
  t.set_default_timeout(30000)
  t.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
  t.add_init_script("localStorage.setItem('editions.welcome.v1', JSON.stringify({revision:6,complete:true,likes:[]}))")
  t.goto(base+'?v=72',wait_until='load')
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
 print('solo ok')
 b2=player(320,568)
 shot(b2,'lobbysmall')
 click(a,'create')
 a.wait_for_selector('.pkCopy')
 code=a.inner_text('.pkCopy').strip()
 shot(a,'waiting')
 def join(user):
  click(user,'code')
  user.fill('.pkJoin input',code)
  user.click('.pkJoin button.pkPrimary')
  user.wait_for_selector('.pkGame')
 join(b2)
 c=player(400,675)
 join(c)
 d=player(375,780)
 join(d)
 a.wait_for_selector('.pkCenter:has-text("4 / 4")')
 print('joined')
 click(a,'deal')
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
 click(b2,'draw')
 click(c,'draw')
 click(d,'draw')
 a.wait_for_selector('.pkCoin svg')
 assert a.inner_text('[data-pk=draw]')=='Draw 3'
 click(a,'draw')
 a.wait_for_selector('.pkResults')
 b2.wait_for_selector('.pkResults')
 shot(a,'result')
 shot(b2,'resultsmall')
 print('results',a.inner_text('.pkResults').splitlines()[:3])
 for t in [a,b2,c,d]:
  click(t,'deal')
 a.wait_for_selector('.pkCards')
 assert 'Hand 2' in a.inner_text('.pkMeta')
 for t in [a,b2,c,d]:
  click(t,'draw')
  t.wait_for_selector('[data-pk=draw]:disabled, .pkResults')
 a.wait_for_selector('.pkResults')
 print('rematch ok')
 for t in [a,b2,c,d]:
  click(t,'leave')
  t.wait_for_selector('.pkRow')
 assert not errors,errors
 print('PASS seats, draw selection, return to game, showdown, leave')
 b.close()
