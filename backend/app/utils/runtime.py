"""Runtime defaults that differ between local processes and serverless hosting."""
import os


def scheduler_enabled():
    """Return whether the in-process collection scheduler should run.

    Local development defaults to enabled. Vercel runs short-lived serverless
    functions, so background threads must be opted into explicitly there.
    """
    raw = os.getenv("ENABLE_SCHEDULER")
    if raw is None:
        return not bool(os.getenv("VERCEL"))
    return raw.strip().lower() == "true"
