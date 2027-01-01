"""Backward-compatible alias for app.utils.diagnostics."""
import sys
from .utils import diagnostics as _impl
if __name__ == '__main__':
    import runpy
    runpy.run_module('app.utils.diagnostics', run_name='__main__')
else:
    sys.modules[__name__] = _impl
