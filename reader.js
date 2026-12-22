/* 本地资料导入，所有返回值均为不可信纯文本。显示时使用 textContent。 */
(() => {
  'use strict';
  const MAX_FILE = 50 * 1024 * 1024;
  const MAX_TEXT = 4_000_000;
  const MAX_XML = 24 * 1024 * 1024;
  const MAX_PAGES = 1000;
  const asset = name => new URL('assets/' + name, document.baseURI).href;
  const clean = s => String(s || '').replace(/\u0000/g, '').replace(/\r\n?/g, '\n')
    .replace(/[\t \u00a0\u3000]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const norm = s => String(s || '').normalize('NFKC').replace(/\s+/g, '').toUpperCase();
  const short = s => s.replace(/^[*]?ST(?=[\u3400-\u9fff])|^(?:XD|XR|DR)(?=[\u3400-\u9fff])/,'').replace(/-[UWD]{1,3}$/,'');
  function makeMatcher(stocks) {
    const exact = new Map(), simple = new Map(), codes = new Set();
    const add = (map,k,c) => { if (k) map.set(k, map.has(k) && map.get(k)!==c ? '' : c); };
    for (const item of stocks || []) {
      const code = String(item.code || '').padStart(6,'0'), name=norm(item.name);
      if (!/^\d{6}$/.test(code) || code==='000000' || !name) continue;
      add(exact,name,code);
      add(simple,short(name),code);
      codes.add(code);
    }
    const company = name => exact.has(name) ? exact.get(name) : simple.get(short(name));
    return (s,isCard=false) => {
      const key=norm(s);
      if (!key) return '';
      if (exact.has(key)) return exact.get(key);
      const numbered = new Set(Array.from(String(s).normalize("NFKC").matchAll(/(?:^|[^0-9])(\d{6})(?!\d)/g),m=>m[1]).filter(c=>codes.has(c)));
      if (numbered.size) return numbered.size===1 ? [...numbered][0] : '';
      const matches = new Set();
      const consider = token => { const c=company(token); if(c) matches.add(c); };
      consider(key);
      if (/(?:香港上市|香港联交所|港股|H股|\.HK|美股|非公司|非上市公司)/.test(key)) return '';
      // 仅接受独立名称，避免把简称相同前缀的不同公司合并。
      const stem = key.replace(/[（(][^()]*[)）]$/,'');
      consider(stem);
      const words = String(s).normalize('NFKC').split(/[\s:、，,\[\]《》“”·|/_—–()\-]+/);
      if (!isCard) words.push(key);
      for (const word of words) {
        let part=norm(word);
        if (!isCard) {
          part=part.replace(/^(?:\d{4,8}年?|深度研究|深度报告|公司研究|公司点评|研报|关于|解读|跟踪)+/,'')
            .replace(/(?:股份有限公司|有限公司|深度(?:报告|研究)?|研报|报告|年报|第?[一二三四1-4]季度?报|季报|半年报|财报|调研|点评|复盘|路演|纪要|投资者关系|业绩|分析|笔记|研究|跟踪|年度|Q[1-4]|H[12]|\d{4,8}年?).*$/,'');
        }
        if (part.length>=3) consider(part);
      }
      return matches.size===1 ? [...matches][0] : '';
    };
  }
  function decode(bytes) {
    let enc='utf-8';
    if (bytes[0]===255 && bytes[1]===254) enc='utf-16le';
    if (bytes[0]===254 && bytes[1]===255) enc='utf-16be';
    try {return new TextDecoder(enc,{fatal:true}).decode(bytes);}
    catch {return new TextDecoder('gb18030').decode(bytes);}
  }
  // <template> 的文档片段不会执行脚本或装载图片、样式、框架等资源。片段永不插入活动页面。
  function htmlContent(source,base,match) {
    const tmpl=document.createElement('template');
    tmpl.innerHTML=source;
    const doc=tmpl.content;
    doc.querySelectorAll('script,style,link,meta,title,base,iframe,frame,object,embed,svg,math,canvas,noscript,template,textarea,[hidden]').forEach(el=>el.remove());
    const blocks=/^(ARTICLE|ASIDE|BLOCKQUOTE|BR|DIV|FIGURE|FIGCAPTION|FOOTER|H[1-6]|HEADER|HR|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TR|UL)$/;
    function read(root) {
      const parts=[];
      function walk(node,depth) {
        if (depth>512) return;
        if (node.nodeType===3) {parts.push(node.data);return;}
        if (node.nodeType!==1 && node.nodeType!==11) return;
        const tag=node.tagName, line=blocks.test(tag);
        if(line) parts.push('\n');
        for (let child=node.firstChild;child;child=child.nextSibling) walk(child,depth+1);
        if(line) parts.push('\n');
        if(tag==='B'||tag==='TH'||tag==='TD'||tag==='STRONG'||tag==='SPAN') parts.push(' ');
      }
      walk(root,0);
      return clean(parts.join(''));
    }
    const cards=doc.querySelectorAll('article.card');
    if (!cards.length) return [{...base,text:read(doc.querySelector('main')||doc)}];
    if (cards.length>10000) throw new Error('too many cards');
    const result=[];
    for(const card of cards) {
      if(card.parentElement?.closest('article.card')) continue;
      const heading=card.querySelector('.cname,h1,h2,h3,h4,h5,h6');
      const name=clean(card.getAttribute('data-name') || heading?.firstChild?.textContent || heading?.textContent);
      const title=name.slice(0,240)||base.title;
      const code=match(card.getAttribute('data-code')||'',true)||match(name,true);
      result.push({title,code,text:read(card)});
    }
    return result;
  }
  function wordContent(bytes) {
    if (!window.fflate?.unzipSync) throw Error('docx unavailable');
    let found=false;
    const files=window.fflate.unzipSync(bytes,{filter(info) {
      if (info.name!=='word/document.xml') return false;
      if (found || !info.originalSize || info.originalSize>MAX_XML) throw Error('invalid document');
      found=true;
      return true;
    }});
    const body=files['word/document.xml'];
    if(!body || body.length>MAX_XML) throw Error('missing document');
    const text=decode(body);
    if(/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('invalid XML');
    const xml=new DOMParser().parseFromString(text,'application/xml');
    if(xml.querySelector('parsererror') || xml.documentElement.localName!=='document') throw Error('invalid document');
    const out=[];
    const walk=(node,depth=0) => {
      if(depth>128 || !node) return;
      const t=node.localName;
      if(t==='del' || t==='moveFrom' || t==='instrText' || t==='object' || t==='drawing') return;
      if(t==='t') {out.push(node.textContent);return;}
      if(t==='tab') out.push(' ');
      if(t==='br'||t==='cr') out.push('\n');
      for (let x=node.firstElementChild;x;x=x.nextElementSibling) walk(x,depth+1);
      if(t==='p'||t==='tr') out.push('\n');
    };
    walk(xml.documentElement);
    return clean(out.join(''));
  }
  async function pdfContent(bytes,base) {
    const pdf=await import(asset('pdf.min.mjs'));
    pdf.GlobalWorkerOptions.workerSrc=asset('pdf.worker.min.mjs');
    const task=pdf.getDocument({
      data:bytes, cMapUrl:asset('cmaps/'),cMapPacked:true,
      disableFontFace:true, useSystemFonts:false, isEvalSupported:false, useWasm:false,
      verbosity:0, stopAtErrors:false, enableXfa:false
    });
    try {
      const doc=await task.promise;
      const result={...base,page:doc.numPages};
      let chars=0,blank=0,failed=0;
      const pages=[];
      for(let n=1;n<=Math.min(MAX_PAGES,doc.numPages) && chars<MAX_TEXT;n++) {
        let page,body='';
        try {
          page=await doc.getPage(n);
          const content=await page.getTextContent();
          const parts=[];
          let previous;
          for(const x of content.items) {
            if(typeof x.str!=='string') continue;
            if(previous && !previous.hasEOL && /[a-z0-9]$/i.test(previous.str) && /^[a-z0-9]/i.test(x.str)) {
              const gap=x.transform[4]-previous.transform[4]-previous.width;
              if(gap>Math.max(1, x.height*.15)) parts.push(' ');
            }
            parts.push(x.str);
            if (x.hasEOL) parts.push('\n');
            previous=x;
          }
          body=clean(parts.join(''));
        } catch {failed++;}
        finally {page?.cleanup();}
        if(!body || /^(?:第)?\s*\d+(?:\s*\/\s*\d+)?\s*页?$/.test(body)) blank++;
        pages.push('第 '+n+' 页\n'+body);
        chars+=body.length;
      }
      if(blank===pages.length) {
        result.text='';
        result.warning=failed===pages.length?'PDF 正文解析失败，可保留原件。':'未识别到正文，扫描件需先做文字识别。';
      } else {
        result.text=pages.join('\n\n');
        if(pages.length<doc.numPages) result.warning='文件较长，已提取前 '+pages.length+' 页。';
        else if(failed) result.warning=failed+' 页未能提取文字，可查阅原件。';
      }
      return [result];
    } catch(e) {
      if (e?.name==='PasswordException') return [{...base,warning:'PDF 有密码保护，请选择可直接阅读的副本。'}];
      throw e;
    } finally {try {await task.destroy();} catch {}}
  }
  window.readMaterial=async (file,stocks=[])=>{
    const match=makeMatcher(stocks);
    const name=file?.name || '未命名资料';
    const title=clean(name.replace(/\.[a-z0-9]+$/i,'')).slice(0,240)||name;
    const ext=name.toLowerCase().split('.').pop();
    const base={code:match(title),title,text:''};
    if(!file?.size) return [{...base,warning:'文件为空，未提取文字。'}];
    if(file.size>MAX_FILE) return [{...base,warning:'文件超过 50 MB，建议分拆后导入。'}];
    try {
      const bytes=new Uint8Array(await file.arrayBuffer());
      let records;
      if(ext==='pdf') records=await pdfContent(bytes,base);
      else if(ext==='docx') records=[{...base,text:wordContent(bytes)}];
      else if(['html','htm'].includes(ext)) records=htmlContent(decode(bytes),base,match);
      else if(['txt','md','markdown'].includes(ext)) records=[{...base,text:clean(decode(bytes))}];
      else return [{...base,warning:'暂不支持提取此格式，可保留原件。'}];
      for (const record of records) {
        if(!record.text && !record.warning) record.warning='没有可提取的文字，可保留原件。';
        if(record.text.length>MAX_TEXT) {
          record.text=record.text.slice(0,MAX_TEXT);
          record.warning='正文较长，只提取了前 400 万字。';
        }
      }
      return records;
    } catch {
      return [{...base,warning:'未能提取正文，可保留原件或换用文字版。'}];
    }
  };
})();
