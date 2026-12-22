// HiThink Financial-API REST contracts
// https://github.com/Hithink-Tech-Org/Financial-API/tree/main/docs/api/a-share
(() => {
  'use strict';
  const prefix = 'https://fuyao.aicubes.cn/api/a-share/';
  const docs = 'https://github.com/Hithink-Tech-Org/Financial-API';
  const hundredMillionCNY = 1e8;
  const pages = [
    { label: '行情', path: 'prices/snapshot', fields: [
      ['最新价', 'last_price', ' 元'], ['涨跌幅', 'price_change_ratio_pct', '%'],
      ['今开', 'open_price', ' 元'], ['昨收', 'prev_price', ' 元'],
      ['最高价', 'high_price', ' 元'], ['最低价', 'low_price', ' 元'],
      ['成交额', 'turnover', ' 亿元', hundredMillionCNY], ['成交量', 'volume', ' 万股', 1e4]
    ] },
    { label: '估值', path: 'valuations/snapshot', fields: [
      ['市盈率 TTM', 'pe_ttm', ' 倍'], ['市净率 MRQ', 'pb_mrq', ' 倍'],
      ['市销率 TTM', 'ps_ttm', ' 倍'], ['市现率 TTM', 'pcf_ttm', ' 倍']
    ] },
    { label: '利润', path: 'financials/income-statements', fields: [
      ['营业收入', 'operating_income'], ['营业成本', 'operating_costs'],
      ['销售费用', 'sales_fee'], ['管理费用', 'manage_fee'],
      ['研发费用', 'research_and_development_expenses'], ['营业利润', 'operating_profit'],
      ['净利润', 'net_profit'], ['归母净利润', 'parent_holder_net_profit'],
      ['基本每股收益¹', 'basic_eps', '', 1]
    ] },
    { label: '资产负债', path: 'financials/balance-sheets', fields: [
      ['总资产', 'assets_total'], ['流动资产', 'total_current_assets'],
      ['货币资金', 'cash'], ['应收账款', 'accounts_receivable'],
      ['总负债', 'total_debt'], ['股东权益', 'holder_equity_total']
    ] },
    { label: '现金流', path: 'financials/cash-flow-statements', fields: [
      ['经营现金流净额', 'act_cash_flow_net'], ['投资现金流净额', 'invest_cash_flow_net'],
      ['筹资现金流净额', 'financing_cash_flow_net'], ['购建长期资产付现', 'pay_fixed_assets_etc_cash'],
      ['现金及等价物净增加额', 'cash_equivalents_net_addition']
    ] }
  ];
  let key = '', active = null, view = null;
  const abort = () => { if (active) active.abort(); active = null; };
  const el = (tag, cls, text) => {
    const item = document.createElement(tag);
    if (cls) item.className = 'ht-' + cls;
    if (text != null) item.textContent = text;
    return item;
  };
  const btn = (title, action, cls = 'plain') => {
    const button = el('button', cls, title);
    button.type = 'button';
    button.onclick = action;
    return button;
  };
  const link = (title, href) => {
    const a = el('a', '', title);
    Object.assign(a, { href, target: '_blank', rel: 'noopener noreferrer' });
    return a;
  };
  const two = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function readable(value, unit = '', divisor = hundredMillionCNY) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
    const n = value / divisor;
    const str = n !== 0 && Math.abs(n) < 0.005 ? n.toLocaleString('zh-CN', { maximumSignificantDigits: 3 }) : two.format(n);
    return str + unit;
  }
  function date(value, includeTime) {
    if (!(value > 0) || !Number.isFinite(new Date(value).getTime())) return '时间未提供';
    return new Date(value).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
      ...(includeTime && { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    });
  }
  const errors = {
    2001: '密钥未通过验证，请核对后重试。',
    2003: '密钥无效或没有访问权限，请到同花顺管理页核对。',
    2004: '当前账号没有这项数据的访问权限。',
    3001: '未查到对应证券。', 3002: '这项数据还未就绪，请稍后查询。',
    3004: '这只证券暂不支持该查询。', 4001: '查询太频繁，请稍后再试。',
    5001: '同花顺服务暂不可用。', 5002: '同花顺查询超时，请稍后重试。', 5003: '数据源暂不可用。'
  };

  function showSnapshot(out, item, data, page) {
    const list = el('div', 'snapshot');
    for (const [label, id, unit, scale = 1] of page.fields) {
      const box = el('div');
      box.append(el('span', '', label), el('strong', '', readable(item[id], unit, scale)));
      list.append(box);
    }
    out.append(list, el('p', 'hint', '数据时间（北京时间） ' + date(data.timestamp, true)));
    if (page === pages[1]) out.append(el('p', 'hint', 'TTM 取过去 12 个月，MRQ 取最近披露期。各项更新时间可能不同。'));
  }
  function showFinancial(out, rows, page) {
    const wrap = el('div', 'scroll'), grid = el('table'), top = grid.createTHead().insertRow();
    top.append(el('th', '', '合并报表'));
    for (const item of rows) {
      const header = el('th', '', date(item.period_end_ms, false));
      header.title = '披露日 ' + date(item.report_date_ms, false);
      top.append(header);
    }
    const body = grid.createTBody();
    for (const [label, id, unit, scale] of page.fields) {
      const row = body.insertRow();
      row.append(el('th', '', label));
      for (const item of rows) row.append(el('td', '', readable(item[id], unit, scale)));
    }
    wrap.append(grid);
    out.append(wrap, el('p', 'hint', '金额单位为亿元。' + (page === pages[2] ? '¹ 基本每股收益单位为元/股。' : '') + '表头为报告期末。'));
  }
  function mount(container, code) {
    abort();
    view = container;
    const root = el('div', 'panel');
    container.replaceChildren(root);
    if (!/^[034689]\d{5}$/.test(String(code))) {
      root.append(el('p', 'error', '请先选择一只沪深北 A 股。'));
      return;
    }
    const thscode = code + (/^6/.test(code) ? '.SH' : /^[03]/.test(code) ? '.SZ' : '.BJ');
    let selected = 0, period = 'annual';
    const header = el('div', 'bar'), tabs = el('div', 'tabs'), body = el('div', 'content');
    body.setAttribute('aria-live', 'polite');
    header.append(el('strong', '', thscode), link('官方接口文档 ↗', docs + '/tree/main/docs/api/a-share'));
    const buttons = pages.map(({ label }, i) => btn(label, () => {
      selected = i;
      refresh();
    }, 'tab'));
    tabs.append(...buttons);
    root.append(header, tabs, body);
    root.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
    function login(issue) {
      const prompt = el('div', 'login'), line = el('div', 'line');
      const input = el('input');
      Object.assign(input, { type: 'password', placeholder: '输入个人 API Key', autocomplete: 'off', spellcheck: false });
      input.setAttribute('aria-label', '同花顺 API Key');
      const note = el('p', 'error', issue);
      note.hidden = !issue;
      const go = () => {
        const supplied = input.value.trim();
        if (!/^[\x21-\x7E]+$/.test(supplied)) {
          note.textContent = '请输入有效的同花顺 API Key。';
          note.hidden = false;
          input.focus();
          return;
        }
        key = supplied;
        input.value = '';
        refresh();
      };
      input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } };
      line.append(input, btn('连接并查询', go, 'go'));
      prompt.append(el('strong', '', '用自己的同花顺账号查数据'), el('p', 'hint', '登录同花顺，创建一个 API Key，再粘贴到下方。'),
        link('前往同花顺获取密钥 ↗', 'https://fuyao.aicubes.cn/admin/'), line, note,
        el('p', 'hint', '请在可信的个人设备上操作。密钥只发给同花顺，保存在当前页面内存中。刷新页面或清除密钥即可断开。'));
      body.replaceChildren(prompt);
    }
    async function refresh() {
      abort();
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)));
      if (!key) {
        if (!body.querySelector('.ht-login')) login();
        return;
      }
      const page = pages[selected], financial = selected > 1;
      const controls = el('div', 'bar'), out = el('div');
      if (financial) {
        const select = el('select');
        select.setAttribute('aria-label', '报告期');
        select.add(new Option('近 3 期年报', 'annual'));
        select.add(new Option('近 3 个季度末', 'quarterly'));
        select.value = period;
        select.onchange = () => { period = select.value; refresh(); };
        controls.append(select);
      }
      const update = btn('刷新数据', refresh);
      update.disabled = true;
      controls.append(update, btn('清除密钥', () => { key = ''; refresh(); }));
      body.replaceChildren(controls, out);
      out.append(el('p', 'hint', '正在查询同花顺…'));
      const query = new URLSearchParams(financial ? { thscode, period, limit: '3' } : { thscodes: thscode });
      const req = active = new AbortController();
      const timeout = setTimeout(() => req.abort(), 15000);
      try {
        const response = await fetch(prefix + page.path + '?' + query, {
          method: 'GET', headers: { 'X-api-key': key }, cache: 'no-store', credentials: 'omit',
          redirect: 'error', referrerPolicy: 'no-referrer', signal: req.signal
        });
        const payload = await response.json().catch(() => ({}));
        if (req !== active || !root.isConnected) return;
        out.replaceChildren();
        const { code: status, message, data } = payload || {};
        if (response.status !== 200 || status !== 0) {
          const reason = message === 'daily_limited' ? '今日额度已用完，明天再试。' :
            errors[status] || (response.status === 429 ? errors[4001] : '查询失败，请稍后重试。');
          const info = reason + '（' + (Number.isInteger(status) ? '接口码 ' + status : 'HTTP ' + response.status) + '）';
          if (status === 2001 || status === 2003 || response.status === 401) { key = ''; login(info); }
          else out.append(el('p', 'error', info));
          return;
        }
        const rows = (Array.isArray(data?.item) ? data.item : []).filter(r =>
          r?.thscode === thscode && (!financial || (r.currency === 'CNY' && r.period === period)));
        if (!rows.length) return out.append(el('p', 'hint', '这次没有查到对应数据。'));
        if (financial) showFinancial(out, rows, page);
        else showSnapshot(out, rows[0], data, page);
        out.append(el('p', 'hint', '数据来自同花顺金融数据。横线表示未提供。'));
      } catch {
        if (req === active) out.replaceChildren(el('p', 'error', req.signal.aborted ?
          '连接超时，请稍后刷新。' : '未能连接同花顺。请检查网络，稍后刷新。'));
      } finally {
        clearTimeout(timeout);
        update.disabled = false;
        if (active === req) active = null;
      }
    }
    refresh();
  }
  window.addEventListener('pagehide', () => { abort(); key = ''; if (view) view.replaceChildren(); });
  window.HiThink = Object.freeze({ mount });
})();
