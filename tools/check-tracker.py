#!/usr/bin/env python3
"""Check that docs/plan/FEATURE_TRACKER.md covers every ID in the PRD and the binding decisions,
and that every row has a valid status. Usage: python3 tools/check-tracker.py [--summary]
Exit code 1 if something is missing or invalid."""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# The package keeps docs/ at the root; in the product repo they may live under docs/ too.
def read(rel):
    return open(os.path.join(ROOT, rel), encoding='utf-8').read()

prd = read('docs/product/PRD.md')
dlog = read('docs/product/decision-log.md')
tracker = read('docs/plan/FEATURE_TRACKER.md')

ids = set(re.findall(r'^\| ((?:FR|BR|NFR|EC)-\d+[a-z]?) \|', prd, re.M))
ids |= set(re.findall(r'^- \*\*(AC-\d+)\*\*', prd, re.M))
ids |= set(re.findall(r'^\| ([FG]-\d+) \|', dlog, re.M))

rows = {}
for m in re.finditer(r'^\| ((?:FR|BR|NFR|EC|AC|F|G)-\d+[a-z]?) \|(.*)$', tracker, re.M):
    cells = [c.strip() for c in m.group(2).split('|')]
    rows[m.group(1)] = cells  # summary, phase, status, tests, evidence

VALID = re.compile(r'^(Todo|In progress|Done|Blocked \(Q-\d+\)|Deferred \(approved\)|N/A \(.+\))$')
missing = sorted(ids - set(rows), key=lambda s: (s.split('-')[0], int(re.search(r'\d+', s).group())))
extra = sorted(set(rows) - ids)
bad = [(i, r[2] if len(r) > 2 else '') for i, r in rows.items() if len(r) < 3 or not VALID.match(r[2])]
done_no_evidence = [i for i, r in rows.items() if len(r) >= 5 and r[2] == 'Done' and not (r[3] or r[4])]

counts = {}
for r in rows.values():
    st = r[2].split(' ')[0] if len(r) > 2 else '?'
    counts[st] = counts.get(st, 0) + 1
print(f'{len(ids)} IDs in PRD/decision log · {len(rows)} tracker rows · ' + ' · '.join(f'{k} {v}' for k, v in sorted(counts.items())))
for i in missing: print(f'MISSING   {i} is in the PRD/decision log but not in the tracker')
for i in extra: print(f'UNKNOWN   {i} is in the tracker but no longer in the PRD/decision log')
for i, s in bad: print(f'STATUS    {i}: invalid status "{s}"')
for i in done_no_evidence: print(f'EVIDENCE  {i}: marked Done without tests or evidence')
sys.exit(1 if (missing or bad or done_no_evidence) else 0)
