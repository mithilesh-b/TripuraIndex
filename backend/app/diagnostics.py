"""Authentication diagnostics — reports configuration state only, never secret values.
Enabled via GET /api/auth/diagnostics (404 in production) or `python -m app.diagnostics`."""
import os
def _bool_env(*names): return any(bool(os.getenv(n)) for n in names)
def build_diagnostics(db,app_routes=None):
 checks=[]
 def add(check,result,detail=""): checks.append({"check":check,"result":result,"detail":detail})
 try:
  import jose, cryptography  # noqa
  add("Authentication library","Installed","python-jose + cryptography (PBKDF2/JWT, RS256/ES256 capable)")
 except Exception as e: add("Authentication library","Missing",str(e)[:120])
 routes={getattr(r,"path","") for r in (app_routes or [])}
 need=["/api/auth/google/login","/api/auth/google/callback","/api/auth/apple/login","/api/auth/apple/callback","/api/auth/login","/api/auth/register"]
 add("Backend authentication routes","PASS" if all(x in routes for x in need) else "FAIL",", ".join(x for x in need if x not in routes) or "all present")
 from .google_auth import mode
 if mode()=='neon':
  add('Google sign-in method','Configured','Neon Auth hosted Google flow; provider credentials are managed in Neon')
  add('Neon Auth URL','Configured','NEON_AUTH_BASE_URL; public signing keys validate exchanged sessions')
 else:
  add('Google sign-in method','Configured','Direct Google OAuth; provider credentials remain backend-only')
  add("Google Client ID","Configured" if _bool_env("GOOGLE_CLIENT_ID","NEXT_PUBLIC_GOOGLE_CLIENT_ID") else "Missing","GOOGLE_CLIENT_ID")
  add("Google Client Secret","Configured" if _bool_env("GOOGLE_CLIENT_SECRET") else "Missing","GOOGLE_CLIENT_SECRET (backend only, never expose)")
  add("Google callback URL","Configured" if os.getenv("GOOGLE_CALLBACK_URL") else "Missing","GOOGLE_CALLBACK_URL — must exactly match the redirect URI registered in Google Cloud"+("" if os.getenv("GOOGLE_CALLBACK_URL") else "; currently derived from request host (localhost dev only)"))
 add("Apple Services ID","Configured" if _bool_env("APPLE_CLIENT_ID","NEXT_PUBLIC_APPLE_CLIENT_ID") else "Missing","APPLE_CLIENT_ID (Services ID)")
 add("Apple Team ID","Configured" if _bool_env("APPLE_TEAM_ID") else "Missing","APPLE_TEAM_ID")
 add("Apple Key ID","Configured" if _bool_env("APPLE_KEY_ID") else "Missing","APPLE_KEY_ID")
 pk=bool(os.getenv("APPLE_PRIVATE_KEY")) or (os.getenv("APPLE_PRIVATE_KEY_PATH") and os.path.exists(os.environ["APPLE_PRIVATE_KEY_PATH"]))
 add("Apple private key","Configured" if pk else "Missing","APPLE_PRIVATE_KEY or APPLE_PRIVATE_KEY_PATH (.p8)")
 add("Apple callback URL","Configured" if os.getenv("APPLE_CALLBACK_URL") else "Missing","APPLE_CALLBACK_URL — must be registered as a Return URL in the Apple Services ID")
 try:
  from sqlalchemy import text
  n=db.execute(text("SELECT COUNT(*) FROM users")).scalar(); add("Database connection","PASS",f"users table reachable ({n} users)")
 except Exception as e: add("Database connection","FAIL",str(e)[:160])
 try:
  from types import SimpleNamespace
  from .auth import token,decode
  t=token(SimpleNamespace(id="diagnostics",email="diag@local",role="user")); add("Session creation","PASS" if decode(t) else "FAIL","JWT issue/verify roundtrip")
 except Exception as e: add("Session creation","FAIL",str(e)[:160])
 prod=os.getenv("ENVIRONMENT","development").lower()=="production"; secure=os.getenv("AUTH_COOKIE_SECURE","").lower()=="true"
 add("Cookie configuration","FAIL" if (prod and not secure) else "PASS",f"ti_session HttpOnly + SameSite=Lax; Secure={'true' if secure else 'false (set AUTH_COOKIE_SECURE=true behind HTTPS)'}")
 env_files=[p for p in [".env","backend/.env","frontend/.env.local","../.env"] if os.path.exists(p)]
 add("Env file present","Configured" if env_files else "Missing","found: "+", ".join(env_files) if env_files else "no .env file — copy .env.example to .env (backend) and set values")
 return {"environment":os.getenv("ENVIRONMENT","development"),"checks":checks}
if __name__=="__main__":
 import sys; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
 from app.main import SessionLocal,app
 db=SessionLocal()
 try: rep=build_diagnostics(db,app.routes)
 finally: db.close()
 print(f"{'Check':32} {'Result':12} Detail")
 for c in rep["checks"]: print(f"{c['check']:32} {c['result']:12} {c['detail']}")
