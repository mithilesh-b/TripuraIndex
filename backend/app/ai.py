"""Backward-compatible alias for app.utils.ai."""
import sys
from .utils import ai as _impl
sys.modules[__name__] = _impl
