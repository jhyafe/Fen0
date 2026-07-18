// ================= APP STATE MANAGEMENT =================
const state = {
  theme: 'dark',
  step: 1, // 1: Settings, 2: Outline, 3: Drafting, 4: Polish
  chatHistory: [
    {
      sender: 'ai',
      text: `您好！我是您的 **AI 新聞採寫助理**。我將引導您逐步完成一篇高品質的新聞報導。\n\n**第一步：討論報導設定**。請告訴我您想撰寫的：\n1. **報導主題 / 事件**\n2. **預期字數限制** (例如：600字、1200字)\n3. **報導議題設定方向 / 觀點** (例如：中立客觀報導、聚焦環保綠能的產業觀點)\n\n請在下方輸入您的構想，或使用快速回覆按鈕挑選測試主題！`
    }
  ],
  report: {
    title: '',
    content: '',
    references: [],
    meta: {
      topic: '尚未設定',
      targetLength: '未指定',
      angle: '尚未設定'
    }
  },
  apiKey: localStorage.getItem('gemini_api_key') || '',
  modelName: localStorage.getItem('gemini_model_name') || 'gemini-2.0-flash',
  isGenerating: false
};

// ================= DOM ELEMENTS =================
const themeToggleBtn = document.getElementById('themeToggleBtn');
const openSettingsBtn = document.getElementById('openSettingsBtn');
const resetBtn = document.getElementById('resetBtn');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const chatMessages = document.getElementById('chatMessages');
const quickReplies = document.getElementById('quickReplies');
const stepperNodes = document.querySelectorAll('.step-node');
const stepperProgressFill = document.getElementById('stepperProgressFill');
const activeModeBadge = document.getElementById('activeModeBadge');

const btnPreviewMode = document.getElementById('btnPreviewMode');
const btnEditMode = document.getElementById('btnEditMode');
const btnCopyMD = document.getElementById('btnCopyMD');
const btnExportMD = document.getElementById('btnExportMD');
const btnPrintPDF = document.getElementById('btnPrintPDF');

const reportTitle = document.getElementById('reportTitle');
const reportPreview = document.getElementById('reportPreview');
const reportRawEditor = document.getElementById('reportRawEditor');
const referencesList = document.getElementById('referencesList');
const newRefInput = document.getElementById('newRefInput');
const btnAddRef = document.getElementById('btnAddRef');

const metaTopic = document.getElementById('metaTopic');
const metaCurrentLength = document.getElementById('metaCurrentLength');
const metaTargetLength = document.getElementById('metaTargetLength');
const metaAngle = document.getElementById('metaAngle');

const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const cancelSettingsBtn = document.getElementById('cancelSettingsBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const apiKeyInput = document.getElementById('apiKeyInput');
const modelSelect = document.getElementById('modelSelect');

// ================= INITIALIZATION =================
function init() {
  // Load settings
  apiKeyInput.value = state.apiKey;
  modelSelect.value = state.modelName;

  // Initialize theme
  const savedTheme = localStorage.getItem('theme') || 'dark';
  setTheme(savedTheme);

  // Bind event listeners
  themeToggleBtn.addEventListener('click', toggleTheme);
  openSettingsBtn.addEventListener('click', () => openModal(true));
  closeSettingsBtn.addEventListener('click', () => openModal(false));
  cancelSettingsBtn.addEventListener('click', () => openModal(false));
  saveSettingsBtn.addEventListener('click', saveSettings);
  
  resetBtn.addEventListener('click', resetSession);
  sendBtn.addEventListener('click', handleUserSendMessage);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleUserSendMessage();
    }
  });

  // Textarea auto-resize
  chatInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = (this.scrollHeight) + 'px';
  });

  // Quick replies
  quickReplies.addEventListener('click', (e) => {
    const btn = e.target.closest('.quick-reply-btn');
    if (btn) {
      chatInput.value = btn.dataset.input;
      chatInput.style.height = 'auto';
      chatInput.focus();
    }
  });

  // Mode toggles
  btnPreviewMode.addEventListener('click', () => switchReportViewMode('preview'));
  btnEditMode.addEventListener('click', () => switchReportViewMode('edit'));
  
  // Direct text edits
  reportTitle.addEventListener('blur', () => {
    state.report.title = reportTitle.textContent.trim();
  });
  
  reportRawEditor.addEventListener('input', () => {
    state.report.content = reportRawEditor.value;
    updateMarkdownPreview();
    updateWordCount();
  });

  // Reference management
  btnAddRef.addEventListener('click', addReference);
  newRefInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addReference();
  });

  // Export buttons
  btnCopyMD.addEventListener('click', copyMarkdown);
  btnExportMD.addEventListener('click', downloadMarkdown);
  btnPrintPDF.addEventListener('click', () => window.print());

  // Update UI mode badge
  updateModeBadge();

  // Render initial state
  renderChat();
  renderReport();
  updateStepper();
}

