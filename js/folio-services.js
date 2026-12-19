/* One controller per page, including navigation without a full reload. */
(() => {
  const site=new URL(document.currentScript.dataset.site);
  const origin='https://giscus.app';
  function comments(wrap, signal) {
    const status=wrap.querySelector('.giscus-status');
    const retry=status.querySelector('button');
    const mount=wrap.querySelector('.giscus');
    const props=JSON.parse(wrap.dataset.props);
    const theme=()=>document.documentElement.dataset.theme==='dark' ? wrap.dataset.dark : wrap.dataset.light;
    let observer, timer, client, failed=false;
    function show(message, allowRetry=false) {
      clearTimeout(timer);
      status.hidden=!message;
      status.querySelector('span').textContent=message;
      retry.hidden=!allowRetry;
    }
    function dispose() {
      observer?.disconnect();
      clearTimeout(timer);
      client?.remove();
    }
    function load() {
      dispose();
      failed=false;
      mount.replaceChildren();
      show('正在加载 GitHub 评论…');
      timer=setTimeout(()=>show('评论加载较慢，可以重试或在 GitHub 查看讨论。',true),10000);
      client=document.createElement('script');
      for(const [name,value] of Object.entries(props)) client.setAttribute(name,value);
      client.dataset.theme=theme();
      client.src=origin+'/client.js';
      client.crossOrigin='anonymous';
      client.onerror=()=>show('暂时无法连接 Giscus。',true);
      wrap.appendChild(client);
    }
    retry.addEventListener('click',load,{signal});
    signal.addEventListener('abort',dispose,{once:true});
    window.addEventListener('message',e=>{
      const data=e.data?.giscus;
      if(e.origin!==origin || !data || e.source!==mount.querySelector('iframe')?.contentWindow) return;
      if(data.resizeHeight && !failed) show('');
      if(typeof data.error!=='string' || data.error.includes('Discussion not found')) return;
      failed=true;
      const login=/Bad credentials|Invalid state value|State has expired/.test(data.error);
      show(login ? 'GitHub 登录已失效，请重新登录。' : 'GitHub 暂时无法读取这篇讨论。',true);
    },{signal});
    anzhiyu.addGlobalFn('themeChange',mode=>{
      if(signal.aborted) return;
      const value=mode==='dark' ? wrap.dataset.dark : wrap.dataset.light;
      mount.querySelector('iframe')?.contentWindow.postMessage({giscus:{setConfig:{theme:value}}},origin);
    },'giscus');
    if(wrap.dataset.lazy!=='true' || location.pathname==='/comments/' ||
       new URLSearchParams(location.search).has('giscus') || !('IntersectionObserver' in window)) load();
    else {
      observer=new IntersectionObserver(entries=>{
        if(!signal.aborted && !client && entries.some(entry=>entry.isIntersecting)) load();
      },{rootMargin:'800px 0px'});
      observer.observe(wrap);
    }
  }

  // Busuanzi identifies the site and article from the referrer. Localhost is
  // shared by unrelated sites. Never send login parameters to the counter.
  function count(signal) {
    const fields=['site_uv','site_pv','page_pv'].map(key=>[key,document.getElementById('busuanzi_value_'+key)]).filter(([,node])=>node);
    if(!fields.length) return;
    function render(data,note) {
      for(const [key,node] of fields) {
        const n=data?.[key];
        const valid=Number.isSafeInteger(n) && n>=0;
        node.classList.toggle('folio-count-note',!valid);
        node.textContent=valid ? String(n) : note;
      }
    }
    if(location.origin!==site.origin) return render(null,'仅线上统计');
    const query=new URLSearchParams(location.search);
    if([...query.keys()].some(key=>key!=='v')) return render(null,'本次未统计');
    const cb='BusuanziCallback_'+Math.floor(1099511627776*Math.random());
    const script=document.createElement('script');
    const timeout=setTimeout(()=>finish(null),8000);
    function cleanup() {
      clearTimeout(timeout);
      delete window[cb];
      script.remove();
    }
    function finish(data) {
      cleanup();
      if(!signal.aborted) render(data,'暂不可用');
    }
    window[cb]=finish;
    signal.addEventListener('abort',cleanup,{once:true});
    script.async=true;
    script.referrerPolicy='no-referrer-when-downgrade';
    script.src='https://busuanzi.ibruce.info/busuanzi?jsonpCallback='+cb;
    script.onerror=()=>finish(null);
    document.head.appendChild(script);
  }

  let page, container;
  function init() {
    const next=document.getElementById('body-wrap');
    if(page && !page.signal.aborted && next===container) return;
    page?.abort();
    page=new AbortController();
    container=next;
    count(page.signal);
    const wrap=document.getElementById('giscus-wrap');
    if(wrap) comments(wrap,page.signal);
  }
  document.addEventListener('pjax:send',()=>page?.abort());
  document.addEventListener('pjax:complete',init);
  init();
})();
