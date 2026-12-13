"""Build only the reviewed native development shell, not a release."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import zipfile

FILES = ('bootstrap.js', 'settings-pane.xhtml', 'settings-pane.js', 'locale/en-US/einstein-zotero.ftl',
         'locale/zh-CN/einstein-zotero.ftl')


def build_bytes(root, major):
    if major not in ('9', '10'):
        raise ValueError('unsupported test target')
    root = Path(root).absolute()
    if root.is_symlink() or not root.is_dir():
        raise ValueError('invalid addon directory')
    manifest = {'manifest_version': 2,
                'name': 'Einstein for Zotero (DEVELOPMENT ONLY)',
                'version': '0.0.6',
                'description': 'Experimental expanded settings and reader preview shell; isolated test profile only.',
                'applications': {'zotero': {
                    'id': 'einstein-for-zotero@local.invalid',
                    'update_url': 'https://einstein-for-zotero.invalid/updates.json',
                    'strict_min_version': major + '.0',
                    'strict_max_version': major + '.0.*'}}}
    entries = {'manifest.json': (json.dumps(manifest, sort_keys=True,
                                            indent=2) + '\n').encode('utf-8')}
    for name in FILES:
        path = root / name
        if any(p.is_symlink() for p in (path, *path.parents) if p == root or root in p.parents):
            raise ValueError('symlink not permitted')
        if not path.is_file():
            raise ValueError('missing shell file')
        with path.open('rb') as stream:
            data = stream.read(65537)
        if not data or len(data) > 65536:
            raise ValueError('invalid shell file size')
        entries[name] = data
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_STORED) as z:
        for name, data in sorted(entries.items()):
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, data)
    return out.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target', choices=['9', '10'], required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.suffix != '.xpi':
        parser.error('output must end in .xpi')
    data = build_bytes(Path(__file__).parent / 'addon', args.target)
    with args.output.open('xb') as stream:
        stream.write(data)
    print('DEVELOPMENT ONLY; SHA-256:', hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    main()
