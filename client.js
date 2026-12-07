window.__ModuleLoader__.load({
  id: 'dsh-plugin-request-repair',
  factory(require) {
    const React = require('react'), h = React.createElement;
    const id = 'dsh-plugin-request-repair', slot = 'plugins.bundle.config';
    const zh = {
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
    function Page({source,mirror,saveDraft,t}) {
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
        return {source:face(form),mirror:{...face(shared),ensure:()=>shared.ensure()},saveDraft:async(draft,revision,t)=>{
          if (!(await form.mutate(operations(draft,t),revision))) throw Error(t('refused'));
        }};
      }},Page));
    }};
  },
});
