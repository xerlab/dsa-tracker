import json, random, datetime, sys
d=json.load(open(sys.argv[1]))
seq=[p for p in d['problems'] if p['level'] in ('A','B','C1') and p.get('name')]
random.seed(42)
start=datetime.date(2026,1,5); end=datetime.date(2026,12,6)
ptr=0; days=[]; deferred=[]
cur=start
while cur<=end:
    wd=cur.weekday()  # Mon=0
    # ramp-up over the year, quieter Fridays, a 2-week break in August
    pa=0.55+0.25*((cur-start).days/335)
    if wd==4: pa-=0.25
    if datetime.date(2026,8,3)<=cur<=datetime.date(2026,8,16): pa=0.05
    items=[]
    if random.random()<pa:
        n=random.choice([1,1,2,2,2,3,3,4])
        for _ in range(n):
            if deferred and random.random()<0.25:
                p=deferred.pop(0); again=True
            else:
                p=seq[ptr% len(seq)]; ptr+=1; again=False
            lvl=p['level']; base={'A':12,'B':22,'C1':38}[lvl]
            mins=max(4,int(random.gauss(base,base*0.45)))
            r=random.random()
            if r<0.70: out='accepted'
            elif r<0.82: out='helped'
            else: out='deferred'; deferred.append(p)
            t=(p.get('tags') or '').split(',')[0].split(' or ')[0].strip().lower()
            t={'impl':'implementation','bf':'brute force','datastructures':'data structures'}.get(t,t)
            # Phase split (the sheet's Reading/Thinking/Coding/Debug columns) with a gentle
            # year-long trend: more thinking, less debugging as skills develop.
            prog=(cur-start).days/335
            w=[random.uniform(.08,.16), random.uniform(.20,.30)+.14*prog, random.uniform(.22,.32), random.uniform(.22,.34)-.16*prog]
            w=[max(.03,x) for x in w]; tot=sum(w); parts=[int(round(mins*x/tot)) for x in w]
            parts[2]+=mins-sum(parts)
            # submissions: first-try rate improves over the year
            subs=1 if random.random()<(.35+.35*prog) else random.choice([2,2,3,3,4,5])
            items.append({'n':p['name'],'c':p['code'],'l':lvl,'o':out,'m':mins,'t':t,'r':parts[0],'th':parts[1],'co':parts[2],'db':parts[3],'s':subs})
    if items: days.append({'d':cur.isoformat(),'i':items})
    cur+=datetime.timedelta(days=1)
ts='/* Sample practice history (deterministic). Problem names/codes/levels are real sheet rows, in sheet order. */\n'
ts+='export type Outcome = "accepted" | "helped" | "deferred";\n'
ts+='export interface HistItem { n: string; c: string; l: string; o: Outcome; m: number; t?: string; r?: number; th?: number; co?: number; db?: number; s?: number }\n'
ts+='export interface HistDay { d: string; i: HistItem[] }\n'
ts+='export const history: HistDay[] = '+json.dumps(days,ensure_ascii=False,separators=(',',':'))+';\n'
open(sys.argv[2],'w').write(ts)
acc=sum(1 for x in days for i in x['i'] if i['o'] in('accepted','helped'))
print(len(days),'active days', acc,'accepted', ptr,'reached', seq[ptr%len(seq)]['level'], len(open(sys.argv[2]).read())//1024,'KB')
