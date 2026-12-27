"""把 tools/cache/fin_raw.json 压缩为前端数据 data/fin.js。

用法：python tools/build_fin.py
字段顺序固定，前端 app.js 按位置取值：
每家公司 s[code] = {a, q, b, c, v, f}
  a 年度行 [year, 营收亿, 营收同比, 归母亿, 净利同比, 扣非亿, 扣非同比, 加权ROE, 毛利率, 经营现金流亿, 经营现金流/归母(%), 资产负债率]
  q 季度行 [标签, 营收亿, 营收同比, 归母亿, 净利同比, 加权ROE, 毛利率, 经营现金流亿, 经营现金流/归母(%)]
  b 资产负债 [应收, 应收上年同期, 存货, 存货上年同期, 预付款, 应付及票据, 应付上年同期, 总资产, 总负债, 归母权益, 归母权益上年同期, 货币资金, 商誉]
  c 现金流 [经营现金流净额, 上年同期, 购建长期资产, 投资净额, 筹资净额, 吸收投资收到的现金]
  v 估值 [总市值亿, PE_TTM, PB, PS, 收盘价]
  f 一致预期 [机构数, 买入, 增持, 预测EPS1, 预测EPS2, 预测EPS3, 目标价上限, 目标价下限]
"""
from pathlib import Path
from statistics import median
import json

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "tools" / "cache" / "fin_raw.json"
OUT = ROOT / "data" / "fin.js"


def r2(x):
    return None if x is None else round(float(x), 2)


def r1(x):
    return None if x is None else round(float(x), 1)


def ratio(a, b):
    if a is None or b is None or b == 0:
        return None
    return a / b


def load_stocks():
    txt = (ROOT / "data" / "stocks.js").read_text(encoding="utf-8")
    obj = json.loads(txt.split("=", 1)[1].strip().rstrip(";"))
    return {s["code"]: s["industry"] for s in obj["stocks"]}, obj["asOf"]


def block_of(rec, code):
    return {k: v.get(code) for k, v in rec.items()}