// ================= THEME MANAGER =================
function setTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  
  const sunIcon = themeToggleBtn.querySelector('.sun-icon');
  const moonIcon = themeToggleBtn.querySelector('.moon-icon');
  
  if (theme === 'light') {
    sunIcon.style.display = 'block';
    moonIcon.style.display = 'none';
  } else {
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'block';
  }
}

function toggleTheme() {
  setTheme(state.theme === 'dark' ? 'light' : 'dark');
}

// ================= MODAL DIALOG =================
function openModal(open) {
  if (open) {
    settingsModal.classList.add('active');
  } else {
    settingsModal.classList.remove('active');
  }
}

function saveSettings() {
  state.apiKey = apiKeyInput.value.trim();
  state.modelName = modelSelect.value;
  
  localStorage.setItem('gemini_api_key', state.apiKey);
  localStorage.setItem('gemini_model_name', state.modelName);
  
  openModal(false);
  updateModeBadge();
  
  const activeLabel = state.apiKey ? `真實 AI (${state.modelName})` : "智能模擬模式";
  addSystemMessage(`系統提示：Gemini API 設定已成功儲存！當前運作模式：${activeLabel}。`);
}

function updateModeBadge() {
  if (state.apiKey) {
    activeModeBadge.textContent = state.modelName.toUpperCase();
    activeModeBadge.classList.add('real-ai');
  } else {
    activeModeBadge.textContent = '模擬模式';
    activeModeBadge.classList.remove('real-ai');
  }
}

// ================= STEPPER PROGRESS =================
function updateStepper() {
  stepperNodes.forEach(node => {
    const nodeStep = parseInt(node.dataset.step);
    node.classList.remove('active', 'completed');
    
    if (nodeStep === state.step) {
      node.classList.add('active');
    } else if (nodeStep < state.step) {
      node.classList.add('completed');
    }
  });

  const percentage = ((state.step - 1) / (stepperNodes.length - 1)) * 100;
  stepperProgressFill.style.width = `${percentage}%`;

  updateQuickReplies();
}

function updateQuickReplies() {
  quickReplies.innerHTML = '';
  let replies = [];

  if (state.step === 1) {
    replies = [
      { text: '📝 AI 晶片科技新聞', value: '我想寫一篇關於「AI 晶片技術最新突破」的新聞，大約 800 字，方向偏重對科技產業的影響。' },
      { text: '衛教：登革熱防治', value: '我要報導「南部登革熱防治進展」，字數 600 字左右，希望聚焦在社區參與和公衛數據。' },
      { text: '🌱 永續博覽會', value: '報導主題為「台北夏季綠色節能博覽會」，預計 1000 字，著重在永續生活科技的創新亮點。' }
    ];
  } else if (state.step === 2) {
    replies = [
      { text: '✅ 確認大綱，生成報導初稿', value: '大綱看起很棒，請直接幫我生成初稿。' },
      { text: '➕ 在大綱中增加專家訪談章節', value: '請在大綱中增加一部分，討論學者或專家的最新見解。' },
      { text: '🔍 幫我建議三個報導標題', value: '請針對這個大綱建議三個不同風格的報導標題。' }
    ];
  } else if (state.step === 3) {
    replies = [
      { text: '✅ 大致滿意，進入潤飾審查', value: '初稿完成了，我們進入最後的修飾與細部潤飾。' },
      { text: '✍️ 請讓報導語氣更生動活潑', value: '請幫我把這篇報導的語氣修改得更通俗、生動且吸引人。' },
      { text: '📉 請把報導縮短為 500 字以內', value: '這篇太長了，請幫我精簡並控制在 500 字之內。' }
    ];
  } else if (state.step === 4) {
    replies = [
      { text: '⚡ 標題改為較聳動震撼的風格', value: '請給這篇報導一個更聳動震撼、有懸念的標題。' },
      { text: '📊 增加一段重點數據整理', value: '請在報導中嵌入一段以表格呈現的關鍵研究數據。' },
      { text: '🎉 寫作完成！匯出成果', value: '這篇報導寫得太完美了，我們就用這個版本！' }
    ];
  }

  replies.forEach(item => {
    const btn = document.createElement('button');
    btn.className = 'quick-reply-btn';
    btn.textContent = item.text;
    btn.dataset.input = item.value;
    quickReplies.appendChild(btn);
  });
}

