"""Build a dependency-free single HTML, optionally export 121 Blender meshes."""
from pathlib import Path
import sys,os,runpy,subprocess
root=Path(__file__).resolve().parent
(root/'docs').mkdir(exist_ok=True)
os.chdir(root/'src')
runpy.run_path('pack.py')
print('WebGL => docs/index.html')
if '--geometry' in sys.argv:
    d=root/'build'
    (d/'mesh').mkdir(parents=True,exist_ok=True)
    code='\n'.join(Path(p).read_text() for p in ['hydro.js','shapes.js','land.js','water.js','export.part'])
    (d/'export.cjs').write_text(code)
    subprocess.run(['node','export.cjs'],cwd=d,check=True)
