window.__ModuleLoader__.load({
  id: 'dsh-plugin-request-repair',
  factory(require) {
    const React = require('react'), h = React.createElement;
    const id = 'dsh-plugin-request-repair', slot = 'plugins.bundle.config';
    const zh = {
      preview:'试跑当前规则', testing:'正在试跑…', sample:'示例请求体（JSON）', samplePath:'示例请求路径',
      privacy:'仅将手填示例和当前规则发给 DSH Host 的 jq，不保存、不请求供应商。请使用虚构数据，不要粘贴密钥或真实对话。',
      added:'新增字段', removed:'删除字段', modified:'修改字段', unchanged:'未改变任何字段。',
      matched:'命中规则 {n}', previewFail:'试跑不可用，请检查连接、权限或稍后重试。', large:'输入或输出超过 128 KiB。', sampleError:'请填写以 / 开头的路径，不要填写完整 URL。',
      jq:'jq 执行失败：检查安装、表达式、耗时及输出是否恰好为一个 JSON 对象。', json:'请求体不是有效 JSON。', shape:'请提供 model 字符串和 messages 数组；responses 路径需要 input 或 previous_response_id。',
      'no-rules':'没有规则。', missPath:'请求路径不受支持或没有匹配路径的规则。', missModel:'模型 ID 未匹配。', field:'缺少规则要求的顶层字段。',
      title:'请求修复规则', routing:'DSH Host 使用 fetch 发送模型请求前会应用以下规则。无需更改供应商 Base URL。',
      migration:'从旧版升级？如果之前把供应商 Base URL 改成了本地代理，请先恢复原地址（含原路径前缀）。',
      rules:'匹配规则', tip:'从上到下仅执行首条命中规则。同一条规则的条件需同时满足；留空表示不限。模型和路径支持末尾 *。',
      rule:'规则 {n}', model:'模型 ID', path:'请求路径', has:'存在的顶层字段', filter:'jq 表达式', add:'添加规则', remove:'删除规则 {n}',
      save:'保存配置', saving:'正在保存…', saved:'配置已保存。', discard:'放弃修改，使用已保存配置', dirty:'有尚未保存的修改。',
      load:'正在加载配置…', unavailable:'此配置不可用。请确认插件已启用，且当前连接可以查看设置。', retry:'重新加载', readonly:'当前设置只读。',
      conflict:'配置已在其他位置更改。请先查看最新配置，再重新编辑。', refused:'主机未接受此次修改，请检查配置或重新载入后再试。',
      badFilter:'规则 {n} 需要填写 jq 表达式，且不能以 - 开头。', badPattern:'规则 {n} 的通配符 * 只能出现在末尾。',
    };
    const en = {
      preview:'Test current rules', testing:'Testing…', sample:'Sample request body (JSON)', samplePath:'Sample request path',
      privacy:'Only the sample and current rules go to jq on the DSH Host. No saving or provider request. Use synthetic data, never keys or real conversations.',
      added:'Added keys', removed:'Removed keys', modified:'Modified keys', unchanged:'No fields changed.',
      matched:'Matched rule {n}', previewFail:'Preview unavailable. Check access and connection or retry later.', large:'Input or output exceeds 128 KiB.', sampleError:'Enter a path starting with /, not a URL.',
      jq:'jq failed. Check installation, syntax, timeout and that the output is exactly one JSON object.', json:'Invalid JSON body.', shape:'Provide a model string and a messages array, or input or previous_response_id for responses.',
      'no-rules':'No rules.', missPath:'Unsupported or unmatched request path.', missModel:'Model ID did not match.', field:'Missing required top-level key.',
      title:'Request repair rules', routing:'DSH Host applies these rules before sending model requests with fetch. Keep the provider Base URL unchanged.',
      migration:'Upgrading? If the provider Base URL still points to the old local proxy, restore the original URL with its path prefix.',
      rules:'Matching rules', tip:'Only the first matching rule runs. All its conditions must match. Leave a condition empty to ignore it. Models and paths support a trailing *.',
      rule:'Rule {n}', model:'Model ID', path:'Request path', has:'Required top-level key', filter:'jq expression', add:'Add rule', remove:'Remove rule {n}',
      save:'Save configuration', saving:'Saving…', saved:'Configuration saved.', discard:'Discard changes and use saved configuration', dirty:'There are unsaved changes.',
      load:'Loading configuration…', unavailable:'Configuration unavailable. Check that the plugin is active and this connection can view settings.', retry:'Reload', readonly:'Settings are read-only.',
      conflict:'Configuration changed elsewhere. Load the latest configuration before editing again.', refused:'The host refused the changes. Check the configuration or reload and retry.',
      badFilter:'Rule {n} needs a jq expression that does not start with -.', badPattern:'Rule {n} only supports a single trailing * wildcard.',
    };
    const draftFrom = (v = {}) => ({rules:(v.rules ?? []).map(r=>({...r}))});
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
      return [{op:'set',path:['rules'],value:rules}];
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
      try { rules = operations(draft,t)[0].value; } catch (error) { return {validation:error.message}; }
      const response = await fetch('/api/request-repair/preview',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
        headers:{'content-type':'application/json','x-request-repair-preview':'1'},body:JSON.stringify({rules,path,body})});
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
          h('p',null,t('routing')), h('small',null,t('migration')),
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
    return {inject:['slots','locale','configForms'],apply(ctx) {
      ctx.effect(()=>ctx.locale.register(id,{zh,en}));
      ctx.slots.inject(slot,()=>ctx.slots.register({name:slot,key:id,locale:id,inject:()=>{
        const form=ctx.configForms.get(id), shared=ctx.configForms.describe();
        return {testDraft,source:face(form),mirror:{...face(shared),ensure:()=>shared.ensure()},saveDraft:async(draft,revision,t)=>{
          if (!(await form.mutate(operations(draft,t),revision))) throw Error(t('refused'));
        }};
      }},Page));
    }};
  },
});
