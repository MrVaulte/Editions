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
payment={'variant':'omaha','nonce':secrets.token_hex(16),'fee':1000,'stake':500}
with ThreadPoolExecutor(2) as pool:
    room,duplicate=pool.map(lambda i:play(a,'create',**payment),range(2))
assert room['code']==duplicate['code']
play(a,'create',409,variant='omaha',stake=500,fee=1000,nonce=secrets.token_hex(16))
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
def ready(p,hand,flag=True,status=200):return act(p,'deal',status,variant='omaha',hand=hand,stake=500,commission=5,ready=flag,unit='chips')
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

    assert t['pot']==15 and t['phase']=='bet' and t['variant']=='omaha'
    assert total()==before-3000
    ready(f,version,status=409)
    act(a,'leave',409)
    views=[play(x) for x in users]
    assert all(sum('cards' in p for p in v['players'])==1 for v in views)
    initial=[next(p['cards'] for p in v['players'] if p['mine']) for v in views]
    assert len(set(sum(initial,[])))==24
    byseat={next(p['seat'] for p in v['players'] if p['mine']):u for v,u in zip(views,users)}
    def move(t,action,to=0,status=200,who=None):
        return act(who or byseat[t['next']],'act',status,hand=t['hand'],turn=t['turn'],move=action,to=to)
    move(t,'raise',36,400)
    move(t,'raise',19,400)
    move(t,'check',status=400)
    move(t,'call',status=409,who=byseat[0])
    first=t
    t=move(first,'raise',35)
    move(first,'raise',35,409)
    t=move(t,'fold')
    for _ in range(4):t=move(t,'call')
    assert len(t['board'])==3 and t['pot']==175
    for street in ['Flop','Turn','River']:
        assert t['street']==street
        for _ in range(5):t=move(t,'check')
    assert t['phase']=='result' and t['cut']==8 and len(t['board'])==5
    assert len(set(sum(initial,[])+t['board']))==29
    assert sum(p['payout'] for p in t['players'])==167
    assert all('cards' not in p for p in t['players'] if p['folded'])
    assert total()==before-8
    for u in users:
        assert wallet(u)['turnover']==0
        ready(u,t['hand'])
    rematch=play(a)
    assert rematch['dealer']==1 and rematch['hand']!=t['hand']
    for _ in range(5):rematch=move(rematch,'fold')
    assert rematch['phase']=='result' and rematch['pot']==10
    for user in users:act(user,'leave')
    act(g,'join',404)
    play(g,'join',code='garnet')
    assert play(b)['tables'][1]['count']==1
    play(b,'join',code='garnet')
    for u in [g,b]:
        t=play(u,'deal',code='garnet',variant='holdem',unit='chips',commission=5,stake=500,ready=True,hand=play(u)['hand'])
    assert t['variant']=='holdem'
    first=play(g)
    assert first['limits']['max']==500
    play(g,'act',code='garnet',hand=t['hand'],turn=t['turn'],move='raise',to=500)
    def call(_):
        try:return play(b,'act',code='garnet',hand=t['hand'],turn=2,move='call')['phase']
        except AssertionError as e:
            assert e.args[0][0]==409
            return 'stale'
    assert sorted(pool.map(call,range(2)))==['result','stale']
    result=play(b)
    assert len(result['board'])==5 and result['cut']==50
    assert all(len(p['cards'])==2 for p in result['players'])
    assert wallet(g)['chips']+total()==before-8+2500-50
    for u in [g,b]:play(u,'leave',code='garnet')
play(a,'create',409,**payment)
verify_fee()
print('PASS six-player PLO, NLHE all-in, duplicate actions, privacy, balances and fees')