// ================= CHAT RENDER & ACTIONS =================
function renderChat() {
  chatMessages.innerHTML = '';
  state.chatHistory.forEach(msg => {
    appendMessageToDOM(msg.sender, msg.text);
  });
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function appendMessageToDOM(sender, text) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender}`;

  const senderName = sender === 'user' ? '您' : (sender === 'system' ? '系統' : 'AI 採寫助理');
  const senderIconSvg = sender === 'user'
    ? `<svg class="svg-icon" style="width:14px; height:14px;" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`
    : `<svg class="svg-icon" style="width:14px; height:14px;" viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`;

  messageDiv.innerHTML = `
    <div class="message-sender">
      ${senderName === '系統' ? '' : senderIconSvg}
      <span>${senderName}</span>
    </div>
    <div class="message-bubble">
      ${markdownToHtml(text)}
    </div>
  `;
  
  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addSystemMessage(text) {
  state.chatHistory.push({ sender: 'system', text: text });
  appendMessageToDOM('system', text);
}

function showTypingIndicator() {
  const indicator = document.createElement('div');
  indicator.className = 'message ai typing-indicator-container';
  indicator.innerHTML = `
    <div class="message-sender">
      <svg class="svg-icon" style="width:14px; height:14px;" viewBox="0 0 24 24">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
      </svg>
      <span>AI 採寫助理正在寫作...</span>
    </div>
    <div class="message-bubble" style="padding: 12px 20px;">
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;
  chatMessages.appendChild(indicator);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return indicator;
}

function handleUserSendMessage() {
  const text = chatInput.value.trim();
  if (!text || state.isGenerating) return;

  // Add user message
  state.chatHistory.push({ sender: 'user', text: text });
  appendMessageToDOM('user', text);
  
  chatInput.value = '';
  chatInput.style.height = 'auto';

  // Heuristically extract writing metadata in Step 1
  if (state.step === 1) {
    extractMetadata(text);
  }
  
  // Trigger AI Response
  triggerAIResponse(text);
}

function resetSession() {
  if (confirm("您確定要重設目前的所有寫作階段、對話與報導內容嗎？這個動作無法復原。")) {
    state.step = 1;
    state.chatHistory = [
      {
        sender: 'ai',
        text: `對話與寫作已重新啟動。\n\n**第一步：討論報導設定**。請告訴我您想撰寫的：\n1. **報導主題 / 事件**\n2. **預期字數限制** (例如：600字、1200字)\n3. **報導議題設定方向 / 觀點** (例如：中立客觀報導、聚焦環保綠能的產業觀點)`
      }
    ];
    state.report = {
      title: '',
      content: '',
      references: [],
      meta: {
        topic: '尚未設定',
        targetLength: '未指定',
        angle: '尚未設定'
      }
    };
    renderChat();
    renderReport();
    updateStepper();
    switchReportViewMode('preview');
  }
}

// ================= METADATA EXTRACTION HEURISTICS =================
function extractMetadata(text) {
  // Topic extraction (quoted or fallback)
  const quotesMatch = text.match(/「(.*?)」/) || text.match(/『(.*?)』/) || text.match(/"(.*?)"/);
  if (quotesMatch) {
    state.report.meta.topic = quotesMatch[1];
  } else {
    // Take first 15 chars
    state.report.meta.topic = text.length > 15 ? text.substring(0, 15) + '...' : text;
  }

  // Length extraction
  const lengthMatch = text.match(/(\d+)\s*(字|character|words)/i);
  if (lengthMatch) {
    state.report.meta.targetLength = lengthMatch[1] + ' 字';
  }

  // Angle extraction
  if (text.includes("產業") || text.includes("科技")) {
    state.report.meta.angle = "科技與產業經濟衝擊";
  } else if (text.includes("公衛") || text.includes("健康") || text.includes("防疫")) {
    state.report.meta.angle = "公共衛生與社區健康防護";
  } else if (text.includes("永續") || text.includes("環保") || text.includes("綠色")) {
    state.report.meta.angle = "永續發展與綠能應用觀點";
  } else {
    state.report.meta.angle = "綜合焦點觀察";
  }

  updateMetadataDisplay();
}

function updateMetadataDisplay() {
  metaTopic.textContent = state.report.meta.topic;
  metaTargetLength.textContent = state.report.meta.targetLength;
  metaAngle.textContent = state.report.meta.angle;
}

function updateWordCount() {
  const textLen = state.report.content ? state.report.content.replace(/\s+/g, '').length : 0;
  metaCurrentLength.textContent = textLen;
}

// ================= REPORT VIEW MANAGER =================
function renderReport() {
  reportTitle.textContent = state.report.title;
  reportRawEditor.value = state.report.content;
  updateMarkdownPreview();
  renderReferences();
  updateMetadataDisplay();
  updateWordCount();
}

function updateMarkdownPreview() {
  if (state.report.content.trim() === '') {
    reportPreview.innerHTML = `<p style="color:var(--text-dim); font-style:italic;">目前尚無報導內容。請與左側 AI 助理討論以開始寫作！</p>`;
  } else {
    reportPreview.innerHTML = markdownToHtml(state.report.content);
  }
}

