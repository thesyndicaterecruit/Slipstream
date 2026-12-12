import sys
s=open('shell.html').read()
g=open('game.js').read()
if len(sys.argv)>1: g=g.replace('/*DBG*/','window.__dbg = () => ({ race, showResults, SIM });').replace('if (perf.w++ > 0 && S.gfxAuto','if (false && S.gfxAuto').replace('window.__dbg = () => ({ race, showResults, SIM });','window.__dbg = () => ({ race, showResults, SIM, cam, meshes, AU, scene });').replace('if (race) { updateCamera(','if (race) { if (!window.__camLock) updateCamera(')
s=s.replace('/*SIM*/',open('sim.js').read()).replace('/*GAME*/',g)
open(sys.argv[1] if len(sys.argv)>1 else 'index.html','w').write(s)
