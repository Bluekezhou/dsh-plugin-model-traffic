window.__ModuleLoader__.load({
  id: 'dsh-plugin-model-traffic',
  factory(require) {
    const React = require('react'), h = React.createElement;
    const id = 'dsh-plugin-model-traffic', slot = 'plugins.bundle.config';
    const row = id;
    const zh = {
      preview:'试跑当前规则', testing:'正在试跑…', sample:'示例请求体（JSON）', samplePath:'示例请求路径',
      privacy:'仅将手填示例和当前规则发给 DSH Host 的 jq，不保存、不请求供应商。请使用虚构数据，不要粘贴密钥或真实对话。',
      added:'新增字段', removed:'删除字段', modified:'修改字段', unchanged:'未改变任何字段。',
      matched:'命中规则 {n}', previewFail:'试跑不可用，请检查连接、权限或稍后重试。', large:'输入或输出超过 128 KiB。', sampleError:'请填写以 / 开头的路径，不要填写完整 URL。',
      jq:'jq 执行失败：检查安装、表达式、耗时及输出是否恰好为一个 JSON 对象。', json:'请求体不是有效 JSON。', shape:'请提供 model 字符串和 messages 数组；responses 路径需要 input 或 previous_response_id。',
      'no-rules':'没有规则。', missPath:'请求路径不受支持或没有匹配路径的规则。', missModel:'模型 ID 未匹配。', field:'缺少规则要求的顶层字段。',
      badMode:'请选择一种记录模式。', modeTitle:'记录模式', modeOff:'关闭', modeErrors:'仅失败', modeAll:'全部',
      modeTip:'模型请求由 DSH Host 发出时记录：全部请求，或只记录被供应商拒绝（4xx/5xx）和网络失败的请求。记录包含请求头（密钥已遮盖）、请求体、响应头与响应体，请求体完整记录、响应体最多 1 MiB；成功响应的正文只在「全部」模式下记录。记录保存在本机 ~/.dsh/model-traffic，最多保留最近 100 条。',
      pageTitle:'模型流量', pageSubtitle:'实时查看 DSH Host 与模型之间的请求，不属于任何会话，可按会话筛选。', allSessions:'全部会话', failures:'仅看失败', everything:'全部请求', auto:'自动刷新', refresh:'刷新', clear:'清空记录', clearConfirm:'清空全部流量记录？此操作不可撤销。', empty:'暂无记录。发出一次模型请求后会出现在这里。',
      emptyFiltered:'当前筛选下没有记录。', noSession:'（无会话）', back:'返回列表', loading:'正在读取…', failed:'读取失败，请确认插件已启用后重试。', time:'时间', request:'模型', duration:'耗时', session:'会话', status:'状态', networkError:'网络错误', repaired:'已修复', ruleShort:'规则 {n}',
      requestHeaders:'请求头', requestBody:'请求体', responseHeaders:'响应头', responseBody:'响应体', noBody:'（无正文）', truncated:'这条记录的正文已截断。', copy:'复制', copied:'已复制', copyFailed:'复制失败', call:'调用', provider:'渠道', purpose:'用途', effort:'推理强度', agentModel:'会话模型', wireModel:'请求模型', streamFlag:'流式', detail:'请求详情', settingsTip:'jq 修复规则在「插件 → DSH 模型流量」页配置。',
      title:'请求修复规则', routing:'DSH Host 使用 fetch 发送模型请求前会应用以下规则。无需更改供应商 Base URL。',
      rules:'匹配规则', tip:'从上到下仅执行首条命中规则。同一条规则的条件需同时满足；留空表示不限。模型和路径支持末尾 *。',
      rule:'规则 {n}', model:'模型 ID', path:'请求路径', has:'存在的顶层字段', filter:'jq 表达式', add:'添加规则', remove:'删除规则 {n}',
      save:'保存配置', saving:'正在保存…', saved:'配置已保存。', discard:'放弃修改，使用已保存配置', dirty:'有尚未保存的修改。',
      load:'正在加载配置…', unavailable:'此配置不可用。请确认插件已启用，且当前连接可以查看设置。', retry:'重新加载', readonly:'当前设置只读。',
      conflict:'配置已在其他位置更改。请先查看最新配置，再重新编辑。', refused:'主机未接受此次修改，请检查配置或重新载入后再试。',
      badFilter:'规则 {n} 需要填写 jq 表达式，且不能以 - 开头。', badPattern:'规则 {n} 的通配符 * 只能出现在末尾。',
    };
    const en = {
      badMode:'Choose a recording mode.', modeTitle:'Recording mode', modeOff:'Off', modeErrors:'Failures only', modeAll:'All',
      modeTip:'Records model requests as DSH Host sends them: every request, or only those the provider rejected (4xx/5xx) or that failed on the network. A record holds redacted request headers, the request body, response headers and body, with full JSON requests and up to 1 MiB per response; successful response bodies are kept in "All" mode only. Records stay on this machine in ~/.dsh/model-traffic, latest 100 kept.',
      pageTitle:'Model traffic', pageSubtitle:'Model requests sent by the DSH Host, live. The page belongs to no session and can filter by one.', allSessions:'All sessions', failures:'Failures only', everything:'All requests', auto:'Auto refresh', refresh:'Refresh', clear:'Clear records', clearConfirm:'Clear every traffic record? This cannot be undone.', empty:'No records yet. They appear after the next model request.',
      emptyFiltered:'No records match these filters.', noSession:'(no session)', back:'Back to list', loading:'Loading…', failed:'Could not read records. Check that the plugin is enabled and retry.', time:'Time', request:'Model', duration:'Duration', session:'Session', status:'Status', networkError:'Network error', repaired:'Repaired', ruleShort:'Rule {n}',
      requestHeaders:'Request headers', requestBody:'Request body', responseHeaders:'Response headers', responseBody:'Response body', noBody:'(no body)', truncated:'This recorded body was truncated.', copy:'Copy', copied:'Copied', copyFailed:'Copy failed', call:'Call', provider:'Provider', purpose:'Purpose', effort:'Effort', agentModel:'Session model', wireModel:'Wire model', streamFlag:'Stream', detail:'Request detail', settingsTip:'jq repair rules live on the plugin page under Plugins.',
      preview:'Test current rules', testing:'Testing…', sample:'Sample request body (JSON)', samplePath:'Sample request path',
      privacy:'Only the sample and current rules go to jq on the DSH Host. No saving or provider request. Use synthetic data, never keys or real conversations.',
      added:'Added keys', removed:'Removed keys', modified:'Modified keys', unchanged:'No fields changed.',
      matched:'Matched rule {n}', previewFail:'Preview unavailable. Check access and connection or retry later.', large:'Input or output exceeds 128 KiB.', sampleError:'Enter a path starting with /, not a URL.',
      jq:'jq failed. Check installation, syntax, timeout and that the output is exactly one JSON object.', json:'Invalid JSON body.', shape:'Provide a model string and a messages array, or input or previous_response_id for responses.',
      'no-rules':'No rules.', missPath:'Unsupported or unmatched request path.', missModel:'Model ID did not match.', field:'Missing required top-level key.',
      title:'Request repair rules', routing:'DSH Host applies these rules before sending model requests with fetch. Keep the provider Base URL unchanged.',
      rules:'Matching rules', tip:'Only the first matching rule runs. All its conditions must match. Leave a condition empty to ignore it. Models and paths support a trailing *.',
      rule:'Rule {n}', model:'Model ID', path:'Request path', has:'Required top-level key', filter:'jq expression', add:'Add rule', remove:'Remove rule {n}',
      save:'Save configuration', saving:'Saving…', saved:'Configuration saved.', discard:'Discard changes and use saved configuration', dirty:'There are unsaved changes.',
      load:'Loading configuration…', unavailable:'Configuration unavailable. Check that the plugin is active and this connection can view settings.', retry:'Reload', readonly:'Settings are read-only.',
      conflict:'Configuration changed elsewhere. Load the latest configuration before editing again.', refused:'The host refused the changes. Check the configuration or reload and retry.',
      badFilter:'Rule {n} needs a jq expression that does not start with -.', badPattern:'Rule {n} only supports a single trailing * wildcard.',
    };
    const draftFrom = (v = {}) => ({mode:['off','errors','all'].includes(v.mode)?v.mode:'errors',rules:(v.rules ?? []).map(r=>({...r}))});
    function operations(draft, t) {
      const rules = draft.rules.map((r,i) => {
        const rule = {filter:r.filter?.trim()};
        if (!rule.filter || rule.filter.startsWith('-')) throw Error(t('badFilter',{n:i+1}));
        for (const key of ['model','path','has']) {
          const value = r[key]?.trim(); if (!value) continue;
          if (key !== 'has' && !/^[^*]*\*?$/.test(value)) throw Error(t('badPattern',{n:i+1}));
          rule[key] = value;
        }
        return rule;
      });
      if (!['off','errors','all'].includes(draft.mode)) throw Error(t('refused'));
      return [{op:'set',path:['mode'],value:draft.mode},{op:'set',path:['rules'],value:rules}];
    }
    const style = {
      layout:{display:'grid',gap:12,minWidth:0}, row:{display:'flex',flexWrap:'wrap',alignItems:'center',gap:8},
      group:{minWidth:0,margin:0,padding:12,borderRadius:8,border:'1px solid var(--dsw-alias-border-l3)'},
      input:{width:'100%',minWidth:0,boxSizing:'border-box',color:'inherit',background:'var(--dsw-alias-bg-base)',border:'1px solid var(--dsw-alias-border-l3)',borderRadius:6,padding:'6px 8px'},
    };
    // Typography follows the native settings pages: 14/22 body, 14/500 page and section titles,
    // 13/500 field labels and legends, 13/20 controls and buttons, 12/18 hints in label-tertiary.
    // Every size comes from the theme's --dsw-font-* tokens, so the user's font family and palette
    // apply here too; no font is named.
    const css = `.dsh-rr{font:var(--dsw-font-s-14);color:var(--dsw-alias-label-primary)}`
      + `.dsh-rr h3{font:var(--dsw-font-s-strong-14)}.dsh-rr h4{font:var(--dsw-font-s-strong-14)}.dsh-rr :is(legend,label){font:var(--dsw-font-xs-strong-13)}`
      + `.dsh-rr p{font:var(--dsw-font-xs-13);color:var(--dsw-alias-label-tertiary)}.dsh-rr small{font:var(--dsw-font-xxs-12);color:var(--dsw-alias-label-tertiary)}`
      + `.dsh-rr p[role]{font:var(--dsw-font-s-14);color:var(--dsw-alias-label-primary)}.dsh-rr p[role=alert]{color:var(--dsw-alias-state-error-primary)}`
      + `.dsh-rr :is(input,textarea,button){font:var(--dsw-font-xs-13)}`
      + `@media(any-pointer:coarse){.dsh-rr :is(input,textarea){font-size:16px}}`;
    async function testDraft(draft,path,body,t) {
      let rules;
      try { rules = operations(draft,t).find(op=>op.path[0]==='rules').value; } catch (error) { return {validation:error.message}; }
      const response = await fetch('/api/model-traffic/preview',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
        headers:{'content-type':'application/json','x-model-traffic-preview':'1'},body:JSON.stringify({rules,path,body})});
      if (!response.ok) return {error:response.status===413?'large':'previewFail'};
      return response.json();
    }
    function Preview({draft,t,testDraft}) {
      const [path,setPath] = React.useState('/v1/messages');
      const [body,setBody] = React.useState('{"model":"demo","messages":[],"temperature":0.2}');
      const [result,show] = React.useState(null), [busy,setBusy] = React.useState(false);
      const key = JSON.stringify([draft.rules,path,body]);
      const current = result?.key === key ? result : null;
      async function run() {
        if (busy) return;
        setBusy(true); show(null);
        try { show({key,...await testDraft(draft,path,body,t)}); }
        catch { show({key,error:'previewFail'}); }
        finally { setBusy(false); }
      }
      const changes = Object.entries(current?.changes ?? {}).filter(([,keys])=>keys.length);
      const code = current?.error || current?.reason;
      const message = ({path:'missPath',model:'missModel',sample:'sampleError',rules:'refused'})[code] ?? code;
      return h('fieldset',{style:{...style.group,...style.layout}},h('legend',null,t('preview')),
        h('small',null,t('privacy')),
        h('label',null,t('samplePath'),h('input',{style:style.input,value:path,onChange:e=>setPath(e.target.value),onKeyDown:e=>{if(e.key==='Enter')e.preventDefault();}})),
        h('label',null,t('sample'),h('textarea',{style:style.input,rows:4,value:body,onChange:e=>setBody(e.target.value),spellCheck:false})),
        h('div',null,h('button',{type:'button',disabled:busy,onClick:run},t(busy?'testing':'preview'))),
        current && h('div',{role:current.error || current.validation?'alert':'status'},current.rule && h('strong',null,t('matched',{n:current.rule})),
          current.validation || (message && h('p',null,t(message))),
          current.changes && (changes.length ? changes.map(([kind,keys])=>h('p',{key:kind,style:{overflowWrap:'anywhere'}},t(kind),': ',keys.map(k=>JSON.stringify(k)).join(', '))) : h('p',null,t('unchanged'))),
          current.output && h('textarea',{style:style.input,rows:5,readOnly:true,'aria-label':t('matched',{n:current.rule}),value:current.output})));
    }
    function Page({source,mirror,saveDraft,testDraft,t}) {
      const state = React.useSyncExternalStore(source.subscribe,source.getSnapshot);
      const sync = React.useSyncExternalStore(mirror.subscribe,mirror.getSnapshot);
      const [edit,setEdit] = React.useState(null), [busy,setBusy] = React.useState(false), [notice,setNotice] = React.useState(null);
      const gate = React.useRef(false);
      if (state.status !== 'ready') return h('section',{className:'dsh-rr'},h('style',null,css),h('h3',null,t('title')),h('p',{role:sync.error?'alert':'status'},sync.error || t(state.status==='loading'?'load':'unavailable')),sync.error && h('button',{type:'button',onClick:mirror.ensure},t('retry')));
      const draft = edit?.draft ?? draftFrom(state.value), conflict = edit !== null && edit.revision !== state.revision;
      function change(next) {setEdit({revision:edit?.revision ?? state.revision,draft:next});setNotice(null);}
      function set(key,val) {change({...draft,[key]:val});}
      async function save(event) {
        event.preventDefault(); if (!edit || gate.current || conflict || !state.writable) return;
        gate.current = true; setBusy(true); setNotice(null);
        try { await saveDraft(edit.draft,edit.revision,t); setEdit(null); setNotice({key:'saved'}); }
        catch (error) { setNotice({error:error.message || String(error)}); }
        finally { gate.current = false; setBusy(false); }
      }
      const field = (key,value,onChange,attrs={},multiline=false) => h('label',{key,style:{display:'grid',gap:4,minWidth:0}},t(key),h(multiline?'textarea':'input',{style:style.input,value:value??'',onChange:e=>onChange(e.target.value),...attrs}));
      return h('form',{className:'dsh-rr',style:style.layout,onSubmit:save},h('style',null,css),h('h3',null,t('title')),
        h('fieldset',{disabled:busy || !state.writable,style:{...style.layout,minInlineSize:0,border:0,padding:0,margin:0}},
          h('p',null,t('routing')),
          h('h4',null,t('modeTitle')),h('div',{role:'radiogroup','aria-label':t('modeTitle'),style:style.row},...['off','errors','all'].map(m=>h('label',{key:m,style:{display:'inline-flex',alignItems:'center',gap:4}},h('input',{type:'radio',name:'dsh-rr-mode',value:m,checked:draft.mode===m,onChange:()=>set('mode',m)}),t('mode'+m[0].toUpperCase()+m.slice(1))))),h('small',{style:{color:'var(--dsw-alias-label-tertiary)'}},null,t('modeTip')),
          h('h4',null,t('rules')),h('small',null,t('tip')),
          ...draft.rules.map((rule,i)=>h('fieldset',{key:i,style:style.group},h('legend',null,t('rule',{n:i+1})),h('div',{style:style.layout},
            ...['model','path','has','filter'].map(key=>field(key,rule[key],v=>set('rules',draft.rules.map((r,j)=>i===j?{...r,[key]:v}:r)),{placeholder:{model:'example-*',path:'/v1/messages',has:'temperature',filter:'del(.temperature)'}[key]},key==='filter')),
            h('div',null,h('button',{type:'button',onClick:()=>set('rules',draft.rules.filter((_,j)=>j!==i))},t('remove',{n:i+1}))) ))),
          h('div',null,h('button',{type:'button',onClick:()=>set('rules',[...draft.rules,{filter:''}])},t('add')))),
        state.writable && h(Preview,{draft,t,testDraft}),
        !state.writable && h('p',{role:'status'},t('readonly')),
        conflict && !busy && h('p',{role:'alert'},t('conflict')),
        notice && h('p',{role:notice.error?'alert':'status'},notice.error || t(notice.key)),
        edit && !notice && !conflict && h('small',null,t('dirty')),
        h('div',{style:style.row},h('button',{type:'submit',disabled:busy || !state.writable || !edit || conflict},t(busy?'saving':'save')),
          edit && h('button',{type:'button',disabled:busy,onClick:()=>{setEdit(null);setNotice(null);}},t('discard'))));
    }
    const face = store => ({getSnapshot:()=>store.getSnapshot(),subscribe:f=>store.subscribe(f)});
    // ---- Traffic page: a root page of its own, with an optional session filter ----
    const BASE='/api/model-traffic/v2', emptySessions={}, noopSubscribe=()=>()=>{};
    async function api(path,init) {
      const response=await fetch(BASE+(path||''),{credentials:'same-origin',redirect:'error',cache:'no-store',...init});
      if(!response.ok) throw Error('http '+response.status);
      return response.status===200?response.json():null;
    }
    const pretty=text=>{ if(typeof text!=='string'||text.length>4*1024*1024) return text; try {return JSON.stringify(JSON.parse(text),null,2)} catch {return text} };
    const headerText=headers=>Object.entries(headers??{}).map(([k,v])=>k+': '+v).join('\n');
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    function Body({label,text,truncated,t}) {
      const [note,setNote]=React.useState('');
      async function copy() {
        try {await navigator.clipboard.writeText(text);setNote(t('copied'))} catch {setNote(t('copyFailed'))}
      }
      return h('section',{className:'dsh-mt-sec'},h('div',{className:'dsh-mt-row'},h('h3',null,label),text&&h('button',{type:'button',onClick:copy},t('copy')),note&&h('small',{role:'status'},note)),
        truncated&&h('p',{role:'status'},t('truncated')),
        text ? h('pre',{className:'dsh-mt-pre',tabIndex:0},pretty(text)) : h('p',null,t('noBody')));
    }
    function Detail({record,t,back}) {
      const facts=[['time',new Date(record.time).toLocaleString()],['status',record.error?t('networkError'):record.status],['duration',record.durationMs!=null?record.durationMs+' ms':null],
        ['call',record.call],['provider',record.provider],['agentModel',record.agentModel],['wireModel',record.model],['effort',record.reasoningEffort],['purpose',record.purpose],
        ['streamFlag',record.stream?'✓':null],['session',record.sessionId??t('noSession')],['url',record.method+' '+record.url],['mode',record.mode]];
      return h('div',{className:'dsh-mt-detail'},h('div',{className:'dsh-mt-row'},h('button',{type:'button',onClick:back},'← '+t('back')),h('h2',null,t('detail'),' #',record.id)),
        record.error&&h('p',{role:'alert',className:'dsh-mt-error'},record.error),
        h('dl',{className:'dsh-mt-facts'},...facts.filter(([,v])=>v!=null&&v!=='').map(([k,v])=>h('div',{key:k},h('dt',null,t(k)),h('dd',null,String(v))))),
        h(Body,{label:t('requestHeaders')+(record.rule?' · '+t('ruleShort',{n:record.rule}):''),text:headerText(record.requestHeaders),truncated:false,t}),
        h(Body,{label:t('requestBody'),text:record.requestBody,truncated:record.requestTruncated,t}),
        h(Body,{label:t('responseHeaders'),text:record.responseHeaders?headerText(record.responseHeaders):null,truncated:false,t}),
        h(Body,{label:t('responseBody'),text:record.responseBody,truncated:record.responseTruncated,t}));
    }
    function TrafficPage({t,form,sessions}) {
      const [data,setData]=React.useState(null),[error,setError]=React.useState(''),[session,setSession]=React.useState(''),[failures,setFailures]=React.useState(false);
      const [auto,setAuto]=React.useState(true),[open,setOpen]=React.useState(null),[notice,setNotice]=React.useState(''),[busy,setBusy]=React.useState(false);
      const subscribe=React.useCallback(fn=>sessions.list.subscribe(fn),[sessions]);
      const view=React.useSyncExternalStore(sessions?.list?subscribe:noopSubscribe,()=>sessions?.list?.getSnapshot?.()?.byId??emptySessions);
      const title=id=>view[id]?.displayTitle??id;
      async function load() {
        try {
          const next=await api('/records?sessionId='+encodeURIComponent(session)+(failures?'&failures=1':''));
          if(!Array.isArray(next?.records)) throw Error('invalid list');
          setError('');setData(prev=>prev&&same(prev,next)?prev:next);
        } catch {setError(t('failed'))}
      }
      React.useEffect(()=>{
        let pending=false
        const tick=()=>{if(!pending&&!document.hidden){pending=true;load().finally(()=>{pending=false})}};
        tick();if(!auto)return;const timer=setInterval(tick,2000);document.addEventListener('visibilitychange',tick);
        return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
      },[session,failures,auto]);
      React.useEffect(()=>{
        if(typeof open!=='number')return;
        let alive=true;
        api('/records?id='+open).then(r=>{if(alive)setOpen(r.record)},()=>{
          if(alive){setOpen(null);setNotice(t('failed'))}
        });
        return ()=>{alive=false};
      },[open]);
      const record=typeof open==='object'?open:null;
      async function setMode(mode) {
        setBusy(true);setNotice('');
        try {if(!await form.mutate([{op:'set',path:['mode'],value:mode}],form.getSnapshot().revision)) setNotice(t('refused'));else await load()}
        catch(e){setNotice(e.message||String(e))} finally {setBusy(false)}
      }
      async function clear() { if(!confirm(t('clearConfirm'))) return; setBusy(true); try {await api('/clear',{method:'POST',headers:{'x-model-traffic-clear':'1'}});load()} catch {setError(t('failed'))} finally {setBusy(false)} }
      if(record) return h('main',{className:'dsh-mt'},h('style',null,mtCss),h('div',null,h(Detail,{record,t,back:()=>setOpen(null)})));
      const rows=data?.records??[], modes=[['off','modeOff'],['errors','modeErrors'],['all','modeAll']];
      const seg=(active,label,onClick,key)=>h('button',{key,type:'button','aria-pressed':active,disabled:busy,onClick},label);
      return h('main',{className:'dsh-mt'},h('style',null,mtCss),h('div',null,
        h('header',null,h('h1',null,t('pageTitle')),h('p',null,t('pageSubtitle'))),
        h('div',{className:'dsh-mt-row'},h('span',null,t('modeTitle'),' '),...modes.map(([m,k])=>seg(data?.mode===m,t(k),()=>setMode(m),m)),busy&&h('small',{role:'status'},t('saving'))),
        h('p',{className:'dsh-mt-tip'},t('modeTip'),' ',t('settingsTip')),
        h('div',{className:'dsh-mt-row'},
          h('label',null,t('session'),' ',h('select',{value:session,onChange:e=>setSession(e.target.value),className:'dsh-mt-select'},
            h('option',{value:''},t('allSessions')),...[...new Set([...(data?.sessions??[]),...(session?[session]:[])])].map(id=>h('option',{key:id,value:id},title(id))))),
          seg(failures,t('failures'),()=>setFailures(v=>!v),'failures'),seg(auto,t('auto'),()=>setAuto(v=>!v),'auto'),
          h('button',{type:'button',onClick:load},t('refresh')),h('button',{type:'button',disabled:busy||!rows.length,onClick:clear},t('clear'))),
        error&&h('p',{role:'alert',className:'dsh-mt-error'},error,' ',h('button',{type:'button',onClick:load},t('retry'))),
        notice&&h('p',{role:'alert'},notice),
        ((!data&&!error)||typeof open==='number')&&h('p',{role:'status'},t('loading')),
        data&&!error&&!rows.length&&h('p',null,t(session||failures?'emptyFiltered':'empty')),
        rows.length>0&&h('small',null,t('pageTitle'),' · ',rows.length,' · #',rows[0].id),
        h('ul',{className:'dsh-mt-list'},...rows.map(r=>h('li',{key:r.id},h('button',{type:'button',className:'dsh-mt-item','aria-label':t('detail')+' #'+r.id,onClick:()=>setOpen(r.id)},
          h('span',{className:'dsh-mt-status '+(r.error||r.status==null||r.status>=400?'is-error':'is-ok')},r.error?t('networkError'):r.status),
          h('time',null,new Date(r.time).toLocaleTimeString()),
          h('span',{className:'dsh-mt-model'},r.model??r.agentModel??'—',' · ',r.endpoint),
          h('span',{className:'dsh-mt-session'},r.sessionId?title(r.sessionId):t('noSession')),
          h('span',{className:'dsh-mt-dur'},r.durationMs!=null?r.durationMs+' ms':''),r.rule&&h('span',{className:'dsh-mt-tag'},t('ruleShort',{n:r.rule}))))))));
    }
    const mtCss='.dsh-mt{height:100%;min-width:0;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;padding:calc(20px + var(--dsh-frame-top-clearance,0px)) clamp(14px,4vw,46px) 40px;color:var(--dsw-alias-text-primary);font:inherit}'
      +'.dsh-mt>div{max-width:1000px;margin:0 auto;display:grid;gap:14px;min-width:0}.dsh-mt h1,.dsh-mt h2,.dsh-mt h3,.dsh-mt p{margin:0}.dsh-mt h1{font-size:clamp(22px,3vw,32px)}.dsh-mt h2,.dsh-mt h3{font-size:1.05em}'
      +'.dsh-mt header p,.dsh-mt .dsh-mt-tip,.dsh-mt small{font-size:13px;color:var(--dsw-alias-label-tertiary)}.dsh-mt .dsh-mt-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}'
      +'.dsh-mt :is(button,select){font:inherit;font-size:13px;color:inherit;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l3);border-radius:6px;padding:4px 10px;cursor:pointer}'
      +'.dsh-mt button:disabled{opacity:.55;cursor:default}.dsh-mt button[aria-pressed=true]{border-color:var(--dsw-alias-brand-primary);font-weight:600}.dsh-mt :is(button,select):focus-visible,.dsh-mt-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}'
      +'.dsh-mt .dsh-mt-error{color:var(--dsw-alias-state-error-primary);overflowWrap:anywhere}.dsh-mt ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}'
      +'.dsh-mt-item{width:100%;display:flex;align-items:center;gap:10px;text-align:left;padding:8px 10px}.dsh-mt-item>*{min-width:0}.dsh-mt-model{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}'
      +'.dsh-mt-session{max-width:28%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--dsw-alias-label-tertiary)}.dsh-mt-dur,.dsh-mt time,.dsh-mt-tag{font-size:12px;color:var(--dsw-alias-label-tertiary)}'
      +'.dsh-mt-status{flex:none;min-width:56px;text-align:center;border-radius:999px;padding:1px 8px;font-size:12px;font-variant-numeric:tabular-nums}.dsh-mt-status.is-error{color:var(--dsw-alias-state-error-primary);border:1px solid currentColor}'
      +'.dsh-mt-status.is-ok{color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-secondary));border:1px solid currentColor}'
      +'.dsh-mt-sec{border:1px solid var(--dsw-alias-border-l3);border-radius:10px;padding:12px;display:grid;gap:8px;min-width:0}.dsh-mt-pre{margin:0;max-height:420px;overflow:auto;font-size:12px;line-height:1.5;white-space:pre-wrap;overflowWrap:anywhere;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l3);border-radius:6px;padding:8px}'
      +'.dsh-mt-facts{margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px 14px}.dsh-mt-facts div{min-width:0}.dsh-mt dt{font-size:12px;color:var(--dsw-alias-label-tertiary)}.dsh-mt dd{margin:0;font-size:13px;overflowWrap:anywhere}';
    function PanellistIcon({size=18}){return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:'M3 12h4l2.5-6 4 12 2.5-6H21'}),h('circle',{cx:21,cy:12,r:1.4,fill:'currentColor',stroke:'none'}));}
    return {inject:['slots','locale','configForms'],apply(ctx) {
      ctx.effect(()=>ctx.locale.register(id,{zh,en}));
      const t=ctx.locale.bind(id);
      ctx.slots.inject(slot,()=>ctx.slots.register({name:slot,key:id,locale:id,inject:()=>{
        const form=ctx.configForms.get(row), shared=ctx.configForms.describe();
        return {testDraft,source:face(form),mirror:{...face(shared),ensure:()=>shared.ensure()},saveDraft:async(draft,revision,t)=>{
          if (!(await form.mutate(operations(draft,t),revision))) throw Error(t('refused'));
        }};
      }},Page));
      ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:id,locale:id,inject:()=>({t,form:ctx.configForms.get(row),sessions:ctx.get?.('sessions')})},TrafficPage));
      ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({name:'sidebar.panellist',id,order:43,locale:id,label:()=>t('pageTitle')},PanellistIcon));
    }};
  },
});
