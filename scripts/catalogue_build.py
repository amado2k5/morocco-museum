#!/usr/bin/env python3
"""Build catalogue/web-sources.jsonl from the chatbots' source rows in sources-raw/ (chatgpt-*.jsonl, gemini-*.jsonl).
use: harvest (reuse licence), read-and-cite (read, cite, never copy). Gemini's rows came from memory: verified_by_chatbot false."""
import json, glob
rows = []
def load(p, origin, verified_default):
    for l in open(p):
        l = l.strip()
        if not l.startswith('{'): continue
        r = json.loads(l); rc = r.get('reuse_class')
        rows.append({"id": r.get('id'), "name": r.get('name'), "institution": r.get('institution'),
            "url": r.get('home_url') or r.get('endpoint'), "endpoint": r.get('endpoint'), "category": r.get('category'),
            "use": "harvest" if rc == "reuse" else ("read-and-cite" if rc == "read-and-cite" else "link-only"),
            "license": r.get('license'), "terms_url": r.get('terms_url'), "terms_quote": r.get('terms_quote'),
            "morocco_filter": r.get('morocco_filter'), "verified_by_chatbot": r.get('verified', verified_default),
            "origin": origin, "notes": r.get('notes')})
for p in sorted(glob.glob('sources-raw/chatgpt-*.jsonl')): load(p, 'chatgpt-' + p.split('chatgpt-')[1].split('-')[0], None)
for p in sorted(glob.glob('sources-raw/gemini-*.jsonl')): load(p, 'gemini-' + p.split('gemini-')[1].split('-')[0], False)
seen = set()
with open('catalogue/web-sources.jsonl', 'w') as f:
    for r in rows:
        k = (r['id'], r['origin'])
        if k in seen: continue
        seen.add(k); f.write(json.dumps(r, ensure_ascii=False) + '\n')
print(len(seen), 'sources')
