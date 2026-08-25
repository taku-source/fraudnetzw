import urllib.parse, urllib.request, json
LOGIN_URL='http://127.0.0.1:8000/api/auth/login'
ME_URL='http://127.0.0.1:8000/api/auth/me'
form = {'username':'admin@fraudnetzw.co.zw','password':'drowssap'}
data = urllib.parse.urlencode(form).encode()
req = urllib.request.Request(LOGIN_URL, data=data, headers={'Content-Type':'application/x-www-form-urlencoded'})
resp = urllib.request.urlopen(req, timeout=10)
print('login', resp.getcode())
body = resp.read().decode()
print(body)
obj = json.loads(body)
token = obj['access_token']
req2 = urllib.request.Request(ME_URL, headers={'Authorization': f'Bearer {token}'})
resp2 = urllib.request.urlopen(req2, timeout=10)
print('me', resp2.getcode())
print(resp2.read().decode())
