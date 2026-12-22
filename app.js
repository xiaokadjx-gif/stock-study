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
 <nav>${nav.map(([id,text,i])=>btn(id,icon(i,17)+text,((page==='company'?returnTo:page)===id?'active':'')+(id==='review'&&A.some(s=>due(s.code))?' dot':''))).join('')}</nav>
 <div class="tools">${btn('search',icon('search',17)+'<span>搜索公司 / 代码</span><kbd>/</kbd>','search','','搜索公司')}
 ${btn('theme',icon(st.theme==='dark'?'sun':'moon',19),'round','','切换深浅色')}
 ${btn('settings',icon('settings-2',20),'round','','学习设置与备份')}</div>`;
 $('#footer').innerHTML=`<div>沪深北 A 股 · 总市值 ≥ 200 亿元 <span>数据截至 ${DATA.asOf}</span></div><div>${btn('sources','数据说明')}${btn('settings','备份与设置')}${link('https://github.com/xiaokadjx-gif/stock-study','GitHub '+icon('arrow-up-right',14))}</div>`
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
 ${btn('report',icon('file-text',16)+'财报原文'+icon('chevron-down',14),'reportbtn')}</div></div>
 <div class="metrics">${metric('总市值',s.cap)}${metric(fy+'营收',f.revenue,f.revYoy)}${metric(fy+'归母净利润',f.profit,f.profitYoy)}</div></div>`
}
function tabs(){
 return `<div class="tabs">${[['read','公司速读'],['stats','财务拆解'],['notes','笔记与资料'],['api','同花顺数据']].map(([id,label])=>btn(id==='api'?'api':'tab',label+(id==='notes'?'<sup id="counter"></sup>':id==='api'?icon('arrow-up-right',14):''),(tab===id?'active ':'')+(id==='api'?'api':''),id)).join('')}</div>`
}
function countFiles(){const count=window.Library?.count(focus)||0;if($('#counter'))$('#counter').textContent=(count||state(focus).note)?' '+(count+(state(focus).note?1:0)):''}
window.addEventListener('librarychange',countFiles);
function facts(s){
 if(DATA.featured[s.code])return DATA.featured[s.code];
 const [pros,risk,watch]=DATA.lenses[s.industry]||['客户选择这家公司的理由是什么？','如果价格下调，哪些成本最难压缩？','结合两期财报，比较收入、利润和现金流。'];
 let biz=s.business||'',p=s.parts[0],f=s.fin;
 if(biz.length>104){let k=biz.slice(0,100).search(/[。；]/);biz=k>16?biz.slice(0,k):biz.slice(0,92)+'…'}
 if(s.industry==='银行')biz='银行吸收存款、发放贷款和投资，赚取利差，也通过结算、托管和财富管理等服务收取手续费';
 let business=(biz?biz+(biz.endsWith('…')?'':'。'):'')+(p?`${half}，${p.item}收入 ${cash(p.amount)} 亿元，占分项收入的 ${p.share}%。`:'');
 let evidence='';
 if(p&&p.priorGross!=null&&p.gross!=null&&s.sector!=='金融'&&Math.abs(p.gross)<150&&Math.abs(p.priorGross)<150)
   evidence=`${p.item}毛利率从 ${prior(DATA.part).slice(0,4)} 年同期的 ${p.priorGross}% 变为 ${half}的 ${p.gross}%。`;
 else if(p&&p.priorShare!=null)evidence=`${p.item}的收入占比上年同期为 ${p.priorShare}%。`;
 const finance=f.revYoy!=null&&f.profitYoy!=null?`${fy}，营收同比 ${pct(f.revYoy)}，归母净利润同比 ${pct(f.profitYoy)}。`:'';
 return {business,strong:evidence+pros,risk:finance+risk,watch,ask:`${s.name}靠什么赚钱？${p?'为什么要看'+p.item+'这块业务？':pros}`,cite:''}
}
function read(s){
 const f=facts(s);
 return `<div class="points">${[['briefcase-business','主营业务',f.business],['shield-check','竞争力',f.strong],['triangle-alert','风险与弱点',f.risk],['scan-eye','跟踪看点',f.watch]].map(([i,t,b],j)=>`<div class="point p${j}"><div class="sym">${icon(i,19)}</div><div><h3>${t}</h3><p>${esc(b)}</p></div></div>`).join('')}</div>
 <div class="source">${icon('book-marked',14)} ${btn('report',esc(f.cite||'查看定期报告原文'))}${f.cite?'':'<span>· 行业问题供核验</span>'}</div>`
}
function noData(text){return `<div class="empty">${icon('book-open-check',32)}<p>${text}</p></div>`}
function stats(s){
 const f=s.fin,bank=s.sector==='金融';
 const rows=s.parts.map(p=>`<div class="part"><div class="between"><b>${esc(p.item)}</b><span>${cash(p.amount)} 亿元　${p.share}%</span></div><div class="track"><i style="width:${p.share}%"></i></div><div class="muted">${p.priorShare!=null?'上年同期占比 '+p.priorShare+'%　':''}${!bank&&p.gross!=null?'本期毛利率 '+p.gross+'%':''}${!bank&&p.priorGross!=null?'，上年同期 '+p.priorGross+'%':''}</div></div>`);
 return `<div class="section"><h3>${half}的收入来自哪里？</h3>${rows.join('')||noData('本期缺少可比的收入拆分，请查阅原文。')}<p class="muted">${s.parts.length?'按'+(s.parts[0].by==='2'?'产品或业务':'行业')+'列出最多 4 项，分母按披露的分项口径，合计可能低于 100%。':''}</p>
 <h3>${fy}的利润跟上营收了吗？</h3><p>营业总收入 ${cash(f.revenue)} 亿元，同比 ${pct(f.revYoy)}。归母净利润 ${cash(f.profit)} 亿元，同比 ${pct(f.profitYoy)}。</p>
 <p>${esc(DATA.lenses[s.industry]?.[2]||'结合利润表和现金流量表看回款情况。')}</p>
 <h3>公司主营业务</h3><p>${esc(s.business||'暂无数据')}</p>
 <div class="source">${btn('sources',icon('info',14)+'取数口径')}${btn('report',icon('file-text',14)+'查财报')}</div></div>`
}
function notes(s){return `<div class="section"><div class="between"><h3>我的笔记</h3><small id="saveNote">仅保存在本机浏览器</small></div><textarea id="notes" maxlength="12000" placeholder="如果朋友问起 ${esc(s.name)}，你会怎么讲？">${esc(state(s.code).note)}</textarea><h3>${esc(s.name)}的资料</h3><div id="files"></div></div>`}
function bottom(s){
 const isDone=finished(s.code);
 return `<div class="cardEnd">${btn('oral',icon('mic',17)+'开口练习','outline')}<div>${btn('mark',icon('rotate-ccw',16)+'再复习','muted','0')}${btn(isDone?'next':'mark',(isDone?'下一家':'学会了')+icon('arrow-right',17),'primary','1')}</div></div>`
}
function stock(s){
 return `<article class="panel dossier">${top(s)}${tabs()}<div id="body">${tab==='read'?read(s):tab==='stats'?stats(s):notes(s)}</div>${bottom(s)}</article>`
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
 pop(s.name+' · 开口练习',`<div class="prompt">${esc(f.ask)}</div>`+(show?`<div class="answers">${[f.business,f.strong,f.risk,f.watch].map(t=>'<p>'+esc(t)+'</p>').join('')}</div><p>你讲清楚了业务、风险和验证方法吗？</p><div class="popacts">${btn('mark','还不熟','outline','0')}${btn('mark','能讲清楚','primary','1')}</div>`:`<p>假设朋友正和你聊天。先讲它怎么赚钱，再用一个数字回答追问，最后说说下一份财报该看什么。</p><div class="clock" id="clock">01:00</div>${btn('reveal','对照参考答案','primary full')}<small class="hint">仅计时，不录音。提前讲完可以直接对照。</small>`));
 if(!show){let end=Date.now()+60000;timer=setInterval(()=>{let n=Math.max(0,Math.ceil((end-Date.now())/1000));if(!n){clearInterval(timer);$('#clock').textContent='时间到'}else if(n<60)$('#clock').textContent='00:'+String(n).padStart(2,'0')},300)}
}
function makeQuiz(){
 let arr=page==='review'?selected().map(s=>s.code):page==='company'?[focus,...peers(db[focus]).map(s=>s.code)]:st.daily;
 if(!arr.length)arr=st.daily;
 const questions=shuffle(arr).slice(0,10).map((c,i)=>{
   const s=db[c],f=facts(s),others=shuffle(A.filter(t=>t.industry!==s.industry&&t.business)).slice(0,3);
   let q,ans,pool,why;
   const hand={'600519':['直销收入增长后，还要看什么才能判断酒类整体需求？','批发代理和酒类总收入',['只看直销渠道毛利率','只看直销门店数量','只看公司总市值'],'risk'],'300750':['利润上涨时，怎样核对宁德时代的回款？','看销售收现和采购付现',['看股本变动','看期末总市值','看动力电池装机份额'],'watch'],'600036':['零售活期存款能给招行带来什么优势？','降低资金成本',['消除贷款坏账','直接提高贷款利率','免除资本要求'],'strong'],'002594':['比亚迪的境外收入增长，能推出汽车毛利率上升吗？','还要比较汽车收入和成本的增幅',['能，境外销售必然更赚钱','能，集团营收增长就够了','只需看手机组装订单'],'risk'],'688981':['晶圆厂产量上升，为什么每片成本可能下降？','更多产量分摊固定折旧',['设备不再折旧','晶圆售价一定上涨','客户一定会提前付款'],'risk']};
   if(hand[c]&&!state(c).wrong&&Math.random()<.8){let a=hand[c];q=a[0];ans=a[1];pool=a[2];why=f[a[3]]}
   else if(i%2&&s.fin.profitYoy!=null&&s.fin.revYoy!=null&&s.fin.profitYoy*s.fin.revYoy!==0){
    q=`${fy}，${s.name}的营收和归母净利润同比怎么变？`;
    let z=['营收和利润都增长','营收增长，利润下降','营收下降，利润增长','营收和利润都下降'];ans=z[(s.fin.revYoy>0?0:2)+(s.fin.profitYoy>0?0:1)];pool=z.filter(x=>x!==ans);why=`营收同比 ${pct(s.fin.revYoy)}，归母净利润同比 ${pct(s.fin.profitYoy)}。`
   }else{q=`${s.name}属于哪个行业？`;ans=s.industry;pool=[...new Set(shuffle(A.map(t=>t.industry)).filter(v=>v!==ans))].slice(0,3);why=f.business}
   return {c,q,ans,opts:shuffle([ans,...pool]),why}
 });
 quiz={questions,i:0,score:0};showQ()
}
function showQ(pick){
 const {i,questions}=quiz,t=questions[i];
 if(!t)return pop('测验完成',`<div class="clock">${quiz.score} / ${questions.length}</div><p>${quiz.score===questions.length?'这组全答对了。试试不看卡片，把它讲给朋友听。':'答错的公司已放入复习本，答对后会移出错题。'}</p><div class="popacts">${btn('close','返回','outline')}${btn('wrong','查看错题','primary')}</div>`);
 const answered=pick!==undefined;
 if(answered){let ok=t.opts[pick]===t.ans;quiz.score+=Number(ok);if(ok)edit(t.c).wrong=false;rate(t.c,ok,!ok);render()}
 pop(`随堂测验　${i+1} / ${questions.length}`,`<div class="prompt">${esc(t.q)}</div>${t.opts.map((x,j)=>btn(answered?'noop':'answer',String.fromCharCode(j+65)+'　'+esc(x),'choice '+(answered?(x===t.ans?'yes':j===pick?'no':''):''),j)).join('')}${answered?`<p><b>${t.opts[pick]===t.ans?'答对了。':'正确答案是'+esc(t.ans)+'。'}</b> ${esc(t.why)}</p>${btn('nextQ',i+1===questions.length?'看成绩':'下一题','primary full')}`:''}`)
}
function searchList(q){$('#hits').innerHTML=A.filter(s=>match(s,q)).slice(0,40).map(s=>btn('stock',`<b>${esc(s.name)}</b><span>${mk(s)} · ${esc(s.industry)}</span>`,'hit',s.code)).join('')||noData('没有匹配的公司');ic()}
function settings(){pop('学习设置',`<div class="between"><strong>每天学几家？</strong><select id="size">${options([3,5,8,10],st.size)}</select></div><p>新学后第 2 天复习。隔天能讲清楚就计入已掌握。此后间隔 3、7、14、30 天再复习。选“再复习”或答错，次日重来。</p>
 <h3>学习记录</h3><p>记录和笔记存在当前浏览器。备份不含资料文件和 API Key，换设备请重新导入资料。</p><div class="popacts">${btn('backup','导出记录','outline')}${btn('restore','恢复记录','outline')}<input id="restorefile" type="file" accept=".json" hidden></div><hr>${btn('sources','数据口径与来源 '+icon('chevron-right',15))}`)}
