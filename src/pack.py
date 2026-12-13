from pathlib import Path
import base64,json
def read(p):return Path(p).read_text()
js='const source='+json.dumps(read('hydro.js'))+',original="'+base64.b64encode(Path('benchmark.html').read_bytes()).decode()+'",checks='+read('checks.json')+',vertex='+json.dumps(read('v.glsl'))+',fragment='+json.dumps(read('f.glsl'))+';\n'
js+='\n'.join(read(x+'.js') for x in ['hydro','shapes','land','water','ui'])

Path('../docs/index.html').write_text(read('app.html')+js+'</script></html>')

Path('../docs/monitor.html').write_text(read('monitor.html') + read('monitor.js') + '</script></html>')
