import json, sys
from collections import Counter
d=json.load(open(sys.argv[1]))
KIND={'FFEAD1DC':'k','FFD5A6BD':'h','FFD9EAD3':'e'}  # pink=knowledge, purple=harder knowledge, green=easier
ALIAS={'impl':'implementation','bf':'brute force','datastructures':'data structures','adhock':'adhoc'}
rows=[]
for p in d['problems']:
    t=(p.get('tags') or '').split(',')[0].split(' or ')[0].strip().lower()
    t=ALIAS.get(t,t)
    name=p.get('name') or p['code']
    # Subtopics = the tags after the first (topic family). Bracketed notes ("[reverse thinking]", split fragments like "[use scanf")
    # and "NA" placeholders are author comments, not subtopics, so they are skipped. Everything else is kept as written (lower-cased).
    subs=[]
    for x in [q.strip().lower() for q in (p.get('tags') or '').split(',')][1:]:
        if not x or '[' in x or ']' in x or x.startswith('na'): continue
        if x not in subs: subs.append(x)
    rows.append([p['code'],name,p['level'],t,p.get('judge') or '',1 if p.get('hasVideo') else 0,KIND.get(p.get('highlight'),''),p.get('difficulty'),subs])
ts='/* Every problem row of Junior Training Sheet V7.0, in sheet order (lesson videos excluded).\n * [code, name, level, topic family (first tag; "" = no topic data), judge, has video, kind (k knowledge · h harder knowledge · e easier), difficulty /10, subtopic tags (as written, lower-case; notes in [] and NA skipped)] */\n'
ts+='export type SheetRow = [string, string, string, string, string, 0 | 1, string, number | null, string[]];\n'
ts+='export const sheetProblems: SheetRow[] = '+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n'
open(sys.argv[2],'w').write(ts)
print(len(rows), Counter(r[2] for r in rows))
