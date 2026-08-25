import urllib.parse, urllib.request, urllib.error
url='http://127.0.0.1:8000/api/auth/login'
form = {'username':'admin@fraudnetzw.co.zw','password':'drowssap'}
data = urllib.parse.urlencode(form).encode()
req = urllib.request.Request(url, data=data, headers={'Content-Type':'application/x-www-form-urlencoded'})
try:
    resp = urllib.request.urlopen(req, timeout=10)
    print('OK', resp.getcode())
    print(resp.read().decode())
except urllib.error.HTTPError as e:
    print('HTTP', e.code)
    try:
        print(e.read().decode())
    except Exception:
        pass
except Exception as e:
    print('ERR', e)
