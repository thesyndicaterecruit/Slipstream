"""Build the single-page game. Passing an output name enables browser test hooks."""
from pathlib import Path
import base64
import argparse

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', nargs='?', help='Output name for a debug build')
parser.add_argument('--fonts', type=Path, metavar='DIR', help='Embed local Formula1-{Regular,Bold,Wide}_web_0.ttf files from DIR')
args = parser.parse_args()

shell = Path('shell.html').read_text(encoding='utf-8')
liveries = Path('liveries.js').read_text(encoding='utf-8')
game = Path('game.js').read_text(encoding='utf-8')
game = game.replace('/*DRIVER_BOOK*/', Path('drivers.js').read_text(encoding='utf-8'))
game = game.replace('/*COCKPIT*/', Path('cockpit.js').read_text(encoding='utf-8'))
game = game.replace('/*RAIN_FX*/', Path('rain-fx.js').read_text(encoding='utf-8'))
game = game.replace('/*WEATHER_UI*/', Path('weather-ui.js').read_text(encoding='utf-8'))
game = game.replace('/*TEAM_RADIO*/', '\n'.join(Path(name).read_text(encoding='utf-8') for name in
    ('engineer.js', 'radio-ui.js')))
game = game.replace('/*INDOOR*/', Path('indoor.js').read_text(encoding='utf-8'))
game = game.replace('/*KART_MODEL*/', Path('kart.js').read_text(encoding='utf-8'))
game = game.replace('/*NEWS_COPY*/', Path('news-copy.js').read_text(encoding='utf-8'))
game = game.replace('/*NEWS_UI*/', Path('news-ui.js').read_text(encoding='utf-8'))
game = game.replace('/*HISTORY*/', '\n'.join(Path(name).read_text(encoding='utf-8') for name in
    ('history-data.js', 'history-export.js', 'history-ui.js')))
game = game.replace('/*MARKET_UI*/', Path('market-ui.js').read_text(encoding='utf-8'))
game = game.replace('/*LADDER_UI*/', Path('ladder-ui.js').read_text(encoding='utf-8'))
game = game.replace('/*DEVELOPMENT_UI*/', Path('development-ui.js').read_text(encoding='utf-8'))
game = game.replace('/*POLITICS_UI*/', '\n'.join(Path(name).read_text(encoding='utf-8') for name in
    ('politics-copy.js', 'politics-ui.js')))
game = game.replace('/*CAREER_UI*/', '\n'.join(Path(name).read_text(encoding='utf-8') for name in
    ('career-art.js', 'career-ui.js')))
sim = Path('sim.js').read_text(encoding='utf-8')
style = '\n'.join(Path(name).read_text(encoding='utf-8') for name in ('ui.css', 'career.css', 'weather.css', 'radio.css', 'politics.css'))
faces = []
for cut, family, weight in [('Regular','Grid',400), ('Bold','Grid',700), ('Wide','GridWide',400)]:
    source = f'local("Formula1-Display-{cut}"),local("Formula1 Display {cut}")'
    if args.fonts:
        data = (args.fonts / f'Formula1-{cut}_web_0.ttf').read_bytes()
        encoded = base64.b64encode(data).decode('ascii')
        source = f'url(data:font/ttf;base64,{encoded}) format("truetype")'
    faces.append(f'@font-face{{font-family:{family};font-weight:{weight};font-display:swap;src:{source}}}')
# Sponsor lettering: open-licence faces cut down to the letters on the cars (fonts/OFL.txt)
for source in sorted(Path('fonts').glob('*.woff2')):
    encoded = base64.b64encode(source.read_bytes()).decode('ascii')
    faces.append(f'@font-face{{font-family:Sign{source.stem.capitalize()};src:url(data:font/woff2;base64,{encoded}) format("woff2")}}')
shell = shell.replace('/*UI*/', '\n'.join(faces) + '\n' + style)
debug = args.output is not None
if debug:
    game = game.replace('/*DBG*/', '''window.__dbg = () => ({
      race, showResults, SIM, cam, meshes, AU, scene, renderer, perf, adaptQuality, qualifying, careerRace, updateCamera
    });''')
    hook = 'if (race) { attempt(updateCamera,'
    assert hook in game, 'The camera hook for tests has moved'
    game = game.replace(hook, 'if (race) { if (!window.__camLock) attempt(updateCamera,')
else:
    # Keep the single-page release small. Preserve the original line numbers
    # and all comments in the debug output and in the source.
    sim = '\n'.join('' if line.lstrip().startswith('//') else line for line in sim.split('\n'))
output = Path(args.output if debug else 'index.html')
output.write_text(shell.replace('/*LIVERIES*/', liveries).replace('/*SIM*/', sim).replace('/*GAME*/', game), encoding='utf-8')
