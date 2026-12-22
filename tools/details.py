"""提取业务、收入结构和同期毛利率。金额按元转亿元，比例字段按小数转百分数。"""
import json,re
from pathlib import Path
from datetime import date
from collections import defaultdict
from universe import pages,save,rounded,requests,HTTPAdapter,Retry

def get_info(s,codes):
    rows=pages(s,'RPT_F10_BASIC_ORGINFO','SECURITY_CODE,SECURITY_NAME_ABBR,SECUCODE,MAIN_BUSINESS,EM2016','(SECURITY_TYPEE="A股")','SECUCODE',1,3000)
    lst={v['SECURITY_CODE']:v for v in rows if v['SECURITY_CODE'] in codes}
    for code in sorted(codes-lst.keys()):
        items=pages(s,'RPT_F10_BASIC_ORGINFO','SECURITY_CODE,SECURITY_NAME_ABBR,SECUCODE,MAIN_BUSINESS,EM2016',f'(SECURITY_CODE="{code}")','SECUCODE')
        if items:lst[code]=items[0]
    return {c:dict(business=re.sub(r'\s+',' ',v['MAIN_BUSINESS'] or '').strip().replace(',', '，').replace(';','；').strip('。；;， '),sector=(v['EM2016'] or '').split('-')[0]) for c,v in lst.items()}

def percent(x):
    return None if x is None else round(x*100,2)

def breakdown(s,codes,period):
    result=defaultdict(list)
    for k in ['2','1']:
        data=pages(s,'RPT_F10_FN_MAINOP','SECUCODE,SECURITY_CODE,REPORT_DATE,ITEM_NAME,RANK,MBI_RATIO,MAINOP_TYPE,GROSS_RPOFIT_RATIO,MAIN_BUSINESS_INCOME',
               f"(REPORT_DATE='{period}')(MAINOP_TYPE=\"{k}\")(RANK<=4)",'SECUCODE',1,3500)
        print(period,k,len(data),flush=True)
        tagged=set(result)
        for item in data:
            c=item['SECURITY_CODE']
            if c not in codes or c in tagged:continue
            name=item['ITEM_NAME']
            if not name or name in ('合计','总计','小计','营业总收入','收入合计') or not item['MAIN_BUSINESS_INCOME'] or item['MAIN_BUSINESS_INCOME']<0:continue
            value=item['MBI_RATIO']
            if not value or not 0<value<=1: continue
            result[c].append(dict(item=name,share=percent(value),gross=percent(item['GROSS_RPOFIT_RATIO']),amount=rounded(item['MAIN_BUSINESS_INCOME'],100000000),by=k))
    for items in result.values():items.sort(key=lambda x:-x['share'])
    return result

def fetch(d,period):
    rows=json.loads((d/'stocks.json').read_bytes())['stocks']
    codes={r['code'] for r in rows}
    prev=str(int(period[:4])-1)+period[4:]
    with requests.Session() as s:
        s.mount("https://",HTTPAdapter(max_retries=Retry(total=3,backoff_factor=1,status_forcelist=(429,500,502,503,504))))
        info=get_info(s,codes)
        print('公司主营',len(info),[k for k,v in info.items() if not v['business']],flush=True)
        save(d/'basic.json',info)
        new=breakdown(s,codes,period)
        old=breakdown(s,codes,prev)
        for c,items in new.items():
            for a in items:
                match=next((b for b in old.get(c,[]) if b['by']==a['by'] and b['item']==a['item']),None)
                if match:
                    a.update(priorGross=match['gross'],priorShare=match['share'],priorAmount=match['amount'])
        print('可用业务拆分',len(new),flush=True)
        save(d/'product.json',new)
if __name__=='__main__':
    import sys
    fetch(Path(sys.argv[1]),sys.argv[2])
