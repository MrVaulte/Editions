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

def resolve(user,nonce):
    answer=market(user,'resolve',nonce=nonce)
    assert 'fingerprint' not in answer and 'actor' not in answer
    return answer['applied']

a,b=login(),login()
market(a,'resolve',400,nonce='invalid')
market('','resolve',401,nonce=secrets.token_hex(16))
start=wallet(a)
n=secrets.token_hex(16)
assert not resolve(a,n)
market(a,'chipload',409,nonce=n,cost=1000)
assert wallet(a)['balance']==start['balance']
market(b,'chipload',nonce=n,cost=1000)
assert resolve(b,n) and not resolve(a,n)
for i in range(6):
    n=secrets.token_hex(16)
    before=wallet(a)
    def pay():
        req=request.Request(base+'/api/market',json.dumps(dict(kind='chipload',nonce=n,cost=130)).encode(),headers={
          'Cookie':a,'Origin':base,'Content-Type':'application/json','X-Editions':'demo-v1'})
        try: return request.urlopen(req).status
        except error.HTTPError as ex: return ex.code
    with ThreadPoolExecutor(2) as pool:
        sent=pool.submit(pay)
        applied=resolve(a,n)
        assert sent.result()==(200 if applied else 409)
    assert resolve(a,n)==applied
    after=wallet(a)
    assert after['balance']==before['balance']-130*applied
    assert after['chips']==before['chips']+130*applied
n=secrets.token_hex(16)
before=wallet(a)
assert not resolve(a,n)
play(a,'create',409,nonce=n,fee=1000,stake=10000,variant='holdem')
assert wallet(a)['balance']==before['balance']
n=secrets.token_hex(16)
room=play(a,'create',nonce=n,fee=1000,stake=10000,variant='holdem')
assert resolve(a,n) and resolve(a,n)
play(a,'leave',code=room['code'])
assert wallet(a)['balance']==before['balance']-1000
assert resolve(a,n)
print('PASS dropped writes, receipt races, account isolation and private table fees')
