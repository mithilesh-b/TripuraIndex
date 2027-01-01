"""Optional Upstash REST cache. Database reads remain available on cache failure."""
import json
import os
import httpx
from ..ingestion.identity import fingerprint


class RedisCache:
    def __init__(self, *, client=None):
        self.url = os.getenv('UPSTASH_REDIS_REST_URL', '').rstrip('/')
        self.token = os.getenv('UPSTASH_REDIS_REST_TOKEN', '')
        self.client = client

    @property
    def configured(self):
        return bool(self.url.startswith('https://') and self.token)

    def command(self, *args):
        if not self.configured:
            raise RuntimeError('Redis is not configured')
        kwargs = dict(headers={'Authorization': 'Bearer '+self.token}, json=list(args))
        if self.client:
            response = self.client.post(self.url, **kwargs)
        else:
            with httpx.Client(timeout=4, trust_env=False) as client:
                response = client.post(self.url, **kwargs)
        if not response.is_success:
            raise RuntimeError('Redis request failed')
        data = response.json()
        if data.get('error'):
            raise RuntimeError('Redis command failed')
        return data.get('result')

    def key(self, name):
        # Separate local, test and production databases without placing a DSN or
        # password in Redis key names. No user/session data is cached here.
        namespace = fingerprint(os.getenv('DATABASE_URL', 'sqlite-local'))[:16]
        return f'tripura:{namespace}:{name}'

    def get_json(self, name):
        try:
            value = self.command('GET', self.key(name))
            return json.loads(value) if value is not None else None
        except Exception:
            return None

    def set_json(self, name, value, ttl=60):
        try:
            return self.command('SET', self.key(name), json.dumps(value, ensure_ascii=False), 'EX', max(1, int(ttl))) == 'OK'
        except Exception:
            return False

    def delete(self, name):
        try:
            return self.command('DEL', self.key(name))
        except Exception:
            return None


cache = RedisCache()
