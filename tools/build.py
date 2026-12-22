"""从本地缓存打包公开数据。手动执行 python tools/build.py --refresh 刷新。"""
from pathlib import Path
from datetime import date
from tempfile import TemporaryDirectory
from argparse import ArgumentParser
import json,sys,re,subprocess
from universe import requests,snapshot,earnings,save
from details import fetch
ROOT=Path(__file__).resolve().parents[1]
def load(path):
    return json.loads(path.read_bytes())
def call(d,day,period,part):
    with requests.Session() as s:
        info=snapshot(s,day)
        save(d/'stocks.json',info)
        codes={i['code'] for i in info['stocks']}
        save(d/'earnings.json',earnings(s,period,codes))
    fetch(d,part)
    year=int(period[:4])
    periods=[str(year-1)+'A',part[:4]+('H' if part.endswith('06-30') else 'A'),year.__str__()+{'03-31':'Q1','06-30':'H','09-30':'Q3','12-31':'A'}[period[5:]]]
    subprocess.run([sys.executable,str(ROOT/'tools/update_reports.py'),'--output',str(d),'--stocks',str(d/'stocks.json'),'--asof',info['asOf'],'--periods',*dict.fromkeys(periods)],check=True)
def build(d,period,part):
    m,fin,base,items,cn,rpts=(load(d/(key+'.json')) for key in ['stocks','earnings','basic','product','companies','reports'])
    m.update(period=period,part=part,lenses=load(ROOT/'data/lenses.json'),featured=load(ROOT/'data/featured.json'))
    missing=[]
    for s in m['stocks']:
        c=s['code']
        s['industry']=s['industry'].replace('Ⅱ','')
        s['name']=re.sub(r'\s','',s['name'])
        if not (cn.get(c) and rpts.get(c) and base.get(c,{}).get('business') and fin.get(c)):missing.append(c)
        s.update(base.get(c,{}),fin=fin.get(c,{}),parts=items.get(c,[])[:4],py=cn.get(c,{}).get('pinyin',''),disclosure=cn.get(c,{}).get('url',''),reports=rpts.get(c,[]))
        assert all(re.match(r'^https://static\.cninfo\.com\.cn/finalpage/[-0-9]+/\d+\.pdf$',x['url'],re.I) for x in s['reports'])
    if missing:print('缺失部分数据',missing)
    if len(m['stocks'])<300 or len(missing)>len(m['stocks'])*.05:raise ValueError('数据不足，暂不替换')
    print('公司',len(m['stocks']),'财报',sum(len(v['reports']) for v in m['stocks']),'行业',len(set(v['industry'] for v in m['stocks'])))
    out=ROOT/'data'/'stocks.js'
    if out.exists() and json.loads(out.read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))['asOf']>m['asOf']:raise ValueError('数据日期倒退')
    tmp=out.with_suffix('.tmp')
    tmp.write_text('window.DATA='+json.dumps(m,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<','\\u003c')+';',encoding='utf8')
    tmp.replace(out)
if __name__=='__main__':
    p=ArgumentParser()
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--cache',type=Path)
    g.add_argument('--refresh',action='store_true')
    p.add_argument('--period',default='2026-09-30')
    p.add_argument('--part',default='2026-06-30')
    p.add_argument('--day',type=date.fromisoformat)
    a=p.parse_args()
    with TemporaryDirectory() as td:
        d=a.cache or Path(td)
        if a.refresh:call(d,a.day,a.period,a.part)
        build(d,a.period,a.part)

