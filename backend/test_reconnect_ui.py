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
  t.goto(base+'?v=75',wait_until='load')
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

 def reopen(t):
  t.goto(base+'?v=75')
  t.fill('#code',os.environ['DEMO_CODE'])
  with t.expect_navigation(wait_until='domcontentloaded'):t.click('button[type=submit]')
  t.wait_for_function('typeof window.finishIntro==="function"')
  t.evaluate('finishIntro()')
  t.click('#sections [data-section=poker]')
 def fault(t,kind,after):
  t.evaluate("""([kind,after])=>{
   const original=window.fetch;
   window.fetch=async (url,options)=>{
    const data=JSON.parse(options?.body||'{}');
    if((data.kind||data.action)!==kind)return original(url,options);
    window.fetch=original;
    if(after){
      const res=await original(url,options);
      window.processed=res.status;
      await res.arrayBuffer();
    }
    throw new TypeError('Simulated connection loss');
   }
  }""",[kind,after])
 def load(t):
  click(t,'fund')
  t.click('.chipForm button[type=submit]')
 def wallet(t):
  return t.evaluate("""async()=> (await fetch('/api/market',{headers:{'X-Editions':'demo-v1'}})).json()""")

 a=player(375,720)
 for applied in [False,True]:
  fault(a,'chipload',applied)
  load(a)
  a.wait_for_selector('[data-market=resolve]')
  shot(a,'lost')
  a.click('[data-market=resolve]')
  a.wait_for_selector('[data-mode=receiptDone]')
  assert a.inner_text('#marketHeading')==('Chips added' if applied else 'No charge made')
  a.click('.actionSolid')
  assert wallet(a)['chips']==1000*applied
  assert wallet(a)['balance']==1250000-1000*applied
 print('PASS missed request and missed reply')
 fault(a,'chipload',True)
 load(a)
 a.wait_for_selector('[data-market=resolve]')
 reopen(a)
 a.wait_for_selector('.pkRow')
 assert a.inner_text('[data-chips]')=="2'000"
 assert not a.evaluate("Object.keys(sessionStorage).some(k=>k.includes('.receipt.'))")
 print('PASS interrupted conversion across reload')
 fault(a,'create',True)
 click(a,'create')
 a.click('[data-market=createTable]')
 a.wait_for_selector('.pkConnection:visible')
 shot(a,'reconnect')
 a.wait_for_selector('.pkCopy')
 assert wallet(a)['balance']==1247000
 code=a.inner_text('.pkCopy').strip()
 b2=player(320,568)
 load(b2)
 b2.wait_for_selector('[data-mode=chipsAdded]')
 b2.click('#marketSheet .actionSolid')
 click(b2,'code')
 b2.fill('.pkJoin input',code)
 fault(b2,'join',True)
 b2.click('.pkJoin .pkPrimary')
 b2.wait_for_selector('.pkGame')
 print('PASS missed creation and join replies')
 for t in (a,b2):
  t.wait_for_selector('.pkCenter:has-text("2 / 6")')
  click(t,'deal')
 a.wait_for_selector('.pkCards')
 a.click('[data-index="1"]')
 a.click('[data-index="4"]')
 reopen(a)
 a.wait_for_selector('.pkCards')
 assert a.inner_text('[data-pk=draw]')=='Draw 3'
 assert a.locator('.pkCards [aria-pressed=true]').count()==2
 assert a.locator('.pkTime i').bounding_box()['width']>0
 b2.context.set_offline(True)
 b2.wait_for_selector('.pkConnection:visible')
 assert b2.get_attribute('[data-pk=draw]','aria-disabled')=='true'
 shot(b2,'offline')
 band=b2.locator('.pkConnection').bounding_box()
 assert band['y']+band['height']<=b2.locator('#sections').bounding_box()['y']
 assert band['y']>=b2.locator('.pkCards').bounding_box()['y']+b2.locator('.pkCards').bounding_box()['height']
 b2.context.set_offline(False)
 b2.wait_for_selector('.pkConnection',state='hidden')
 assert b2.get_attribute('[data-pk=draw]','aria-disabled') is None
 for t in (a,b2):click(t,'draw')
 for t in (a,b2):
  t.wait_for_selector('.pkResults')
  click(t,'deal')
 for t in (a,b2):
  t.wait_for_selector('.pkCards')
  assert t.locator('.pkCards [aria-pressed=true]').count()==0
  click(t,'draw')
 for t in (a,b2):
  t.wait_for_selector('.pkResults')
  click(t,'leave')
  t.wait_for_selector('.pkRow')
 assert not errors,errors
 print('PASS offline recovery, held cards survive reload and reset on rematch')
 b.close()
