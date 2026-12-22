/* 资料库只使用当前站点的 IndexedDB。记录中所有字段一律当纯文本。 */
(() => {
  'use strict';
  const stocks=window.DATA?.stocks || [];
  const byCode=new Map(stocks.map(s=>[s.code,s]));
  const mounts=new Map(), state={groups:[],rows:[],counts:new Map(),busy:'',note:'',loaded:false};
  const allowed=/\.(pdf|docx|html?|txt|md|markdown)$/i;
  const err='浏览器无法读写本地资料。请检查站点存储权限和可用空间。';
  let db, queue=Promise.resolve();
  const el=(tag,cls='',text='')=>{
    const n=document.createElement(tag);
    if(cls) n.className='lib-'+cls;
    n.textContent=text;
    return n;
  };
  function icon(key) {
    const api=window.lucide;
    if(!api?.icons?.[key] || !api.createElement) return document.createTextNode('');
    const n=api.createElement(api.icons[key]);
    n.setAttribute('aria-hidden','true');
    return n;
  }
  function btn(label,fn,key,cls='btn') {
    const n=el('button',cls,label);
    n.type='button';
    if(key) n.prepend(icon(key));
    n.onclick=fn;
    return n;
  }
  function field(hint) {
    const n=el('input','input');
    n.type='search';n.autocomplete='off';n.spellcheck=false;n.placeholder=hint;n.setAttribute('aria-label',hint);
    return n;
  }
  const name=code=>byCode.get(code)?.name||code;
  const count=code=>code?(state.counts.get(code)||0):state.rows.length;
  function refresh() {
    for (const [host,render] of mounts) {
      if(!host.isConnected) mounts.delete(host);
      else render();
    }
  }
  function publish() {
    state.rows=[];state.counts.clear();
    state.groups.sort((a,b)=>b.at-a.at);
    for(const group of state.groups) for(const item of group.items) {
      state.rows.push({group,item});
      if(item.code) state.counts.set(item.code,count(item.code)+1);
    }
    state.loaded=true;
    refresh();
    window.dispatchEvent(new Event('librarychange'));
  }
  function read(store,key) {
    return new Promise((resolve,reject)=>{
      const source=db.transaction(store).objectStore(store);
      const req=key===undefined ? source.getAll() : source.get(key);
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  function write(group,file) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['groups','files'],'readwrite');
      const docs=tx.objectStore('groups'), blobs=tx.objectStore('files');
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error);
      if(!group.items.length) {docs.delete(group.id);blobs.delete(group.id);}
      else if(file) {docs.add(group);blobs.add(file,group.id);}
      else docs.put(group);
    });
  }
  const ready=new Promise(resolve=>{
    const finish=()=>{publish();resolve();};
    const failure=()=>{db=null;state.note=err;finish();};
    try {
      const req=indexedDB.open('stockStudyFilesV1',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('groups',{keyPath:'id'});
        req.result.createObjectStore('files');
      };
      req.onerror=failure;
      req.onsuccess=async ()=>{
        db=req.result;
        db.onversionchange=()=>{db.close();db=null;state.note=err;refresh();};
        try {state.groups=await read('groups');finish();}
        catch {failure();}
      };
    } catch {queueMicrotask(failure);}
  });
  async function fingerprint(file) {
    if(!window.crypto?.subtle) return [file.name,file.size,file.lastModified].join('|');
    const d=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join('');
  }
  function addFiles(files,code='') {
    const list=Array.from(files||[]);
    async function run() {
      await ready;
      const result={added:0,matched:0,failed:0,skipped:0,warnings:[]};
      const warn=s=>{if(result.warnings.length<12)result.warnings.push(s);};
      if(!db) {result.failed=list.length;warn(err);return result;}
      if(!list.length) return result;
      for(const [i,file] of list.entries()) {
        state.busy='正在读取 '+(i+1)+' / '+list.length+'　'+file.name;refresh();
        try {
          if(!allowed.test(file.name)||file.size>50*1024*1024||!file.size) {
            result.failed++;warn(file.name+' 为空、格式不支持或超过 50 MB。');continue;
          }
          const id=await fingerprint(file);
          if(state.groups.some(g=>g.id===id)) {result.skipped++;continue;}
          const rows=await window.readMaterial(file,stocks);
          if(!rows?.length) {result.failed++;warn('未提取到资料。');continue;}
          const group={id,at:Date.now(),fileName:file.name,batch:rows.length>1,items:rows.map((r,index)=>({
            ...r,index,code:rows.length===1 && byCode.has(code)?code:r.code||''
          }))};
          await write(group,file);
          state.groups.push(group);
          result.added+=group.items.length;
          result.matched+=group.items.filter(x=>x.code).length;
          for(const x of group.items) if(x.warning) warn(x.title+' · '+x.warning);
        } catch(e) {
          if(e?.name==='ConstraintError') result.skipped++;
          else {result.failed++;warn(file.name+' 保存失败，请检查可用空间。');}
        }
      }
      state.busy='';
      state.note=[
        result.added?'新增 '+result.added+' 篇，已关联 '+result.matched+' 篇':'',
        result.skipped?'跳过 '+result.skipped+' 个重复文件':'',
        result.failed?result.failed+' 个文件未导入':'',...result.warnings.slice(0,2)
      ].filter(Boolean).join('　');
      publish();
      return result;
    }
    queue=queue.then(run,run);
    return queue;
  }
  async function change(group,item,action,code) {
    const latest=await read('groups',group.id);
    if(!latest) throw Error();
    if(action==='batch') latest.items=[];
    else if(action==='remove') latest.items=latest.items.filter(x=>x.index!==item.index);
    else latest.items.find(x=>x.index===item.index).code=code;
    await write(latest);
    state.groups=state.groups.filter(g=>g.id!==latest.id);
    if(latest.items.length) state.groups.push(latest);
    state.note=action==='link'?(code?'已关联 '+name(code):'已取消关联'):'已从本机移除资料。';
    publish();
  }
  async function download(group) {
    try {
      const blob=await read('files',group.id);
      if(!blob) throw Error();
      const url=URL.createObjectURL(blob.slice(0,blob.size,'application/octet-stream'));
      const a=el('a');a.href=url;a.download=group.fileName;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    } catch {state.note='找不到本地原件，请刷新后再试。';refresh();}
  }
  function highlight(node,text,q,excerpt=false) {
    const i=q?text.toLowerCase().indexOf(q):-1;
    if(i<0) {node.textContent=excerpt?text.slice(0,110):text;return;}
    const from=excerpt?Math.max(0,i-26):0;
    node.append((from?'…':'')+text.slice(from,i),el('mark','hit',text.slice(i,i+q.length)),text.slice(i+q.length,excerpt?i+q.length+85:undefined));
  }
  function openDialog({group,item},q,link=false) {
    const dlg=el('dialog','dialog'), head=el('div','dh'), title=el('h3','dt',item.title);
    dlg.setAttribute('aria-label',item.title);
    head.append(title,btn('关闭',()=>dlg.close(),'X','textbtn'));
    const panel=el('div','panel'),foot=el('div','foot');
    dlg.append(head,panel,foot);document.body.append(dlg);
    dlg.onclose=()=>dlg.remove();
    dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
    const meta=el('div','meta',group.fileName+(item.page?' · '+item.page+' 页':''));
    function jump() {dlg.close();window.goStock?.(item.code);}
    async function commit(action,code) {
      foot.querySelectorAll('button').forEach(b=>b.disabled=true);
      try {await change(group,item,action,code);dlg.close();}
      catch {dlg.close();state.note=err;refresh();}
    }
    function confirm(action) {
      panel.replaceChildren(meta);
      const batch=action==='batch';
      const msg=batch?'将从当前浏览器移除这份原件和其中全部 '+group.items.length+' 篇资料。':
        group.items.length>1?'只移除本篇学习卡。整包原件仍保留，下载原件时仍含本篇。':'将从当前浏览器移除本篇和原件。';
      panel.append(el('p','body',msg+' 电脑上的源文件不受影响。'));
      foot.replaceChildren(btn('取消',view),btn('确认移除',()=>commit(action),'Trash2','danger'));
    }
    function associate() {
      const query=field('输入公司名称、代码或拼音首字母');
      const list=el('div','choices');
      const filter=()=>{
        const word=query.value.trim().toLowerCase().replace(/\s/g,'');
        const choices=stocks.filter(s=>[s.code,s.name,s.py].some(v=>v?.toLowerCase().replace(/\s/g,'').includes(word)));
        list.replaceChildren(...choices.slice(0,20).map(s=>btn(s.name+'　'+s.code,()=>commit('link',s.code),s.code===item.code?'Check':null,'choice')));
        if (!choices.length) list.append(el('p','meta','当前股票池里没有这家公司。'));
      };
      query.oninput=filter;filter();
      panel.replaceChildren(meta,el('p','prompt','选择要关联的公司'),query,list);
      foot.replaceChildren(btn('返回正文',view));
      if(item.code) foot.append(btn('取消关联',()=>commit('link',''),'Unlink','textbtn'));
      query.focus();
    }
    function view() {
      const bar=el('div','bar');
      if(item.code && byCode.has(item.code)) bar.append(btn(name(item.code)+' '+item.code,jump,'ArrowUpRight','textbtn'));
      bar.append(btn(item.code?'更改关联':'关联公司',associate,'Link2','textbtn'));
      panel.replaceChildren(meta,bar);
      if(item.warning) panel.append(el('p','hint',item.warning));
      const body=el('div','body');highlight(body,item.text,q);
      panel.append(body);
      foot.replaceChildren(btn('下载原件',()=>download(group),'Download'),btn('移除本篇',()=>confirm('remove'),'Trash2','textbtn'));
      if(group.batch) foot.append(btn('移除整包',()=>confirm('batch'),'FolderX','danger'));
      panel.scrollTop=0;
      requestAnimationFrame(()=>body.querySelector('mark')?.scrollIntoView({block:'center'}));
    }
    dlg.showModal();
    if(link)associate();else view();
  }
  function mount(host,code='') {
    if(!host) return;
    const wrap=el('div','wrap'), picker=el('input','picker');
    picker.type='file';picker.multiple=true;picker.accept='.pdf,.docx,.html,.htm,.txt,.md,.markdown';picker.hidden=true;
    const upload=btn('导入资料',()=>picker.click(),'Upload','primary');
    picker.onchange=()=>{addFiles(picker.files,code);picker.value='';};
    const drop=el('div','drop'), copy=el('div','copy');
    copy.append(el('div','prompt',code?'拖入文件，关联到'+name(code):'拖入研报或公司卡片 HTML，可一次导入多份'),el('div','meta','PDF、DOCX、HTML、TXT、Markdown · 每个文件不超过 50 MB'));
    drop.append(upload,copy,picker);
    const note=el('div','note');note.setAttribute('role','status');
    const privacy=el('div','privacy','原件和正文只保存在当前浏览器，不会上传。清除站点数据会移除这些资料。');
    privacy.prepend(icon('LockKeyhole'));
    const tools=el('div','tools'), query=field('搜索正文、文件名或公司'), select=el('select','select');
    select.setAttribute('aria-label','按关联公司筛选');
    tools.append(query);if(!code) tools.append(select);
    const info=el('div','info'), rows=el('div','rows'), pages=el('div','pages');
    wrap.append(drop,privacy,note,tools,info,rows,pages);
    host.replaceChildren(wrap);
    let page=0, oldOptions='',timer;
    const pageSize=code?6:12;
    function render() {
      if(!host.contains(wrap)) {mounts.delete(host);return;}
      note.textContent=state.busy || state.note;
      upload.disabled=!!state.busy||!db;
      const q=query.value.trim().toLowerCase();
      const total=count(code);
      if(!code && state.rows.length) {
        const linked=Array.from(state.counts.keys()).sort((a,b)=>name(a).localeCompare(name(b),'zh-CN'));
        const signature=linked.join(',')+'|'+state.rows.length;
        if(oldOptions!==signature) {
          const prior=select.value;
          select.replaceChildren(new Option('所有公司',''),new Option('未关联','?'),new Option('已关联','+'),...linked.map(c=>new Option(name(c)+' '+c,c)));
          select.value=Array.from(select.options).some(o=>o.value===prior)?prior:'';
          oldOptions=signature;
        }
      }
      const filter=code||select.value;
      const hits=state.rows.filter(({group,item})=>{
        if(filter==='?'?item.code:filter==='+'?!item.code:filter && item.code!==filter) return false;
        return !q||[item.title,group.fileName,item.code,name(item.code),byCode.get(item.code)?.py,item.text].some(v=>v?.toLowerCase().includes(q));
      });
      tools.hidden=!total;info.hidden=!total;
      info.textContent=q||(!code&&filter)?'找到 '+hits.length+' 篇，共 '+total+' 篇':total+' 篇资料'+(code?'':' · 已关联 '+state.counts.size+' 家公司');
      rows.replaceChildren();pages.replaceChildren();
      if(!hits.length) {
        const empty=!state.loaded?'正在读取本机资料…':!db?'本地资料库暂不可用。':total?'没有匹配的资料。':code?'这家公司还没有资料，可添加研报或笔记。':'导入整份公司卡片 HTML 后，每家公司会拆成一篇。未匹配的资料可手动关联。';
        rows.append(el('p','empty',empty));return;
      }
      const n=Math.ceil(hits.length/pageSize);
      page=Math.max(0,Math.min(n-1,page));
      for (const row of hits.slice(page*pageSize,(page+1)*pageSize)) {
        const {group,item}=row;
        const line=el('div','row'),summary=el('div','summary');
        const open=btn(item.title,()=>openDialog(row,q),null,'title');
        const snippet=el('div','snippet');
        highlight(snippet,(item.warning||item.text).replace(/\s+/g,' '),q,true);
        summary.append(open,el('div','meta',group.fileName+(item.page?' · '+item.page+' 页':'')+(group.batch?' · 共 '+group.items.length+' 篇':'')),snippet);
        line.append(summary);
        if(!code) line.append(item.code && byCode.has(item.code)?
          btn(name(item.code),()=>window.goStock?.(item.code),'ArrowUpRight','textbtn'):
          btn('关联公司',()=>openDialog(row,q,true),'Link2','textbtn'));
        line.append(btn('阅读',()=>openDialog(row,q),'BookOpen','btn'));
        rows.append(line);
      }
      if (n>1) {
        const changePage=delta=>{page+=delta;render();tools.scrollIntoView({block:'nearest'});};
        const back=btn('上一页',()=>changePage(-1)),forward=btn('下一页',()=>changePage(1));
        back.disabled=!page;forward.disabled=page===n-1;
        pages.append(back,el('span','meta',(page+1)+' / '+n),forward);
      }
    }
    query.oninput=()=>{page=0;clearTimeout(timer);timer=setTimeout(render,120);};
    select.onchange=()=>{page=0;render();};
    wrap.ondragover=e=>{e.preventDefault();drop.classList.add('lib-over');};
    wrap.ondragleave=e=>{if(!wrap.contains(e.relatedTarget))drop.classList.remove('lib-over');};
    wrap.ondrop=e=>{e.preventDefault();drop.classList.remove('lib-over');if(db)addFiles(e.dataTransfer.files,code);};
    mounts.set(host,render);render();
  }
  window.Library={ready,mount,count,addFiles};
})();
