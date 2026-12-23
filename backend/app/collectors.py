"""Backward-compatible alias for app.utils.collectors."""
import sys
from .utils import collectors as _impl
sys.modules[__name__] = _impl
