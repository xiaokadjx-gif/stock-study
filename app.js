(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name,size=18)=>`<i data-lucide="${name}" width="${size}" height="${size}" aria-hidden="true"></i>`;
const ic=()=>lucide.createIcons({attrs:{'stroke-width':1.75}});
const btn=(act,label,cls='',value='',title='')=>`<button type="button" data-do="${act}" data-v="${esc(value)}" class="${cls}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${label}</button>`;
const link=(url,title,cls='')=>`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}" class="${cls}">${title}</a>`;
const cash=n=>n==null?'—':n.toLocaleString('zh-CN',{maximumFractionDigits:2,minimumFractionDigits:2});
const pct=n=>n==null?'—':(n>0?'+':'')+n.toFixed(2)+'%';
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const nextDate=n=>{let d=new Date();d.setDate(d.getDate()+n);return dateKey(d)};
const day=dateKey(), key='longtou-study/v1', A=DATA.stocks, db=Object.fromEntries(A.map(s=>[s.code,s])), first=['600519','300750','600036','002594','688981'].filter(c=>db[c]);
const period=p=>p.slice(0,4)+' 年'+({'03-31':'一季度','06-30':'上半年','09-30':'前三季度','12-31':'全年'}[p.slice(-5)]||'');
const prior=p=>(Number(p.slice(0,4))-1)+p.slice(4);
const exchange=s=>/^6/.test(s.code)?'SH':/^[03]/.test(s.code)?'SZ':'BJ';
const mk=s=>s.code+'.'+exchange(s);
const fy=period(DATA.period),half=period(DATA.part);
const emptyState=()=>({size:5,history:{},items:{},daily:[],date:'',mix:0,theme:'light'});
let st=emptyState(),toastId,timer,modal=$('#modal'),quiz=null;
try{st={...st,...JSON.parse(localStorage.getItem(key)||'{}')}}catch{}
function toast(msg){let el=$('#toast');el.textContent=msg;el.classList.add('on');clearTimeout(toastId);toastId=setTimeout(()=>el.classList.remove('on'),3100)}
function save(){try{localStorage.setItem(key,JSON.stringify(st))}catch{toast('浏览器未能保存，请先导出学习记录。')}}
const state=c=>st.items[c]||{},edit=c=>st.items[c]??={};
const mastered=c=>state(c).level>=2, due=c=>state(c).due&&state(c).due<=day;
const finished=c=>state(c).last===day,known=()=>A.filter(s=>mastered(s.code)).length;
const shuffle=a=>{a=[...a];for(let i=a.length-1;i;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function makeDaily(remix=false){
 const keep=remix?st.daily.filter(finished):[],skip=new Set(remix?st.daily:[]);
 const all=A.map(s=>s.code),over=all.filter(c=>due(c)&&!finished(c)).sort((a,b)=>state(a).due.localeCompare(state(b).due));
 const todo=[...new Set([...first,...all])].filter(c=>!state(c).last&&!skip.has(c));
 const drill=remix?[]:over.slice(0,Math.ceil(st.size/2));
 const fresh=remix?shuffle(todo):todo;
 const rest=all.filter(c=>!skip.has(c)).sort((a,b)=>(state(a).due||'').localeCompare(state(b).due||''));
 st.daily=[...new Set([...keep,...drill,...fresh,...over,...rest,...all])].filter(c=>db[c]).slice(0,st.size);
 st.date=day;st.focus=st.daily.find(c=>!finished(c))||st.daily[0];save()
}
if(st.date!==day||st.daily.length!==st.size||st.daily.some(c=>!db[c]))makeDaily();
let focus=db[st.focus]?st.focus:st.daily[0],page='home',tab='read',returnTo='',filter={q:'',sector:'',industry:'',type:'',sort:'cap'},rev='due',limit=36;
const nav=[['home','今日学习','book-open'],['atlas','公司库','layout-grid'],['review','复习本','history'],['library','资料库','folder-open']];
function header(){
 document.documentElement.dataset.theme=st.theme;
 $('#head').innerHTML=`<button data-do="home" class="brand"><img src="assets/mark.svg" alt="">龙头研习社</button>
 <nav>${nav.map(([id,text,i])=>btn(id,icon(i,17)+text,((page==='company'?returnTo:page)===id?'active':'')+(id==='review'&&A.some(s=>due(s.code))?' dot':''))).join('')}${btn('replay',icon('chart-line',17)+'交易回顾')}</nav>
 <div class="tools">${btn('search',icon('search',17)+'<span>搜索公司 / 代码</span><kbd>/</kbd>','search','','搜索公司')}
 ${btn('theme',icon(st.theme==='dark'?'sun':'moon',19),'round','','切换深浅色')}
 ${btn('settings',icon('settings-2',20),'round','','学习设置与备份')}</div>`;
 $('#footer').innerHTML=`<div>沪深北 A 股 · 总市值 ≥ 200 亿元 <span>数据截至 ${FIN.tradeDate||DATA.asOf}</span></div><div>${btn('sources','数据说明')}${btn('settings','备份与设置')}${link('https://github.com/xiaokadjx-gif/stock-study','GitHub '+icon('arrow-up-right',14))}</div>`
}
function hero(){
 const d=new Date(),n=known();
 return `<div class="hero shell"><div class="art"></div><div class="intro"><div class="eyebrow">${icon('calendar-days',16)} ${d.getFullYear()} 年 ${d.getMonth()+1} 月 ${d.getDate()} 日 <span></span> 星期${'日一二三四五六'[d.getDay()]}</div>
 <h1>今天，读懂 <em>${st.size}</em> 家公司</h1>
 <div class="pace">累计掌握 <strong>${n}</strong> / ${A.length} 家 <div class="track"><i style="width:${(100*n/A.length).toFixed(1)}%"></i></div><span>${(100*n/A.length).toFixed(1)}%</span></div></div></div>`
}
function queue(){
 const done=st.daily.filter(finished).length;
 return `<aside><section class="panel daily"><div class="between"><h2>今日清单 <small>${done} / ${st.size}</small></h2>${btn('shuffle',icon('shuffle',15)+'换一组','muted')}</div>
 <div class="dailyList">${st.daily.map((c,i)=>{const s=db[c];return btn('select',`<b>${finished(c)?icon('check',17):String(i+1).padStart(2,'0')}</b><strong>${esc(s.name)}</strong><span>${due(c)?'待复习':esc(s.industry)}</span>${icon('chevron-right',16)}`, (c===focus?'current ':'')+(finished(c)?'done':''),c)}).join('')}</div>
 ${btn('quiz',icon('list-checks',19)+'随堂测验 <span>·</span> '+st.daily.length+' 题','outline full')}</section>
 ${oralCard()}</aside>`
}
function oralCard(){
 const wave=[6,10,14,8,12,23,36,22,12,21,42,61,52,23,13,26,40,31,21,16,8,14,26,44,30,20,15,26,16,7,11,5];
 return `<section class="voice"><div class="waves" aria-hidden="true">${wave.map(h=>`<i style="height:${h}px"></i>`).join('')}</div><div>${icon('mic',19)} 开口练习</div><h2>用 1 分钟讲清这家公司</h2>${btn('oral','开始练习 '+icon('arrow-right',16),'light')}</section>`
}
function top(s){
 const c=s.code,f=s.fin;
 const metric=(a,v,y)=>`<div><small>${a}</small><div class="figure">${cash(v)} <small>亿</small>${y!=null?`<span class="change ${y>0?'up':y<0?'down':''}" title="同比">${pct(y)}</span>`:''}</div></div>`;
 return `<div class="top"><div class="between banner"><div class="stockTitle"><h2>${esc(s.name)}</h2><span class="code">${mk(s)}</span><span class="chip">${esc(s.industry)}</span></div><div class="actions">
 ${btn('fav',icon('bookmark',19),'round '+(state(c).fav?'saved':''),c,state(c).fav?'取消收藏':'收藏公司')}
 ${btn('replay',icon('chart-no-axes-combined',16)+'交易回顾','reportbtn')}${btn('report',icon('file-text',16)+'财报原文'+icon('chevron-down',14),'reportbtn')}</div></div>
 <div class="metrics">${metric('总市值',s.cap)}${metric(fy+(s.industry==='银行'?'营业收入':'营业总收入'),f.revenue,f.revYoy)}${metric(fy+'归母净利润',f.profit,f.profitYoy)}</div></div>`
}
const cases={
'贵州茅台':'52–54|酒厂发货、经销商打款和消费者开瓶，在哪一步可能出现错位？|把一批价和渠道库存放在一起看。如果发货增加、批价走低且库存变厚，增长可能来自渠道压货。再查合同负债和销售收现。',
'山西汾酒':'55–57|省外增长靠多开网点，还是老店卖得更快？|比较省外收入和经销商净增速度。若单商收入下降，继续核对渠道库存和青花系列的实际成交价。',
'宁德时代':'15–18|电池降价时，卖得更多能不能多赚钱？|把电池销量和每度电毛利分开。先比较碳酸锂降价与电芯调价的时间差，再看储能业务占比是否改变了整体毛利率。',
'比亚迪':'37–39|混动车降价能靠销量补回来吗？|用汽车业务毛利除以同期销量粗估单车毛利。再看出口和高价车型占比，判断改善来自降本还是车型结构。分部还含相关产品，估算有偏差。',
'阳光电源':'8–11|出口回升，逆变器订单就回暖了吗？|把逆变器出口额拆成数量和单价。对照海外渠道库存和公司回款，排除经销商短期补货的影响。',
'先导智能':'22–24|电池厂宣布扩产，设备商何时能收到钱？|沿招标、预收、发货和验收逐步核对。合同负债上升但发出商品积压，可能是验收变慢。',
'北方华创':'40–42|新设备送进晶圆厂，离批量收入有多远？|区分送样、通过验证和重复采购。观察同一客户是否从一种工艺扩到多种工艺，再对照存货和应收款。',
'立讯精密':'46–48|手机出货下滑，供应商收入为何还可能增长？|拆成终端销量、单机配套价值和供应份额。再比较模组与组装的利润率，检查收入增长有没有换来更多毛利。',
'东方财富':'70–72|交易活跃与基金热销，哪一项对利润影响更持久？|券商业务看成交额、佣金率与份额，基金代销看保有规模和费率。区分新发基金短期放量和持续收费。',
'中国中免':'58–60|客流回来后，利润为什么未必同步回来？|拆成进店人数、购买比例和客单价。比较折扣、租金和毛利率，看获客成本有没有吃掉新增收入。',
'安井食品':'61–63|经销商增加，能说明产品更好卖了吗？|比较单商收入与终端动销，再看冷链周转和产能利用率。新工厂爬坡期间，固定成本可能摊薄得慢。',
'亿纬锂能':'25–27|不同电池业务能否用同一套估值？|分开看消费、动力与储能电池的客户、销量和毛利，再扣除投资收益，核对主业贡献。',
'福莱特':'1–3|光伏装机增加，玻璃厂为什么仍会承压？|比较窑炉新增供给与组件需求，再核对玻璃售价、纯碱和燃料成本，判断每平方米利润。',
'福斯特':'4、5、7|胶膜涨价时，企业赚到的是加工费还是库存收益？|按单位面积比较胶膜售价与树脂成本。观察原料回落后毛利能否保持。',
'迈为股份':'12–14|电池技术换代何时能带来设备收入？|从客户中试效率走到量产良率，再看订单与验收。技术路线有优势，也可能受制于每瓦成本。',
'保利发展':'67–69|销售改善多久才能体现在利润表里？|把签约、回款和交付结转分开看，再追溯交付项目当年的拿地成本。'
};
function lesson(s){
 const l=DATA.lenses[s.industry]||['客户为什么选它？','价格下降时谁承担成本？','比较收入、利润与现金流。'];
 const [id,q,test]=(cases[s.name]||'').split('|');
 const sample=s.parts[0];
 return '<div class="section yc"><small>远川投学苑 · '+(id?'公司案例课第 '+id+' 期 · 延伸练习':'行业课方法迁移 · '+esc(s.industry))+'</small><h2>'+esc(q||l[0])+'</h2><h3>先找付钱的人</h3><p>'+esc(sample?'从“'+sample.item+'”出发。':'从'+s.name+'的主营业务出发。')+'谁在使用，谁在付款？如果明天涨价，客户最容易换成什么？</p><h3>沿产业链找利润</h3><p>'+esc(test||l[2])+'</p><h3>换个立场追问</h3><p>'+esc(l[1])+'</p><details><summary>展开 1 分钟复述提纲</summary>先讲客户需要什么，再解释公司凭什么留住利润。引用一个有期间的财报数字，最后说清哪条证据会让你改判。</details>'+btn('replay','回到当时做一次决策 →','primary')+'</div>'
}
function replay(code=focus,blind=false){
 const s=db[code], [offset,prices]=HIST.p[code], rows=prices.map((v,i)=>[HIST.d[i+offset],v]).filter(x=>x[1]),N=rows.length-1;
 const day=i=>rows[i][0],price=i=>rows[i][1],index=d=>rows.findIndex(x=>x[0]>=d);
 const events=[...s.reports.map(r=>[r.date,r.title,r.url]),...HIST.e[code]||[]].map(([d,t,u])=>({d,t,u,i:index(d)})).filter(e=>e.i>=0&&e.d>=day(0));
 for(let i=1;i<=N;i++){let r=100*(price(i)/price(i-1)-1);if(Math.abs(r)>=7)events.push({i,d:day(i),t:'收盘异动 '+pct(r)})}
 events.sort((a,b)=>b.i-a.i);
 const k='study-trade-v1:'+code,fmt=n=>pct(100*(n-1));
 let log=[],start=N,i=N,weight=0;
 function reset(n){i=start=Math.max(0,Math.min(n,N));weight=0;log=[]}
 function restore(){let old=JSON.parse(localStorage.getItem(k)||'null');if(!old)return;start=old.start;i=old.i;log=old.log;weight=old.weight}
 if(blind)reset(Math.floor(N*(.15+.6*Math.random())));
 function draw(){
 const full=start===N, a=price(i), held=a/price(start), nav=log.at(-1)?.nav||1;
 const visible=events.filter(e=>e.i<=i);
 let begin=Math.max(0,Math.min(i-110,start-8)),values=rows.slice(begin,i+1).map(x=>x[1]),lo=Math.min(...values),hi=Math.max(...values);
 const x=j=>54+680*(j-begin)/Math.max(1,i-begin),y=v=>26+143*(hi-v)/(hi-lo||1);
 const points=values.map((v,j)=>x(begin+j)+','+y(v)).join(' ');
 const ticks=[hi,(hi+lo)/2,lo].map(v=>'<path d="M54 '+y(v)+'H740" stroke="var(--line)"/><text x="1" y="'+(y(v)+4)+'">'+v.toFixed(1)+'</text>').join('');
 const markers=visible.map((e,j)=>e.i<begin?'':'<circle cx="'+x(e.i)+'" cy="'+y(price(e.i))+'" r="5" fill="'+(e.u?'#c34e34':'#c1923d')+'" stroke="var(--paper)" data-event="'+j+'"><title>'+esc(e.d+' '+e.t)+'</title></circle>').join('');
 const chart='<svg viewBox="0 0 760 200" class="priceplot">'+ticks+'<polyline points="'+points+'" fill="none" stroke="currentColor" stroke-width="2.3"/>'+markers+'<text x="54" y="195">'+day(begin)+'</text><text x="666" y="195">'+day(i)+'</text></svg>';
 const decisions=log.map(t=>'<tr><td>'+day(t.from)+' → '+day(t.to)+'</td><td>'+t.w+'%</td><td>'+fmt(t.nav)+'</td><td>'+esc(t.reason)+'</td></tr>').reverse().join('');
 const data=visible.map((e,j)=>'<div id="evt'+j+'" class="ev '+(e.u?'':'move')+'"><small>'+e.d+(e.d===day(e.i)?'':' → '+day(e.i))+'</small>'+(e.u?link(e.u,esc(e.t)+' ↗'):esc(e.t))+'<b>'+(!e.i?'—':pct((price(e.i)/price(e.i-1)-1)*100))+'</b>'+btn('before','事前练习','',e.i)+'</div>').join('');
 pop(s.name+' · 交易回顾', '<div class="bar"><input id="pick" list="names" placeholder="换公司 · 输入代码或简称"><datalist id="names">'+A.map(z=>'<option value="'+z.code+'">'+esc(z.name)+'</option>').join('')+'</datalist><input type="date" id="when" value="'+day(i)+'" min="'+day(0)+'" max="'+day(N)+'">'+btn('blind','随机盲测','outline')+btn('resume','我的复盘','outline')+btn('all','全景','outline')+'</div>'+
 '<div class="between"><h3>'+day(i)+'　'+a.toFixed(2)+' 元</h3><small>前复权收盘价 · '+(full?'全景回顾':'历史模拟')+'</small></div>'+chart+
 '<div class="between"><small>🔴 公司披露　🟠 单日涨跌 ≥ 7%</small><small>点图中圆点定位事件</small></div>'+
 (full?'<p>选日期或点“事前练习”，先隐藏后续行情，再决定仓位。</p>':'<div class="sim">从 '+day(start)+' 起　策略 <b>'+fmt(nav)+'</b>　持有 <b>'+fmt(held)+'</b>　差额 '+((nav-held)*100).toFixed(2)+' 个百分点</div>')+
 (!full&&i<N?'<input id="why" class="full" placeholder="写下理由，什么证据会让你改判？"><div class="bar">仓位<select id="pos">'+[0,25,50,75,100].map(v=>'<option value="'+v+'" '+(weight===v?'selected':'')+'>'+v+'%</option>').join('')+'</select>'+btn('step','下个交易日','primary',1)+btn('step','前进 5 日','outline',5)+btn('step','下一事件','outline',0)+'</div>':'')+
 (log.length?'<details '+(i===N?'open':'')+'><summary>决策流水 · '+log.length+' 笔</summary><table><tr><th>持有区间</th><th>仓位</th><th>累计</th><th>理由</th></tr>'+decisions+'</table>'+btn('exportR','导出记录','outline')+'</details>':'')+
 '<h3>事件日历 · '+visible.length+'</h3><small>显示披露日及对应首个有报价日的涨跌幅。同步变化不代表因果。</small><div class="calendar">'+(data||'截至当前没有已收录事件。')+'</div><small>来源为'+(code==='920045'?'东方财富':'腾讯行情')+'和巨潮资讯。定期报告及部分公司公告节选，非完整新闻。前复权序列含事后调整，模拟按当前收盘调仓并持有到下一决策点，现金零收益，不另计分红、税费或滑点。仅保留每家公司最近一次推演。</small>','desk');
 $('#when').onchange=e=>{if(e.target.value){let n=index(e.target.value);reset(n<0?N:n);draw()}};
 $('#pick').onchange=e=>{let z=A.find(v=>[v.code,v.name].includes(e.target.value.trim()));if(z)replay(z.code)};
 $$('.desk [data-event]').forEach(el=>el.onclick=()=>{let z=$('#evt'+el.dataset.event);z.scrollIntoView({block:'nearest'});z.animate([{background:'var(--tint)'},{background:'transparent'}],2000)});
 $$('.desk [data-do]').forEach(el=>el.onclick=()=>{
 const action=el.dataset.do,v=+el.dataset.v;
 if(action==='blind')return replay(A.filter(z=>HIST.p[z.code][1].length>160)[Math.floor(Math.random()*A.filter(z=>HIST.p[z.code][1].length>160).length)].code,true);
 if(action==='step'){
 let to=v?Math.min(i+v,N):Math.min(N,...events.filter(e=>e.i>i).map(e=>e.i));
 weight=+$('#pos').value;log.push({from:i,to,w:weight,reason:$('#why').value,nav:nav*(1+weight/100*(price(to)/a-1))});i=to;localStorage.setItem(k,JSON.stringify({start,i,weight,log}));
 }else if(action==='before')reset(v-1);
 else if(action==='all')reset(N);
 else if(action==='resume'){if(!localStorage.getItem(k)){el.textContent='暂无记录';return}restore()}
 else if(action==='exportR'){let a=document.createElement('a');a.download=code+'-复盘.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(log.map(r=>({...r,from:day(r.from),to:day(r.to)})),null,2)]));a.click();return}
 else return;
 draw()
 })
 }
 draw()
}

function tabs(){
 return `<div class="tabs">${[['read','公司速读'],['lesson','远川研习'],['stats','财务拆解'],['notes','笔记与资料'],['api','同花顺数据']].map(([id,label])=>btn(id==='api'?'api':'tab',label+(id==='notes'?'<sup id="counter"></sup>':id==='api'?icon('arrow-up-right',14):''),(tab===id?'active ':'')+(id==='api'?'api':''),id)).join('')}</div>`
}
function countFiles(){const count=window.Library?.count(focus)||0;if($('#counter'))$('#counter').textContent=(count||state(focus).note)?' '+(count+(state(focus).note?1:0)):''}
window.addEventListener('librarychange',countFiles);

const FIN=window.FIN||{s:{},ind:{},quarters:[]},DEEP=window.DEEP||{};
A.forEach(s=>{const v=((FIN.s||{})[s.code]||{}).v;if(v&&v[0]!=null)s.cap=v[0]});
const FX=c=>(FIN.s||{})[c]||null;
const lq=c=>{const x=FX(c);return x&&x.q&&x.q.length?x.q[x.q.length-1]:null};
const qLabel=FIN.period?period(FIN.period):'';
const fmt=(v,d=1)=>v==null?'—':Number(v).toLocaleString('zh-CN',{minimumFractionDigits:0,maximumFractionDigits:d});
const growth=(cur,prev)=>cur!=null&&prev!=null&&prev>0?(cur/prev-1)*100:null;
const indPeers=s=>A.filter(t=>t.industry===s.industry);
const indStat=s=>(FIN.ind||{})[s.industry]||{};
function rankIn(s,get){const vals=indPeers(s).map(get).filter(v=>v!=null);const v=get(s);if(v==null||vals.length<2)return null;return [vals.filter(x=>x>v).length+1,vals.length]}
function autoVal(s){
 const x=FX(s.code)||{},v=x.v||[],f=x.f||null,ind=indStat(s);
 if(!v.length)return '暂无估值数据。';
 const pe=v[1],posPe=indPeers(s).map(t=>{const vv=(FX(t.code)||{}).v;return vv&&vv[1]>0?vv[1]:null}).filter(z=>z!=null);
 let t=`${FIN.tradeDate||DATA.asOf} 收盘 ${v[4]!=null?fmt(v[4],2)+' 元':'—'}，总市值 ${fmt(v[0],0)} 亿元，`;
 t+=pe==null?'PE 暂缺':(pe<=0?'PE_TTM 为负（亏损）':`PE_TTM ${fmt(pe,1)} 倍`+(ind.pe!=null?`（行业正 PE 中位数 ${fmt(ind.pe,1)} 倍，${posPe.length} 家中由低到高第 ${posPe.filter(z=>z<pe).length+1}`:'')+(ind.pe!=null?`）`:''))+(pe>0&&ind.pe!=null?'':'');
 if(v[2]!=null)t+=`，PB ${fmt(v[2],2)}`;
 t+='。';
 if(f){const eps=[f[3],f[4],f[5]],yrs=['2026','2027','2028'];
  const pef=eps.map((e,i)=>e!=null&&v[4]!=null&&e>=0.05&&v[4]/e<300?`${yrs[i]} 年 ${fmt(e,2)} 元（PE ${fmt(v[4]/e,1)} 倍）`:null).filter(Boolean);
  if(pef.length){t+=`${f[0]??'—'} 家机构覆盖${f[1]!=null?`（买入 ${f[1]}、增持 ${f[2]??0}）`:''}，一致预期 EPS ${pef.join('、')}`+(f[6]!=null&&f[7]!=null&&f[6]>0?`，目标价 ${fmt(f[7],0)} 到 ${fmt(f[6],0)} 元`:'')+'。';}
  else t+='暂无有效机构一致预期。';}
 else t+='暂无机构一致预期。';
 return t;
}
function facts(s){
 if(s.code==="601988"){const z=special[s.code];return {business:z[0],strong:z[1],risk:z[2],watch:z[3],ask:"为什么利息净收入增长，净息差却未必走高？",cite:"2026 三季报第 2、7、8、11 页"}}
 if(DEEP[s.code]){const d=DEEP[s.code];return {deep:true,business:d.biz,strong:d.moat,growth:d.growth,risk:d.bear,watch:d.watch,val:autoVal(s)+(d.valNote||''),ask:d.ask||'',cite:d.cite||''}}
 if(DATA.featured[s.code])return DATA.featured[s.code];
 return autoFacts(s);
}
function autoFacts(s){
 const x=FX(s.code)||{},q=lq(s.code),b=x.b||[],c=x.c||[],ar=x.a||[],a={0:2025,8:NINE[s.code][4]?.[4]},ind=indStat(s),p=s.parts[0],fin=s.sector==='金融';
 const lens=DATA.lenses[s.industry]||['','',''];
 let biz=s.business||'';
 if(biz.length>104){let k=biz.slice(0,100).search(/[。；]/);biz=k>16?biz.slice(0,k):biz.slice(0,92)+'…'}
 if(s.industry==='银行')biz='银行吸收存款、发放贷款和投资，赚取利差，也通过结算、托管和财富管理等服务收取手续费';
 let ptxt='';
 if(p){
  const pg=growth(p.amount,p.priorAmount);
  ptxt=`${half}，${p.item}收入 ${cash(p.amount)} 亿元，占分项收入的 ${p.share}%`+(pg!=null?`，同比 ${pct(pg)}`:'')+(!fin&&p.gross!=null?`，毛利率 ${p.gross}%`+(p.priorGross!=null?`（上年同期 ${p.priorGross}%）`:''):'')+'。';
 }
 const business=(biz?biz+(biz.endsWith('…')?'':'。'):'')+ptxt;
 const finance=(q&&q[2]!=null&&q[4]!=null)?`${qLabel}，营收同比 ${pct(q[2])}，归母净利润同比 ${pct(q[4])}。`:'';
 if(!q)return {business,strong:lens[0],risk:finance+lens[1],watch:lens[2],ask:`${s.name}靠什么赚钱？`,cite:''};
 const sb=[];
 if(q[5]!=null){const r=rankIn(s,t=>{const v=lq(t.code);return v?v[5]:null});sb.push(`${qLabel}加权 ROE ${q[5]}%`+(r&&r[1]>=4&&ind.roe!=null?`，行业 ${r[1]} 家中排第 ${r[0]}，中位数 ${ind.roe}%`:''));}
 if(q[6]!=null&&!fin){const r=rankIn(s,t=>{const v=lq(t.code);return v?v[6]:null});sb.push(`销售毛利率 ${q[6]}%`+(r&&r[1]>=4&&ind.gm!=null?`，行业 ${r[1]} 家中排第 ${r[0]}，中位数 ${ind.gm}%`:''));}
 if(p&&p.gross!=null&&p.priorGross!=null&&!fin){const dg=p.gross-p.priorGross;if(Math.abs(dg)>=0.3)sb.push(`上半年 ${p.item}毛利率从 ${p.priorGross}% 变为 ${p.gross}%，${dg>0?'提高':'下降'} ${Math.abs(dg).toFixed(1)} 个百分点`);}
 if(q[2]!=null&&ind.revYoy!=null&&ind.n>=4)sb.push(`营收同比 ${pct(q[2])}，行业中位数 ${pct(ind.revYoy)}`);
 const strong=sb.length?sb.slice(0,3).join('；')+'。':lens[0];
 const rb=[],flag={};
 const rg=growth(b[0],b[1]),ig=growth(b[2],b[3]),dr=b[7]&&b[8]!=null?b[8]/b[7]*100:null,asset=b[7]||0,recvMat=b[0]!=null&&asset>0&&b[0]/asset>=0.03,invMat=b[2]!=null&&asset>0&&b[2]/asset>=0.03;
 if(q[3]!=null&&q[3]<=0){rb.push(`归母净利润 ${fmt(q[3],2)} 亿元，${q[3]<0?'仍亏损':'接近盈亏平衡'}`);flag.loss=1}
 if(!fin){
  if(q[8]!=null&&q[8]<60){rb.push(`经营现金流净额 ${fmt(c[0],2)} 亿元，只有归母净利润的 ${q[8].toFixed(1)}%`+(a&&a[10]!=null?`（${a[0]} 年前三季度 ${a[10].toFixed(1)}%）`:''));flag.cash=1}
  if(recvMat&&rg!=null&&rg>0&&q[2]!=null&&rg-q[2]>15){rb.push(`应收账款 ${fmt(b[0],2)} 亿元，同比 ${pct(rg)}，快于营收 ${pct(q[2])}`);flag.recv=1}
  else if(invMat&&ig!=null&&ig>0&&q[2]!=null&&ig-q[2]>15){rb.push(`存货 ${fmt(b[2],2)} 亿元，同比 ${pct(ig)}，快于营收 ${pct(q[2])}`);flag.inv=1}
  if(q[6]!=null&&a&&a[8]!=null&&q[6]<a[8]-2){rb.push(`毛利率 ${q[6]}%，比 ${a[0]} 年前三季度 ${a[8]}% 低 ${(a[8]-q[6]).toFixed(1)} 个百分点`);flag.gm=1}
  if(dr!=null&&ind.debt!=null&&dr-ind.debt>15){rb.push(`资产负债率 ${dr.toFixed(1)}%，高于行业中位数 ${ind.debt}%`);flag.debt=1}
  if(q[4]!=null&&q[2]!=null&&q[4]<q[2]-10){rb.push(`归母净利润同比 ${pct(q[4])}，慢于营收 ${pct(q[2])}`);flag.growth=1}
 }else{
  if(q[4]!=null&&q[2]!=null&&q[4]<q[2]-5){rb.push(`利润增速比营收慢 ${(q[2]-q[4]).toFixed(1)} 个百分点`);flag.growth=1}
  if(q[5]!=null&&ind.roe!=null&&ind.n>=4&&q[5]<ind.roe){rb.push(`加权 ROE ${q[5]}%，低于行业中位数 ${ind.roe}%`);flag.roe=1}
  if(q[6]!=null&&a&&a[8]!=null&&q[6]<a[8]-1){rb.push(`毛利率 ${q[6]}%，比 ${a[0]} 年前三季度 ${a[8]}% 低 ${(a[8]-q[6]).toFixed(1)} 个百分点`);flag.gm=1}
 }
 if(q[2]!=null&&q[2]<0){rb.push(`营收同比 ${pct(q[2])}，收入还在收缩`);flag.shrink=1}
 const pev=(x.v||[])[1];
 if(!fin&&q[8]!=null&&q[8]>=60&&q[8]<90){rb.push(`经营现金流净额相当于归母净利润的 ${q[8].toFixed(1)}%，回款略慢于利润`);flag.cash2=1}
 if(q[5]!=null&&ind.roe!=null&&ind.n>=4&&q[5]<ind.roe&&!flag.roe&&!flag.growth){rb.push(`加权 ROE ${q[5]}%，低于行业中位数 ${ind.roe}%`);flag.roe=1}
 if(!fin&&q[6]!=null&&ind.gm!=null&&ind.n>=4&&q[6]<ind.gm-5){rb.push(`毛利率 ${q[6]}%，低于行业中位数 ${ind.gm}%`);flag.gmlow=1}
 if(pev!=null&&pev>0&&ind.pe!=null&&pev>ind.pe*2.5){rb.push(`PE_TTM ${fmt(pev,1)} 倍，高于行业中位数 ${fmt(ind.pe,1)} 倍`);flag.val=1}
 if(q[2]!=null&&q[2]>80){rb.push(`营收同比 +${pct(q[2])}，高增速在下一期面对更高基数`);flag.base=1}
 const risk=finance+(rb.length?rb.slice(0,2).join('；')+'。':lens[1]);
 let watch=lens[2];
 if(flag.loss&&!flag.cash)watch=`下一份财报看归母净利润能否转正（${qLabel} ${fmt(q[3],2)} 亿元），查合并利润表。`;
 else if(flag.cash)watch=`下一份财报看经营现金流净额能否回到归母净利润的 70% 以上（${qLabel} ${q[8].toFixed(1)}%），查合并现金流量表经营活动产生的现金流量净额。`;
 else if(flag.recv)watch=`下一份财报看应收账款增速能否回落到营收增速以下（${qLabel}应收 ${pct(rg)} 对营收 ${pct(q[2])}），查资产负债表应收账款。`;
 else if(flag.inv)watch=`下一份财报看存货增速能否回落到营收增速以下（${qLabel}存货 ${pct(ig)} 对营收 ${pct(q[2])}），查资产负债表存货。`;
 else if(flag.gm)watch=`下一份财报看毛利率能否回到 ${a[8]}% 附近（${qLabel}为 ${q[6]}%），查利润表营业成本。`;
 else if(flag.debt)watch=`下一份财报看资产负债率能否降到行业 ${ind.debt}% 附近（${qLabel}为 ${dr.toFixed(1)}%），查资产负债表总负债与总资产。`;
 else if(flag.growth||flag.shrink)watch=`下一份财报看营收与归母净利润增速能否重新匹配（${qLabel}营收 ${q[2]==null?'—':pct(q[2])}，归母 ${q[4]==null?'—':pct(q[4])}），查合并利润表。`;
 else if(flag.roe)watch=`下一份财报看加权 ROE 能否回到行业中位数 ${ind.roe}% 以上（${qLabel}为 ${q[5]}%）。`;
 else if(flag.cash2)watch=`下一份财报看经营现金流/归母净利润能否回到 90% 以上（${qLabel} ${q[8].toFixed(1)}%），查合并现金流量表。`;
 else if(flag.gmlow)watch=`下一份财报看毛利率能否回到行业 ${ind.gm}% 附近（${qLabel}为 ${q[6]}%），查利润表营业成本。`;
 else if(flag.val)watch=`下一份财报看盈利增速能否消化 ${fmt(pev,1)} 倍 PE（行业中位数 ${fmt(ind.pe,1)} 倍），先核对下一期利润增速。`;
 else if(flag.base)watch=`下一份财报看高增速能否延续（${qLabel}营收 ${pct(q[2])}），同时核对经营现金流是否跟上。`;
 const ask=flag.cash?`${s.name}今年利润有多少变成了现金？${lq(s.code)?'差在哪几项营运资本上？':''}`:`${s.name}这期财报里，最该核实哪一个数字？`;
 return {business,strong,risk,watch,ask:`${s.name}靠什么赚钱？${q[5]!=null?` ROE ${q[5]}% 在同行里算什么水平？`:''}`,cite:`${qLabel}、${period(FIN.part||DATA.part)}分项`};
}
function read(s){
 const f=facts(s);
 if(f.deep){
  const cards=[['briefcase-business','怎么赚钱',f.business],['shield-check','护城河与验证',f.strong],['trending-up','增长来自哪里',f.growth],['triangle-alert','反方：利润的成色',f.risk],['scan-eye','下一份财报看什么',f.watch],['scale','估值与分歧',f.val]];
  return `<div class="points deep">${cards.map(([i,t,b],j)=>`<div class="point p${j%4}"><div class="sym">${icon(i,19)}</div><div><h3><i>0${j+1}</i>${t}</h3><p>${esc(b)}</p></div></div>`).join('')}</div>
  <div class="source">${icon('book-marked',14)} ${btn('report',esc(f.cite||'查看定期报告原文'))}<span>· 精读卡，每个数字可回查财报原文</span></div>`;
 }
 return `<div class="points">${[['briefcase-business','主营业务',f.business],['shield-check','竞争力',f.strong],['triangle-alert','风险与弱点',f.risk],['scan-eye','跟踪看点',f.watch]].map(([i,t,b],j)=>`<div class="point p${j}"><div class="sym">${icon(i,19)}</div><div><h3>${t}</h3><p>${esc(b)}</p></div></div>`).join('')}</div>
 <div class="source">${icon('book-marked',14)} ${btn('report',esc(f.cite||'查看定期报告原文'))}${f.cite?'':'<span>· 行业问题供核验</span>'}</div>`
}
function noData(text){return `<div class="empty">${icon('book-open-check',32)}<p>${text}</p></div>`}
const special={
 '601988':['中国银行向储户和市场融资，再向企业和个人放贷、配置债券，也靠结算等服务收手续费。2026 年前三季度，集团利息净收入 3,596.06 亿元，占营业收入约 68.3%。','同期利息净收入增长 10.38%，非利息收入增长 0.81%。净息差为 1.27%。要解释利息增长，还要看平均生息资产规模，不能仅凭收入推断息差走阔。','9 月末不良贷款率 1.22%，比上年末低 0.01 个百分点，拨备覆盖率却降低 2.07 个百分点至 198.30%。继续核对新增不良和核销，分母扩张也会压低不良率。','招商银行同期净利息收益率 1.82%，9 月末不良率 0.94%。比较贷款定价、负债成本和境内外业务组合，别把息差差距直接归结为经营能力。','第 2、7、8、11 页','600036','第 4–5 页'],
 '600519':['茅台通过批发代理和直销卖酒。前三季度酒类主营收入约 1,308.94 亿元，其中直销 737.74 亿元，占约 56.36%。','卖得更多、吨价提高、销售转向直销，都能改变收入。营业收入 1,309.71 亿元，加利息收入 23.13 亿元，合并营业总收入为 1,332.84 亿元。渠道分析只用酒类主营收入。','营业总收入同比增长 1.82%，归母净利润同比下降 0.25%。直销占比上升也可能来自渠道迁移。终端销量和渠道库存缺少同口径数据，不能断言需求走强。','五粮液同期营业总收入 328.58 亿元，利润表中与营业收入相等。茅台含利息收入。若比较卖酒能力，应另找两家同口径酒类销量和出厂价。','第 1、3、8 页','000858','第 7 页']
};
const models={
 银行:['贷款收益率下行，存款成本不变，资产结构不变','净息差承压','每单位生息资产赚取的利息减少。规模增长仍可能抵消息差下降。','息差必然扩大','不良率必然下降'],
 白酒:['经销商库存增加，批价回落，酒厂发货却增加','发货增长可能透支后续订单','渠道先接货、终端后消费。核对开瓶、补货与回款，才能判断真实需求。','终端销量一定上升','提价空间一定扩大'],
 电池:['电芯降价，原材料成本还没降，销量暂时不变','单位毛利下降','单位售价减去单位成本才是单位毛利。继续核对每度电成本。','销量必然增长','毛利率不变'],
 半导体:['晶圆厂开工率下降，折旧和良率不变','单片分摊折旧上升','同一笔折旧由更少的晶圆承担。看产能利用率和单位制造成本。','总折旧同步减少','单片折旧下降'],
 证券:['成交额增加 10%，佣金率下降 20%，份额不变','经纪佣金收入下降约 12%','佣金收入按成交额乘费率估算，1.1 × 0.8 = 0.88。自营收入另算。','经纪佣金上涨 10%','经纪佣金下降 10%'],
 保险:['续期退保增加，其他因素不变','未来续期保费承压','有效保单减少，后续保费来源收缩。还需核对继续率与退保支出。','新业务价值必然增加','投资收益率直接上升'],
 电力:['电厂上网电价下降，单位成本与电量不变','度电利润下降','电价下降而单位成本未变，售电毛利收窄。','发电量必然增加','度电毛利不变'],
 乘用车:['车型结构不变，售价降幅超过单位成本降幅，原来有正毛利','单车毛利减少','销量增长可能抵消单车利润下滑，需同时核对销量与单车毛利。','单车毛利增加','总利润必然下降'],
 化学制药:['集采后价格减半、销量增长 60%','该产品收入下降 20%','价格与销量相乘，0.5 × 1.6 = 0.8。成本决定利润变化。','该产品收入增加 10%','该产品收入不变']
};
function cite(s,pg=''){
 const r=s.reports?.find(v=>v.title.includes('第三季度'))||s.reports?.[0];
 return r?link(r.url,esc(s.name+' · '+r.title+' '+pg+' · '+r.date+' 披露 ↗'),'ref'):'原文缺失'
}
function basis(s){
 return '<div class="basis">'+cite(s,special[s.code]?.[4])+'<br>2026 年 1–9 月，合并口径，金额为亿元。营收取营业总收入，银行取营业收入。同比对照上年同期。情景和追问供推演。'+(s.reports.length>1?'<br>'+s.reports.slice(1).map(r=>link(r.url,esc(r.title+' · '+r.date+' ↗'))).join('　'):'')+'</div>'
}
function pathCard(s,n=0){
 const h=special[s.code],l=DATA.lenses[s.industry],m=models[s.industry],f=facts(s),p=h?db[h[5]]:indPeers(s).find(z=>z!==s);
 const comp=z=>'<p><b>'+esc(z.name)+'</b>　营收同比 '+pct(z.fin.revYoy)+'　归母净利润同比 '+pct(z.fin.profitYoy)+'</p>';
 const body=[h?.[0]||f.business,h?.[1]||(m?m[0]+'，'+m[1]+'。'+m[2]:l[0]+' '+l[2]),h?.[2]||l[1]+' '+f.risk,h?.[3]||(p?'先比较收入和利润是否同向，再用业务结构解释差异。'+l[0]:'股票池内没有同行，缺少可比数据。'),'不看卡片，向朋友解释客户为什么付钱、哪个变量最影响利润、什么变化会推翻你的判断。再举一家同行说明差别。'][n];
 return '<section class="pathbox"><div class="steps">'+['业务','驱动','风险','同业对比','自己复述'].map((t,j)=>btn('stage',(j+1)+' '+t,j===n?'active':'',j)).join('')+'</div><p>'+esc(body)+'</p>'+(n===3&&p?comp(s)+comp(p)+cite(p,h?.[6]):'')+(n===4?'<textarea id="retell" placeholder="用自己的话写下判断，自动存入本机。">'+esc(state(s.code).retell)+'</textarea><details><summary>核对证据和风险</summary>'+esc(h?.[1]||l[2])+' '+esc(h?.[2]||l[1])+'</details>':'')+basis(s)+'<div class="between">'+btn('practice','因果与情景练习','outline')+(n===4?btn('oral','开口复述','primary'):btn('stage','下一步 →','primary',n+1))+'</div></section>'
}
function trendSvg(s,annual=false){
 const a=FX(s.code)?.a||[],periodName=annual?'全年 · 1–12 月':'前三季度 · 1–9 月';
 const rs=annual?Array.from({length:5},(_,i)=>{const r=a.find(z=>z[0]===2021+i);return [2021+i,r?.[1],r?.[3],null,r?.[8]]}):NINE[s.code].map((r,i)=>r||[2021+i]);
 const v=rs.flatMap(r=>r.slice(1,3)).filter(Number.isFinite),max=Math.max(1,...v),min=Math.min(0,...v),y=z=>18+150*(max-z)/(max-min);
 const nice=v=>v==null?'缺失':cash(v);
 return '<div id="equal"><div class="between"><b>'+periodName+'</b>'+btn('period',annual?'看历年前三季度':'看历年全年','outline',annual?'nine':'year')+'</div><small>蓝色为营业总收入，绿色为归母净利润，单位亿元。红色表示亏损。</small><svg viewBox="0 0 620 204" width="100%"><path d="M0 '+y(0)+'H620" stroke="var(--muted)"/>'+rs.map((r,i)=>{const x=(i+.5)*620/rs.length;return [1,2].map(j=>r[j]==null?'<text x="'+(x+(j===1?-18:18))+'" y="110" text-anchor="middle" fill="currentColor">缺</text>':'<rect x="'+(x+(j===1?-30:2))+'" y="'+y(Math.max(0,r[j]))+'" width="28" height="'+Math.abs(y(r[j])-y(0))+'" fill="'+(r[j]<0?'#be4934':j===1?'#47769c':'#399783')+'"><title>'+r[0]+periodName+' '+nice(r[j])+' 亿元</title></rect>').join('')+'<text x="'+x+'" y="193" text-anchor="middle" fill="currentColor">'+r[0]+'</text>'}).join('')+'</svg><div class="tbl"><table><tr><th>报告期</th><th>营收</th><th>归母净利润</th><th>毛利率</th><th>数据</th></tr>'+rs.map(r=>'<tr><td>'+r[0]+(annual?' 全年':' 前三季度')+'</td><td>'+nice(r[1])+'</td><td>'+nice(r[2])+'</td><td>'+(s.sector==='金融'?'不适用':r[4]==null?'缺失':r[4]+'%')+'</td><td>'+link('https://data.eastmoney.com/bbsj/'+r[0]+(annual?'12':'09')+'/yjbb.html','东财 ↗')+'</td></tr>').join('')+'</table></div><small>各年披露口径，未统一追溯重述。银行按营业收入。数据缺失不补零。</small></div>'
}
function reasoning(s,n){
 const l=DATA.lenses[s.industry],m=models[s.industry],h=special[s.code];
 const scenario=m||['客户延长付款周期，销售和其他收支不变','当期收现可能减少','确认收入与收款存在时间差。核对应收和经营现金流。','收入一定同步减少','应收余额必然下降'];
 let [q,ans,why,b,c]=scenario;
 if(n===1){
 if(s.industry==='银行')[q,ans,why,b,c]=['利息净收入增长能否证明净息差扩大？','不能，还要核对平均生息资产','规模扩大也能拉动利息净收入。用同一期间的利息净收入和平均生息资产核对。','能，净收入与息差同比相同','能，只要不良率没有上升'];
 else if(s.industry==='白酒')[q,ans,why,b,c]=['直销收入上升，怎样排除渠道迁移？','对照批发收入、终端销量与库存','同一客户从经销商转向直营店也会增加直销。单个渠道无法区分净增需求和迁移。','只看直销毛利率','只看线上会员数'];
 else [q,ans,why,b,c]=[l[1]+' 哪个核验方向最贴近主营机制？',l[2],l[0]+' '+l[2],'只比较股价与行业指数的差距','仅凭本期营收排名判断抗风险能力']
 }
 return {c:s.code,q:s.name+' · '+(n?'因果判断':'情景推演')+'　'+(!m&&!n?'以该行业为例，':'')+q,ans,why:why+' '+(h?.[n?1:2]||l[2]),opts:shuffle([ans,b,c])}
}
function practice(){const s=db[focus];quiz={i:0,score:0,questions:[reasoning(s,0),reasoning(s,1)]};showQ()}

function stats(s){
 const x=FX(s.code)||{},q=lq(s.code),ind=indStat(s),fin=s.sector==='金融';
 const a=x.a||[],b=x.b||[],c=x.c||[],v=x.v||[],fc=x.f||null;
 const qn={Q1:'一季度',H1:'上半年',Q3:'前三季度'};
 const rows=[];
 a.forEach(r=>rows.push([r[0]+' 年',r[1],r[2],r[3],r[4],r[7],r[8],r[10]]));
 (x.q||[]).forEach(r=>rows.push([r[0].slice(0,4)+' 年'+qn[r[0].slice(4)],r[1],r[2],r[3],r[4],r[5],r[6],r[8]]));
 const makeTable=part=>part.length?`<div class="tbl"><table><thead><tr><th>期间</th><th>营收(亿)</th><th>同比</th><th>归母(亿)</th><th>同比</th><th>ROE</th><th>毛利率</th><th>现金流/净利</th></tr></thead><tbody>${part.map((r,i)=>`<tr class="${i>=a.length?'qrow':''}"><td>${esc(r[0])}</td><td>${fmt(r[1],1)}</td><td>${r[2]==null?'—':pct(r[2])}</td><td>${fmt(r[3],1)}</td><td>${r[4]==null?'—':pct(r[4])}</td><td>${r[5]==null?'—':r[5]+'%'}</td><td>${r[6]==null?'—':r[6]+'%'}</td><td>${r[7]==null?'—':r[7].toFixed(0)+'%'}</td></tr>`).join('')}</tbody></table></div>`:'';
 const rg=growth(b[0],b[1]),ig=growth(b[2],b[3]),dr=b[7]&&b[8]!=null?b[8]/b[7]*100:null,revY=q?q[2]:null;
 const card=(t,val,sub,warn)=>`<div class="qcard${warn?' warn':''}"><small>${t}</small><b>${val}</b><span>${sub||''}</span></div>`;
 const qual=fin?`<div class="qcards">
  ${card('加权 ROE',q&&q[5]!=null?q[5]+'%':'—',`行业中位数 ${ind.roe==null?'—':ind.roe+'%'}`,q&&q[5]!=null&&ind.roe!=null&&ind.n>=4&&q[5]<ind.roe)}
  ${card('归母净利率',q&&q[3]!=null&&q[1]?(q[3]/q[1]*100).toFixed(1)+'%':'—',`营收 ${q?fmt(q[1],1):'—'} 亿`)}
  ${card('营收同比',revY==null?'—':pct(revY),`行业中位数 ${ind.revYoy==null?'—':pct(ind.revYoy)}`,revY!=null&&ind.revYoy!=null&&ind.n>=4&&revY<ind.revYoy)}
  ${card('归母净利同比',q&&q[4]!=null?pct(q[4]):'—',`行业中位数 ${ind.npYoy==null?'—':pct(ind.npYoy)}`,q&&q[4]!=null&&ind.npYoy!=null&&ind.n>=4&&q[4]<ind.npYoy)}
 </div>`:(q||b.length)?`<div class="qcards">
  ${card('经营现金流/归母净利',q&&q[8]!=null?q[8].toFixed(1)+'%':'—','2026 年 1–9 月',q&&q[8]!=null&&q[8]<60)}
  ${fin?'':card('应收同比',rg==null?'—':pct(rg),`营收同比 ${revY==null?'—':pct(revY)}`,rg!=null&&rg>0&&revY!=null&&rg-revY>15&&b[7]>0&&b[0]/b[7]>=0.03)}
  ${fin?'':card('存货同比',ig==null?'—':pct(ig),`营收同比 ${revY==null?'—':pct(revY)}`,ig!=null&&ig>0&&revY!=null&&ig-revY>15&&b[7]>0&&b[2]/b[7]>=0.03)}
  ${card('资产负债率',dr==null?'—':dr.toFixed(1)+'%',`行业中位数 ${ind.debt==null?'—':ind.debt+'%'}`,dr!=null&&ind.debt!=null&&dr-ind.debt>15)}
 </div>`:noData('暂无现金流与资产负债数据。');
 let peer='';
 const peers=indPeers(s).filter(t=>lq(t.code)).sort((p1,p2)=>(p2.cap||0)-(p1.cap||0));
 if(peers.length>1){
  let list=peers.slice(0,10);if(!list.includes(s))list=list.slice(0,9).concat([s]);
  peer=`<div class="tbl"><table><thead><tr><th>公司</th><th>营收(亿)</th><th>同比</th><th>归母(亿)</th><th>同比</th><th>ROE</th><th>毛利率</th><th>PE</th></tr></thead><tbody>${list.map(t=>{const r=lq(t.code),vv=(FX(t.code)||{}).v||[];return `<tr class="${t===s?'me':''}"><td><button class="link" data-do="stock" data-v="${t.code}">${esc(t.name)}</button></td><td>${fmt(r[1],1)}</td><td>${r[2]==null?'—':pct(r[2])}</td><td>${fmt(r[3],1)}</td><td>${r[4]==null?'—':pct(r[4])}</td><td>${r[5]==null?'—':r[5]+'%'}</td><td>${r[6]==null?'—':r[6]+'%'}</td><td>${vv[1]!=null&&vv[1]>0?fmt(vv[1],1):'亏损'}</td></tr>`}).join('')}</tbody></table></div>`;
 }
 let val='';
 if(v.length){
  const pe=v[1],posPe=indPeers(s).map(t=>{const vv=(FX(t.code)||{}).v;return vv&&vv[1]>0?vv[1]:null}).filter(z=>z!=null);
  const below=pe>0?posPe.filter(z=>z<pe).length+1:null;
  const parts=[`总市值 ${fmt(v[0],0)} 亿元`,`PE_TTM ${pe==null?'—':pe>0?fmt(pe,1)+' 倍（行业中位数 '+fmt(ind.pe,1)+' 倍，'+posPe.length+' 家正 PE）':'亏损'}`];
  if(pe>0&&posPe.length>=4)parts.push(`在行业中由低到高排第 ${below} / ${posPe.length}`);
  if(v[2]!=null)parts.push(`PB ${fmt(v[2],2)}`);if(v[3]!=null)parts.push(`PS ${fmt(v[3],2)}`);
  val=`<p>${parts.join('；')}（${FIN.tradeDate||DATA.asOf} 收盘）。</p>`;
  if(fc){
   const eps=[fc[3],fc[4],fc[5]],yrs=['2026','2027','2028'];
   const pef=eps.map((e,i)=>e!=null&&v[4]!=null&&e>=0.05&&v[4]/e<300?`${yrs[i]} 年 ${fmt(e,2)} 元（对应 PE ${fmt(v[4]/e,1)} 倍）`:null).filter(Boolean);
   if(pef.length)val+=`<p>一致预期：${fc[0]??'—'} 家机构覆盖${fc[1]!=null?`，买入 ${fc[1]} 家、增持 ${fc[2]??0} 家`:''}；${pef.join('；')}${fc[6]!=null&&fc[7]!=null&&fc[6]>0?`；目标价区间 ${fmt(fc[7],0)} 到 ${fmt(fc[6],0)} 元`:''}。</p>`;
   else val+='<p class="muted">机构预测不足或偏离过大，暂不展示。</p>';
  }else val+='<p class="muted">暂无机构一致预期数据。</p>';
 }else val='<p class="muted">暂无估值数据。</p>';
 const partsTxt=s.parts.length?`<p class="muted">分项：${s.parts.map(p=>`${esc(p.item)} ${fmt(p.amount,1)} 亿（${p.share}%${!fin&&p.gross!=null?'，毛利率 '+p.gross+'%':''}${p.priorGross!=null?'，上年同期 '+p.priorGross+'%':''}）`).join('；')}。按${s.parts[0].by==='2'?'产品或业务':'行业'}列最多 4 项，分项口径为 ${period(FIN.part||DATA.part)}。</p>`:'';
 return `<div class="section">
 <h3>收入与利润 · 同期对照</h3>
 ${trendSvg(s)}
 <details><summary>全年补充指标 · 横线表示缺失或不适用</summary>${makeTable(rows.slice(0,a.length))}</details><details><summary>2026 年内累计披露 · 同比均对上年同期，横线表示缺失或不适用</summary>${makeTable(rows.slice(a.length))}</details>${basis(s)}
 ${partsTxt}
 <h3>利润有没有变成现金？</h3>${qual}
 <h3>${esc(s.industry)}同业对照</h3>${peer||noData('同行业暂无可比公司。')}
 <h3>估值与一致预期</h3>${val}
 <h3>公司主营业务</h3><p>${esc(s.business||'暂无数据')}</p>
 <div class="source">${btn('sources',icon('info',14)+'取数口径')}${btn('report',icon('file-text',14)+'查财报')}</div></div>`;
}
function notes(s){return `<div class="section"><div class="between"><h3>我的笔记</h3><small id="saveNote">仅保存在本机浏览器</small></div><textarea id="notes" maxlength="12000" placeholder="如果朋友问起 ${esc(s.name)}，你会怎么讲？">${esc(state(s.code).note)}</textarea><h3>${esc(s.name)}的资料</h3><div id="files"></div></div>`}
function bottom(s){
 const isDone=finished(s.code);
 return `<div class="cardEnd">${btn('oral',icon('mic',17)+'开口练习','outline')}<div>${btn('mark',icon('rotate-ccw',16)+'再复习','muted','0')}${btn(isDone?'next':'mark',(isDone?'下一家':'学会了')+icon('arrow-right',17),'primary','1')}</div></div>`
}
function stock(s){
 return `<article class="panel dossier">${top(s)}${tabs()}<div id="body">${tab==='read'?pathCard(s)+'<details class="extra"><summary>展开原有速读与估值分析 · 观点供核验</summary>'+read(s)+basis(s)+'</details>':tab==='lesson'?lesson(s):tab==='stats'?stats(s):notes(s)}</div>${bottom(s)}</article>`
}
function home(){
 let s=db[focus];
 return (page==='home'?hero():`<div class="shell back">${btn('back',icon('arrow-left',17)+'返回'+(nav.find(v=>v[0]===returnTo)?.[1]||'今日学习'))}</div>`)+`<div class="shell grid">${stock(s)}${page==='home'?queue():`<aside>${oralCard()}<section class="panel peers"><h2>同业对照</h2>${peers(s).map(t=>btn('stock',esc(t.name)+'<span>'+esc(t.industry)+' '+icon('arrow-up-right',15)+'</span>','',t.code)).join('')}${btn('quiz','做一组练习 '+icon('arrow-right',16),'full outline')}</section></aside>`}</div>`;
}
function peers(s){return A.filter(t=>t.industry===s.industry&&t!==s).concat(A.filter(t=>t.sector===s.sector&&t.industry!==s.industry)).slice(0,4)}
function options(list,v){return list.map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(x)}</option>`).join('')}
function listPage(){
 let library=page==='library',review=page==='review';
 let types=[['due','待复习',s=>due(s.code)],['weak','错题',s=>state(s.code).wrong],['fav','收藏',s=>state(s.code).fav],['note','笔记',s=>state(s.code).note],['done','已学',s=>state(s.code).last]];
 let opts=review?`<div class="tabs filters">${types.map(([k,t,f])=>btn('rev',t+' '+A.filter(f).length,rev===k?'active':'',k)).join('')}</div>`:`<div class="filters"><input id="query" type="search" placeholder="搜公司、代码、拼音或产品" value="${esc(filter.q)}"><select aria-label="行业" id="industry"><option value="">全部行业</option>${options([...new Set(A.map(s=>s.industry))].sort((a,b)=>a.localeCompare(b,'zh')),filter.industry)}</select><select aria-label="学习进度" id="type"><option value="">全部进度</option>${options(['未学','已学','已掌握','收藏'],filter.type)}</select></div>`;
 return `<section class="shell page"><div class="between"><h1>${library?'资料库':review?'复习本':'公司库'}</h1>${review?btn('quiz',icon('list-checks')+'开始测验','primary'):''}</div>${library?'<div class="panel section" id="files"></div>':opts+'<div id="results"></div>'}</section>`
}
const match=(s,q)=>[s.name,s.code,s.py,s.industry,s.business,...s.parts.map(p=>p.item)].join(' ').toLowerCase().includes(q.trim().toLowerCase());
function selected(){return A.filter(s=>{let c=s.code,x=state(c);return page==='review'?({due:due(c),weak:x.wrong,fav:x.fav,note:x.note,done:x.last})[rev]:match(s,filter.q)&&(!filter.industry||s.industry===filter.industry)&&(!filter.type||({'未学':!x.last,'已学':x.last,'已掌握':mastered(c),'收藏':x.fav})[filter.type])})}
function results(){
 let list=selected();
 $('#results').innerHTML=`<div class="between small"><span>${list.length} 家公司 · 按总市值排序</span>${page==='atlas'?btn('reset','重置筛选'):''}</div>`+(list.length?`<div class="catalog">${list.slice(0,limit).map(s=>btn('stock',`<div class="between"><b>${esc(s.name)}</b><span>${esc(s.industry)}</span></div><small>${mk(s)}　${cash(s.cap)} 亿</small><p>${esc((page==='review'&&rev==='note'?state(s.code).note:s.business)||'')}</p><div class="between"><span>${due(s.code)?'待复习':mastered(s.code)?'已掌握':state(s.code).last?'已学 · '+state(s.code).due+' 复习':'未学'}${state(s.code).fav?' · 已收藏':''}</span>${icon('arrow-up-right',17)}</div>`,'panel',s.code)).join('')}</div>`+(list.length>limit?btn('more','加载更多','full outline more'):''):noData(page==='review'?'这里还没有公司。学完一家公司，明天回来复习。':'没有找到匹配的公司。'));
 ic()
}
function render(scroll=false){
 header();$('#main').innerHTML=['home','company'].includes(page)?home():listPage();
 if($('#results'))results();
 if($('#files'))window.Library?.mount($('#files'),page==='library'?'':focus);
 countFiles();ic();if(scroll)window.scrollTo(0,0)
}
function setStock(code){focus=code;tab='read';if(page==='home'){st.focus=code;save()}render(true)}
window.goStock=c=>{if(!db[c])return;closePop();if(page!=='company')returnTo=page;page='company';setStock(c)};
function go(id){page=id;tab='read';limit=36;if(page==='home')focus=st.focus||st.daily[0];render(true)}
function advance(){
 if(page==='company'){let l=returnTo==='atlas'||returnTo==='review'?A.map(s=>s.code):st.daily;return setStock(l[(l.indexOf(focus)+1)%l.length])}
 const i=st.daily.indexOf(focus),after=[...st.daily.slice(i+1),...st.daily.slice(0,i+1)];
 setStock(after.find(c=>!finished(c))||after[0])
}
function rate(c,ok,wrong=false){
 const x=edit(c),same=x.last===day;
 x.level=ok?Math.min(5,Math.max(1,(x.level||0)+(same?0:1))):0;
 x.last=day;x.due=nextDate([1,1,3,7,14,30][x.level]);
 if(wrong)x.wrong=true;
 save()
}
function mark(ok){
 rate(focus,ok);closePop();
 if(page==='home'&&st.daily.every(finished)){
   render();pop('今日清单已完成',`<p>今天已学 ${st.size} 家。来做一组题，看看还有哪些地方容易混淆。</p><div class="popacts">${btn('new','再学一组','outline')}${btn('quiz','随堂测验','primary')}</div>`)
 }else{advance();toast(ok?'已记录，下次复习见。':'已加入明天的复习清单。')}
}
function closePop(){clearInterval(timer);if(modal.open)modal.close();modal.innerHTML=''}
modal.addEventListener('cancel',closePop);
modal.addEventListener('click',e=>{if(e.target===modal)closePop()});
function pop(title,html,cls=''){
 clearInterval(timer);modal.className=cls;modal.innerHTML=`<div class="pop"><div class="between poptop"><h2>${esc(title)}</h2>${btn('close',icon('x',21),'round','','关闭')}</div>${html}</div>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;ic()
}
function report(){
 let s=db[focus];pop(s.name+' · 财报原文',s.reports.map(r=>link(r.url,`${icon('file-text',21)}<div>${esc(r.title)}<small>${r.date} 披露 · PDF</small></div>${icon('arrow-up-right',17)}`,'doc')).join('')+(s.disclosure?link(s.disclosure,'巨潮资讯 · 全部公告 '+icon('arrow-up-right',15),'morelink'):''))
}
function oral(show=false){
 let s=db[focus],f=facts(s);
 const ansList=f.deep?[f.business,f.strong,f.growth,f.risk,f.watch,f.val]:[f.business,f.strong,f.risk,f.watch];
 pop(s.name+' · 开口练习',`<div class="prompt">${esc(f.ask)}</div>`+(show?`<div class="answers">${ansList.map(t=>'<p>'+esc(t)+'</p>').join('')}</div><p>${f.deep?'六问里你讲到了几问？数字出处还记得吗？':'你讲清楚了业务、风险和验证方法吗？'}</p><div class="popacts">${btn('mark','还不熟','outline','0')}${btn('mark','能讲清楚','primary','1')}</div>`:`<p>${f.deep?'用四句话说清：怎么赚钱，一个数字证据，一个反方，下期看什么。':'假设朋友正和你聊天。先讲它怎么赚钱，再用一个数字回答追问，最后说说下一份财报该看什么。'}</p><div class="clock" id="clock">01:00</div>${btn('reveal','对照参考答案','primary full')}<small class="hint">仅计时，不录音。提前讲完可以直接对照。</small>`));
 if(!show){let end=Date.now()+60000;timer=setInterval(()=>{let n=Math.max(0,Math.ceil((end-Date.now())/1000));if(!n){clearInterval(timer);$('#clock').textContent='时间到'}else if(n<60)$('#clock').textContent='00:'+String(n).padStart(2,'0')},300)}
}
function qDigital(s){
 const x=FX(s.code),q=lq(s.code);if(!q||q[8]==null)return null;
 const v=Math.round(q[8]);if(v<1||v>400)return null;
 const opts=[v,Math.min(400,v*2),Math.max(1,Math.round(v/2)),v+40,Math.max(1,100-v)].filter((x,i,arr)=>x>0&&x!==v&&arr.indexOf(x)===i);
 if(opts.length<3)return null;
 const ans=v+'%',pool=opts.slice(0,3).map(x=>x+'%');
 return {c:s.code,q:`${qLabel}，${s.name}经营活动现金流净额相当于归母净利润的百分之多少？`,ans,opts:shuffle([ans,...pool]),why:`经营现金流净额 ${fmt(x.c[0],2)} 亿元，归母净利润 ${fmt(q[3],2)} 亿元，比值为 ${q[8].toFixed(1)}%。`};
}
function qCounter(s){
 if(s.sector==='金融')return null;
 const x=FX(s.code),q=lq(s.code),b=x.b||[],c=x.c||[];if(!q||q[3]==null||q[8]==null||b.length<4)return null;
 const ocfYoy=growth(c[0],c[1]),rg=growth(b[0],b[1]),ig=growth(b[2],b[3]);if(ocfYoy==null||q[2]==null)return null;
 if(!(q[4]>0&&ocfYoy<q[4]-20))return null;
 const fastest=rg!=null&&ig!=null?Math.max(rg,ig):(rg??ig);
 const gap=fastest!=null&&fastest>q[2]+10;
 let ans,pool;
 if(gap){ans='应收账款或存货扩张快于营收，先查赊销压货';pool=['毛利率下滑导致利润缩水','有息负债上升侵蚀利润','商誉减值一次性冲击'];}
 else if(q[8]!=null&&q[8]<65){ans='营运资本占用，先查应收与存货的绝对增加额';pool=['产品降价导致收入虚增','有息负债上升侵蚀利润','商誉减值一次性冲击'];}
 else return null;
 return {c:s.code,q:`${qLabel}，${s.name}归母净利润同比 ${pct(q[4])}，经营现金流净额同比 ${pct(ocfYoy)}。最该先查什么？`,ans,opts:shuffle([ans,...pool]),why:`经营现金流净额为归母净利润的 ${q[8].toFixed(1)}%；应收同比 ${rg==null?'—':pct(rg)}，存货同比 ${ig==null?'—':pct(ig)}，营收同比 ${pct(q[2])}。`};
}
function qCompare(s){
 const z=indPeers(s).find(t=>t!==s&&t.fin.revYoy!=null);
 if(!z||s.fin.revYoy==null)return null;
 const ans='需进一步拆解业务结构、成本和基期';
 return {c:s.code,peer:z.code,q:s.name+'与'+z.name+'在 2026 年前三季度营收同比分别为 '+pct(s.fin.revYoy)+' 和 '+pct(z.fin.revYoy)+'。仅凭这组数据能判断谁的盈利能力更强吗？',ans,opts:shuffle([ans,'增速更高的一家盈利能力更强','营收增长较慢的一家现金流更好']),why:'同比增速描述变化，无法直接判断利润率或回款。'+DATA.lenses[s.industry][2]}
}
function makeQuiz(){
 let arr=page==='review'?selected().map(s=>s.code):page==='company'?[focus,...peers(db[focus]).map(s=>s.code)]:st.daily;
 if(!arr.length)arr=st.daily;
 if(page==='review'&&rev==='weak'&&selected().length&&arr.every(c=>state(c).errors?.length)){quiz={questions:arr.flatMap(c=>state(c).errors).map(t=>({...t,opts:shuffle(t.opts)})),i:0,score:0};showQ();return}
 if(page==='review'&&rev==='weak'&&selected().length===0){toast('当前没有错题');return}
 const gens=[qDigital,qCounter,qCompare];
 const questions=shuffle(arr).slice(0,10).map((c,i)=>{
   const s=db[c],f=facts(s),others=shuffle(A.filter(t=>t.industry!==s.industry&&t.business)).slice(0,3);
   if(state(c).wrong&&state(c).miss)return {...state(c).miss,opts:shuffle(state(c).miss.opts)};
   if(i%3!==2||special[c])return reasoning(s,i%2);
   let q,ans,pool,why;
   const hand={'600519':['直销收入增长后，还要看什么才能判断酒类整体需求？','批发代理和酒类总收入',['只看直销渠道毛利率','只看直销门店数量','只看公司总市值'],'risk'],'300750':['利润上涨时，怎样核对宁德时代的回款？','看销售收现和采购付现',['看股本变动','看期末总市值','看动力电池装机份额'],'watch'],'600036':['零售活期存款能给招行带来什么优势？','降低资金成本',['消除贷款坏账','直接提高贷款利率','免除资本要求'],'strong'],'002594':['比亚迪的境外收入增长，能推出汽车毛利率上升吗？','还要比较汽车收入和成本的增幅',['能，境外销售必然更赚钱','能，集团营收增长就够了','只需看手机组装订单'],'risk'],'688981':['晶圆厂产量上升，为什么每片成本可能下降？','更多产量分摊固定折旧',['设备不再折旧','晶圆售价一定上涨','客户一定会提前付款'],'risk']};
   if(hand[c]&&!state(c).wrong&&Math.random()<.8){let a=hand[c];q=a[0];ans=a[1];pool=a[2];why=f[a[3]]||f.risk}
   if(!q){
     let t=null;
     const st0=(i+Math.floor(Math.random()*gens.length))%gens.length;for(let k=0;k<gens.length&&!t;k++){const g=gens[(st0+k)%gens.length];t=g(s)}
     if(t)return t;
     if(i%2&&s.fin.profitYoy!=null&&s.fin.revYoy!=null&&s.fin.profitYoy*s.fin.revYoy!==0){
      q=`${fy}，${s.name}的营收和归母净利润同比怎么变？`;
      let z=['营收和利润都增长','营收增长，利润下降','营收下降，利润增长','营收和利润都下降'];ans=z[(s.fin.revYoy>0?0:2)+(s.fin.profitYoy>0?0:1)];pool=z.filter(x=>x!==ans);why=`营收同比 ${pct(s.fin.revYoy)}，归母净利润同比 ${pct(s.fin.profitYoy)}。`
     }else{q=`${s.name}属于哪个行业？`;ans=s.industry;pool=[...new Set(shuffle(A.map(t=>t.industry)).filter(v=>v!==ans))].slice(0,3);why=f.business}
   }
   return {c,q,ans,opts:shuffle([ans,...pool]),why}
 });
 quiz={questions,i:0,score:0};showQ()
}
function showQ(pick){
 const {i,questions}=quiz,t=questions[i];
 if(!t)return pop('测验完成',`<div class="clock">${quiz.score} / ${questions.length}</div><p>${quiz.score===questions.length?'这组全答对了。试试不看卡片，把它讲给朋友听。':'答错的公司已放入复习本，答对后会移出错题。'}</p><div class="popacts">${btn('close','返回','outline')}${btn('wrong','查看错题','primary')}</div>`);
 const answered=pick!==undefined;
 if(answered){let ok=t.opts[pick]===t.ans;quiz.score+=Number(ok);let item=edit(t.c);
 if(!ok){item.wrong=true;item.errors=[...(item.errors||[]).filter(e=>e.q!==t.q),t];item.miss=item.errors[0]}
 else if(!item.miss||item.miss.q===t.q||item.errors?.some(e=>e.q===t.q)){item.errors=(item.errors||[]).filter(e=>e.q!==t.q);item.miss=item.errors[0];item.wrong=!!item.miss}
 if(!ok)rate(t.c,false,true);else save();render()}
 pop(`随堂测验　${i+1} / ${questions.length}`,`<div class="prompt">${esc(t.q)}</div>${t.opts.map((x,j)=>btn(answered?'noop':'answer',String.fromCharCode(j+65)+'　'+esc(x),'choice '+(answered?(x===t.ans?'yes':j===pick?'no':''):''),j)).join('')}${answered?`<p><b>${t.opts[pick]===t.ans?'答对了。':'正确答案是'+esc(t.ans)+'。'}</b> ${esc(t.why)}</p>${! (t.opts[pick]===t.ans)?'<p>你选了“'+esc(t.opts[pick])+'”。再核对题设中哪些变量保持不变，哪些仍需验证。</p>':''}${basis(db[t.c])}${t.peer?cite(db[t.peer]):''}${btn('nextQ',i+1===questions.length?'看成绩':'下一题','primary full')}`:''}`)
}
function searchList(q){$('#hits').innerHTML=A.filter(s=>match(s,q)).slice(0,40).map(s=>btn('stock',`<b>${esc(s.name)}</b><span>${mk(s)} · ${esc(s.industry)}</span>`,'hit',s.code)).join('')||noData('没有匹配的公司');ic()}
function settings(){pop('学习设置',`<div class="between"><strong>每天学几家？</strong><select id="size">${options([3,5,8,10],st.size)}</select></div><p>新学后第 2 天复习。隔天能讲清楚就计入已掌握。此后间隔 3、7、14、30 天再复习。选“再复习”或答错，次日重来。</p>
 <h3>学习记录</h3><p>记录和笔记存在当前浏览器。备份不含资料文件和 API Key，换设备请重新导入资料。</p><div class="popacts">${btn('backup','导出记录','outline')}${btn('restore','恢复记录','outline')}<input id="restorefile" type="file" accept=".json" hidden></div><hr>${btn('sources','数据口径与来源 '+icon('chevron-right',15))}`)}
function sources(){pop('数据口径与来源',`<p>${link(DATA.sourceUrl,'东方财富沪深北 A 股行情 ↗')}　${DATA.asOf} 总市值不低于 200 亿元的 ${A.length} 家公司，含科创板存托凭证。按总市值原值筛选，行业沿用行情分类。快照不随盘中行情变化。</p>
 <p>${link('https://data.eastmoney.com/','东方财富数据中心 ↗')}　多期财务来自业绩报表、利润表、资产负债表与现金流量表，覆盖 ${period(FIN.period||DATA.period)} 及此前 5 个年度；ROE 为加权平均且未年化，经营现金流/归母净利为当期累计口径。估值与一致预期取 ${FIN.tradeDate||DATA.asOf}，行业分位按样本内同行业公司现算，PE 中位数只取正值。</p>
 <p>${link('https://data.eastmoney.com/bbsj/'+DATA.period.slice(0,7).replace('-','')+'/yjbb.html','东方财富业绩报表 ↗')}　${fy}合并口径，营收指营业总收入，净利润为归母口径。百分数为同比，金额单位为人民币亿元。新上市公司可能采用上市材料。</p>
 <p>主营及分项取自东方财富 F10，分项按${half}披露。公司精读卡另标报告页码。可从“财报原文”回查巨潮资讯。行业问题供学习，不代表公司已具备相应优势或出现该风险。</p>
 <p>${link('https://github.com/Hithink-Tech-Org/Financial-API','同花顺 Financial-API ↗')}　使用个人密钥直连同花顺，实时查询结果独立展示。仅供学习。</p>`)}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-do]');if(!el)return;
 const a=el.dataset.do,v=el.dataset.v;
 if(nav.some(x=>x[0]===a)){go(a);return}
 switch(a){
 case 'stock':goStock(v);break;
 case 'select':setStock(v);break;
 case 'back':go(returnTo||'home');break;
 case 'theme':st.theme=st.theme==='dark'?'light':'dark';save();header();ic();break;
 case 'settings':settings();break;
 case 'sources':sources();break;
 case 'shuffle':case 'new':closePop();if(st.daily.every(finished))st.daily=[];makeDaily(true);setStock(st.focus);break;
 case 'fav':edit(v).fav=!state(v).fav;save();el.classList.toggle('saved');el.title=state(v).fav?'取消收藏':'收藏公司';el.setAttribute('aria-label',el.title);toast(state(v).fav?'已加入复习本的收藏。':'已取消收藏。');break;
 case 'tab':tab=v;render();break;
 case 'api':pop(db[focus].name+' · 同花顺数据','<div id="hithink"></div>');HiThink.mount($('#hithink'),focus);break;
 case 'replay':replay();break;case 'report':report();break;
 case 'oral':oral();break;
 case 'reveal':oral(true);break;
 case 'close':closePop();break;
 case 'mark':mark(v==='1');break;
 case 'next':advance();break;
 case 'stage':$('.pathbox').outerHTML=pathCard(db[focus],Number(v));ic();break;
 case 'period':$('#equal').outerHTML=trendSvg(db[focus],v==='year');break;
 case 'practice':practice();break;
 case 'quiz':makeQuiz();break;
 case 'answer':showQ(+v);break;
 case 'nextQ':quiz.i++;showQ();break;
 case 'wrong':closePop();rev='weak';go('review');break;
 case 'rev':rev=v;limit=36;render();break;
 case 'search':pop('查找公司','<input type="search" id="find" placeholder="输入简称、代码、拼音首字母或产品"><div id="hits"></div>');searchList('');$('#find').focus();break;
 case 'reset':filter={q:'',industry:'',type:''};limit=36;render();break;
 case 'more':limit+=48;results();break;
 case 'backup':{const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,items:st.items,size:st.size})],{type:'application/json'}));link.download='龙头研习社-'+day+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);break}
 case 'restore':$('#restorefile').click();break;
 }
});
document.addEventListener('input',e=>{
 let t=e.target;
 if(t.id==='retell'){edit(focus).retell=t.value;save()} if(t.id==='notes'){edit(focus).note=t.value;save();$('#saveNote').textContent='已自动保存到本机';countFiles()}
 if(t.id==='find')searchList(t.value);
 if(t.id==='query'){filter.q=t.value;limit=36;results()}
});
document.addEventListener('change',async e=>{
 let t=e.target;
 if(['industry','type'].includes(t.id)){filter[t.id]=t.value;limit=36;results()}
 if(t.id==='size'){st.size=+t.value;makeDaily();focus=st.focus;render();closePop()}
 if(t.id==='restorefile'&&t.files[0]){
 try{let d=JSON.parse(await t.files[0].text());if(d.version!==1||!d.items)throw Error();
 let copy={};for(let [k,x] of Object.entries(d.items)){if(!/^\d{6}$/.test(k))continue;copy[k]={level:[0,1,2,3,4,5].includes(x.level)?x.level:0,retell:String(x.retell||'').slice(0,12000),note:String(x.note||'').slice(0,12000),fav:!!x.fav,wrong:!!x.wrong};for(let j of ['last','due'])if(/^\d{4}-\d\d-\d\d$/.test(x[j]))copy[k][j]=String(x[j])}
 if(!confirm('合并 '+Object.keys(copy).length+' 家公司的学习记录？相同公司的现有记录会被覆盖。'))return;
 Object.assign(st.items,copy);if([3,5,8,10].includes(d.size))st.size=d.size;makeDaily();focus=st.focus;closePop();go('home');toast('学习记录已恢复。')
 }catch{toast('无法读取文件，请选择导出的学习记录。')}}
});
document.addEventListener('keydown',e=>{
 if(e.target.id==='find'&&e.key==='Enter')$('#hits button')?.click();
 if(e.key==='/'&&!modal.open&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();$('.search').click()}
});
render();window.Library?.ready.then(countFiles);


})();
