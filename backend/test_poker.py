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
import time
users=[a,b,c,d,e,f,g]
for u in users:load(u,30000)
def nonce():return secrets.token_hex(16)
def item(user,key):return next(x for x in wallet(user)['gifts'] if x['key']==key)
def buy(user):
    gift=min((x for x in wallet(user)['gifts'] if x['price'] and not x['secondary']),key=lambda x:x['price'])
    key=gift['key']
    market(user,'buy',nonce=nonce(),items=[dict(key=key,rev=gift['rev'],cost=gift['price'])])
    return dict(key=key,rev=item(user,key)['rev'])
lobby=play(a)['tables']
for variant in ['holdem','omaha']:
    group=[r for r in lobby if r['variant']==variant]
    assert [r['stake'] for r in group]==[1000,5000,10000,20000,50000],group
    assert len({r['name'] for r in group})==5
    for r in group[:2]:
        room=play(a,'join',code=r['code'])
        assert room['name']==r['name'] and room['stake']==r['stake'] and room['blind']==200
        play(a,'leave',code=r['code'])
gift0=buy(c)
opts=dict(fee=1000,stake=1000,variant='holdem')
before=wallet(a)['balance']
play(a,'create',400,nonce=nonce(),name='X'*25,**opts)
play(a,'create',409,nonce=nonce(),items=[gift0],**opts)
assert wallet(a)['balance']==before
for bad in [-1,1.5,'100',None,100000000]:
    play(a,'create',400,nonce=nonce(),bonus=bad,**opts)
play(a,'create',409,nonce=nonce(),bonus=before,**opts)
assert wallet(a)['balance']==before
room=play(c,'create',bonus=1234,nonce=nonce(),stake=5000,variant='omaha',fee=1000,name='Wolves & Roses',items=[gift0])
assert room['name']=='Wolves & Roses' and room['gifts'][0]['mine']
peer=play(d,'join',code=room['code'])
assert peer['name']==room['name'] and peer['myBonus']==0 and peer['prize']==10734 and peer['gifts'][0]['key']==gift0['key']
for u in [c,d]:play(u,'leave',code=room['code'])
assert item(c,gift0['key'])['mine']
room=play(c,'join',code='amber')
play(c,'gifts',code='amber',hand=room['hand'],items=[gift0])
def preview():return next(r for r in play(d)['tables'] if r['code']=='amber')
assert preview()['gifts']==[gift0['key']]
play(c,'leave',code='amber')
assert not preview()['gifts']
print('PASS named tournaments, smaller entries, gift previews and private prizes')
start=wallet(a)
play(a,'create',400,nonce=nonce(),stake=100,fee=1000,variant='holdem')
payment=dict(variant='holdem',nonce=nonce(),fee=1000,stake=10000)
with ThreadPoolExecutor(6) as pool:
    room,duplicate=pool.map(lambda i:play(a,'create',**payment),range(2))
    assert room['code']==duplicate['code']
    assert wallet(a)['balance']==start['balance']-1000
    code=room['code']
    def act(u,action,status=200,**q):return play(u,action,status,code=code,**q)
    act(b,'join')
    def ready(user,t,status=200):
        return act(user,'deal',status,tourney=True,unit='chips',variant=t['variant'],stake=t['stake'],ready=True,commission=5,hand=t['hand'],bonus=play(user)['myBonus'] if t['bonus'] and status==200 else 0)
    gift=buy(a)
    another=buy(b)
    key=gift['key']
    t=ready(b,play(b))
    act(b,'gifts',409,items=[gift],hand=t['hand'])
    act(a,'gifts',400,items=[gift,gift],hand=t['hand'])
    t=act(a,'gifts',items=[gift],hand=t['hand'])
    assert not any(p['ready'] for p in t['players'])
    assert t['gifts'][0]['mine'] and t['prize']==19000
    ready(a,t)
    market(a,'list',nonce=nonce(),key=key,rev=gift['rev'],cost=1000)
    ready(b,t,409)
    assert wallet(a)['chips']==wallet(b)['chips']==30000
    market(a,'remove',nonce=nonce(),key=key,rev=item(a,key)['rev'],cost=0)
    gift['rev']=item(a,key)['rev']
    t=act(a,'gifts',items=[gift],hand=play(a)['hand'])
    t=act(b,'gifts',items=[],bonus=50,hand=t['hand'])
    assert t['myBonus']==50 and t['bonus']==50 and t['prize']==19050
    ready(b,t,409)
    t=act(b,'gifts',items=[another],bonus=1234,hand=t['hand'])
    assert t['prize']==20234
    starting=[wallet(u)['balance'] for u in (a,b)]
    ready(a,t)
    t=ready(b,t)
    assert t['phase']=='bet' and t['blind']==200 and t['pot']==300
    assert not item(a,key)['mine'] and item(a,key)['price']==0
    market(a,'list',409,nonce=nonce(),key=key,rev=item(a,key)['rev'],cost=1000)
    act(a,'gifts',409,items=[],hand=t['hand'])
    act(c,'join',409)
    act(b,'leave',409)
    def move(t,move,to=0,status=200):
        return act(users[t['next']],'act',status,hand=t['hand'],turn=t['turn'],move=move,to=to)
    first=t
    t=move(t,'fold')
    assert t['phase']=='result' and t['pot']==200
    assert [p['stack'] for p in t['players']]==[9900,10100]
    assert wallet(a)['chips']==wallet(b)['chips']==20000
    move(first,'fold',status=409)
    act(c,'join',409)
    print('PASS prize consent, unlisted ownership, atomic entry, stack carry and frozen seats')
    for i in range(10):
        time.sleep(7.1)
        list(pool.map(play,[a,b]))
        t=play(a)
        assert t['phase']=='bet' and t['round']==i+2
        if not i:
            assert t['dealer']==1 and [p['stack'] for p in t['players']]==[9700,10000]
        limits=t.get('limits') or play(b)['limits']
        if limits['canRaise']:
            t=move(t,'raise',limits['max'])
        else:
            assert limits['call']>0
        def call(_):
            try:return move(t,'call')['phase']
            except AssertionError as e:
                assert e.args[0][0]==409,e
                return 'stale'
        assert 'stale' in pool.map(call,range(2))
        t=play(a)
        if t['phase']=='complete':break
    assert t['phase']=='complete'
    for seat in (0,1):
        won=t['champion']==seat
        assert wallet(users[seat])['chips']==20000
        assert wallet(users[seat])['balance']==starting[seat]-1234*seat+20234*won
        for gft in (gift,another):assert bool(item(users[seat],gft['key'])['mine'])==won
    assert len(t['gifts'])==2
    t=act(a,'reset',hand=t['hand'])
    assert t['bonus']==0 and not t['gifts'] and t['phase']=='waiting'
    act(a,'leave')
    act(b,'leave')
    print('PASS single payout across racing calls, gift transfers and reset')
    code=play(a,'create',nonce=nonce(),fee=1000,variant='omaha',stake=10000)['code']
    list(pool.map(lambda p:act(p,'join'),users[1:6]))
    act(g,'join',409)
    t=play(a)
    list(pool.map(lambda u:ready(u,t),users[:6]))
    t=play(a)
    assert t['phase']=='bet' and t['variant']=='omaha' and t['blind']==200
    views=[play(x) for x in users[:6]]
    initial=[next(p['cards'] for p in v['players'] if p['mine']) for v in views]
    assert len(set(sum(initial,[])))==24
    assert all(sum('cards' in p for p in v['players'])==1 for v in views)
    print('PASS six-seat PLO and card privacy')
