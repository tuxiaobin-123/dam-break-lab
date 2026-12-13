const fs = require('node:fs');
const assert = require('node:assert/strict');
const simulate = new Function(fs.readFileSync(__dirname + '/src/hydro.js','utf8') + '\nreturn simulate;')();
function check(res,level,island,test=''){
 const {frames,stats} = simulate(res,level,island,test);
 assert.equal(frames.length,121);
 assert.ok(stats.min>=0 && stats.drift < 1e-10);
 for(const [i,f] of frames.entries()){
  assert.ok(Math.abs(f.t - i/20) < 1e-12);
  assert.ok(Number.isFinite(f.speed) && Number.isFinite(f.volume));
 }
 if(test==='still') assert.ok(stats.peak<1e-10);
 if(test==='flat') assert.ok(stats.lat<1e-10);
 console.log(test || [level,res*40,island].join('/'), 'min depth',stats.min,'relative volume drift',stats.drift);
 return frames[60];
}
check(4,2.65,true,'still');
check(4,2.65,true,'flat');
const rows=fs.readFileSync(__dirname+'/src/cases.csv','utf8').trim().split(/\r?\n/).slice(1);
assert.ok(rows.length>0);
for(const line of rows){
 const [level,nx,ny,island,drift,min,front,area]=line.split(',');
 const f=check(+nx/40,+level,island==='True');
 assert.ok(Math.abs(f.area - +area)<1e-7 && Math.abs(f.front - +front)<1e-7,line);
}
console.log('Passed',rows.length,'regression cases + still water + flat bed');

// A reflective downstream wall would conserve volume yet produce no runoff.
// Check both cumulative discharge and storage against the prescribed net rain.
for (const intensity of [0, 60, 120, 200]) {
  const basin = {rain:Array(30).fill(intensity), loss:6, roughness:.035};
  const result = simulate(2, 0, false, '', null, basin);
  const end = result.frames.at(-1);
  const expected = 9600000 * .5 * Math.max(0, intensity - basin.loss) / 1000;
  assert.ok(Math.abs(end.cumulativeRain - expected) < .001);
  assert.ok(Math.abs(end.volume + end.cumulativeOutflow - expected) < .001);
  assert.ok(result.stats.min >= 0 && result.stats.drift < 1e-8);
  if (expected === 0) assert.equal(end.cumulativeOutflow, 0);
  else assert.ok(end.cumulativeOutflow > 0 && end.volume > 0);
}
console.log('Passed rainfall, outlet and storage checks');
