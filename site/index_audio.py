"""Build a local index of provided, authorized clips. No network access."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent
folder = root / 'assets' / 'audio'
folder.mkdir(exist_ok=True)
clips = {}
for file in sorted(folder.iterdir()):
    if file.is_file() and re.fullmatch(r'BV[a-zA-Z0-9]{10}\.(mp3|m4a|wav|ogg|flac|opus)', file.name):
        clips[file.stem] = file.suffix[1:]
(root / 'library.js').write_text('window.haraAudio = ' + json.dumps(clips) + ';\n', encoding='utf8')
print(len(clips), "local tracks")
