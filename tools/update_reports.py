"""从巨潮资讯公告查询构建沪深北上市公司定期报告 PDF 索引。
python update_reports.py --output .  (Python >= 3.9, pip install requests)
默认取上年年度报告及最近已结束季度的定期报告。指定 --periods 2025A 2026Q3 可重建样本。
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, date, timedelta, timezone
import json, math, re, time, threading
from pathlib import Path
import requests

ROOT = "https://www.cninfo.com.cn"
TZ = timezone(timedelta(hours=8))
TODAY = datetime.now(TZ).date()
LOCAL = threading.local()
CATS = {"A": "ndbg", "Q1": "yjdbg", "H": "bndbg", "Q3": "sjdbg"}
LABELS = {"A":"年度报告", "Q1":"第一季度报告", "H":"半年度报告", "Q3":"第三季度报告"}
def query(path, data=None):
    if not hasattr(LOCAL,'client'):
        LOCAL.client=requests.Session()
        LOCAL.client.headers.update({'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36','Referer':ROOT+'/new/commonUrl/pageOfSearch?url=disclosure/list/search'})
    for attempt in range(6):
        time.sleep(0.18 if not attempt else 2**attempt)
        try:
            r=LOCAL.client.request('POST' if data else 'GET',ROOT+path,data=data,timeout=20)
            r.raise_for_status()
            result=json.loads(r.content)
            if data and 'totalAnnouncement' not in result: raise ValueError('Incomplete response')
            return result
        except (requests.RequestException, ValueError) as e:
            if attempt==5: raise
            print('retry',e,flush=True)

def company_index():
    companies={}
    for x in query('/new/data/szse_stock.json')['stockList']:
        code,org=x['code'],x['orgId']
        if not re.fullmatch(r'(?:00|30|60|68|92)\d{4}',code) or not re.fullmatch(r'[a-zA-Z0-9]+',org): continue
        companies[code]=dict(name=x['zwjc'],orgId=org,pinyin=x['pinyin'],url=f'{ROOT}/new/disclosure/stock?stockCode={code}&orgId={org}')
    if len(companies)<5000:raise ValueError('Missing company list')
    return companies

def get_period(key, asof, cache=None):
    year,typ=int(key[:4]),key[4:]
    start = date(year+1,1,1) if typ=='A' else date(year,{'Q1':4,'H':7,'Q3':10}[typ],1)
    def page(a,b,n):
        fp=cache/f'{key}{CATS[typ] if typ=="H" else ""}_{a}_{b}_{n}.json' if cache else None
        if fp and fp.exists():return json.loads(fp.read_bytes())
        data=dict(pageNum=n,pageSize=30,column='szse',tabName='fulltext',plate='',stock='',searchkey='',secid='',category='category_'+CATS[typ]+'_szsh',seDate=f'{a}~{b}',sortName='',sortType='',isHLtitle='true')
        j=query('/new/hisAnnouncement/query',data)
        total=int(j['totalAnnouncement'])
        rows=[{k:x.get(k) for k in ('secCode','secName','orgId','announcementTime','announcementTitle','adjunctUrl')} for x in j.get('announcements') or []]
        if total and not rows: raise ValueError('Empty response')
        if fp: dump(fp,[total,rows])
        return total,rows

    def collect(a,b):
        total,rows=page(a,b,1)
        # 巨潮查询每页至多返回 30 条，最多 100 页。按公告披露日分段。
        if total>2970 and a<b:
            mid=a+(b-a)//2
            return collect(a,mid)+collect(mid+timedelta(days=1),b)
        if total>3000: raise ValueError(f'单日公告过多，请按板块细分 {a}')
        print(key,a,b,total,flush=True)
        for n in range(2,math.ceil(total/30)+1):
            _,chunk=page(a,b,n)
            if chunk==rows[:30]: raise ValueError(f'重复页 {a} {n}')
            rows.extend(chunk)
        if len(rows)<total:raise ValueError(f'缺少公告 {a} {b} {total} {len(rows)}')
        return rows
    return [] if start>asof else collect(start,asof)

def clean(key, rows, companies):
    year,typ=key[:4],key[4:]
    out={}
    for row in rows:
        code=row['secCode']
        if code not in companies or row['orgId']!=companies[code]['orgId']:continue
        path=row['adjunctUrl'] or ''
        if not re.fullmatch(r'finalpage/\d{4}-\d{2}-\d{2}/\d+\.pdf',path,re.I): continue
        t=re.sub(r'[\s_]+|<[^>]*>','',row['announcementTitle'] or '')
        if re.search('摘要|公告|审核|意见|说明|英文|英语|外文|英文版|提示|审议|承诺|问询|决议|差错|声明|核查|附录|取消|延期|解读|财务报告|附件|英文译|披露时间|境外|审计报告|致歉|风险|主要数据|回函|适用|自查|经营数据|审阅|回复|更正事项|港股(?!份)',t): continue
        labels={'A':'年?(?:年度报告|年报|度报告)','Q1':'年?(?:第一季度报告|一季度报告|一季报)','H':'年?(?:半年度报告|中期报告|半年报|中报)','Q3':'年?(?:第三季度报告|三季度报告|三季报)'}
        if not re.search(year+labels[typ],t):
            # 标题省略年份时仅接受该类别首轮公告期内的明确标题。
            if re.search(r'20\d\d',t): continue
            mon=datetime.fromtimestamp(row['announcementTime']/1000,TZ).month
            if mon not in {'A':(1,2,3,4),'Q1':(4,),'H':(7,8),'Q3':(10,)}[typ]:continue
            if not re.search({'A':r'年度报告|年报','Q1':r'一季度报告','H':r'半年度报告|半年报','Q3':r'三季度报告'}[typ],t):continue
        corrected=bool(re.search('更新|更正|修订|修改|补充|修正|调整',t))
        item=dict(title=year+'年'+LABELS[typ]+('（修订版）' if corrected else ''),url='https://static.cninfo.com.cn/'+path,date=datetime.fromtimestamp(row['announcementTime']/1000,TZ).date().isoformat())
        rank=(corrected,row['announcementTime'],path)
        if code not in out or rank>out[code][0]:out[code]=(rank,item)
    return {code:v for code,(_,v) in out.items()}

def supplement_ipo(code, org, asof):
    """查找未发布定期报告的新股上市前已披露的财务报表。保留原始标题。"""
    data=dict(pageNum=1,pageSize=30,column='szse',tabName='fulltext',plate='',stock=code+','+org,searchkey='财务报表',secid='',category='',seDate=f'{asof.year}-01-01~{asof}',sortName='',sortType='',isHLtitle='false')
    j=query('/new/hisAnnouncement/query',data)
    for row in j['announcements'] or []:
        if row['secCode']!=code or row['orgId']!=org:continue
        title=row['announcementTitle']
        path=row['adjunctUrl'] or ''
        if not re.fullmatch(r'finalpage/\d{4}-\d{2}-\d{2}/\d+\.pdf',path,re.I):continue
        if '财务报表' not in title or '审阅报告' not in title or str(asof.year) not in title:continue
        if re.search('说明|承诺|作废|意见|取消|公告|更正',title):continue
        return dict(title=title,url='https://static.cninfo.com.cn/'+path,date=datetime.fromtimestamp(row['announcementTime']/1000,TZ).date().isoformat())
    return None

def dump(fp,obj):
    tmp=fp.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'),sort_keys=True),encoding='utf-8')
    tmp.replace(fp)

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--output',type=Path,default=Path.cwd())
    p.add_argument('--cache',type=Path,help='仅在复跑同一批次时使用，更新时使用新的目录')
    p.add_argument('--asof',type=date.fromisoformat,default=TODAY)
    p.add_argument('--periods',nargs='+')
    p.add_argument('--stocks',type=Path,help='可选的股票池 JSON，用于补查未发布定期报告的新股')
    args=p.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    if args.cache:args.cache.mkdir(exist_ok=True,parents=True)
    companies=company_index()
    dump(args.output/'companies.json',companies)
    periods=args.periods
    if not periods:
        y,m=args.asof.year,args.asof.month
        periods=[f'{y-1}A']
        if m<5:periods+=[f'{y-2}A',f'{y-1}Q3']
        if 4<=m<9:periods+=[f'{y}Q1']
        if 7<=m<=10:periods+=[f'{y}H']
        if m>=10:periods+=[f'{y}Q3']
    reports={}
    with ThreadPoolExecutor(2) as pool:
        results=pool.map(lambda key:get_period(key,args.asof,args.cache),periods)
        for key,rows in zip(periods,results):
            cleaned=clean(key,rows,companies)
            print(key,len(rows),len(cleaned),flush=True)
            for code,item in cleaned.items():
                reports.setdefault(code,[]).append(item)
    # 少数交易所重新挂网的年报没有定期报告分类，按公司、标题和公告期补查。
    if args.stocks:
        annual=f'{args.asof.year-1}A'
        for item in json.loads(args.stocks.read_bytes())['stocks']:
            code=item['code']
            if code not in companies:continue
            org=companies[code]['orgId']
            if annual in periods and args.asof.month>=5 and not any(r['title'].startswith(annual[:4]+'年年度') for r in reports.get(code,[])):
                data=dict(pageNum=1,pageSize=30,column='szse',tabName='fulltext',plate='',stock=code+','+org,searchkey='年度报告',secid='',category='',seDate=f'{args.asof.year}-01-01~{args.asof}',sortName='',sortType='',isHLtitle='false')
                j=query('/new/hisAnnouncement/query',data)
                rows=j['announcements'] or []
                extra=clean(annual,rows,companies).get(code)
                if extra:reports.setdefault(code,[]).append(extra)
                elif args.asof.month>=7 and f'{args.asof.year}H' not in periods:
                    half=clean(f'{args.asof.year}H',rows,companies).get(code)
                    if half:reports.setdefault(code,[]).append(half)
    for code in reports:
        reports[code].sort(key=lambda x:x['title'][:4]+('4' if x['title'][5:7]=='年度' else '3' if '三季度' in x['title'] else '2' if '半年' in x['title'] else '1'),reverse=True)
    if len(reports)<4500:raise ValueError('有效报告过少，未覆盖原文件')
    if args.stocks:
        for item in json.loads(args.stocks.read_bytes())['stocks']:
            code=item['code']
            if code not in companies or code in reports:continue
            extra=supplement_ipo(code,companies[code]['orgId'],args.asof)
            if extra:reports[code]=[extra]
    dump(args.output/'reports.json',reports)

if __name__=='__main__': main()

