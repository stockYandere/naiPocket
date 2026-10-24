#!/usr/bin/env python3
"""Fetches each character's copyright from Danbooru for tools/build_tag_data.py.

Only characters with >= 200 posts whose tag has no "_(work)" qualifier are looked up
(about 4,800 requests at ~2/s; resumable, progress is saved every 100).

Usage: tools/fetch_character_copyrights.py danbooru.csv copyrights.json
"""
import csv, json, os, re, sys, time, urllib.request, urllib.parse, concurrent.futures as cf

src, out = sys.argv[1], sys.argv[2]
rows = list(csv.reader(open(src, encoding='utf-8')))
names = [r[0] for r in rows if r[1] == '4' and int(r[2]) >= 200 and not re.search(r'_\([^()]+\)$', r[0])]
done = json.load(open(out)) if os.path.exists(out) else {}
todo = [n for n in names if n not in done]
print(len(names), 'characters,', len(todo), 'to fetch', flush=True)
def fetch(name):
    url = 'https://danbooru.donmai.us/related_tag.json?' + urllib.parse.urlencode({'search[query]': name, 'search[category]': 'copyright', 'limit': '3'})
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'nai-pocket-tag-builder/1.0 (one-off dataset build)'})
            data = json.load(urllib.request.urlopen(req, timeout=30))
            tags = [(t['tag']['name'], t.get('frequency') or 0) for t in data.get('related_tags', []) if t['tag'].get('category') == 3]
            return name, (tags[0][0] if tags and tags[0][1] >= 0.3 else '')
        except Exception as e:
            time.sleep(2 * (attempt + 1))
    return name, None
with cf.ThreadPoolExecutor(2) as pool:
    for i, (name, copyright) in enumerate(pool.map(fetch, todo)):
        if copyright is not None: done[name] = copyright
        if i % 100 == 0:
            json.dump(done, open(out, 'w')); print(i, name, copyright, flush=True)
        time.sleep(0.15)
json.dump(done, open(out, 'w'))
print('finished', len(done), sum(1 for v in done.values() if v), flush=True)
