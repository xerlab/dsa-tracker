import openpyxl,re,json,collections,sys
wb=openpyxl.load_workbook(sys.argv[1])
H=re.compile(r'HYPERLINK\(\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\)',re.I)
def link(v):
    if isinstance(v,str):
        m=H.search(v)
        if m: return m.group(2).strip(), m.group(1).strip()
        return v.strip(), None
    return (None,None) if v is None else (str(v),None)
def judge(code,url):
    s=(code or '')+' '+(url or '')
    for k,j in [('codeforces','Codeforces'),('CF','Codeforces'),('uva','UVa'),('UVA','UVa'),('spoj','SPOJ'),('SPOJ','SPOJ'),('poj','POJ'),('PKU','POJ'),('SRM','TopCoder'),('topcoder','TopCoder'),('codechef','CodeChef'),('hackerrank','HackerRank'),('atcoder','AtCoder'),('Live','LiveArchive'),('csacademy','CSAcademy')]:
        if k in s: return j
    return 'Other'
levels=['A','B','C1','C2','D1','D2','D3']
out={'levels':{},'problems':[]}
for L in levels:
    ws=wb[L]
    hdr=[c.value for c in ws[1]]
    off=0 if hdr[0]=='Problem Name' else -1
    probs=[];section=None
    for r in range(3,ws.max_row+1):
        row=[ws.cell(r,c).value for c in range(1,14)]
        name=row[0]; code,url=link(row[1])
        if isinstance(name,str) and name.startswith('=HYPERLINK') and not row[1]:
            t,u=link(name)
            if u and 'youtu' in u: section=t; continue
            code,url=t,u; name=None
        if not code:
            for v in row[2:13]:
                t,u=link(v)
                if u and 'youtu' in u and t.lower().startswith('watch'): section=t
            continue
        if str(code).startswith('Sample'): continue
        fill=ws.cell(r,1).fill
        color=fill.fgColor.rgb if fill and fill.fill_type else None
        res=[]
        for v in row[2:13]:
            t,u=link(v)
            if u: res.append({'label':t,'url':u})
        probs.append({'name':name if isinstance(name,str) else None,'code':str(code).strip(),'url':url,'level':L,'highlight':color,'section':section,'resources':res})
    out['levels'][L]=len(probs)
    out['problems']+=probs
# topics
ws=wb['Topics']
tmap={}
for r in range(7,902):
    code,url=link(ws.cell(r,2).value)
    if not code: continue
    tmap[code.replace(' ','').upper()]={'tags':ws.cell(r,14).value,'catCode':ws.cell(r,15).value,'difficulty':ws.cell(r,16).value,'quality':ws.cell(r,17).value,'name':ws.cell(r,1).value}
# category legend
leg={}
for r in range(903,ws.max_row+1):
    for c in range(1,18):
        pass
matched=0
for p in out['problems']:
    k=(p['code'] or '').replace(' ','').upper()
    t=tmap.get(k)
    if t:
        matched+=1; p.update({'tags':t['tags'],'catCode':t['catCode'],'difficulty':t['difficulty'],'quality':t['quality']})
        if not p['name'] and isinstance(t['name'],str): p['name']=t['name']
    p['judge']=judge(p['code'],p['url'])
    p['hasVideo']=any('youtu' in x['url'] for x in p['resources'])
out['topicsRows']=len(tmap); out['matched']=matched
json.dump(out,open(sys.argv[2],'w'),indent=1)
print(out['levels'],sum(out['levels'].values()),'topics rows',len(tmap),'matched',matched)
