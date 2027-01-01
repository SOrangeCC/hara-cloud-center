"""Fetch public video metadata only. Run with --full to scan older pages."""
import argparse, asyncio, json, re
from pathlib import Path

MID = 336666910
PREFIX = 'window.haraClips = '

def parse(video):
    title = video['title']
    tag = re.search(r'【(池半首|池歌)】', title)
    if not tag or int(video['mid']) != MID or not re.fullmatch(r'BV\w{10}', video['bvid']):
        return None
    names = re.findall('《([^》]+)》', title)
    return dict(bvid=video['bvid'], title=' / '.join(names) or title.replace(tag[0], '').strip(),
                label=tag[1], original=title, duration=video['length'], created=int(video['created']))

def save(path, rows):
    if not rows:
        raise ValueError('No matching videos')
    data = sorted(rows.values(), key=lambda row: -row['created'])
    tmp = path.with_suffix('.tmp')
    tmp.write_text(PREFIX + json.dumps(data, ensure_ascii=False, indent=2) + ';\n',encoding='utf8')
    tmp.replace(path)
    print(len(data), 'clips,', sum(r['label']=='池半首' for r in data), 'partial',flush=True)

async def main():
    from bilibili_api import user
    cli = argparse.ArgumentParser()
    cli.add_argument('--output', type=Path, default=Path(__file__).with_name('clips.js'))
    cli.add_argument('--full',action='store_true')
    cli.add_argument('--page',type=int)
    args = cli.parse_args()
    path = args.output
    rows = {}
    if path.exists():
        data = json.loads(path.read_text(encoding='utf8').removeprefix(PREFIX).rstrip(';\n'))
        rows = {row['bvid']:row for row in data}
    up = user.User(MID)
    for page in ([args.page] if args.page else range(1, 51)):
        result = await up.get_videos(pn=page, ps=30)
        videos = result['list']['vlist']
        if not videos or result['page']['pn'] != page:
            raise ValueError('Unexpected response')
        matches = [item for v in videos if (item := parse(v))]
        overlap = any(item['bvid'] in rows for item in matches)
        rows.update((item['bvid'],item) for item in matches)
        if matches:
            save(path,rows)
        if args.page or page*30 >= result['page']['count'] or (overlap and not args.full):
            break
        await asyncio.sleep(45)

if __name__ == '__main__':
    asyncio.run(main())
