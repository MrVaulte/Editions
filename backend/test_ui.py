"""Run against local Wrangler on port 8863 with its own local D1 binding."""
from playwright.sync_api import sync_playwright
import os,json,sys
from pathlib import Path
base='http://127.0.0.1:8863/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 errors=[]
 def create():
  t=b.new_page(ignore_https_errors=True,viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
  t.on('pageerror',lambda e: (errors.append(str(e)),print('ERR',e)))
  t.on('response',lambda r:print('API',r.request.method,r.status) if '/api/' in r.url else None)
  t.set_default_timeout(28000)
  def route(r):
   if r.request.url.startswith(base):
    if r.request.resource_type not in ['document','fetch']:
     f=Path(r.request.url[len(base):].split('?')[0])
     if f.is_file():return r.fulfill(path=f)
    return r.continue_()
   return r.abort()
  t.route('**/*',route)
  t.add_init_script("localStorage.setItem('editions.welcome.v1', JSON.stringify({revision:6,complete:true,likes:[]}))")
  t.goto(base+'?v=70',wait_until='load')
  t.locator('#code').fill(os.environ['DEMO_CODE'])
  with t.expect_navigation(wait_until='domcontentloaded'):t.locator('button[type=submit]').click()
  t.evaluate('finishIntro()')
  t.wait_for_selector('.basketToggle')
  print('Home',t.locator('.vaultTotal b').inner_text(),t.locator('.basketToggle').count())
  return t
 def press(t,mode):
  t.locator('#marketSheet [data-market='+mode+']').first.click()
 def done(t):
  t.wait_for_selector('.successIcon')
  press(t,'close')
 def delivered(t,keys):
  t.wait_for_selector('.portfolioList .profileTile')
  assert t.url.endswith('#/profile')
  assert t.locator('.portfolioList .profileTile').evaluate_all("rows=>rows.map(r=>r.dataset.open)")[:len(keys)]==keys
  t.wait_for_selector('.purchaseFlight',state='detached')
  tiles=t.locator('.portfolioList .profileTile')
  assert tiles.evaluate_all('cards=>cards.every(c=>Math.abs(c.offsetWidth-c.offsetHeight)<=1)')
  if len(keys)>=3:
   assert len({tiles.nth(i).bounding_box()['y'] for i in range(3)})==1
  assert t.locator('.profileAvatar').bounding_box()['width']>190
  assert 'Turnover' not in t.locator('.profileVolume').inner_text()
  assert t.locator('.profileVolume').get_attribute('aria-label').startswith('Turnover ')
  for selector in ['.vaultTotal','.profileLevel','.profileVolume']:
   assert t.locator(selector).bounding_box()['height']==search_height
  assert t.locator('.profileLevel').bounding_box()['y']==t.locator('.profileVolume').bounding_box()['y']
  assert 'demo' not in t.locator('#app').inner_text().lower()
 def check_home(t,keys):
  t.locator('#sections [data-section=home]').click()
  t.wait_for_selector('.homeGrid .homeTile')
  assert not set(keys).intersection(t.locator('.homeTile').evaluate_all("tiles=>tiles.map(t=>t.dataset.open)"))
  search=t.locator('.homeSearch input')
  search.fill('#'+keys[0].split('-')[-1])
  assert not t.locator('.homeTile[data-open="'+keys[0]+'"]').count()
  search.fill('')
  search.blur()
 def balance(t):return t.locator('.vaultTotal b').inner_text()
 def signal(t):t.evaluate('window.dispatchEvent(new Event("focus"))')
 a=create()
 search_height=a.locator('.homeSearch').bounding_box()['height']
 def affordable(t,count):
  return t.locator('.basketToggle').evaluate_all("""(buttons,count)=>buttons.filter(b=>
   parseFloat(b.previousElementSibling.innerText.replaceAll("'",''))<300).slice(0,count).map(b=>b.dataset.key)""",count)
 key=affordable(a,1)[0]
 def price(k):return '.tilePrice[data-key="'+k+'"]'
 paid=a.locator(price(key)+' .gramUnit').inner_text()
 a.locator(price(key)).click()
 press(a,'confirm')
 delivered(a,[key])
 assert a.locator('.profileVolume strong').inner_text()==paid.split('.')[0]
 assert a.locator('.profileAvatar').inner_text()=='G'
 a.locator('.profileLevel').click()
 assert 'Collector' in a.locator('.tierNames').inner_text()
 assert 'Curator' in a.locator('.tierNames').inner_text()
 assert float(a.locator('.tierTrack').get_attribute('aria-valuenow'))>0
 assert a.locator('.levelFeature.locked').count()==1
 press(a,'close')
 a.locator('.profileVolume').click()
 assert a.locator('.volumeHero .gramUnit').inner_text()==paid.split('.')[0]
 assert a.locator('.monthLine .gramUnit').inner_text()=='0'
 a.keyboard.press('Escape')
 a.wait_for_selector('#marketSheet',state='hidden')
 a.locator('.vaultTotal').click()
 press(a,'privacy')
 assert a.locator('.profileVolume strong').inner_text()=='••••••'
 press(a,'close')
 a.locator('.profileVolume').click()
 assert a.locator('#marketSheet .masked').count()==2
 press(a,'close')
 a.locator('.profileLevel').click()
 assert not a.locator('#marketSheet .tierTrack').count()
 press(a,'close')
 a.locator('.vaultTotal').click()
 press(a,'privacy')
 press(a,'close')
 assert a.locator('.profileVolume strong').inner_text()==paid.split('.')[0]
 check_home(a,[key])
 a.locator('#sections [data-section=profile]').click()
 amt=balance(a)
 print('primary purchase',key,amt)
 second=create()
 assert not second.locator(price(key)).count()
 a.locator('.portfolioList [data-open="'+key+'"]').click()
 a.locator('.tradeBar [data-market=list]').click()
 a.locator('input[name=amount]').fill('123.45')
 assert 'Anyone in the beta' in a.locator('.tradeNote').inner_text()
 a.locator('#marketSheet [type=submit]').click()
 done(a)
 a.evaluate("go('#/profile')")
 check_home(a,[key])
 a.locator('#sections [data-section=profile]').click()
 assert a.locator('.portfolioList .listedMark').is_visible()
 assert 'Listed' in a.locator('.portfolioList .ownedText').text_content()
 signal(second)
 second.wait_for_selector(price(key))
 assert '123.45' in second.locator(price(key)).inner_text()
 print('listing synced')
 second.locator('.basketToggle[data-key="'+key+'"]').click()
 second.locator('.basketTotal').click()
 press(second,'checkout')
 delivered(second,[key])
 assert balance(second)=="12'376"
 second.locator('.vaultTotal').click()
 assert "12'376.55 GRAM" in second.locator('#marketSheet .receipt').inner_text()
 press(second,'close')
 assert second.locator('.portfolioList .ownedText').is_visible()
 assert second.locator('.profileVolume strong').inner_text()=='123'
 assert second.locator('.portfolioList .tileQuote .gramUnit').inner_text()=='123'
 second.locator('.portfolioList .profileTile').first.click()
 assert second.locator('.tradeBar .gramUnit').inner_text()=='123.45'
 second.evaluate("go('#/profile')")
 assert second.locator('.profileLevel').inner_text().strip()=='Collector'
 signal(a)
 a.wait_for_function("v=>document.querySelector('.vaultTotal b').textContent!==v",arg=amt)
 assert not a.locator('.portfolioList [data-open="'+key+'"]').count()
 a.locator('.vaultTotal').click()
 assert 'Sold' in a.locator('.journal').inner_text()
 print('seller received',balance(a),'buyer owns',key)
 press(a,'close')
 check_home(second,[key])
 keys=affordable(second,3)
 assert len(keys)==3
 for k in keys:second.locator('.basketToggle[data-key="'+k+'"]').click()
 second.locator('.basketTotal').click()
 assert second.locator('.basketSum .gramUnit').inner_text()==second.locator('.basketTotal .gramUnit').inner_text()
 assert second.locator('#marketSheet .actionSolid').inner_text()=='Purchase'
 assert 'demo' not in second.locator('#marketSheet').inner_text().lower()
 press(second,'checkout')
 second.wait_for_selector('.purchaseFlight .dealArt')
 assert second.locator('.purchaseFlight .dealArt').count()==3
 delivered(second,keys)
 check_home(second,[key,*keys])
 print('3 gifts delivered in basket order')
 assert not errors
 print('PASS two isolated browsers')
 b.close()
