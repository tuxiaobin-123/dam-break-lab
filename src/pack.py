from pathlib import Path
import base64
import json

def read(name):
    return Path(name).read_text()

def scripts(names):
    return '\n'.join(read(name+'.js') for name in names)

def page(name, body, script):
    Path('../docs/'+name+'.html').write_text(body+script+'</script></html>')

common = ('const source='+json.dumps(read('hydro.js'))+
          ',vertex='+json.dumps(read('v.glsl'))+
          ',fragment='+json.dumps(read('f.glsl'))+';\n')
shared = common + scripts(['hydro','shapes','land','water','renderer'])
benchmark = base64.b64encode(Path('benchmark.html').read_bytes()).decode()
legacy = 'const original="'+benchmark+'",checks='+read('checks.json')+';\n'
page('index',read('app.html'),legacy+shared+'\n'+read('ui.js'))
body=read('monitor.html').replace('/*platform*/',read('platform.css'))
monitor=scripts(['monitor','analysis','workspace','splats'])
page('monitor',body,monitor+'\n;(()=>{\n'+shared+'\n'+read('stage.js')+'\n})();')

cutaway=read('interior.html').replace('/*interiorStyle*/', read('interior.css'))
page('interior',cutaway,scripts(['arch','mesh','studio','viewport','interior']))
