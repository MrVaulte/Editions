"""Use only with local Wrangler. Uses simulated balances."""
from urllib import request, error, parse
from concurrent.futures import ThreadPoolExecutor
import os,json,secrets
base='http://127.0.0.1:8863'
def login():
    with request.urlopen(base+'/',parse.urlencode({'code':os.environ['DEMO_CODE']}).encode()) as r:
        return r.headers['Set-Cookie'].split(';')[0]
def play(cookie, action='sync', status=200, **args):
    headers={'Cookie':cookie,'Origin':base,'Content-Type':'application/json','X-Editions':'poker-v1'}
    req=request.Request(base+'/api/poker',json.dumps(dict(action=action,**args)).encode(),headers)
    try: resp=request.urlopen(req)
    except error.HTTPError as e: resp=e
    body=resp.read().decode()
    assert resp.status==status,(resp.status,body[:170],action)
    data=json.loads(body)
    assert 'actor' not in body and 'deck' not in body
    return data.get('table',data)
a,b,c,d,e,f,g=[login() for i in range(7)]
play('','sync',401)
def wallet(cookie):
    req=request.Request(base+'/api/market',headers={'Cookie':cookie,'X-Editions':'demo-v1'})
    with request.urlopen(req) as r:return json.load(r)
def market(cookie,kind,status=200,**fields):
    req=request.Request(base+'/api/market',json.dumps(dict(kind=kind,**fields)).encode(),headers={
        'Cookie':cookie,'Origin':base,'Content-Type':'application/json','X-Editions':'demo-v1'})
    try:r=request.urlopen(req)
    except error.HTTPError as ex:r=ex
    assert r.status==status,(r.status,kind)
    return json.load(r)
def load(user,n):
    nonce=secrets.token_hex(16)
    x=wallet(user)
    for _ in range(2):
        after=market(user,'chipload',cost=n,nonce=nonce)
        assert after['chips']==x['chips']+n and after['balance']==x['balance']-n
for user in [a,b,c,d,e,f,g]:load(user,2500)
market(a,'chipload',409,cost=1250000,nonce=secrets.token_hex(16))
start=wallet(a)
play(a,'create',400)
play(a,'create',400,nonce=secrets.token_hex(16),fee=0)
assert wallet(a)['balance']==start['balance']
payment={'nonce':secrets.token_hex(16),'fee':1000,'stake':500}
with ThreadPoolExecutor(2) as pool:
    room,duplicate=pool.map(lambda i:play(a,'create',**payment),range(2))
assert room['code']==duplicate['code']
play(a,'create',409,stake=500,fee=1000,nonce=secrets.token_hex(16))
def verify_fee():
    after=wallet(a)
    assert after['balance']==start['balance']-1000
    assert after['turnover']==start['turnover']
    assert [x['cost'] for x in after['events'] if x['kind']=='table']==[1000]
    assert wallet(b)['balance']==start['balance']
verify_fee()
code=room['code']
assert len(code)==8 and code not in str(play(b))
def act(user,action,status=200,**args):return play(user,action,status,code=code,**args)
play(a,'join',409,code='emerald')
users=[a,b,c,d,e,f]
def total():return sum(wallet(p)['chips'] for p in users)
def ready(p,hand,flag=True,status=200):return act(p,'deal',status,hand=hand,stake=500,commission=5,ready=flag,unit='chips')
with ThreadPoolExecutor(6) as pool:
    list(pool.map(lambda p:act(p,'join'),users[1:]))
    act(g,'join',409)
    waiting=play(a)
    assert len(waiting['players'])==6
    version=waiting['hand']
    act(a,'deal',409,hand=version,stake=0,commission=5,ready=True)
    act(a,'deal',409,hand=version,stake=500,commission=0,ready=True)
    act(a,'deal',409,hand=version,stake=500,commission=5,ready=True)
    ready(b,version)
    ready(b,version,False)
    before=total()
    list(pool.map(lambda p:ready(p,version),users[:-1]))
    assert total()==before and play(b)['phase']=='waiting'
    t=ready(f,version)
    assert t['pot']==3000 and t['cut']==150 and t['phase']=='draw'
    assert total()==before-3000
    ready(f,version,status=409)
    hand=t['hand']
    act(a,'leave',409)
    views=[play(x) for x in users]
    assert all(v['hand']==hand and sum('cards' in p for p in v['players'])==1 for v in views)
    initial=[next(p['cards'] for p in v['players'] if p['mine']) for v in views]
    assert len(set(sum(initial,[])))==30
    for invalid in [32,0,1,-1]:act(b,'draw',400,hand=hand,hold=invalid)
    act(g,'draw',409,hand=hand,hold=31)
    act(a,'draw',hand=hand,hold=3)
    act(a,'draw',409,hand=hand,hold=31)
    assert 'cards' not in play(b)['players'][0]
    list(pool.map(lambda p:act(p,'draw',hand=hand,hold=3),users[1:]))
    result=play(a)
    assert result['phase']=='result' and any(p['winner'] for p in result['players'])
    assert sum(p['payout'] for p in result['players'])==2850
    final=[p['cards'] for p in result['players']]
    assert len(set(sum(final,[])))==30
    assert len(set(sum(initial+final,[])))==48
    assert total()==before-150
    for u in users:
        w=wallet(u)
        assert w['turnover']==0
        assert [x['cost'] for x in w['events'] if x['kind']=='chipstake']==[500]
        assert sum(x['cost'] for x in w['events'] if x['kind']=='chipwin')==next(p['payout'] for p in play(u)['players'] if p['mine'])
    assert ready(a,hand)['phase']=='result'
    list(pool.map(lambda p:ready(p,hand),users[1:]))
    hand2=play(b)['hand']
    assert hand2!=hand
    act(a,'draw',409,hand=hand,hold=3)
    list(pool.map(lambda p:act(p,'draw',hand=hand2,hold=31),users))
    assert total()==before-300
    for user in users:act(user,'leave')
    act(g,'join',404)
    play(g,'join',code='garnet')
    assert play(b)['tables'][1]['count']==1
    play(b,'join',code='garnet')
    play(g,'leave',code='garnet')
    assert play(b)['players'][0]['mine']
    play(b,'leave',code='garnet')
play(a,'create',409,**payment)
assert total()==before-300 and wallet(g)['balance']==start['balance']
print('PASS six seats, fee, replay, privacy, simultaneous draws, 48 unique cards, commission and rematch')

verify_fee()
assert wallet(a)['chips']>=1500
print('PASS separate chip balance, idempotent funding, rejects insufficient and legacy GRAM deals')
