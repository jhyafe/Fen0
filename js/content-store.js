'use strict';
(() => {
  const key = 'viet-found.product-content.v1';
  const defaults = window.VIET_PRODUCT_CONTENT;
  function validate(data) {
    if (!data || data.version !== 1 || typeof data.note !== 'string' || data.note.length > 2000 || !data.entries) throw Error('內容檔格式不正確。');
    const entries = {};
    for (const id of Object.keys(defaults.entries)) {
      const entry = data.entries[id];
      if (!entry) throw Error('內容檔缺少商品。');
      entries[id] = {};
      for (const field of ['description', 'sourceLabel', 'sourceUrl', 'checkedAt']) {
        if (typeof entry[field] !== 'string' || entry[field].length > 5000) throw Error('欄位格式或長度不正確。');
        entries[id][field] = entry[field];
      }
      if (!entry.description.trim()) throw Error('請填寫商品介紹。');
      if (entry.sourceUrl && new URL(entry.sourceUrl).protocol !== 'https:') throw Error('來源網址必須使用 https://。');
      if (entry.checkedAt && !/^\d{4}-\d{2}-\d{2}$/.test(entry.checkedAt)) throw Error('查核日期格式不正確。');
    }
    return { version: 1, note: data.note, entries };
  }
  window.VietContentStore = {
    defaults,
    validate,
    load() { try { const saved = localStorage.getItem(key); return saved ? validate(JSON.parse(saved)) : validate(defaults); } catch { return validate(defaults); } },
    save(data) { const clean = validate(data); localStorage.setItem(key, JSON.stringify(clean)); return clean; },
    reset() { localStorage.removeItem(key); return validate(defaults); }
  };
})();
