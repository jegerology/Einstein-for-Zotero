"""Development-only Chromium DOM regression; Playwright is a test dependency only."""
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(__file__).with_name('settings-panel.mjs').read_text(encoding='utf-8')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 760, 'height': 850})
    page.set_content('<main id="root"></main>')
    page.evaluate(source.replace('export function', 'function', 1) + '''
window.initial={revision:0,base:{appearance:{theme:'host',fontPercent:100},modules:{ai:false,einstein:false,workspace:false},translation:{selectionMode:'manual'}},extension:{display:{panelDock:'right'},connections:{mt:true,localOnly:true}}};
window.calls=[];window.mode='saved';window.panel=mountSettingsPanel(document.querySelector('#root'),initial,(revision,draft)=>{calls.push({revision,draft});return {state:mode,revision:revision+1};});''')
    assert page.get_by_label('离线翻译器').is_checked()
    assert not page.get_by_label('本地 LLM').is_checked()
    page.get_by_label('侧栏位置').select_option('left')
    page.get_by_label('字体大小 (%)').fill('95')
    page.get_by_role('button', name='取消修改').click()
    assert page.get_by_label('侧栏位置').input_value() == 'right'
    assert page.get_by_label('字体大小 (%)').input_value() == '100'
    assert page.evaluate('calls.length') == 0
    page.get_by_label('侧栏位置').select_option('left')
    page.get_by_role('button', name='保存').click()
    assert page.get_by_role('status').inner_text() == '已保存'
    assert page.evaluate('calls[0].draft.extension.display.panelDock') == 'left'
    assert page.evaluate('initial.extension.display.panelDock') == 'right'
    page.evaluate("mode='conflict'")
    page.get_by_label('主题').select_option('dark')
    page.get_by_role('button', name='保存').click()
    assert '保留草稿' in page.get_by_role('status').inner_text()
    assert page.get_by_label('主题').input_value() == 'dark'
    assert page.evaluate('calls[1].revision') == 1
    page.get_by_label('字体大小 (%)').fill('151')
    page.get_by_role('button', name='保存').click()
    assert page.evaluate('calls.length') == 2
    page.set_viewport_size({'width': 320, 'height': 850})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.evaluate('panel.dispose(); panel.dispose()')
    assert page.locator('#root').inner_text() == ''
    browser.close()
print('PASS: actual Chromium DOM, 6 scenario groups')