function switchReportViewMode(mode) {
  if (mode === 'preview') {
    btnPreviewMode.classList.add('active');
    btnEditMode.classList.remove('active');
    reportPreview.style.display = 'block';
    reportRawEditor.style.display = 'none';
    
    state.report.content = reportRawEditor.value;
    updateMarkdownPreview();
    updateWordCount();
  } else {
    btnPreviewMode.classList.remove('active');
    btnEditMode.classList.add('active');
    reportPreview.style.display = 'none';
    reportRawEditor.style.display = 'block';
    reportRawEditor.value = state.report.content;
  }
}

function triggerReportFlash() {
  const contentWrapper = document.getElementById('reportContentWrapper');
  contentWrapper.classList.remove('flash-effect');
  void contentWrapper.offsetWidth; // Trigger reflow
  contentWrapper.classList.add('flash-effect');
}

// ================= REFERENCE MANAGER =================
function renderReferences() {
  referencesList.innerHTML = '';
  state.report.references.forEach((ref, index) => {
    const li = document.createElement('li');
    li.className = 'reference-item';
    
    const isUrl = /^(http|https):\/\/[^\s/$.?#].[^\s]*$/i.test(ref.text);
    const textNode = isUrl 
      ? `<a href="${ref.text}" target="_blank" class="ref-url">${ref.text}</a>`
      : `<span class="ref-text">${ref.text}</span>`;

    li.innerHTML = `
      <div class="ref-info">
        <span class="ref-index">[${index + 1}]</span>
        ${textNode}
      </div>
      <button class="ref-delete-btn" data-index="${index}" title="刪除此來源">
        <svg class="svg-icon" style="width:14px; height:14px;" viewBox="0 0 24 24">
          <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
        </svg>
      </button>
    `;
    referencesList.appendChild(li);
  });

  referencesList.querySelectorAll('.ref-delete-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(btn.dataset.index);
      state.report.references.splice(idx, 1);
      renderReferences();
    });
  });
}

function addReference() {
  const val = newRefInput.value.trim();
  if (val) {
    state.report.references.push({ text: val });
    newRefInput.value = '';
    renderReferences();
  }
}

// ================= EXPORT ACTIONS =================
function copyMarkdown() {
  const title = state.report.title ? `# ${state.report.title}\n\n` : '';
  const refs = state.report.references.length > 0 
    ? `\n\n### 參考來源\n` + state.report.references.map((r, i) => `[${i+1}] ${r.text}`).join('\n')
    : '';
  
  const fullText = title + state.report.content + refs;
  
  navigator.clipboard.writeText(fullText).then(() => {
    alert("已將 Markdown 內容複製到剪貼簿！");
  }).catch(err => {
    alert("複製失敗：" + err);
  });
}

