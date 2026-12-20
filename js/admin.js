'use strict';
const store = window.VietContentStore;
const labels = { pho: 'Lay’s 河內牛肉河粉風味洋芋片', milk: 'TH true MILK 系列介紹', 'milk.original': 'TH true MILK｜原味', 'milk.less-sugar': 'TH true MILK｜低糖', corn: 'Oishi 玉米起司風味點心' };
let content = store.load();
const fields = {};
const status = document.querySelector('#status');
for (const [id, label] of Object.entries(labels)) {
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend'); legend.textContent = label; group.append(legend);
  fields[id] = {};
  for (const [field, title] of Object.entries({description:'商品介紹',sourceLabel:'來源名稱',sourceUrl:'來源網址（https://）',checkedAt:'查核日期'})) {
    const wrapper = document.createElement('label'); wrapper.className = 'field'; wrapper.append(document.createTextNode(title));
    const input = document.createElement(field === 'description' ? 'textarea' : 'input');
    if (field === 'description') input.rows = 4;
    else input.type = field === 'sourceUrl' ? 'url' : field === 'checkedAt' ? 'date' : 'text';
    input.maxLength = 5000; input.required = field === 'description';
    wrapper.append(input); group.append(wrapper); fields[id][field] = input;
  }
  document.querySelector('#entries').append(group);
}
function render() { document.querySelector('#common-note').value = content.note; for (const id of Object.keys(labels)) for (const field of Object.keys(fields[id])) fields[id][field].value = content.entries[id][field]; }
function collect() { const data = {version:1,note:document.querySelector('#common-note').value,entries:{}}; for (const id of Object.keys(labels)) {data.entries[id]={};for (const [field,input] of Object.entries(fields[id])) data.entries[id][field]=input.value.trim();} return store.validate(data); }
function download(name, text, type) { const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000); }
function attempt(action) { try { action(); } catch(error) {status.textContent=error.message || '操作失敗，請匯出內容檔備份。';} }
document.querySelector('#editor').addEventListener('submit',event=>{event.preventDefault();attempt(()=>{content=store.save(collect());status.textContent='已儲存到目前瀏覽器。可重新整理同來源首頁查看；本機檔案建議匯出套用。';});});
document.querySelector('#export-js').addEventListener('click',()=>attempt(()=>{const data=collect();download('product-content.js','window.VIET_PRODUCT_CONTENT = '+JSON.stringify(data,null,2)+';\n','text/javascript');status.textContent='已匯出內容檔，請依下方步驟替換網站檔案。';}));
document.querySelector('#export-json').addEventListener('click',()=>attempt(()=>{download('viet-found-content.json',JSON.stringify(collect(),null,2),'application/json');status.textContent='已匯出 JSON 備份。';}));
document.querySelector('#import-json').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;if(file.size>100000){status.textContent='檔案過大，請使用編輯器匯出的 JSON。';return;}try{content=store.validate(JSON.parse(await file.text()));render();status.textContent='已載入備份，請儲存或匯出以套用。';}catch(error){status.textContent='匯入失敗：'+error.message;}event.target.value='';});
document.querySelector('#reset').addEventListener('click',()=>{if(confirm('要還原預設內容嗎？尚未備份的修改將會被取代。'))attempt(()=>{content=store.reset();render();status.textContent='已還原預設內容。';});});
render();
