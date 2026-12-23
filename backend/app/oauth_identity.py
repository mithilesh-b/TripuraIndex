"""Backward-compatible alias for app.utils.oauth_identity."""
import sys
from .utils import oauth_identity as _impl
sys.modules[__name__] = _impl
