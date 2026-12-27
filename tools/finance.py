"""按报告期从东方财富数据中心批量抓取公司多期财务、资产负债、现金流、估值与一致预期。

输出 tools/cache/fin_raw.json，再由 tools/build_fin.py 生成 data/fin.js。
只覆盖东方财富业绩报表里总市值不低于 200 亿元的代码集合（由 data/stocks.js 提供）。

运行：python tools/finance.py [--cache tools/cache] [--skip-forecast]
"""
from argparse import ArgumentParser
from datetime import date
from pathlib import Path
import json
import re
import threading
import time

from requests import Session
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

API = "https://datacenter-web.eastmoney.com/api/data/v1/get"
HEADERS = {"User-Agent": "Mozilla/5.0", "Referer": "https://data.eastmoney.com/"}

ANNUAL = ["2021-12-31", "2022-12-31", "2023-12-31", "2024-12-31", "2025-12-31"]
QUARTERS = ["2026-03-31", "2026-06-30", "2026-09-30"]
PRIOR_Q = ["2025-09-30"]
PERIODS = ANNUAL + PRIOR_Q + QUARTERS

REPORTS = {
    "lico": ("RPT_LICO_FN_CPD",
             "SECURITY_CODE,REPORTDATE,TOTAL_OPERATE_INCOME,PARENT_NETPROFIT,YSTZ,SJLTZ,WEIGHTAVG_ROE,XSMLL,MGJYXJJE,BASIC_EPS,BPS",
             "REPORTDATE"),
    "income": ("RPT_F10_FINANCE_GINCOME",
               "SECURITY_CODE,REPORT_DATE,TOTAL_OPERATE_INCOME,OPERATE_COST,TOTAL_OPERATE_COST,PARENT_NETPROFIT,DEDUCT_PARENT_NETPROFIT,RESEARCH_EXPENSE",
               "REPORT_DATE"),
    "balance": ("RPT_F10_FINANCE_GBALANCE",
                "SECURITY_CODE,REPORT_DATE,ACCOUNTS_RECE,NOTE_RECE,INVENTORY,PREPAYMENT,NOTE_ACCOUNTS_PAYABLE,ACCOUNTS_PAYABLE,TOTAL_ASSETS,TOTAL_LIABILITIES,TOTAL_PARENT_EQUITY,GOODWILL,MONETARYFUNDS",
                "REPORT_DATE"),
    "cashflow": ("RPT_F10_FINANCE_GCASHFLOW",
                 "SECURITY_CODE,REPORT_DATE,NETCASH_OPERATE,CONSTRUCT_LONG_ASSET,NETCASH_INVEST,NETCASH_FINANCE,ACCEPT_INVEST_CASH",
                 "REPORT_DATE"),
}

_lock = threading.Lock()


def session():
    s = Session()
    s.headers.update(HEADERS)
    s.mount("https://", HTTPAdapter(max_retries=Retry(total=4, backoff_factor=1.2, status_forcelist=(429, 500, 502, 503, 504))))
    return s


def get_pages(s, report, columns, filters, sort_col, size=500, pause=0.28, tries=6):
    rows = []
    page = 1
    while True:
        params = dict(reportName=report, columns=columns, filter=filters, sortColumns=sort_col, sortTypes=1,
                      pageSize=size, pageNumber=page)
        for attempt in range(tries):
            try:
                r = s.get(API, params=params, timeout=(8, 40))
                r.raise_for_status()
                j = r.json()
            except Exception as e:  # noqa: BLE001
                j = {"message": str(e)}
            if j.get("result"):
                break
            if "服务器繁忙" in str(j.get("message")) and attempt < tries - 1:
                time.sleep(2 + attempt * 2)
                continue
            raise RuntimeError(f"{report} {filters} 第 {page} 页失败：{j.get('message')}")
        res = j["result"]
        data = res.get("data") or []
        rows.extend(data)
        if page >= res.get("pages", 1) or not data:
            if len(rows) <= 0:
                raise RuntimeError(f"{report} {filters} 返回空")
            return rows
        page += 1
        time.sleep(pause)


def load_universe(stocks_js):
    txt = stocks_js.read_text(encoding="utf-8")
    obj = json.loads(txt.split("=", 1)[1].strip().rstrip(";"))
    return obj["asOf"], {s["code"]: s["industry"] for s in obj["stocks"]}


def chunks(seq, size=200):
    seq = list(seq)
    return [seq[i:i + size] for i in range(0, len(seq), size)]


def fetch_period(s, cache_dir, key, period, codes):
    fp = cache_dir / f"fin_{key}_{period}.json"
    if fp.exists():
        return json.loads(fp.read_text(encoding="utf-8"))
    report, columns, date_col = REPORTS[key]
    out = {}
    for chunk in chunks(sorted(codes)):
        cl = ",".join('"' + c + '"' for c in chunk)
        filt = f"({date_col}='{period}')(SECURITY_CODE in ({cl}))"
        raw = get_pages(s, report, columns, filt, "SECURITY_CODE", pause=0.2)
        for row in raw:
            code = row.get("SECURITY_CODE")
            if code in codes and code not in out:
                d = (row.get(date_col) or "")[:10]
                if d != period:
                    continue
                out[code] = row
        time.sleep(0.12)
    fp.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print(key, period, len(out), "/", len(codes), flush=True)
    return out


