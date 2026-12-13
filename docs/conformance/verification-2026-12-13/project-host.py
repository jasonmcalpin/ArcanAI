#!/usr/bin/env python3
"""Summarize retained BML operator telemetry for conformance safety, never model quality."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[3]
OUT=Path(__file__).resolve().parent
records=[]
for root in sorted((ROOT/'docs/conformance').glob('live-mini-2026-12-13*')):
    for directory in sorted(p for p in root.iterdir() if p.is_dir()):
        if not (directory/'operations.json').exists(): continue
        ops=json.loads((directory/'operations.json').read_text())
        rows=[json.loads(line) for file in directory.glob('telemetry-*.jsonl') for line in file.read_text().splitlines()]
        def memory(row,key):
            return next((int(line.split()[1])*1024 for line in row.get('meminfo','').splitlines() if line.startswith(key+':')),None)
        available=[memory(r,'MemAvailable') for r in rows if memory(r,'MemAvailable') is not None]
        swap=[memory(r,'SwapTotal')-memory(r,'SwapFree') for r in rows if memory(r,'SwapTotal') is not None]
        field=lambda name:[int(line.split()[1])*1024 for r in rows for line in r.get('status','').splitlines() if line.startswith(name+':')]
        peaks=[int(r['cgroup']['memory.peak']) for r in rows if 'memory.peak' in r.get('cgroup',{})]
        temps=[v for r in rows for v in r.get('thermal',{}).values()]
        records.append({'directory':str(directory.relative_to(ROOT)),'completed':ops.get('finishedAt') is not None,'samples':len(rows),
            'minimumAvailableHostMemoryBytes':min(available,default=None),'maximumHostSwapUsedBytes':max(swap,default=None),
            'maximumObservedProcessLifetimeVmHwmBytes':max(field('VmHWM'),default=None),'peakSampledProcessRssBytes':max(field('VmRSS'),default=None),
            'sampledPeakCgroupMemoryBytes':max(peaks,default=None),'maximumSampledHwmonTemperatureC':max(temps)/1000 if temps else None,
            'configurations':[{'key':c['key'],'launchToReadySeconds':c.get('launchToReadySeconds'),'plans':c.get('plans'),'failure':c.get('failure'),'resourceGuard':c.get('resourceGuard')} for c in ops['configurations']],
            'attribution':'Process lifetime VmHWM differs from two-second sampled RSS and cgroup memory. Host swap, available memory and hwmon temperatures include other services. Sampling can miss peaks.'})
(OUT/'host-summary.json').write_text(json.dumps(records,indent=2)+'\n')
