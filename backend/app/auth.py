"""Backward-compatible alias for app.utils.auth."""
import sys
from .utils import auth as _impl
sys.modules[__name__] = _impl
