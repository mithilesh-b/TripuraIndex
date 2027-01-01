"""Backward-compatible alias for app.utils.job_categories."""
import sys
from .utils import job_categories as _impl
sys.modules[__name__] = _impl
