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
  t.goto(base+'?v=82',wait_until='load')
  t.locator('#code').fill(os.environ['DEMO_CODE'])
  with t.expect_navigation(wait_until='domcontentloaded'):t.click('button[type=submit]')
  t.wait_for_function('typeof window.finishIntro==="function"')
  t.evaluate('finishIntro()')
  t.click('#sections [data-section=poker]')
  t.wait_for_selector('.pkRow')
  return t
 def check_layout(t,name):
  t.wait_for_timeout(650)

  if name.endswith('small'):
   for button in t.locator('.pkPrimary:visible').all():
    assert button.bounding_box()['y']+button.bounding_box()['height']<=t.locator('#sections').bounding_box()['y']
  assert t.evaluate('document.documentElement.scrollWidth===innerWidth')
 def click(t,act):
  if act=='leave' and t.locator('.pkTools[hidden]').count(): t.click('.pkTitle')
  t.click('[data-pk='+act+']')

 a=player(390,844)
 a.click('#sections [data-section=home]')
 a.wait_for_selector('.basketToggle')
 keys=a.locator('.basketToggle').evaluate_all("""buttons=>buttons.filter(b=>parseFloat(b.previousElementSibling.innerText.replaceAll("'",''))<300).slice(0,3).map(b=>b.dataset.key)""")
 assert len(keys)==3
 for key in keys:
  a.click('.tilePrice[data-key="'+key+'"]')
  a.click('[data-market=confirm]')
  a.wait_for_selector('.portfolioList .profileTile')
  a.wait_for_selector('.purchaseFlight',state='detached')
  a.click('#sections [data-section=home]')
 a.click('#sections [data-section=poker]')
 a.wait_for_selector('.pkRow')
 b2=player(320,568)
 a.click('[data-room=amber]')
 click(a,'pool')
 a.locator('.pkPick').first.click()
 a.click('[data-market=savePool]')
 b2.wait_for_selector('[data-room=amber] .pkPreview .dealArt')
 check_layout(b2,'preview')
 click(a,'leave')
 a.wait_for_selector('.pkRow')
 b2.wait_for_selector('[data-room=amber] .pkPreview .dealArt',state='detached')
 click(a,'create')
 a.fill('[name=tournament]','Moonlight Club')
 a.locator('input[name=stake][value="1000"]').check()
 a.locator('.pkOffer').first.click()
 for invalid in ['-1','1.001','999999']:
  a.fill('[name=bonus]',invalid)
  assert a.is_disabled('[data-market=createTable]')
 a.fill('[name=bonus]','12.25')
 assert '69.25' in a.inner_text('.pkForecast')
 check_layout(a,'host')

 a.click('[data-market=createTable]')
 a.wait_for_selector('.pkTitle')
 click(a,'tools')
 a.wait_for_selector('.pkCopy')
 code=a.inner_text('.pkCopy').strip()
 click(a,'tools')
 assert a.locator('.pkPrizes .dealArt').count()==1
 click(b2,'code')
 b2.fill('.pkJoin input',code)
 b2.click('.pkJoin .pkPrimary')
 a.wait_for_selector('.pkCenter:has-text("2 / 6")')
 click(a,'pool')
 a.wait_for_selector('.pkPick')
 for row in a.locator('.pkPick').all():
  if row.get_attribute('aria-pressed')=='false': row.click()
 check_layout(a,'gifts')
 a.click('[data-market=savePool]')
 a.wait_for_selector('.pkConsent')
 b2.wait_for_selector('.pkPrizes .dealArt:nth-child(3)')
 assert b2.inner_text('.pkHeading h1')=='Moonlight Club'
 assert b2.inner_text('.pkPrize strong').strip()=='31.25'
 assert 'Edit' not in b2.inner_text('.pkPrize') and not b2.is_visible('.pkCopy')
 assert b2.locator('.pkTitle').bounding_box()['width']>0.88*320
 check_layout(a,'pledged')
 check_layout(b2,'peer')
 a.set_viewport_size(dict(width=320,height=568))
 check_layout(a,'pledgedsmall')
 click(b2,'pool')
 assert b2.locator('.chipGifts .chipGift:not(.pkPick)').count()==3
 check_layout(b2,'peerpanel')
 b2.fill('[name=bonus]','2.50')
 b2.click('[data-market=savePool]')
 a.wait_for_selector('.pkPrize strong:has-text("33.75")')
 click(a,'pool')
 a.fill('[name=bonus]','0')
 for row in a.locator('.pkPick').all(): row.click()
 a.click('[data-market=savePool]')
 a.wait_for_selector('.pkConsent',state='hidden')
 b2.wait_for_selector('.pkPrize strong:text-is("21.5")')
 for u in [a,b2]:click(u,'leave')
 assert not errors,errors
 print('PASS 3 gifts added, shared, removed')
 b.close()