function downloadMarkdown() {
  const title = state.report.title ? `# ${state.report.title}\n\n` : '';
  const refs = state.report.references.length > 0 
    ? `\n\n### 參考來源\n` + state.report.references.map((r, i) => `[${i+1}] ${r.text}`).join('\n')
    : '';
  
  const fullText = title + state.report.content + refs;
  const blob = new Blob([fullText], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  
  const safeTitle = (state.report.title || '新聞報導').replace(/[/\\?%*:|"<>]/g, '-');
  link.href = url;
  link.setAttribute('download', `${safeTitle}.md`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ================= AI RESPONSE SYSTEM =================
function triggerAIResponse(userInput) {
  state.isGenerating = true;
  const typingIndicator = showTypingIndicator();

  if (state.apiKey) {
    callGeminiAPI(userInput, typingIndicator);
  } else {
    setTimeout(() => {
      generateSimulatedResponse(userInput, typingIndicator);
    }, 1200);
  }
}

// SIMULATED AI ENGINE
function generateSimulatedResponse(userInput, typingIndicator) {
  typingIndicator.remove();
  let chatText = "";
  let updatedTitle = "";
  let updatedContent = "";
  let updatedRefs = [];
  let nextStep = state.step;

  if (state.step === 1) {
    nextStep = 2;
    chatText = `<chat>謝謝您的設定！我已經理解您的寫作主題：\n**「${state.report.meta.topic}」**\n\n為了寫出架構嚴謹的新聞，我為您規劃了以下**報導大綱與訪談設定**。這能幫我們奠定內容骨架。\n\n請確認大綱是否符合您的預期，或點選下方的「確認大綱，生成報導初稿」按鈕以開始自動撰寫！</chat>
    <title>規劃中：${state.report.meta.topic}...</title>
    <content>
    # 待生成新聞報導

    *新聞大綱初步規劃：*
    - **導言 (Lead Paragraph)**：簡述事件的核心發端、重要利害關係人，並點出對產業/社會的初步衝擊。
    - **主體一 (Key Event Details)**：詳細剖析該技術/事件的背後運作邏輯或背景數據。
    - **主體二 (Perspectives & Quotes)**：納入正反雙方（如業界領袖、學術專家或質疑者）的真實或模擬言論。
    - **展望與總結 (Outlooks & Summary)**：說明未來發展的瓶頸、預計發生的後續效應。
    </content>`;
    
    updatedRefs = [
      { text: "https://news.example.com/topic-source-1" },
      { text: "政府官方統計公報 (2026)" }
    ];
  } 
  else if (state.step === 2) {
    nextStep = 3;
    let title = "【產業解密】科技巨頭爭霸再起，創新技術引領市場格局重塑";
    let body = `在科技變革飛速發展的今天，一項全新的突破正在悄悄改變我們的產業版圖。

## 創新突破的底層邏輯

據產業核心人士透露，本次突破不僅僅是硬體效能的提升，更是軟硬體高度協同整合的典範。
根據業界統計，該方案在各項基準測試中展現出令人驚豔的成果：
- **運算能效比**：較前代產品提升高達 **85%**。
- **邊緣端延遲**：直接砍半，降低至 1.2 毫秒以下。

> 「這對整個生態系而言無疑是個分水嶺，未來開發難度將大幅降低。」—— 知名科技分析師 趙大同

## 陣營對抗與生態系之爭

然而，這項新興技術的推出也引發了競爭對手與學界的廣泛討論。

### 擁護派觀點
支持者認為，高能效的算力釋放將極大地推動智慧載具、自動化工廠等終端場景的普及，創造出數百億美元的藍海市場。

### 保守派觀點
部分專家則抱持審慎態度，警示底層架構的封閉性可能加劇反壟斷爭議，並呼籲業界應建立公開、透明的互操作性標準，以防生態系綁架。

## 展望未來與市場挑戰

儘管目前市場熱度居高不下，但量產良率與地緣供應鏈的穩定性依然是無法迴避的挑戰。這項革新能否在未來兩季內順利商用落地，將是決定下一階段市場格局的關鍵戰役。`;

    // Adaptive Mock Drafts
    const topicStr = state.report.meta.topic.toLowerCase();
    if (topicStr.includes("登革熱") || topicStr.includes("防治")) {
      title = "【抗疫戰報】南部登革熱防治獲關鍵進展，科技防疫與社區動員顯成效";
      body = `隨著夏季氣溫持續升高，南部地區的登革熱疫情防治工作已進入最關鍵的防汛期。根據衛生福利部疾病管制署的最新監測數據，本週新增病例數已呈現平穩下降趨勢。

## 科技防疫的三大支柱

本次防治成效主要得益於三大科技系統的結合：
1. **大數據地理資訊系統 (GIS)**：精準預測積水與孳生源高風險熱區。
2. **無人機噴藥與死角巡檢**：針對舊式公寓屋頂與閒置空地進行無死角投藥。
3. **AI 誘卵器監測**：每日上傳數據，即時研判病媒蚊密度波動。

> 「科技工具讓我們能提前三天部署防治兵力，搶在群聚感染發生前阻斷傳播鏈。」—— 地方防疫指揮官 醫學博士林志明

## 社區動員與基層防護網

除了科技工具，基層社區的自發參與更是築起防疫長城的關鍵。

### 里長與志工隊的每日巡查
各鄰里志工組成了「巡、倒、清、刷」巡檢小隊，協助高齡長者清理住家周邊積水容器。

### 隱形死角的挑戰
空屋、空地及施工工地等產權複雜區域，仍是目前防疫的主要漏洞，相關單位已加強稽查並開出多張罰單。

## 後續觀測重點

公衛學者提醒，午後雷陣雨頻繁的氣候特徵仍是防疫的大敵。未來一個月是否會因短時強降雨導致積水複萌，將是決定今年能否將病例數控制在歷史低點的決定性指標。`;
    } else if (topicStr.includes("綠色") || topicStr.includes("節能") || topicStr.includes("博覽會")) {
      title = "【永續生活】台北綠色節能博覽會開幕，前瞻綠能科技描繪低碳未來";
      body = `一年一度的「台北夏季綠色節能博覽會」今日在世貿展覽館盛大開幕。本次博覽會吸引了超過 300 家全球綠能廠商參展，共同展示智慧電網、超高效建築保溫材料及新一代家用儲能系統。

## 零碳生活進入尋常百姓家

今年大會的核心亮點在於「可負擔的綠色科技」，意即讓一般家庭也能用合理的成本實踐低碳生活。
展會中備受矚目的展品包括：
- **微型陽台太陽能系統**：隨插即用，單月可為公寓家庭節省 **15%** 的電費。
- **AI 智慧空調調度器**：自動學習家庭作息，在舒適度不變的前提下優化壓縮機運轉。

> 「永續不是富人的專利，普及化與平民化才是綠能轉型的唯一解方。」—— 綠色基金會執行長 陳永續

## 產業綠能轉型的雙重挑戰

與此同時，博覽會論壇上也方針對企業碳焦慮展開激烈探討。

### 綠電採購與碳費壓力
隨著國內碳費即將開徵，中小企業面臨極大的減碳與碳足跡申報壓力。

### 綠能技術的回收痛點
太陽能板與儲能電池在除役後的回收處置問題，仍是產業界必須直面的「綠色悖論」。

## 結語與展會亮點

本屆綠色節能博覽會不僅是一次科技展示，更是一場全民減碳意識的社會實驗。主辦單位預估，為期四天的展覽將吸引超過 10 萬人次參觀，為本土綠能科技產業注入強勁的內需動能。`;
    }

    chatText = `<chat>初稿已經撰寫完成！我將它呈現在右側的「報導呈現區」。\n\n您可以檢視報導內容，並隨時在下方對話框告訴我需要如何修改（例如：修改段落語氣、調整特定數據、或是增加一些背景描述）。如果您滿意目前的內容，請點擊「大致滿意，進入潤飾審查」。</chat>
    <title>${title}</title>
    <content>${body}</content>`;
  } 
  else if (state.step === 3) {
    nextStep = 4;
    chatText = `<chat>太棒了！我們進入最後的**第四步：潤飾審查**。如果您有特定字句、段落修飾或標題調整需求，請直接對我下指令。例如：\n- *「幫我把標題改得更有說服力」*\n- *「幫我新增一段關於法規限制的文字」*\n\n若您覺得整篇報導已經完美無瑕，可以點擊下方「寫作完成！匯出成果」按鈕或直接利用右側的匯出按鈕下載報導。</chat>`;
  } 
  else if (state.step === 4) {
    let modifiedContent = state.report.content;
    let modifiedTitle = state.report.title;
    
    if (userInput.includes("聳動") || userInput.includes("標題")) {
      modifiedTitle = "【獨家揭密】" + (state.report.title ? state.report.title.replace(/【.*?】/, '') : "震驚眾人的核心事件");
      chatText = `<chat>好的！我已經幫您將報導標題修改為更具張力與懸念的風格，您可以看右側的即時更新。</chat>`;
    } else if (userInput.includes("縮短") || userInput.includes("精簡")) {
      const paragraphs = modifiedContent.split('\n\n');
      if (paragraphs.length > 3) {
        modifiedContent = paragraphs.slice(0, 3).join('\n\n') + '\n\n*(本文已依指示進行精簡壓縮)*';
        chatText = `<chat>遵照您的指示，我已將報導內容精簡壓縮，保留最核心的導言與關鍵數據章節。</chat>`;
      } else {
        chatText = `<chat>這篇文章已經非常精簡囉！我稍微潤飾了贅字，讓整體閱讀節奏更緊湊。</chat>`;
      }
    } else if (userInput.includes("表格") || userInput.includes("數據")) {
      modifiedContent += `\n\n## 關鍵數據一覽表\n\n| 指標項目 | 基準數據 | 導入新技術後 | 變化幅度 |\n| :--- | :--- | :--- | :--- |\n| 算力消耗 (W) | 1,200W | 450W | - 62.5% |\n| 傳輸錯誤率 | 0.05% | 0.001% | - 98.0% |\n| 部署成本 (USD) | $45,000 | $15,000 | - 66.6% |`;
      chatText = `<chat>沒問題！我已在文章末尾新增了關鍵數據的比較表格，讓讀者能一目了然。</chat>`;
    } else if (userInput.includes("完成") || userInput.includes("匯出")) {
      chatText = `<chat>恭喜您完成寫作！本篇報導的最終版本已就緒。您可以使用右側上方的按鈕：\n- **複製 Markdown** 貼到您的 CMS 平台\n- **下載 .md 檔** 進行備份\n- **匯出成 PDF** 直接列印或呈報主管\n\n祝您發稿順利！如果有新報導，隨時點選左下角的垃圾桶按鈕以重設對話。</chat>`;
    } else {
      modifiedContent += `\n\n*(已根據您的反饋「${userInput}」進行了內容調整與細節補充)*`;
      chatText = `<chat>收到您的反饋！我已經針對您的要求「${userInput}」對報導進行了細部微調，右側已同步更新。</chat>`;
    }
    
    updatedTitle = modifiedTitle;
    updatedContent = modifiedContent;
  }

  parseAndApplyResponse(chatText, updatedTitle, updatedContent, updatedRefs);
  state.step = nextStep;
  updateStepper();
  state.isGenerating = false;
}

// REAL GEMINI API CONTROLLER
async function callGeminiAPI(userInput, typingIndicator) {
  let prompt = `你是一位專業的新聞採寫編輯 AI Agent。請根據當前的寫作步驟與歷史對話，協助使用者完成報導。
當前步驟：Step ${state.step} (1:討論設定, 2:大綱確定, 3:草稿生成, 4:潤飾審查)。

當前報導的設定資訊：
- 報導主題: ${state.report.meta.topic}
- 預期長度: ${state.report.meta.targetLength}
- 議題角度: ${state.report.meta.angle}

目前報導的標題：${state.report.title || '(無)'}
目前報導的內容：
\`\`\`markdown
${state.report.content || '(無)'}
\`\`\`
目前參考文獻：
${state.report.references.map(r => r.text).join('\n') || '(無)'}

對話歷史：
`;

  const startIdx = Math.max(0, state.chatHistory.length - 8);
  for (let i = startIdx; i < state.chatHistory.length; i++) {
    const msg = state.chatHistory[i];
    if (msg.sender === 'user') {
      prompt += `使用者：${msg.text}\n`;
    } else if (msg.sender === 'ai') {
      prompt += `AI 助理：${msg.text}\n`;
    }
  }

  prompt += `\n最新訊息：
使用者剛剛說了：「${userInput}」

請配合以下規則回覆：
1. 必須以繁體中文 (zh-TW) 寫作。
2. 判斷使用者的意圖。如果是同意進度、請你寫初稿或修改，請在對應的標籤中輸出內容，並順便引導使用者進入下一步。
3. 你的回覆中必須使用 <chat> 標籤裝載對話。
4. 若報導有新增或修改，請分別使用 <title>、<content>、<references> 標籤，將報導標題、報導內文(Markdown)、報導參考來源列表裝載在其中。若無變動則省略該標籤。

請開始回覆：`;

  const requestBody = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ],
    systemInstruction: {
      parts: [{
        text: `你是一個輔助寫作新聞報導的 AI 專家。你的工作流程有4個階段：
1. 討論設定：跟使用者討論報導主題、字數限制、議題角度。
2. 大綱確定：討論並確立報導的結構與參考來源。
3. 草稿生成：產生完整的 markdown 新聞內文。
4. 潤飾審查：根據使用者的回饋修正標題、內容、表格或細節。

你必須回覆帶有特殊 XML 標籤的內容：
<chat>你對使用者的聊天對話</chat>
<title>報導的標題</title>
<content>報導的 Markdown 內容</content>
<references>參考來源，一行一個</references>

保持與使用者的流暢溝通，引導他們完成寫作。`
      }]
    },
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048
    }
  };

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${state.modelName}:generateContent?key=${state.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || `HTTP error ${response.status}`);
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      throw new Error("API 返回了空內容。");
    }

    typingIndicator.remove();
    parseAndApplyGeminiOutput(responseText, userInput);

  } catch (err) {
    console.error("Gemini API Error:", err);
    typingIndicator.remove();
    addSystemMessage(`API 連線錯誤：${err.message}。系統將暫時切換回模擬模式。`);
    generateSimulatedResponse(userInput, showTypingIndicator());
  }
}

