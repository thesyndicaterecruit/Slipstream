"""Build the single-page game. Passing an output name enables browser test hooks."""
from pathlib import Path
import sys

shell = Path('shell.html').read_text(encoding='utf-8')
game = Path('game.js').read_text(encoding='utf-8')
sim = Path('sim.js').read_text(encoding='utf-8')
debug = len(sys.argv) > 1
if debug:
    game = game.replace('/*DBG*/', '''window.__dbg = () => ({
      race, showResults, SIM, cam, meshes, AU, scene, renderer
    });''')
    game = game.replace('if (perf.w++ > 0 && S.gfxAuto',
                        'if (false && S.gfxAuto')
    game = game.replace('if (race) { updateCamera(',
                        'if (race) { if (!window.__camLock) updateCamera(')
output = Path(sys.argv[1] if debug else 'index.html')
output.write_text(shell.replace('/*SIM*/', sim).replace('/*GAME*/', game), encoding='utf-8')
