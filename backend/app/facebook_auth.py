"""Backward-compatible alias for app.utils.facebook_auth."""
import sys
from .utils import facebook_auth as _impl
sys.modules[__name__] = _impl
