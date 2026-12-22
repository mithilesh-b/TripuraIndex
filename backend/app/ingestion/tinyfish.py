"""Opt-in listing-link extraction; documents still use the verified HTTP parser."""
import datetime as dt
import json
import os
import re
import time
from urllib.parse import urlsplit
import httpx
from .fetcher import FetchError, PolicyBlocked
from .identity import canonical_url
from .parsers import discover
from .repository import write_session, utcnow
from . import models as I


class TinyFish:
    def __init__(self, sessions, *, client=None):
        self.sessions, self.client = sessions, client

    def _budget(self):
        limit = max(0, int(os.getenv('TINYFISH_DAILY_LIMIT', '10')))
        day = utcnow().date().isoformat()
        # A persistent, transactionally incremented quota works with Redis down
        # and across API replicas. Expiry is stored using the existing lease table.
        with write_session(self.sessions) as db:
            name = 'tinyfish-budget:'+day
            row = db.get(I.Lease, name)
            count = int(row.owner) if row else 0
            if count >= limit:
                raise PolicyBlocked('TinyFish daily request limit reached')
            if row:
                row.owner = str(count+1)
            else:
                db.add(I.Lease(name=name, owner='1', expires_at=utcnow()+dt.timedelta(days=2)))

    def listing(self, url, fetcher, *, kind='jobs', limit=40):
        if os.getenv('TINYFISH_ENABLED', 'false').lower() != 'true' or not os.getenv('TINYFISH_API_KEY'):
            raise PolicyBlocked('TinyFish is not configured')
        # The caller also fetched the page normally first. Protected/denied
        # sources are never retried through a remote provider.
        url = fetcher.validate(url)
        fetcher.robots_allowed(url)
        self._budget()
        goal = (
            f'On this public listing page only, extract at most {min(100, limit)} '
            f'{"news article" if kind == "news" else "job/recruitment notification"} links. '
            'Return JSON {"items":[{"title":"exact visible headline", "url":"absolute URL"}]}. '
            'Read only. Do not log in, submit forms, follow external sites, or solve access/browser challenges. '
            'If verification, CAPTCHA, login, or a denial appears, stop and return {"blocked":true,"items":[]}. '
            'No article bodies, personal candidate data, inferred facts or invented links.'
        )
        base = os.getenv('TINYFISH_API_BASE_URL', 'https://agent.tinyfish.ai').rstrip('/')
        if base not in ('https://agent.tinyfish.ai', 'https://agent.tinyfish.chat'):
            raise PolicyBlocked('Unsupported TinyFish API endpoint')
        client = self.client or httpx.Client(timeout=httpx.Timeout(150, connect=15), trust_env=False,
            transport=httpx.HTTPTransport(retries=2, trust_env=False))
        run_id, terminal = None, False
        try:
            started, size, buffer, result = time.monotonic(), 0, '', None
            with client.stream('POST', base+'/v1/automation/run-sse',
                headers={'X-API-Key': os.environ['TINYFISH_API_KEY']},
                json={'url': url, 'goal': goal, 'browser_profile': 'lite',
                    'agent_config': {'max_steps': 10, 'max_duration_seconds': 90}}) as response:
                if response.status_code in (401, 402, 403):
                    raise PolicyBlocked(f'TinyFish authorization/billing unavailable (HTTP {response.status_code})')
                if not response.is_success:
                    raise FetchError(f'TinyFish returned HTTP {response.status_code}', delay=120)
                for line in response.iter_lines():
                    size += len(line)
                    if size > 2_000_000 or time.monotonic()-started > 180:
                        raise FetchError('TinyFish response exceeded its processing limit')
                    if line.startswith('data:'):
                        buffer += line[5:].lstrip()
                    elif not line and buffer:
                        event = json.loads(buffer); buffer = ''
                        if event.get('type') == 'STARTED':
                            run_id = event.get('run_id') or event.get('runId')
                        if event.get('type') in ('COMPLETE', 'COMPLETED'):
                            terminal = True
                            result = event.get('resultJson') or event.get('result')
                            if event.get('status') in ('FAILED', 'CANCELLED'):
                                raise FetchError('TinyFish could not complete this public listing', retryable=False)
                            break
                        if event.get('type') == 'ERROR' or event.get('status') == 'FAILED':
                            raise FetchError('TinyFish could not read this public listing', retryable=False)
            if isinstance(result, str):
                result = json.loads(result)
            if not isinstance(result, dict):
                raise FetchError('TinyFish returned no usable listing result', retryable=False)
            if result.get('blocked'):
                raise PolicyBlocked('Source requires publisher-approved access; TinyFish stopped')
            # Reuse normal discovery parsing. Every URL is subsequently checked
            # against the source allowlist, DNS and robots before document fetch.
            candidates = discover(json.dumps(result).encode('utf-8'), url, kind)
            return candidates[:min(100, limit)]
        except httpx.HTTPError as exc:
            raise FetchError('TinyFish transport failed ('+type(exc).__name__+')', delay=120)
        except ValueError:
            raise FetchError('TinyFish returned an invalid structured response', delay=120)
        finally:
            if not terminal and isinstance(run_id, str) and re.fullmatch(r'[A-Za-z0-9_-]{1,100}', run_id):
                try:
                    client.post(base+'/v1/runs/'+run_id+'/cancel', headers={'X-API-Key': os.environ['TINYFISH_API_KEY']}, timeout=5)
                except Exception:
                    pass
            if self.client is None:
                client.close()
