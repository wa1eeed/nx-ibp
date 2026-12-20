"""Read-only documentation reminders for tracked PR changes."""
import argparse
import subprocess
from pathlib import Path

def gaps(paths):
    changed = [p.lower() for p in paths if not p.startswith(('.nx/', '.agents/', '.claude/'))]
    docs = [p for p in changed if p.endswith(('.md','.mdx','.rst'))]
    rules = [
        (('controller.', 'routes/', 'endpoint.', 'router.'), ('openapi','swagger'), 'API contract'),
        (('migration','schema.prisma'), ('database','schema','migration','/data/'), 'database guide'),
        (('infra/', 'deploy/'), ('runbook','operations','deployment'), 'operations guide')]
    missing = []
    for triggers, terms, label in rules:
        if any(t in p for p in changed if p not in docs for t in triggers):
            candidates = changed if label=='API contract' else docs
            if not any(t in p for p in candidates for t in terms):
                missing.append(label)
    if any(p.endswith(('.ts','.tsx','.js','.go','.py','.php','.swift','.kt','.java','.sql','.cs','.rs')) for p in changed) and not docs:
        missing.append('documentation impact review')
    return missing

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',required=True)
    args=parser.parse_args()
    base=subprocess.check_output(['git','rev-parse','--verify','--end-of-options',args.base+'^{commit}'],text=True).strip()
    paths=subprocess.check_output(['git','diff','--name-only','--diff-filter=ACMRT','-z',base],text=True).split(chr(0))
    findings=gaps(paths)
    print(findings or 'No path-based reminders. Review deletions, untracked files and semantic accuracy separately.')
    raise SystemExit(bool(findings))