def fetch_value(s, trade_date, codes, cache_dir):
    fp = cache_dir / f"fin_value_{trade_date}.json"
    if fp.exists():
        return json.loads(fp.read_text(encoding="utf-8"))
    out = {}
    for chunk in chunks(sorted(codes)):
        cl = ",".join('"' + c + '"' for c in chunk)
        raw = get_pages(s, "RPT_VALUEANALYSIS_DET",
                        "SECURITY_CODE,TRADE_DATE,CLOSE_PRICE,TOTAL_MARKET_CAP,PE_TTM,PB_MRQ,PS_TTM",
                        f"(TRADE_DATE='{trade_date}')(SECURITY_CODE in ({cl}))", "SECURITY_CODE", pause=0.2)
        for row in raw:
            c = row.get("SECURITY_CODE")
            if c in codes and c not in out and (row.get("TRADE_DATE") or "")[:10] == trade_date:
                out[c] = dict(cap=row.get("TOTAL_MARKET_CAP"), pe=row.get("PE_TTM"), pb=row.get("PB_MRQ"), ps=row.get("PS_TTM"),
                              price=row.get("CLOSE_PRICE"))
        time.sleep(0.12)
    fp.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    print("value", trade_date, len(out), flush=True)
    return out


def fetch_forecasts(s, codes, cache_dir, pause=0.1):
    from concurrent.futures import ThreadPoolExecutor, as_completed
    fp = cache_dir / "fin_forecast.json"
    out = json.loads(fp.read_text(encoding="utf-8")) if fp.exists() else {}
    todo = [c for c in codes if c not in out]
    print("forecast todo", len(todo), flush=True)

    def one(code):
        sess = session()
        for attempt in range(3):
            try:
                r = sess.get(API, params=dict(reportName="RPT_WEB_RESPREDICT", columns="ALL",
                                              filter=f'(SECURITY_CODE="{code}")', pageSize=5, pageNumber=1), timeout=30)
                data = (r.json().get("result") or {}).get("data") or []
                return code, (data[0] if data else None)
            except Exception:  # noqa: BLE001
                time.sleep(1 + attempt)
        return code, "ERR"

    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(one, c) for c in todo]
        done = 0
        for f in as_completed(futs):
            code, row = f.result()
            done += 1
            if row == "ERR":
                continue
            if row:
                out[code] = dict(orgs=row.get("RATING_ORG_NUM"), buy=row.get("RATING_BUY_NUM"), add=row.get("RATING_ADD_NUM"),
                                 y1=row.get("YEAR1"), m1=row.get("YEAR_MARK1"), eps1=row.get("EPS1"),
                                 y2=row.get("YEAR2"), m2=row.get("YEAR_MARK2"), eps2=row.get("EPS2"),
                                 y3=row.get("YEAR3"), m3=row.get("YEAR_MARK3"), eps3=row.get("EPS3"),
                                 y4=row.get("YEAR4"), m4=row.get("YEAR_MARK4"), eps4=row.get("EPS4"),
                                 aimMax=row.get("DEC_AIMPRICEMAX"), aimMin=row.get("DEC_AIMPRICEMIN"))
            else:
                out[code] = None
            if done % 100 == 0:
                fp.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
                print("forecast", len(out), "/", len(codes), flush=True)
            time.sleep(pause)
    fp.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def newest_trade_date(s):
    j = s.get(API, params=dict(reportName="RPT_VALUEANALYSIS_DET", columns="TRADE_DATE", pageSize=1, pageNumber=1,
                               sortColumns="TRADE_DATE", sortTypes=-1, filter='(SECURITY_CODE="600519")'), timeout=30).json()
    return j["result"]["data"][0]["TRADE_DATE"][:10]


def main():
    p = ArgumentParser()
    p.add_argument("--cache", type=Path, default=Path(__file__).resolve().parent / "cache")
    p.add_argument("--skip-forecast", action="store_true")
    a = p.parse_args()
    root = Path(__file__).resolve().parents[1]
    a.cache.mkdir(parents=True, exist_ok=True)
    asof, industry = load_universe(root / "data" / "stocks.js")
    codes = set(industry)
    print("universe", len(codes), "asOf", asof, flush=True)
    s = session()
    data = {"asOf": date.today().isoformat(), "universeAsOf": asof, "periods": PERIODS,
            "annual": ANNUAL, "quarters": QUARTERS, "priorQuarter": PRIOR_Q[0], "data": {}}
    for key in REPORTS:
        data["data"][key] = {}
        for period in PERIODS:
            data["data"][key][period] = fetch_period(s, a.cache, key, period, codes)
    td = newest_trade_date(s)
    data["tradeDate"] = td
    data["value"] = fetch_value(s, td, codes, a.cache)
    data["forecast"] = {} if a.skip_forecast else fetch_forecasts(s, sorted(codes), a.cache)
    out = root / "tools" / "cache" / "fin_raw.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(out)
    print("written", out, out.stat().st_size, flush=True)


if __name__ == "__main__":
    main()
