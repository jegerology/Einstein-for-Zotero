import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from build_dev_xpi import FILES, build_bytes


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / 'addon'
        self.root.mkdir()
        for name in FILES:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(('synthetic ' + name).encode())

    def test_exact_members_and_versions(self):
        for major in ('9', '10'):
            with zipfile.ZipFile(io.BytesIO(build_bytes(self.root, major))) as z:
                self.assertEqual(set(z.namelist()), {'manifest.json', *FILES})
                self.assertIsNone(z.testzip())
                manifest = json.loads(z.read('manifest.json'))
                self.assertEqual(manifest['version'], '0.0.6')
                m = manifest['applications']['zotero']
                self.assertEqual(m['strict_max_version'], major + '.0.*')
                self.assertEqual(m['update_url'], 'https://einstein-for-zotero.invalid/updates.json')
                self.assertEqual(m['id'], 'einstein-for-zotero@local.invalid')
                for name in FILES:
                    self.assertEqual(z.read(name), (self.root / name).read_bytes())

    def test_repeatable_and_extra_excluded(self):
        a = build_bytes(self.root, '9')
        (self.root / 'synthetic-private.txt').write_text('excluded')
        self.assertEqual(a, build_bytes(self.root, '9'))
        self.assertNotEqual(a, build_bytes(self.root, '10'))

    def test_bad_target(self):
        with self.assertRaises(ValueError):
            build_bytes(self.root, '11')

    def test_missing(self):
        (self.root / FILES[0]).unlink()
        with self.assertRaises(ValueError):
            build_bytes(self.root, '9')

    def test_oversized(self):
        (self.root / FILES[0]).write_bytes(b'a' * 65537)
        with self.assertRaises(ValueError):
            build_bytes(self.root, '9')

    def test_symlink(self):
        path = self.root / FILES[0]
        path.unlink()
        target = self.root.parent / 'outside'
        target.write_text('synthetic')
        path.symlink_to(target)
        with self.assertRaises(ValueError):
            build_bytes(self.root, '9')


if __name__ == '__main__':
    unittest.main()
