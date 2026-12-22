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
 def shot(t,name):
  t.wait_for_timeout(650)
  if t.locator('.pkTray').count():
   tray=t.locator('.pkTray').bounding_box()
   assert tray['y']+tray['height']<=t.locator('#sections').bounding_box()['y'],(name,tray)
  if name.endswith('small'):
   for button in t.locator('.pkPrimary:visible').all():
    assert button.bounding_box()['y']+button.bounding_box()['height']<=t.locator('#sections').bounding_box()['y']
  assert t.evaluate('document.documentElement.scrollWidth===innerWidth')
 def click(t,act):
  if act=='leave' and t.locator('.pkTools[hidden]').count(): t.click('.pkTitle')
  t.click('[data-pk='+act+']')

 a=player(390,844)
 shot(a,'lobby')
 a.wait_for_function("document.querySelectorAll('.pkArt').length===6&&[...document.querySelectorAll('.pkArt')].every(i=>i.naturalWidth)")
 assert a.locator('.pkTile').evaluate_all("tiles=>tiles.every(t=>t.offsetWidth===t.offsetHeight)")
 for variant,count in [('holdem',2),('omaha',4)]:
  click(a,variant)
  click(a,'solo')
  assert a.locator('.pkRanksOnly span').count()==count
  assert not a.locator('.pkHole').count()
  assert a.locator('.pkScale input').is_visible()
  shot(a,'solo'+variant)
  a.click('.pkRanks summary')
  assert a.locator('.pkRanks .pkFive b').count()==50
  a.click('.pkRanks summary')
  a.locator('.pkScale input').press('ArrowRight')
  assert a.inner_text('[data-pk=raise]')=='Raise to 401'
  click(a,'max')
  assert a.inner_text('[data-pk=raise]')==("Raise to 10'000" if count==2 else 'Raise to 600')
  click(a,'min')
  assert a.inner_text('[data-pk=raise]')=='Raise to 400'
  click(a,'fold')
  a.wait_for_selector('.pkResults')
  click(a,'exit')
  a.wait_for_selector('.pkRow')
 click(a,'holdem')
 b2=player(320,568)
 shot(b2,'lobbysmall')
 assert b2.locator('.pkTile').evaluate_all("tiles=>new Set(tiles.map(r=>r.offsetTop)).size===3")
 b2.set_viewport_size(dict(width=320,height=455))
 before=b2.locator('.pkPair').bounding_box()
 b2.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
 assert b2.evaluate('scrollY>0')
 assert before==b2.locator('.pkPair').bounding_box()
 assert before['y']+before['height']<=b2.locator('#sections').bounding_box()['y']
 assert b2.locator('.pkWallet').bounding_box()['y']>=0
 click(b2,'code')
 b2.set_viewport_size(dict(width=320,height=300))
 field=b2.locator('.pkJoin input').bounding_box()
 assert field['y']+field['height']<=300
 click(b2,'cancel')
 b2.set_viewport_size(dict(width=320,height=568))
 b2.evaluate('window.scrollTo(0,0)')
 a.focus('[data-room=emerald]')
 a.evaluate("window.initialTile=document.querySelector('[data-room=emerald]')")
 b2.click('[data-room=emerald]')
 b2.wait_for_selector('.pkGame')
 a.evaluate("window.dispatchEvent(new Event('online'))")
 a.wait_for_selector('.pkRow[data-room=emerald]:has-text("1 / 6")')
 assert a.evaluate("window.initialTile===document.activeElement")
 click(a,'code')
 a.fill('.pkJoin input','ABCDEFGH')
 click(b2,'leave')
 b2.wait_for_selector('.pkRow')
 a.evaluate("window.dispatchEvent(new Event('online'))")
 assert a.input_value('.pkJoin input')=='ABCDEFGH'
 click(a,'cancel')
 a.wait_for_selector('.pkRow[data-room=emerald]:has-text("0 / 6")')
 group=[a,b2]
 for w,h in [(400,675),(375,780),(360,710),(410,810)]:
  group.append(player(w,h))
 for t in group:
  click(t,'fund')
  t.wait_for_selector('.chipForm')
  if t==a:
   shot(a,'fund')
   assert 'GRAM' not in a.inner_text('#marketSheet')
   for invalid in ('0','123456','-2','1.025',''):
    a.fill('.chipForm input',invalid)
    assert a.is_disabled('.chipForm button[type=submit]')
   a.fill('.chipForm input','0.01')
   assert a.inner_text('#chipPreview')=='1 chip'
  t.click('.chipForm [data-amount="200"]')
  assert t.inner_text('#chipPreview')=="20'000 chips"
  t.click('.chipForm button[type=submit]')
  t.wait_for_selector('#marketSheet[data-mode=chipsAdded]')
  t.click('#marketSheet .actionSolid')
  assert t.inner_text('[data-chips]')=="20'000"
 print('funded')
 click(a,'omaha')
 assert a.inner_text('[data-pk=create] .pkPrice').strip()=='10'
 assert a.locator('[data-pk=create] use').get_attribute('href')=='#gramMark'
 assert 'GRAM' not in a.inner_text('.pokerRoot')
 click(a,'create')
 a.wait_for_selector('[data-market=createTable]')
 assert "12'290" in a.inner_text('#marketSheet')
 assert 'GRAM' not in a.inner_text('#marketSheet')
 a.click('#marketSheet [data-market=close]')
 click(a,'create')
 a.fill('[name=tournament]','Wolves & Roses')
 a.locator('input[name=stake][value="20000"]').check()
 shot(a,'fee')
 shot(a,'confirmation')
 a.click('[data-market=createTable]')
 a.wait_for_selector('.pkTitle')
 click(a,'tools')
 a.wait_for_selector('.pkCopy')
 a.click('#sections [data-section=profile]')
 assert a.inner_text('.vaultTotal b')=="12'290"
 a.click('.vaultTotal')
 assert a.inner_text('.eventRow:first-child strong')=='−10 GRAM'
 assert 'Private poker table' in a.inner_text('.eventRow:first-child')
 a.click('#marketSheet [data-market=close]')
 a.click('#sections [data-section=poker]')
 a.wait_for_selector('.pkTitle')
 click(a,'tools')
 a.wait_for_selector('.pkCopy')
 print('fee confirmed')
 code=a.inner_text('.pkCopy').strip()
 click(a,'tools')
 shot(a,'waiting')
 for user in group[1:]:
  click(user,'code')
  user.fill('.pkJoin input',code)
  user.click('.pkJoin button.pkPrimary')
  user.wait_for_selector('.pkGame')
 n=len(group)
 for t in group:
  t.wait_for_selector('.pkCenter:has-text("'+str(n)+' / 6")')
  assert "20'000 chips" in t.inner_text('[data-pk=deal]')
 print('joined')
 shot(a,'seats')
 for t in group:
  assert 'Pot-limit Omaha' in t.inner_text('.pkMeta')
  assert t.inner_text('.pkHeading h1')=='Wolves & Roses'
  click(t,'deal')
 a.wait_for_selector('.pkCards')
 assert a.locator('.pkHole').count()==4
 assert a.locator('.pkRanksOnly span').count()==4
 assert not a.locator('.pkActions').count()
 shot(a,'cards')
 shot(b2,'cardssmall')
 b2.click('#sections [data-section=profile]')
 b2.click('#sections [data-section=poker]')
 b2.wait_for_selector('.pkCards')
 def move(i,action):
  t=group[i]
  t.wait_for_selector('.pkActions:visible')
  if action=='raise':
   assert not t.locator('.pkHole').count()
   click(t,'max')
   assert t.inner_text('[data-pk=raise]')=='Raise to 700'
   shot(t,'sizing')
  click(t,action)
  t.wait_for_selector('.pkBody [data-pk=fold]',state='hidden')
 move(3,'raise')
 move(4,'fold')
 for i in [5,0,1,2]:move(i,'call')
 for street in ['Flop','Turn','River']:
  b2.wait_for_selector('.pkCenter strong:text-is("'+street+'")')
  shot(b2,street+'small')
  shot(a,street)
  for i in [1,2,3,5,0]:move(i,'check')
  print(street)
 for t in group:t.wait_for_selector('.pkResults')
 shot(a,'result')
 shot(b2,'resultsmall')
 assert a.locator('.pkScore').count()==6
 assert a.locator('.pkPause').count()==1
 for t in group:
  t.wait_for_selector('.pkGame[data-phase=bet] .pkRound:has-text("Hand 2")')
  assert '100/200' in t.inner_text('.pkMeta')
  assert "1'140" in t.inner_text('.pkPrize strong')
  assert t.locator('.pkPrize use').get_attribute('href')=='#gramMark'
 shot(b2,'secondsmall')
 assert not errors,errors
 print('PASS six-seat Omaha showdown, pot size, automatic next hand, both practice modes')
 b.close()
