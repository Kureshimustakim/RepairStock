"""The newest phone app (APK) for the in-app "Update available" message.

Every APK build also publishes a GitHub release in the public repository
(APP_RELEASES_REPO) with the APK and a latest.json. The app asks this server
(not GitHub) so there is no cross-site or rate-limit problem; the answer is
kept for a minute, so the phones hear of a new release soon."""
import asyncio
import json
import logging
import re
import time
import urllib.request

from app.core.config import settings

logger = logging.getLogger(__name__)

CACHE_SECONDS = 60
_cache = {"at": 0.0, "value": None}
NONE = {"version": None}


def _fetch(repo: str) -> dict:
    url = f"https://github.com/{repo}/releases/latest/download/latest.json"
    req = urllib.request.Request(url, headers={"User-Agent": "RepairStock-server"})
    with urllib.request.urlopen(req, timeout=8) as res:  # follows GitHub's redirect to the file
        return json.loads(res.read(20_000).decode("utf-8"))


def clean(data: dict, repo: str) -> dict:
    """Only a well-formed answer whose download is a release file of our own
    repository is passed on to the app."""
    version = str(data.get("version") or "")
    build = data.get("build")
    apk = str(data.get("apk") or "")
    if not re.fullmatch(r"\d+\.\d+\.\d+", version) or not isinstance(build, int) or build < 1:
        return NONE
    if not apk.startswith(f"https://github.com/{repo}/releases/download/") or not apk.endswith(".apk"):
        return NONE
    notes = str(data.get("notes") or "")[:300]
    return {"version": version, "build": build, "apk": apk, "notes": notes}


async def latest() -> dict:
    repo = settings.APP_RELEASES_REPO
    if not repo:
        return NONE
    now = time.monotonic()
    if _cache["value"] is not None and now - _cache["at"] < CACHE_SECONDS:
        return _cache["value"]
    try:
        value = clean(await asyncio.to_thread(_fetch, repo), repo)
    except Exception as e:  # no release yet, GitHub down...: simply no update offered
        logger.info("No app release found (%s)", e.__class__.__name__)
        value = NONE
    _cache.update(at=now, value=value)
    return value