function sources(){pop('数据口径与来源',`<p>${link(DATA.sourceUrl,'东方财富沪深北 A 股行情 ↗')}　${DATA.asOf} 总市值不低于 200 亿元的 ${A.length} 家公司，含科创板存托凭证。按总市值原值筛选，行业沿用行情分类。快照不随盘中行情变化。</p>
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
 case 'report':report();break;
 case 'oral':oral();break;
 case 'reveal':oral(true);break;
 case 'close':closePop();break;
 case 'mark':mark(v==='1');break;
 case 'next':advance();break;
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
 if(t.id==='notes'){edit(focus).note=t.value;save();$('#saveNote').textContent='已自动保存到本机';countFiles()}
 if(t.id==='find')searchList(t.value);
 if(t.id==='query'){filter.q=t.value;limit=36;results()}
});
document.addEventListener('change',async e=>{
 let t=e.target;
 if(['industry','type'].includes(t.id)){filter[t.id]=t.value;limit=36;results()}
 if(t.id==='size'){st.size=+t.value;makeDaily();focus=st.focus;render();closePop()}
 if(t.id==='restorefile'&&t.files[0]){
 try{let d=JSON.parse(await t.files[0].text());if(d.version!==1||!d.items)throw Error();
 let copy={};for(let [k,x] of Object.entries(d.items)){if(!/^\d{6}$/.test(k))continue;copy[k]={level:[0,1,2,3,4,5].includes(x.level)?x.level:0,note:String(x.note||'').slice(0,12000),fav:!!x.fav,wrong:!!x.wrong};for(let j of ['last','due'])if(/^\d{4}-\d\d-\d\d$/.test(x[j]))copy[k][j]=String(x[j])}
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
