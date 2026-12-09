"""Independent ZIP verification; no shared application functions."""
import hashlib,json,pathlib,sys,zipfile
root=pathlib.Path(__file__).resolve().parents[1]; work=pathlib.Path(sys.argv[1]); manifest=json.loads((root/'resource_manifest.json').read_text(encoding='utf-8')); cases=json.loads((work/'cases.json').read_text()); count=0
for c in cases:
    expected={manifest[i]['path']:manifest[i]['sha256'] for i in c['ids']}
    with zipfile.ZipFile(work/(c['name']+'.zip')) as z:
        assert z.testzip() is None, c['name']
        assert len(z.namelist())==len(expected)==len(set(z.namelist())),c['name']
        assert {n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist()}==expected,c['name']
        count+=len(expected)
print(f'{len(cases)} archives, {count} document instances passed exact path, CRC, SHA-256 and uniqueness checks.')
