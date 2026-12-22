"""Bounded public HTTP reads with robots rules, DNS and redirect validation."""
import datetime as dt
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
import ipaddress
import socket
import threading
import time
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser
import httpx
from .identity import canonical_url

USER_AGENT = "TripuraIndex/2.0 (+https://tripuraindex.in/editorial-policy; public news and recruitment metadata)"


class FetchError(Exception):
    def __init__(self, message, *, retryable=True, delay=60, status=None):
        super().__init__(message)
        self.retryable, self.delay, self.status = retryable, delay, status


class PolicyBlocked(FetchError):
    def __init__(self, message):
        super().__init__(message, retryable=False)


def reject_browser_verification(text):
    """Recognize protective interstitials without treating them as content."""
    lowered = text[:12000].lower()
    if any(marker in lowered for marker in ("checking your browser before accessing", "verify you are human", "verify that you are human")):
        raise PolicyBlocked("Source requires browser verification; use a publisher-approved feed or API")


@dataclass
class Fetched:
    url: str
    status: int
    headers: dict
    body: bytes


def host_allowed(host, allowed):
    host = (host or "").lower().rstrip(".")
    return any(host == pattern.lower() or
               (pattern.startswith("*.") and host.endswith(pattern[1:].lower()) and host != pattern[2:].lower())
               for pattern in allowed)


def public_url(url, allowed, resolver=socket.getaddrinfo):
    url = canonical_url(url)
    parts = urlsplit(url)
    if parts.port and parts.port not in (80, 443):
        raise PolicyBlocked("Only standard public HTTP(S) ports are permitted")
    if not host_allowed(parts.hostname, allowed):
        raise PolicyBlocked("Link host is outside this source's allowed hosts")
    try:
        addresses = {row[4][0].split('%')[0] for row in resolver(parts.hostname, parts.port or (443 if parts.scheme == 'https' else 80), type=socket.SOCK_STREAM)}
    except OSError:
        raise FetchError("Source DNS resolution failed", delay=300)
    if not addresses or any(not ipaddress.ip_address(address).is_global for address in addresses):
        raise PolicyBlocked("Source resolves to a non-public network address")
    return url


def retry_delay(value, default=60):
    if not value:
        return default
    try:
        return min(86400, max(1, int(value)))
    except (TypeError, ValueError):
        try:
            date = parsedate_to_datetime(value)
            if not date.tzinfo:
                date = date.replace(tzinfo=dt.timezone.utc)
            return min(86400, max(1, int((date-dt.datetime.now(dt.timezone.utc)).total_seconds())))
        except (TypeError, ValueError, OverflowError):
            return default


