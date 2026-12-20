"""Integration tests for a fresh local D1 database and the Editions Pages Worker."""
import secrets, concurrent.futures, json, os
from urllib import request as http, error, parse
class Response:
    def __init__(self,r):
        self.headers=r.headers
        self.status_code=r.status
        self.ok=r.status==200
        self.text=r.read().decode()
    def json(self):
        return json.loads(self.text)
def send(url,headers=None,data=None,**kw):
    headers=dict(headers or {})
    body=parse.urlencode(data).encode() if data else None
    if 'json' in kw:
        body=json.dumps(kw['json']).encode()
        headers['Content-Type']='application/json'
    try:return Response(http.urlopen(http.Request(url,body,headers),timeout=15))
    except error.HTTPError as e:return Response(e)
base='http://127.0.0.1:8863'
api=base+'/api/market'
def tester():
    r=send(base+'/',data={'code':os.environ['DEMO_CODE']})
    assert r.ok and 'demoState' in r.text and all(x in r.headers['Set-Cookie'] for x in ('HttpOnly','Secure','Partitioned'))
    return {'Cookie':r.headers['Set-Cookie'].split(';')[0], 'Origin':base,'X-Editions':'demo-v1'}
def snapshot(h):
    r=send(api,headers=h)
    assert r.ok,r.text[:130]
    return r.json()
def item(h,k):
    return next(g for g in snapshot(h)['gifts'] if g['key']==k)
def order(kind,**kwargs):return dict(kind=kind,nonce=secrets.token_hex(16),**kwargs)
def submit(h,data):
    r=send(api,json=data,headers=h)
    assert r.status_code in (200,409), (r.status_code,r.text[:130])
    return r.status_code
def buy(h,*keys):
    gifts={g['key']:g for g in snapshot(h)['gifts']}
    return order('buy',items=[dict(key=k,rev=gifts[k]['rev'],cost=gifts[k]['price']) for k in keys])
def sell(h,key,cost):
    return order('list' if cost else 'remove',key=key,cost=cost,rev=item(h,key)['rev'])
a,b,c=tester(),tester(),tester()
cursor=str(snapshot(a)['cursor'])
assert send(api,headers={**a,'X-Editions-Cursor':cursor}).status_code==204
# A new UTC month must refresh the breakdown even without a new trade.
rolled=send(api,headers={**a,'X-Editions-Cursor':cursor,'X-Editions-Month':'0'})
assert rolled.ok and rolled.json()['previousTurnover']==0
month=str(rolled.json()['month'])
assert send(api,headers={**a,'X-Editions-Cursor':cursor,'X-Editions-Month':month}).status_code==204
reopen=send(base+'/',headers={'Cookie':a['Cookie']},data={'code':os.environ['DEMO_CODE']})
assert reopen.headers['Set-Cookie'].split(';')[0]==a['Cookie']
assert send(base+'/',data={'code':'0000'}).status_code==403
assert send(api,headers=dict(a,Cookie=a['Cookie']+'0')).status_code==401
assert send(api,headers={'X-Editions':'demo-v1'}).status_code==401
assert send(api,headers=dict(a,Origin='https://invalid.example'),json=order('credit',cost=1)).status_code==403
assert send(api,headers=a,json=order('credit',cost=-1)).status_code==400
assert send(api,headers=a,json=order('credit',cost=1.5)).status_code==400
assert send(api,headers=a,json=order('credit',cost=0)).status_code==400
print('PASS auth, same-origin and integer validation')
k,l,m,n=[g['key'] for g in snapshot(a)['gifts'] if not g['secondary'] and g['price']<10000][:4]
assert snapshot(a)['turnover']==0
request=buy(a,k,l)
initial=sum(g['cost'] for g in request['items'])
assert submit(a,request)==submit(a,request)==200
assert submit(a,dict(request,kind='credit',cost=1))==409
assert len(snapshot(a)['events'])==2
assert submit(b,sell(b,k,50))==409
assert submit(a,sell(a,k,5400))==200
assert submit(a,buy(a,k))==409
assert item(b,k)['paid']==0
stale=buy(b,k,m)
assert submit(a,sell(a,k,5555))==200
assert submit(b,stale)==409
assert not item(b,m)['mine'] and snapshot(b)['balance']==1250000
assert submit(a,sell(a,l,100))==200
assert submit(a,sell(a,l,0))==200
assert not item(b,l)['price']
print('PASS replay, ownership, self-purchase, stale basket rollback, unlisting')
assert snapshot(a)['turnover']==initial and snapshot(b)['turnover']==0
before=snapshot(a)['balance']
with concurrent.futures.ThreadPoolExecutor(2) as pool:
    results=list(pool.map(submit,[b,c],[buy(b,k),buy(c,k)]))
assert sorted(results)==[200,409],results
winner,loser=(b,c) if results[0]==200 else (c,b)
assert snapshot(a)['balance']==before+5555 and snapshot(a)['events'][-1]['kind']=='sell'
assert not item(a,k)['mine'] and item(winner,k)['mine']
assert snapshot(winner)['balance']==1250000-5555 and snapshot(loser)['balance']==1250000
print('PASS concurrent buyers, ownership transfer, exact credit & debit')
assert submit(winner,sell(winner,k,2000000))==200
assert submit(loser,buy(loser,k,n))==409
assert not item(loser,n)['mine'] and item(winner,k)['mine']
assert submit(winner,sell(winner,k,300))==200
assert submit(a,sell(a,l,600))==200
assert submit(loser,buy(loser,k,l))==200
assert snapshot(winner)['balance']==1250000-5555+300 and snapshot(a)['balance']==before+5555+600
assert snapshot(loser)['balance']==1250000-900
print('PASS insufficient funds rollback and multi-seller settlement')

assert snapshot(a)['turnover']==initial+5555+600
assert snapshot(winner)['turnover']==5555+300
assert snapshot(loser)['turnover']==900
assert submit(loser,order('credit',cost=100))==200
assert snapshot(loser)['turnover']==900
print('PASS turnover counts purchases and sales exactly once, excludes credits and listings')

assert snapshot(loser)['largestTrade']==600 and snapshot(loser)['previousTurnover']==0
assert snapshot(winner)['largestTrade']==5555
print('PASS previous month and largest individual trade')
