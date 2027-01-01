"""Stage the tested Community packages together without running downloaded code."""
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

repo = 'openpak/community-desktop'
root = Path(__file__).parent
inputs = json.loads((root / 'inputs.json').read_text())
version = inputs['version']
commit = inputs['commit']
tag = 'v' + version
mobile = f'https://github.com/openpak/community-mobile/releases/download/fdroid-community-{tag}/'
out = Path('downloads')


def api(path):
    return json.loads(subprocess.check_output(['gh', 'api', f'repos/{repo}/{path}']))


def digest(path):
    with path.open('rb') as stream:
        return 'sha256:' + hashlib.file_digest(stream, 'sha256').hexdigest()


def release():
    return [r for r in api('releases') if r['tag_name'] == tag]


if release():
    raise RuntimeError('Check existing release before proceeding')
assert base64.b64decode(api(f'contents/version.txt?ref={commit}')['content']).decode().strip() == version
assert set(inputs['android']) == {'SHA256SUMS'} | {
    f'OpenPak-Community-{version}-{suffix}' for suffix in
    ('source.tar.gz', 'arm64-v8a.apk', 'armeabi-v7a.apk', 'x86_64.apk')
}
native = inputs['desktop']['desktop-source'][0]
smoke = inputs['desktop']['Community-linux-x64'][0]
for run, workflow in [(native, 'native'), (smoke, 'smoke')]:
    record = api(f'actions/runs/{run}')
    assert record['path'] == f'.github/workflows/{workflow}.yml'
    assert record['head_sha'] == commit and record['head_branch'] == 'main'
    assert record['conclusion'] == 'success'
    if workflow == 'smoke':
        jobs = api(f'actions/runs/{run}/jobs')['jobs']
        assert len(jobs) == 5 and all(j['conclusion'] == 'success' for j in jobs)

out.mkdir()
for name, (run, artifact, expected) in inputs['desktop'].items():
    assert run == (smoke if name == 'Community-linux-x64' else native)
    item = api(f'actions/artifacts/{artifact}')
    assert item['workflow_run']['id'] == run and item['name'] == name
    archive = Path('artifact.zip')
    with archive.open('wb') as stream:
        subprocess.run(['gh', 'api', f'repos/{repo}/actions/artifacts/{artifact}/zip'],
                       stdout=stream, check=True)
    assert digest(archive) == expected
    source = name == 'desktop-source'
    ext = '.tar.gz' if name.endswith('linux-x64') else '.zip'
    filename = 'source.tar' if source else 'OpenPak-' + name + ext
    with zipfile.ZipFile(archive) as z:
        assert z.namelist() == [filename]
        z.extract(filename)
    archive.unlink()
    if source:
        target = out / f'OpenPak-Community-desktop-{version}-source.tar.gz'
        with target.open('wb') as stream:
            subprocess.run(['gzip', '-n', '-1', '-c', filename], stdout=stream, check=True)
    else:
        Path(filename).rename(out / filename.replace('Community-', f'Community-{version}-'))
    print('Verified', name, flush=True)

for name, expected in inputs['android'].items():
    path = Path(name)
    assert path.name == name
    subprocess.run(['curl', '-fsSL', '--retry', '3', '-o', name, mobile + name], check=True)
    assert digest(path) == expected
    if name != 'SHA256SUMS':
        path.rename(out / name)
files = sorted(out.iterdir())
assert len(files) == 9
(out / 'SHA256SUMS').write_text(''.join(f'{digest(f)[7:]}  {f.name}\n' for f in files))
subprocess.run(['gh', 'release', 'create', tag, '--repo', repo, '--draft',
                '--target', commit, '--title', f'OpenPak Community {version}',
                '--notes-file', root / 'notes.md'], check=True)
for path in sorted(out.iterdir()):
    subprocess.run(['gh', 'release', 'upload', tag, path, '--repo', repo], check=True)
draft, = release()
assert draft['draft'] and draft['target_commitish'] == commit
assert len(draft['assets']) == 10
assert {a['name']: a['digest'] for a in draft['assets']} == {p.name: digest(p) for p in out.iterdir()}
print('Verified ten release assets')
