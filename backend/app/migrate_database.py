"""Backward-compatible alias for app.utils.migrate_database."""
import sys
from .utils import migrate_database as _impl
if __name__ == '__main__':
    import runpy
    runpy.run_module('app.utils.migrate_database', run_name='__main__')
else:
    sys.modules[__name__] = _impl