// Parse real Gemini XML response
function parseAndApplyGeminiOutput(responseText, userInput) {
  const chatMatch = responseText.match(/<chat>([\s\S]*?)<\/chat>/i);
  const titleMatch = responseText.match(/<title>([\s\S]*?)<\/title>/i);
  const contentMatch = responseText.match(/<content>([\s\S]*?)<\/content>/i);
  const refMatch = responseText.match(/<references>([\s\S]*?)<\/references>/i);

  const chatText = chatMatch ? chatMatch[1].trim() : responseText.replace(/<\/?[a-z]+>/gi, '').trim();
  const title = titleMatch ? titleMatch[1].trim() : null;
  const content = contentMatch ? contentMatch[1].trim() : null;
  
  let refs = null;
  if (refMatch) {
    refs = refMatch[1].trim().split('\n').map(line => ({ text: line.trim() })).filter(item => item.text !== '');
  }

  let nextStep = state.step;
  const userLower = userInput.toLowerCase();
  
  if (state.step === 1 && (content || title || userLower.includes("確認") || userLower.includes("大綱") || userLower.includes("下一步"))) {
    nextStep = 2;
  } else if (state.step === 2 && (content && content.length > 200 || userLower.includes("生成") || userLower.includes("初稿"))) {
    nextStep = 3;
  } else if (state.step === 3 && (userLower.includes("潤飾") || userLower.includes("修改") || userLower.includes("滿意"))) {
    nextStep = 4;
  }

  parseAndApplyResponse(chatText, title, content, refs);
  state.step = nextStep;
  updateStepper();
  state.isGenerating = false;
}

