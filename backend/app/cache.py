"""Backward-compatible alias for app.utils.cache."""
import sys
from .utils import cache as _impl
sys.modules[__name__] = _impl
