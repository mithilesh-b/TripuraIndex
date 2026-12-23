"""Backward-compatible alias for app.utils.google_auth."""
import sys
from .utils import google_auth as _impl
sys.modules[__name__] = _impl