class Fetcher:
    def __init__(self, allowed_hosts, *, client=None, resolver=socket.getaddrinfo, min_interval=1.0):
        self.allowed_hosts = list(allowed_hosts)
        self.client = client or httpx.Client(timeout=httpx.Timeout(25, connect=10), follow_redirects=False, trust_env=False)
        self.owned_client = client is None
        self.resolver = resolver
        self.min_interval = max(0, min_interval)
        self.robots = {}
        self.last_request = {}

    def close(self):
        if self.owned_client:
            self.client.close()

    def validate(self, url):
        return public_url(url, self.allowed_hosts, self.resolver)

    def raw(self, url, headers=None, max_bytes=2_000_000):
        url = self.validate(url)
        host = urlsplit(url).hostname
        pause = self.min_interval - (time.monotonic() - self.last_request.get(host, 0))
        if pause > 0:
            time.sleep(pause)
        self.last_request[host] = time.monotonic()
        try:
            with self.client.stream("GET", url, headers={"User-Agent": USER_AGENT, "Accept": "*/*", **(headers or {})}) as response:
                headers = {key.lower(): value for key, value in response.headers.items()}
                if response.status_code in (301, 302, 303, 307, 308, 304):
                    return Fetched(url, response.status_code, headers, b"")
                try:
                    if int(headers.get("content-length", 0)) > max_bytes:
                        raise PolicyBlocked("Source document exceeds the configured size limit")
                except ValueError:
                    pass
                chunks, size = [], 0
                for chunk in response.iter_bytes():
                    size += len(chunk)
                    if size > max_bytes:
                        raise PolicyBlocked("Source document exceeds the configured size limit")
                    chunks.append(chunk)
                return Fetched(url, response.status_code, headers, b"".join(chunks))
        except httpx.HTTPError:
            raise FetchError("Source request failed or timed out", delay=120)

    def robots_allowed(self, url):
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin not in self.robots:
            response = self.raw(origin + "/robots.txt", max_bytes=512_000)
            redirects = 0
            while response.status in (301, 302, 303, 307, 308) and redirects < 5:
                response = self.raw(canonical_url(response.headers.get("location", ""), response.url), max_bytes=512_000)
                redirects += 1
            if response.status in (404, 410):
                self.robots[origin] = None
            elif response.status == 200:
                text = response.body.decode("utf-8", errors="replace")
                if "<html" in text[:1000].lower() or "<!doctype html" in text[:1000].lower():
                    raise PolicyBlocked("robots.txt returned HTML; source access requires review")
                parser = RobotFileParser()
                parser.parse(text.splitlines())
                self.robots[origin] = parser
            elif response.status in (401, 403):
                raise PolicyBlocked("Source denied access to its robots policy")
            else:
                raise FetchError("robots.txt could not be verified", delay=retry_delay(response.headers.get("retry-after"), 300))
        parser = self.robots[origin]
        if parser is not None and not parser.can_fetch("TripuraIndex", url):
            raise PolicyBlocked("Source robots rules disallow this URL")
        if parser is not None:
            delay = parser.crawl_delay("TripuraIndex") or parser.crawl_delay("*")
            if delay:
                self.min_interval = max(self.min_interval, delay)

    def get(self, url, *, etag=None, last_modified=None, max_bytes=15_000_000):
        headers = {}
        if etag:
            headers["If-None-Match"] = etag
        if last_modified:
            headers["If-Modified-Since"] = last_modified
        for _ in range(6):
            url = self.validate(url)
            self.robots_allowed(url)
            response = self.raw(url, headers, max_bytes)
            if response.status in (301, 302, 303, 307, 308):
                location = response.headers.get("location")
                if not location:
                    raise PolicyBlocked("Source redirect has no destination")
                url = canonical_url(location, response.url)
                headers = {}
                continue
            if response.status == 429 or response.status >= 500:
                raise FetchError(f"Source returned HTTP {response.status}", delay=retry_delay(response.headers.get("retry-after"), 120), status=response.status)
            if response.status not in (200, 304, 404, 410):
                raise FetchError(f"Source returned HTTP {response.status}", retryable=False, status=response.status)
            if response.status == 200 and ("html" in response.headers.get("content-type", "").lower() or response.body.lstrip().lower().startswith((b"<!doctype html", b"<html"))):
                reject_browser_verification(response.body.decode("utf-8", errors="replace"))
            return response
        raise PolicyBlocked("Source exceeded the redirect limit")


def render_public_html(url, fetcher):
    """Optional isolated browser for public SPA listings; no accounts or CAPTCHA bypass."""
    try:
        from playwright.sync_api import sync_playwright, TimeoutError as BrowserTimeout
    except ImportError:
        raise PolicyBlocked("JavaScript listing requires requirements-browser.txt and a Chromium installation")
    fetcher.validate(url)
    fetcher.robots_allowed(url)
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel="chromium", headless=True, chromium_sandbox=True)
        context = browser.new_context(user_agent=USER_AGENT, accept_downloads=False, service_workers="block")
        seen, candidates = [0], []

        def allow(route):
            request = route.request
            seen[0] += 1
            if seen[0] > 100 or request.method != "GET" or request.resource_type in ("image", "media", "font"):
                route.abort()
                return
            try:
                fetcher.validate(request.url)
                fetcher.robots_allowed(request.url)
                route.continue_()
            except (ValueError, FetchError):
                route.abort()

        context.route("**/*", allow)

        def public_json(response):
            # Public read-only SPA listing APIs may hold the actual PDF links.
            if len(candidates) >= 200 or response.request.method != "GET" or response.status != 200 or "json" not in response.headers.get("content-type", ""):
                return
            try:
                fetcher.validate(response.url)
                data = response.body()
                if len(data) <= 2_000_000:
                    from .parsers import discover
                    candidates.extend(discover(data, response.url, "jobs")[:200-len(candidates)])
            except Exception:
                # An unrelated JSON response must not discard a usable DOM.
                return

        context.on("response", public_json)
        try:
            page = context.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=30000)
            reject_browser_verification(page.inner_text("body"))
            try:
                page.wait_for_load_state("networkidle", timeout=12000)
            except BrowserTimeout:
                pass
            content = page.content()
            reject_browser_verification(page.inner_text("body"))
            if any(marker in page.inner_text("body").lower() for marker in ("verify you are human", "access denied", "captcha")):
                raise PolicyBlocked("Source requires interactive verification")
            return content.encode("utf-8"), candidates
        finally:
            context.close()
            browser.close()