def main():
    raw = json.loads(RAW.read_text(encoding="utf-8"))
    industry, stocks_asof = load_stocks()
    codes = list(industry)
    d = raw["data"]
    lico, income, balance, cash = d["lico"], d["income"], d["balance"], d["cashflow"]
    periods = raw["periods"]
    annual, quarters = raw["annual"], raw["quarters"]
    prior_q = raw["priorQuarter"]

    def one(per, code):
        L = (lico.get(per) or {}).get(code) or {}
        I = (income.get(per) or {}).get(code) or {}
        B = (balance.get(per) or {}).get(code) or {}
        C = (cash.get(per) or {}).get(code) or {}
        rev = L.get("TOTAL_OPERATE_INCOME")
        if rev is None:
            rev = I.get("TOTAL_OPERATE_INCOME")
        np_ = L.get("PARENT_NETPROFIT")
        if np_ is None:
            np_ = I.get("PARENT_NETPROFIT")
        deduct = I.get("DEDUCT_PARENT_NETPROFIT")
        ocf = C.get("NETCASH_OPERATE")
        debt = None
        if B.get("TOTAL_ASSETS") and B.get("TOTAL_LIABILITIES") is not None:
            debt = B["TOTAL_LIABILITIES"] / B["TOTAL_ASSETS"] * 100
        return dict(rev=rev, revYoy=L.get("YSTZ"), np=np_, npYoy=L.get("SJLTZ"), roe=L.get("WEIGHTAVG_ROE"),
                    gm=L.get("XSMLL"), deduct=deduct, ocf=ocf, debt=debt, eps=L.get("BASIC_EPS"), bps=L.get("BPS"))

    H = 1e8
    out = {}
    covered = {k: 0 for k in ("rev", "gm", "roe", "ocf", "bs", "pe", "fc")}
    for code in codes:
        s = {}
        # 年度
        annual_rows = []
        for i, per in enumerate(annual):
            cur = one(per, code)
            if cur["rev"] is None or cur["np"] is None:
                continue
            ddy = None
            if cur["deduct"] is not None and i > 0:
                prev = one(annual[i - 1], code)["deduct"]
                if prev and prev > 0:
                    ddy = (cur["deduct"] / prev - 1) * 100
            ocf_np = ratio(cur["ocf"], cur["np"]) if (cur["np"] or 0) > 0 else None
            annual_rows.append([
                int(per[:4]), r2(ratio(cur["rev"], H)), r2(cur["revYoy"]), r2(ratio(cur["np"], H)), r2(cur["npYoy"]),
                r2(ratio(cur["deduct"], H)), r2(ddy), r2(cur["roe"]), r2(cur["gm"]), r2(ratio(cur["ocf"], H)),
                r1(ocf_np * 100) if ocf_np is not None else None, r2(cur["debt"]),
            ])
        s["a"] = annual_rows
        # 季度
        qrows = []
        prior = one(prior_q, code)
        for per in quarters:
            cur = one(per, code)
            if cur["rev"] is None or cur["np"] is None:
                continue
            label = per[:4] + {"03-31": "Q1", "06-30": "H1", "09-30": "Q3", "12-31": "A"}[per[5:]]
            ocf_np = ratio(cur["ocf"], cur["np"]) if (cur["np"] or 0) > 0 else None
            qrows.append([label, r2(ratio(cur["rev"], H)), r2(cur["revYoy"]), r2(ratio(cur["np"], H)), r2(cur["npYoy"]),
                          r2(cur["roe"]), r2(cur["gm"]), r2(ratio(cur["ocf"], H)),
                          r1(ocf_np * 100) if ocf_np is not None else None])
        s["q"] = qrows
        # 资产负债与现金流（最新期 vs 上年同期）
        cur_p = quarters[-1]
        B, B0 = (balance.get(cur_p) or {}).get(code) or {}, (balance.get(prior_q) or {}).get(code) or {}
        C, C0 = (cash.get(cur_p) or {}).get(code) or {}, (cash.get(prior_q) or {}).get(code) or {}
        if B:
            covered["bs"] += 1
        s["b"] = [r2(ratio(B.get("ACCOUNTS_RECE"), H)), r2(ratio(B0.get("ACCOUNTS_RECE"), H)),
                  r2(ratio(B.get("INVENTORY"), H)), r2(ratio(B0.get("INVENTORY"), H)),
                  r2(ratio(B.get("PREPAYMENT"), H)),
                  r2(ratio(B.get("NOTE_ACCOUNTS_PAYABLE"), H)), r2(ratio(B0.get("NOTE_ACCOUNTS_PAYABLE"), H)),
                  r2(ratio(B.get("TOTAL_ASSETS"), H)), r2(ratio(B.get("TOTAL_LIABILITIES"), H)),
                  r2(ratio(B.get("TOTAL_PARENT_EQUITY"), H)), r2(ratio(B0.get("TOTAL_PARENT_EQUITY"), H)),
                  r2(ratio(B.get("MONETARYFUNDS"), H)), r2(ratio(B.get("GOODWILL"), H))]
        s["c"] = [r2(ratio(C.get("NETCASH_OPERATE"), H)), r2(ratio(C0.get("NETCASH_OPERATE"), H)),
                  r2(ratio(C.get("CONSTRUCT_LONG_ASSET"), H)), r2(ratio(C.get("NETCASH_INVEST"), H)),
                  r2(ratio(C.get("NETCASH_FINANCE"), H)), r2(ratio(C.get("ACCEPT_INVEST_CASH"), H))]
        v = (raw.get("value") or {}).get(code)
        if v:
            s["v"] = [r2(ratio(v.get("cap"), H)), r2(v.get("pe")), r2(v.get("pb")), r2(v.get("ps")), r2(v.get("price"))]
            if v.get("pe") is not None:
                covered["pe"] += 1
        fc = (raw.get("forecast") or {}).get(code)
        if fc and (fc.get("eps2") is not None or fc.get("eps3") is not None):
            s["f"] = [fc.get("orgs"), fc.get("buy"), fc.get("add"), r2(fc.get("eps2")), r2(fc.get("eps3")),
                      r2(fc.get("eps4")), fc.get("aimMax"), fc.get("aimMin")]
            covered["fc"] += 1
        last = s["q"][-1] if s["q"] else None
        if last and last[1] is not None:
            covered["rev"] += 1
        if last and last[6] is not None:
            covered["gm"] += 1
        if last and last[5] is not None:
            covered["roe"] += 1
        if last and last[7] is not None:
            covered["ocf"] += 1
        out[code] = s

    # 行业统计（最新期）
    ind = {}
    groups = {}
    for code, name in industry.items():
        groups.setdefault(name, []).append(code)
    for name, members in groups.items():
        roes, gms, rys, nys, pes, debts = [], [], [], [], [], []
        for c in members:
            q = out[c].get("q") or []
            if not q:
                continue
            last = q[-1]
            if last[5] is not None:
                roes.append(last[5])
            if last[6] is not None:
                gms.append(last[6])
            if last[2] is not None:
                rys.append(last[2])
            if last[4] is not None:
                nys.append(last[4])
            pe = (out[c].get("v") or [None, None])[1]
            if pe is not None and pe > 0:
                pes.append(pe)
            b = out[c].get("b") or []
            if b and b[7] and b[8] is not None and b[7] > 0:
                debts.append(round(b[8] / b[7] * 100, 2))
        ind[name] = dict(n=len(members), roe=r2(median(roes)) if roes else None, gm=r2(median(gms)) if gms else None,
                         revYoy=r2(median(rys)) if rys else None, npYoy=r2(median(nys)) if nys else None,
                         pe=r2(median(pes)) if pes else None, peN=len(pes),
                         debt=r2(median(debts)) if debts else None)

    doc = dict(asOf=raw.get("asOf"), tradeDate=raw.get("tradeDate"), period=quarters[-1], quarters=quarters,
               part="2026-06-30", ind=ind, s=out)
    text = "window.FIN=" + json.dumps(doc, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + ";"
    OUT.write_text(text, encoding="utf-8")
    print("stocks", len(out), "covered", covered)
    print("written", OUT, OUT.stat().st_size, "bytes")
    print("ind sample", {k: ind[k] for k in list(ind)[:3]})


if __name__ == "__main__":
    main()
