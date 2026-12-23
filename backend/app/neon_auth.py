"""Backward-compatible alias for app.utils.neon_auth."""
import sys
from .utils import neon_auth as _impl
sys.modules[__name__] = _impl
