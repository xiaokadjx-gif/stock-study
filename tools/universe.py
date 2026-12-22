"""东方财富盘后公司快照和定期报告财务数据。依赖 requests。

运行 python universe.py --period 2026-09-30
默认写入当前目录下 stocks.json、earnings.json，分别为行情和累计财务数据。
--day 2026-12-21 指定交易日，否则根据数据中心最新交易日选择。
--period 指定已完成披露的报告期末，可省略以只生成行情快照。
--output-dir 指定目录。通过公司代码关联原学习资料，避免直接写入含笔记的文件。
"""
import argparse
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import re
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

API = "https://datacenter-web.eastmoney.com/api/data/v1/get"
QUOTES = "RPT_VALUEANALYSIS_DET"
FINANCIALS = "RPT_LICO_FN_CPD"
PAGE = "https://quote.eastmoney.com/center/gridlist.html#hs_a_board"
THRESHOLD = 20_000_000_000


def pages(session, report, columns, filters, sort, order=-1, size=2000):
    params = dict(reportName=report, columns=columns, pageSize=size,
                  sortColumns=sort, sortTypes=order, filter=filters)
    rows = []
    for number in range(1, 101):
        response = session.get(API, params=dict(params, pageNumber=number), timeout=(8, 30))
        response.raise_for_status()
        answer = response.json()
        if not answer.get("result"):
            raise ValueError(f"{report} 第 {number} 页读取失败，{answer.get('message', '')}")
        result = answer["result"]
        rows.extend(result["data"])
        if number == result["pages"]:
            if not rows or len(rows) != result["count"]:
                raise ValueError("返回记录不完整，停止写入")
            return rows
    raise ValueError("页数超过预期")


def newest_day(session):
    # 仅以样本公司的报价日确定交易所交易日，不按本地日历猜测。
    response = session.get(API, params=dict(
        reportName=QUOTES, columns="TRADE_DATE", pageSize=1, pageNumber=1,
        sortColumns="TRADE_DATE", sortTypes=-1, filter='(SECURITY_CODE="600519")',
    ), timeout=(8, 30))
    response.raise_for_status()
    return date.fromisoformat(response.json()["result"]["data"][0]["TRADE_DATE"][:10])


def rounded(value, divisor=1):
    if value is None:
        return None
    return float((Decimal(str(value)) / divisor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def snapshot(session, day=None):
    day = day or newest_day(session)
    raw = pages(
        session, QUOTES, "TRADE_DATE,SECURITY_CODE,SECURITY_NAME_ABBR,TOTAL_MARKET_CAP,BOARD_NAME,SECUCODE",
        f"(TRADE_DATE='{day}')(TOTAL_MARKET_CAP>={THRESHOLD})", "TOTAL_MARKET_CAP"
    )
    seen = set()
    stocks = []
    for row in raw:
        code = row["SECURITY_CODE"]
        if row["TRADE_DATE"][:10] != str(day) or row["TOTAL_MARKET_CAP"] < THRESHOLD:
            raise ValueError(f"行情日期或总市值不符，代码 {code}")
        if code in seen or not re.fullmatch(r"[036489]\d{5}", code):
            raise ValueError(f"代码重复或格式错误，代码 {code}")
        if row["SECUCODE"].split(".")[-1] not in ("SH", "SZ", "BJ"):
            raise ValueError(f"未识别的交易所，代码 {code}")
        seen.add(code)
        stocks.append(dict(code=code, name=row["SECURITY_NAME_ABBR"],
                           industry=row["BOARD_NAME"] or "",
                           cap=rounded(row["TOTAL_MARKET_CAP"], 100_000_000)))
    if not any(c.startswith("6") for c in seen) or not any(c.startswith(("0", "3")) for c in seen):
        raise ValueError("沪市或深市无记录，检查数据源")
    return dict(asOf=str(day), source="东方财富沪深京 A 股行情", sourceUrl=PAGE, stocks=stocks)


def earnings(session, period, codes):
    if str(period)[5:] not in ("03-31", "06-30", "09-30", "12-31"):
        raise ValueError("需使用季度末日期")
    raw = pages(
        session, FINANCIALS, "SECUCODE,SECURITY_CODE,SECURITY_NAME_ABBR,REPORTDATE,TOTAL_OPERATE_INCOME,PARENT_NETPROFIT,YSTZ,SJLTZ,NOTICE_DATE,UPDATE_DATE,SECURITY_TYPE,TRADE_MARKET",
        f"(REPORTDATE='{period}')", "SECUCODE", 1, 500
    )
    data = {}
    for row in raw:
        code = row["SECURITY_CODE"]
        if code not in codes:
            continue
        if code in data or row["REPORTDATE"][:10] != str(period):
            raise ValueError(f"财务数据重复或报告期不符，代码 {code}")
        data[code] = dict(
            revenue=rounded(row["TOTAL_OPERATE_INCOME"], 100_000_000),
            profit=rounded(row["PARENT_NETPROFIT"], 100_000_000),
            revYoy=rounded(row["YSTZ"]), profitYoy=rounded(row["SJLTZ"]),
            notice=(row["NOTICE_DATE"] or "")[:10],
        )
    if not data:
        raise ValueError("指定期间无符合条件的财务数据")
    return data


def save(path, obj):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path("."))
    parser.add_argument("--period", type=date.fromisoformat)
    parser.add_argument("--day", type=date.fromisoformat)
    args = parser.parse_args()
    with requests.Session() as session:
        retry = Retry(total=3, backoff_factor=1, status_forcelist=(429, 500, 502, 503, 504))
        session.mount("https://", HTTPAdapter(max_retries=retry))
        data = snapshot(session, args.day)
        codes = {row["code"] for row in data["stocks"]}
        print(f"{data['asOf']} 总市值不低于 200 亿元的公司共 {len(codes)} 家")
        if args.period:
            if str(args.period) > data["asOf"]:
                raise ValueError("报告期不可晚于行情日")
            finance = earnings(session, args.period, codes)
            print(f"{args.period} 累计财务数据覆盖 {len(finance)} 家，缺口 {len(codes - finance.keys())} 家")
    path = args.output_dir / "stocks.json"
    if path.exists():
        old = json.loads(path.read_text(encoding="utf-8"))
        if old.get("asOf", "") > data["asOf"]:
            raise ValueError("已有快照日期更新，已保留原文件")
        if any(set(r) - {"name", "code", "cap", "industry"} for r in old.get("stocks", [])):
            raise ValueError("已有文件含其他学习字段，请指定新的输出目录后按代码合并")
    args.output_dir.mkdir(parents=True, exist_ok=True)
    save(path, data)
    if args.period:
        save(args.output_dir / "earnings.json", finance)
        save(args.output_dir / "earnings-meta.json", dict(
            period=str(args.period),
            source="东方财富业绩报表",
            sourceUrl=f"https://data.eastmoney.com/bbsj/{args.period:%Y%m}/yjbb.html",
            amountUnit="亿元", changeUnit="%", codesMissing=sorted(codes - finance.keys()),
        ))


if __name__ == "__main__":
    main()
