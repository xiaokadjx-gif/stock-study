# 数据更新流程

- `python tools/finance.py`：从东方财富数据中心按报告期批量抓取多期财务、资产负债、现金流、估值与一致预期，缓存到 `tools/cache/`（已忽略，不入库）。
- `python tools/build_fin.py`：把缓存压成 `data/fin.js`（估值、趋势、同业分位的数据底座）。
- `python tools/build_deep.py`：生成 `data/deep.js`（六问精读卡，首批 28 家：通信设备 23 家 + 原有 5 家）。
- `python tools/build.py --refresh`：沿用原有流程刷新 `data/stocks.js`（行情、业绩、分项、财报链接）。
- 季报季顺序：build.py → finance.py → build_fin.py；新财报发布后 `build_fin.py` 中 `part` 的半年报口径与 `build.py --part` 同步。
