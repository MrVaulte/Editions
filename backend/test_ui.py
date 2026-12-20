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
  t.goto(base+'?v=62',wait_until='load')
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
 def balance(t):return t.locator('.vaultTotal b').inner_text()
 def signal(t):t.evaluate('window.dispatchEvent(new Event("focus"))')
 a=create()
 key=a.locator('.basketToggle').first.get_attribute('data-key')
 def price(k):return '.tilePrice[data-key="'+k+'"]'
 a.locator(price(key)).click()
 press(a,'confirm')
 done(a)
 amt=balance(a)
 print('primary purchase',key,amt)
 second=create()
 assert not second.locator(price(key)).count()
 a.locator(price(key)).click()
 a.locator('input[name=amount]').fill('123.45')
 assert 'Other testers' in a.locator('.tradeNote').inner_text()
 a.locator('#marketSheet [type=submit]').click()
 done(a)
 signal(second)
 second.wait_for_selector(price(key))
 assert '123.45' in second.locator(price(key)).inner_text()
 print('listing synced')
 second.locator('.basketToggle[data-key="'+key+'"]').click()
 second.locator('.basketTotal').click()
 press(second,'checkout')
 done(second)
 assert balance(second)=="12'376.55"
 assert second.locator(price(key)+'.portfolioPrice').is_visible()
 signal(a)
 a.wait_for_function("v=>document.querySelector('.vaultTotal b').textContent!==v",arg=amt)
 assert not a.locator(price(key)).count()
 a.locator('.vaultTotal').click()
 assert 'Sold' in a.locator('.journal').inner_text()
 print('seller received',balance(a),'buyer owns',key)
 press(a,'close')
 a.evaluate('scrollTo(0,95)');a.wait_for_timeout(600)
 assert not errors
 print('PASS two isolated browsers')
 b.close()
