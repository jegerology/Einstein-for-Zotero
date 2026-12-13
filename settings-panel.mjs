// Standalone DOM candidate. Host supplies validated settings and synchronous save adapter.
export function mountSettingsPanel(root, initial, save, reload) {
  if (!root || typeof root.replaceChildren !== 'function' || typeof save !== 'function') throw Error('invalid panel adapter');
  const stage = value => root.setAttribute('data-efz-panel-stage',value);
  stage('copy-settings');
  const copy = v => JSON.parse(JSON.stringify(v));
  let committed = copy(initial), draft = copy(initial), closed = false, blocked = false, confirmReload = false;
  stage('create-panel');
  const panel = root.ownerDocument.createElementNS('http://www.w3.org/1999/xhtml','section');
  panel.className = 'efz-settings';
  stage('parse-static-html');
  const markup = `<style>
.efz-settings{font:14px system-ui,sans-serif;color:CanvasText;background:Canvas;max-width:760px;padding:20px;box-sizing:border-box}
.efz-settings h2{margin:0 0 6px;font-size:20px}.efz-settings p{margin:0 0 16px;line-height:1.5}
.efz-settings fieldset{border:1px solid GrayText;border-radius:8px;padding:12px;margin:0 0 14px;min-width:0}
.efz-settings legend{font-weight:600;padding:0 6px}.efz-settings label{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0;flex-wrap:wrap}
.efz-settings select,.efz-settings input,.efz-settings button{font:inherit;max-width:100%}.efz-settings button{padding:6px 14px;border-radius:5px;cursor:pointer}
.efz-settings :focus-visible{outline:2px solid Highlight;outline-offset:3px}.efz-settings footer{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.efz-settings output{display:block;min-height:1.5em;margin-top:12px}
@media(max-width:400px){.efz-settings{padding:10px}.efz-settings label{align-items:flex-start}}
</style><h2>Einstein for Zotero</h2><p>设置预览 · 独立运行，生态连接可选（连接与检索功能尚待原生接入）</p>
<form><fieldset><legend>外观与布局</legend>
<label>主题<select name="theme"><option value="host">跟随 Zotero</option><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
<label>侧栏位置<select name="dock"><option value="left">左侧</option><option value="right">右侧</option></select></label>
<label>字体大小 (%)<input name="font" type="number" min="85" max="150" step="1" required="required"/></label>
</fieldset><fieldset><legend>翻译与连接</legend>
<label>离线翻译器<input name="mt" type="checkbox"/></label><label>本地 LLM<input name="ai" type="checkbox"/></label>
<label>Einstein<input name="einstein" type="checkbox"/></label><label>WJ<input name="workspace" type="checkbox"/></label>
<label>仅本地模式<input name="local" type="checkbox"/></label>
<label>自动检测本地服务<input name="detect" type="checkbox"/></label>
<label>自动重连已授权服务<input name="reconnect" type="checkbox"/></label>
<label>启用翻译模块<input name="translationModule" type="checkbox"/></label>
<label>划线翻译<select name="selection"><option value="off">关闭</option><option value="manual">手动</option><option value="automatic">自动</option></select></label>
</fieldset><fieldset><legend>科研探索</legend><p>书目元数据检索不需要 LLM。网络请求仍需独立授权；仅本地模式下不会发起在线检索。</p>
<label>启用科研探索<input name="explorerModule" type="checkbox"/></label>
<label>检索模式<select name="explorerMode"><option value="off">关闭</option><option value="manual">手动</option><option value="on-open">打开时（待接入）</option></select></label>
<label>Crossref<input name="crossref" type="checkbox"/></label>
<label>OpenAlex（待接入）<input name="openalex" type="checkbox"/></label>
<label>PubMed（待接入）<input name="pubmed" type="checkbox"/></label>
<label>ORCID（待接入）<input name="orcid" type="checkbox"/></label>
</fieldset><footer><button type="submit">保存</button><button type="button" name="cancel">取消修改</button><button type="button" name="reload" hidden="hidden">重新加载</button></footer><output role="status" aria-live="polite"></output></form>`;
  // Parse only bundled constant markup as HTML, not a XUL/XML innerHTML fragment.
  const doc=root.ownerDocument;
  const parser=new doc.defaultView.DOMParser();
  const html=parser.parseFromString(markup,'text/html');
  for(const node of [...html.head.childNodes,...html.body.childNodes])panel.appendChild(doc.importNode(node,true));
  stage('resolve-controls');
  const form = panel.querySelector('form');
  if(!form||typeof form.elements?.namedItem!=='function')throw Error('missing HTML form');
  const out = form.querySelector('output');
  if(!out)throw Error('missing status control');
  const field = name => form.elements.namedItem(name);
  const bindings = {theme:['base','appearance','theme'],dock:['extension','display','panelDock'],font:['base','appearance','fontPercent'],mt:['extension','connections','mt'],ai:['base','modules','ai'],einstein:['base','modules','einstein'],workspace:['base','modules','workspace'],local:['extension','connections','localOnly'],selection:['base','translation','selectionMode'],detect:['extension','connections','autoDetectLocal'],reconnect:['extension','connections','autoReconnect'],translationModule:['base','modules','translation'],explorerModule:['base','modules','explorer'],explorerMode:['base','explorer','mode'],crossref:['base','explorer','sourceCrossref'],openalex:['base','explorer','sourceOpenAlex'],pubmed:['base','explorer','sourcePubmed'],orcid:['base','explorer','sourceOrcid']};
  const render = () => {for (const [name,path] of Object.entries(bindings)) {const el=field(name), value=path.reduce((v,k)=>v[k],draft);if(el.type==='checkbox')el.checked=value;else el.value=String(value);}};
  function changed(e) {
    const el=e.target, path=bindings[el.name];if(!path||closed)return;
    const parent=path.slice(0,-1).reduce((v,k)=>v[k],draft);
    parent[path.at(-1)]=el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:el.value;
    confirmReload=false;
    out.textContent=blocked?'保存已暂停；草稿仍保留，请重新加载后确认。':'有未保存的修改';
  }
  function submit(e) {
    e.preventDefault();if(closed||blocked||!form.reportValidity())return;
    try {
      const result=save(committed.revision,copy(draft));
      if(result?.state==='saved'&&Number.isSafeInteger(result.revision)&&result.revision===committed.revision+1){draft.revision=result.revision;committed=copy(draft);out.textContent='已保存';}
      else pauseSave(result?.state==='conflict'?'配置已变化；保留草稿，请重新加载后确认。':'保存结果未确认；草稿已保留。');
    }catch{pauseSave('保存失败；草稿已保留。');}
  }
  function pauseSave(message){blocked=true;confirmReload=false;form.querySelector('[type=submit]').disabled=true;field('cancel').disabled=true;field('reload').hidden=typeof reload!=='function';out.textContent=message;}
  function requestReload(){if(closed||!blocked||typeof reload!=='function')return;if(!confirmReload){confirmReload=true;out.textContent='再次点击重新加载将丢弃当前草稿，载入已保存设置。';return;}try{const r=reload(true);if(r?.state!=='reloaded'){confirmReload=false;out.textContent='无法重新加载；草稿已保留。';}}catch{confirmReload=false;out.textContent='无法重新加载；草稿已保留。';}}
  function cancel(){if(closed||blocked)return;draft=copy(committed);render();out.textContent='已取消修改';}
  form.addEventListener('input',changed);form.addEventListener('submit',submit);field('cancel').addEventListener('click',cancel);field('reload').addEventListener('click',requestReload);
  stage('render-controls');
  render();
  stage('insert-panel');
  root.replaceChildren(panel);
  stage('ready');
  return {dispose(){if(closed)return;closed=true;form.removeEventListener('input',changed);form.removeEventListener('submit',submit);field('cancel').removeEventListener('click',cancel);field('reload').removeEventListener('click',requestReload);panel.remove();}};
}