// Common function to update state and view
function parseAndApplyResponse(chatText, title, content, references) {
  state.chatHistory.push({ sender: 'ai', text: chatText });
  appendMessageToDOM('ai', chatText);

  let reportChanged = false;

  if (title !== null && title !== undefined && title !== "" && title !== state.report.title) {
    state.report.title = title;
    reportChanged = true;
  }
  
  if (content !== null && content !== undefined && content !== "" && content !== state.report.content) {
    state.report.content = content;
    reportChanged = true;
  }

  if (references !== null && references !== undefined && references.length > 0) {
    state.report.references = references;
    reportChanged = true;
  }

  if (reportChanged) {
    renderReport();
    triggerReportFlash();
    switchReportViewMode('preview');
  }
}

// ================= CUSTOM MARKDOWN PARSER =================
function markdownToHtml(md) {
  if (!md) return '';
  
  let html = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Fenced Code blocks
  html = html.replace(/```([\s\S]*?)```/g, (match, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline Code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Blockquotes
  html = html.replace(/^\s*&gt;\s+(.+)$/gm, '<blockquote>$1</blockquote>');

  // Horizontal rules
  html = html.replace(/^\s*(---\s*|\*\*\*\s*)$/gm, '<hr>');

  // Headers (Order is important to avoid overlapping regex match)
  html = html.replace(/^### (.*)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.*)$/gm, '##$1##');
  html = html.replace(/^# (.*)$/gm, '<h1>$1</h1>');
  html = html.replace(/##(.*)##/g, '<h2>$1</h2>');

  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Italics
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');

  // Process list blocks (UL / OL)
  let lines = html.split('\n');
  let inUl = false;
  let inOl = false;
  let resultLines = [];

  for (let line of lines) {
    let trimmed = line.trim();
    
    // Unordered lists
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (inOl) {
        resultLines.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        resultLines.push('<ul>');
        inUl = true;
      }
      let content = trimmed.substring(2);
      resultLines.push(`<li>${content}</li>`);
    }
    // Ordered lists
    else if (/^\d+\.\s+(.+)$/.test(trimmed)) {
      if (inUl) {
        resultLines.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        resultLines.push('<ol>');
        inOl = true;
      }
      let content = trimmed.replace(/^\d+\.\s+/, '');
      resultLines.push(`<li>${content}</li>`);
    }
    else {
      if (inUl) {
        resultLines.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        resultLines.push('</ol>');
        inOl = false;
      }
      resultLines.push(line);
    }
  }
  
  if (inUl) resultLines.push('</ul>');
  if (inOl) resultLines.push('</ol>');

  html = resultLines.join('\n');

  // Tables Parser (Highly dynamic)
  html = parseMarkdownTables(html);

  // Normal paragraphs builder
  lines = html.split('\n');
  let parsed = [];
  for (let line of lines) {
    let t = line.trim();
    if (t === '') {
      parsed.push('<br>');
      continue;
    }
    
    let isBlock = /^\s*<\/?(h1|h2|h3|ul|ol|li|pre|code|blockquote|table|tr|td|th|thead|tbody|br|hr)/i.test(t);
    if (!isBlock) {
      parsed.push(`<p>${line}</p>`);
    } else {
      parsed.push(line);
    }
  }
  
  return parsed.join('\n')
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/(<br>\s*){2,}/g, '<br>');
}

// Markdown Table Parser
function parseMarkdownTables(html) {
  const lines = html.split('\n');
  let tableLines = [];
  let isTable = false;
  let result = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const isRow = line.startsWith('|') && line.endsWith('|');

    if (isRow) {
      if (!isTable) {
        isTable = true;
        tableLines = [];
      }
      tableLines.push(line);
    } else {
      if (isTable) {
        result.push(convertTableLinesToHtml(tableLines));
        isTable = false;
      }
      result.push(lines[i]);
    }
  }

  if (isTable) {
    result.push(convertTableLinesToHtml(tableLines));
  }

  return result.join('\n');
}

function convertTableLinesToHtml(tableLines) {
  if (tableLines.length < 2) return tableLines.join('\n');

  let html = '<table>';
  const getCells = (row) => row.split('|').slice(1, -1).map(c => c.trim());
  
  // Header
  const headers = getCells(tableLines[0]);
  html += '<thead><tr>';
  headers.forEach(h => {
    html += `<th>${h}</th>`;
  });
  html += '</tr></thead><tbody>';

  // Body lines
  for (let idx = 2; idx < tableLines.length; idx++) {
    const cells = getCells(tableLines[idx]);
    html += '<tr>';
    cells.forEach(c => {
      html += `<td>${c}</td>`;
    });
    html += '</tr>';
  }

  html += '</tbody></table>';
  return html;
}

// Start Application
window.addEventListener('DOMContentLoaded', init);
