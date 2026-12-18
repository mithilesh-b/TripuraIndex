import os,hashlib,secrets,datetime
from jose import jwt,JWTError
SECRET=os.getenv("JWT_SECRET","dev-change-me-in-production")
ITERATIONS=600_000  # OWASP-recommended PBKDF2-HMAC-SHA256 work factor for new hashes
def hash_pw(p):
 s=secrets.token_hex(16); h=hashlib.pbkdf2_hmac("sha256",p.encode(),s.encode(),ITERATIONS).hex(); return f"pbkdf2${ITERATIONS}${s}${h}"
def verify_pw(p,stored):
 try:
  parts=(stored or "").split("$")
  if len(parts)==4 and parts[0]=="pbkdf2":
   it=int(parts[1]); return secrets.compare_digest(hashlib.pbkdf2_hmac("sha256",p.encode(),parts[2].encode(),it).hex(),parts[3])
  if len(parts)==2:  # legacy format from v1 (200k iterations), still verified; rehash on next login handled by callers if desired
   s,h=parts; return secrets.compare_digest(hashlib.pbkdf2_hmac("sha256",p.encode(),s.encode(),200000).hex(),h)
 except Exception: return False
 return False
def needs_rehash(stored): return not (stored or "").startswith(f"pbkdf2${ITERATIONS}$")
def token(user):
 exp=datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=30)
 return jwt.encode({"sub":user.id,"email":user.email,"role":user.role,"exp":exp},SECRET,algorithm="HS256")
def decode(t):
 try: return jwt.decode(t,SECRET,algorithms=["HS256"])
 except JWTError: return None
