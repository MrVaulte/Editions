"""Use only with local Wrangler. Uses simulated balances."""
from urllib import request, error, parse
from concurrent.futures import ThreadPoolExecutor
import os,json,secrets
base='http://127.0.0.1:8863'
def login():
    with request.urlopen(base+'/',parse.urlencode({'code':os.environ['DEMO_CODE']}).encode()) as r:
        return r.headers['Set-Cookie'].split(';')[0]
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

def item(state,key):
    return next(g for g in state['gifts'] if g['key']==key)

def buy(user,key):
    g=item(wallet(user),key)
    assert g['price'], 'Use a fresh local D1 directory'
    return market(user,'buy',items=[dict(key=key,cost=g['price'],rev=g['rev'])],nonce=secrets.token_hex(16))

def convert(user,g,status=200,**changes):
    order=dict(key=g['key'],rev=g['rev'],cost=g['floor'],nonce=secrets.token_hex(16))
    return market(user,'chipgift',status,**{**order,**changes})

a,b=login(),login()
key='heartlocket-1284'
initial=buy(a,key)
first=item(initial,key)
assert first['mine'] and first['floor']==890000 and not first['catalogFloor']
convert(b,first,409)
convert(a,first,409,cost=first['floor']+1)
buy(b,'heartlocket-263')
updated=convert(a,first,409)['snapshot']
fresh=item(updated,key)
assert fresh['mine'] and fresh['floor']==1090000 and updated['chips']==0
nonce=secrets.token_hex(16)
with ThreadPoolExecutor(2) as pool:
    for done in pool.map(lambda _:convert(a,fresh,nonce=nonce),range(2)):
        assert done['chips']==fresh['floor'] and done['balance']==initial['balance']
        assert done['turnover']==initial['turnover']
        assert not item(done,key)['mine'] and item(done,key)['price']==fresh['floor']
        assert sum(e['kind']=='chipgift' for e in done['events'])==1
convert(a,fresh,409)
c=login()
key='swisswatch-12422'
start=buy(c,key)
watch=item(start,key)
assert watch['catalogFloor'] and watch['floor']==14800
listed=market(c,'list',key=key,cost=9000,rev=watch['rev'],nonce=secrets.token_hex(16))
convert(c,watch,409,rev=item(listed,key)['rev'])
removed=market(c,'remove',key=key,cost=0,rev=item(listed,key)['rev'],nonce=secrets.token_hex(16))
done=convert(c,item(removed,key))
assert done['chips']==14800 and done['balance']==start['balance']
print('PASS floor recheck, ownership, replay, catalog fallback and listing restrictions')
