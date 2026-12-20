"""Use only with local Wrangler. No marketplace writes."""
from urllib import request, error, parse
from concurrent.futures import ThreadPoolExecutor
import os,json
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
a,b,c,d,e=[login() for i in range(5)]
play('','sync',401)
room=play(a,'create')
code=room['code']
assert len(code)==8 and code not in str(play(b))
def act(user,action,status=200,**args):return play(user,action,status,code=code,**args)
play(a,'join',409,code='emerald')
act(a,'deal',409,hand='')
with ThreadPoolExecutor(4) as pool:
    list(pool.map(lambda p:act(p,'join'),[b,c,d]))
    act(e,'join',409)
    act(b,'deal',409,hand='')
    hand=act(a,'deal',hand='')['hand']
    views=[play(x) for x in (a,b,c,d)]
    assert all(v['hand']==hand and sum('cards' in p for p in v['players'])==1 for v in views)
    initial=[next(p['cards'] for p in v['players'] if p['mine']) for v in views]
    assert len(set(sum(initial,[])))==20
    act(b,'draw',400,hand=hand,hold=32)
    act(e,'draw',409,hand=hand,hold=31)
    act(a,'draw',hand=hand,hold=31)
    act(a,'draw',409,hand=hand,hold=31)
    assert 'cards' not in play(b)['players'][0]
    list(pool.map(lambda p:act(p,'draw',hand=hand,hold=1),[b,c,d]))
    result=play(a)
    assert result['phase']=='result' and any(p['winner'] for p in result['players'])
    final=[p['cards'] for p in result['players']]
    assert final[0]==initial[0] and len(set(sum(final,[])))==20
    assert len(set(sum(initial+final,[])))==32
    assert act(a,'deal',hand=hand)['phase']=='result'
    with ThreadPoolExecutor(3) as rematch:
        list(rematch.map(lambda u:act(u,'deal',hand=hand),[b,c,d]))
    hand2=play(b)['hand']
    assert hand2!=hand
    act(a,'draw',409,hand=hand,hold=1)
    act(a,'leave')
    act(e,'join',409)
    act(c,'leave')
    act(d,'leave')
    assert play(b)['phase']=='waiting'
    act(b,'leave')
    act(e,'join',404)
    play(a,'join',code='garnet')
    assert play(b)['tables'][1]['count']==1
    play(b,'join',code='garnet')
    play(a,'leave',code='garnet')
    assert play(b)['players'][0]['mine']
    play(b,'leave',code='garnet')
print('PASS public and private rooms, simultaneous joins and draws, privacy, host transfer, stale actions and replay')
