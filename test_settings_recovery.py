"""Development Chromium recovery checks for the standalone settings component."""
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(__file__).with_name('settings-panel.mjs').read_text(encoding='utf-8')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 760, 'height': 850})
    page.set_content('<main id="root"></main>')
    page.evaluate(source.replace('export function', 'function', 1) + '''
window.initial={revision:0,base:{appearance:{theme:'host',fontPercent:100},modules:{ai:false,einstein:false,workspace:false},translation:{selectionMode:'manual'}},extension:{display:{panelDock:'right'},connections:{mt:true,localOnly:true}}};
window.calls=[];window.reloads=0;window.mode='conflict';window.reloadMode='fail';
window.mount=()=>mountSettingsPanel(document.querySelector('#root'),initial,(revision,draft)=>{calls.push({revision,draft});return {state:mode,revision:revision+1};},explicit=>{if(explicit!==true)throw Error('confirmation required');reloads++;if(reloadMode==='fail')throw Error('synthetic read failure');panel.dispose();panel=mount();return {state:'reloaded',revision:initial.revision};});window.panel=mount();''')
    page.get_by_label('主题').select_option('dark')
    page.get_by_role('button', name='保存', exact=True).click()
    assert page.get_by_role('button', name='保存', exact=True).is_disabled()
    assert page.get_by_role('button', name='取消修改').is_disabled()
    assert page.get_by_label('主题').input_value() == 'dark'
    page.evaluate("document.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}))")
    assert page.evaluate('calls.length') == 1
    page.get_by_role('button', name='重新加载').click()
    assert '再次点击' in page.get_by_role('status').inner_text()
    assert page.evaluate('reloads') == 0
    page.get_by_label('字体大小 (%)').fill('110')
    page.get_by_role('button', name='重新加载').click()
    assert page.evaluate('reloads') == 0
    page.get_by_role('button', name='重新加载').click()
    assert page.evaluate('reloads') == 1
    assert '草稿已保留' in page.get_by_role('status').inner_text()
    assert page.get_by_label('主题').input_value() == 'dark'
    assert page.get_by_label('字体大小 (%)').input_value() == '110'
    page.evaluate("reloadMode='success';initial.revision=1;initial.base.appearance.theme='light';mode='saved'")
    page.get_by_role('button', name='重新加载').click()
    page.get_by_role('button', name='重新加载').click()
    assert page.get_by_label('主题').input_value() == 'light'
    assert page.get_by_label('字体大小 (%)').input_value() == '100'
    assert page.get_by_role('button', name='保存', exact=True).is_enabled()
    page.get_by_role('button', name='保存', exact=True).click()
    assert page.get_by_role('status').inner_text() == '已保存'
    assert page.evaluate('calls[1].revision') == 1
    page.evaluate('panel.dispose()')
    assert page.locator('#root').inner_text() == ''
    browser.close()
print('PASS: Chromium conflict, retry blocking, confirmation, failure retention, recovery and dispose')
