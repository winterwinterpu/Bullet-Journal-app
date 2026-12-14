const STORAGE_KEY = "bujo_ebook_v2_data";

    function getTodayStr() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    function getMonthStr(dateStr) {
      return (dateStr || getTodayStr()).slice(0, 7);
    }

    function getMonthDateBounds(monthStr) {
      const m = monthStr || getMonthStr(getTodayStr());
      const [y, mon] = m.split("-").map(Number);
      const lastDay = new Date(y, mon, 0).getDate();
      return {
        min: `${m}-01`,
        max: `${m}-${String(lastDay).padStart(2, "0")}`
      };
    }

    function getDefaultState() {
      const today = getTodayStr();
      const month = getMonthStr(today);
      const nbId = "nb_default";

      return {
        ownerName: "",
        sidebarOpen: false,
        sidebarSections: {
          intro: false,
          mental: false,
          notebooks: true
        },
        drawMode: false,
        drawTool: "pen",
        drawSize: 2,
        currentSymbol: "•",
        activeView: { type: "daily", id: today },
        activeNotebookId: nbId,
        notebooks: [
          {
            id: nbId,
            name: "我的子彈筆記",
            expanded: true,
            selectedDate: today,
            selectedMonth: month,
            dailyLogs: {
              [today]: [
                { id: "d1", sym: "•", origSym: "•", text: "點一下行首符號可移轉；點一下文字循環：完成 → 劃掉刪除 → 恢復原符號", state: "normal" },
                { id: "d2", sym: "—", origSym: "—", text: "右上角「＋ 新頁」可翻開支援 Markdown 的空白頁或自訂模板", state: "normal" }
              ]
            },
            futureItems: [
              { id: "f1", month: month, date: "", sym: "•", origSym: "•", text: "記錄非當月的未來任務與事件（填日期會自動帶入月誌與日誌）", state: "normal" }
            ],
            monthlyItems: {
              [month]: [
                { id: "m1", day: "", sym: "•", origSym: "•", text: "本月核心任務安排", state: "normal" }
              ]
            },
            habitLogs: {
              [today]: ["喝水"]
            },
            customPages: [
              {
                id: "cp_goal",
                title: "目標",
                templateId: "tpl_goal",
                modules: ["goals", "rapid", "freeNote"],
                items: [
                  { id: "g1", sym: "★", origSym: "★", text: "設定 1～2 週可完成的衝刺目標", state: "normal" }
                ],
                freeText: "",
                mdMode: "edit"
              }
            ],
            drawings: {}
          }
        ],
        mentalInventory: {
          doing: [
            { id: "mi1", text: "建立低摩擦手機端子彈筆記", struck: false, checked: false, migratedTo: "" }
          ],
          should: [
            { id: "mi2", text: "睡前減少無意識滑手機", struck: false, checked: false, migratedTo: "" }
          ],
          want: [
            { id: "mi3", text: "設計專屬筆記本封面並匯出 PDF", struck: false, checked: false, migratedTo: "" }
          ]
        },
        habits: ["喝水", "閱讀", "早睡", "少滑手機"],
        customTemplates: [
          { id: "tpl_blank", name: "空白頁（Markdown 文字／手繪）", builtin: true, modules: ["freeNote"] },
          { id: "tpl_daily", name: "日誌（今日記錄＋習慣）", builtin: true, modules: ["rapid", "habits"] },
          { id: "tpl_monthly", name: "月誌（當月時間與任務）", builtin: true, modules: ["monthly"] },
          { id: "tpl_future", name: "未來誌（未來任務與事件）", builtin: true, modules: ["future"] },
          { id: "tpl_goal", name: "目標與衝刺拆解頁", builtin: true, modules: ["goals", "rapid", "freeNote"] },
          { id: "tpl_habit", name: "習慣追蹤專頁", builtin: true, modules: ["habits", "freeNote"] },
          { id: "tpl_group", name: "客製化群組（自訂標題）", builtin: true, modules: ["rapid", "freeNote"] }
        ],
        settings: {
          defaultNewPageTemplate: "tpl_blank",
          pageSize: "a4",
          fontPreset: "sans",
          googleFontUrl: "",
          customFontCss: "",
          theme: "warm",
          pattern: "dot",
          patternSize: 20
        },
        cover: {
          imageData: "",
          imageFit: "cover",
          imageHeightPct: 45,
          imagePosition: "center",
          blocks: [
            { id: "b1", label: "主標題", text: "我的子彈筆記", size: 24, bold: true },
            { id: "b2", label: "副標題", text: `${new Date().getFullYear()} Bullet Journal`, size: 14, bold: false },
            { id: "b3", label: "署名", text: "專注當下・有意識行動", size: 13, bold: false }
          ]
        },
        pdfOptions: {
          includeCover: true,
          includeIndex: true,
          includeFuture: true,
          includeMonthly: true,
          includeCustomPages: true,
          includeDaily: true,
          includeMental: false
        }
      };
    }

    let state = loadState();
    let migratePayload = null;
    let longPressTimer = null;
    let drawUndoStack = {};
    let drawRedoStack = {};

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return getDefaultState();
        const parsed = JSON.parse(raw);
        const def = getDefaultState();
        return {
          ...def,
          ...parsed,
          sidebarSections: { ...def.sidebarSections, ...(parsed.sidebarSections || {}) },
          mentalInventory: { ...def.mentalInventory, ...(parsed.mentalInventory || {}) },
          settings: { ...def.settings, ...(parsed.settings || {}) },
          cover: {
            ...def.cover,
            ...(parsed.cover || {}),
            blocks: Array.isArray(parsed.cover?.blocks) ? parsed.cover.blocks : def.cover.blocks
          },
          pdfOptions: { ...def.pdfOptions, ...(parsed.pdfOptions || {}) }
        };
      } catch (e) {
        return getDefaultState();
      }
    }

    function saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        alert("本機儲存空間已滿，建議先匯出 JSON 備份或縮小圖片尺寸。");
      }
    }

    function getActiveNotebook() {
      let nb = (state.notebooks || []).find(n => n.id === state.activeNotebookId);
      if (!nb && state.notebooks && state.notebooks.length) {
        nb = state.notebooks[0];
        state.activeNotebookId = nb.id;
      }
      if (!nb) {
        const def = getDefaultState();
        state.notebooks = def.notebooks;
        nb = state.notebooks[0];
        state.activeNotebookId = nb.id;
      }
      return nb;
    }

    function applyAppearance() {
      const themes = {
        warm: { bg: "#efe9de", paper: "#fffdf9", paper2: "#f3ede1", sb: "#faf7f0", text: "#2b2723", muted: "#766f66", accent: "#7c5c3e", border: "#dfd6c7", pat: "rgba(124, 92, 62, 0.15)" },
        clean: { bg: "#eceff3", paper: "#ffffff", paper2: "#f1f4f8", sb: "#f8fafc", text: "#1f2328", muted: "#656d76", accent: "#2f5d50", border: "#d8dee4", pat: "rgba(47, 93, 80, 0.14)" },
        sage: { bg: "#e4ece4", paper: "#fbfdfb", paper2: "#ebf2eb", sb: "#f4f8f4", text: "#223026", muted: "#5c6e62", accent: "#466b54", border: "#c7d6cb", pat: "rgba(70, 107, 84, 0.16)" },
        night: { bg: "#121315", paper: "#1e2024", paper2: "#282b30", sb: "#181a1d", text: "#eceae4", muted: "#9e9a90", accent: "#c79a6b", border: "#353940", pat: "rgba(199, 154, 107, 0.14)" }
      };
      const t = themes[state.settings.theme] || themes.warm;
      const root = document.documentElement;
      root.style.setProperty("--bg", t.bg);
      root.style.setProperty("--paper", t.paper);
      root.style.setProperty("--paper-2", t.paper2);
      root.style.setProperty("--sidebar-bg", t.sb);
      root.style.setProperty("--text", t.text);
      root.style.setProperty("--muted", t.muted);
      root.style.setProperty("--accent", t.accent);
      root.style.setProperty("--border", t.border);
      root.style.setProperty("--pattern-color", t.pat);
      root.style.setProperty("--pattern-size", `${state.settings.patternSize || 20}px`);

      const pageSizes = {
        a4: { w: "460px", h: "650px" },
        a5: { w: "400px", h: "566px" },
        mobile: { w: "100%", h: "540px" }
      };
      const ps = pageSizes[state.settings.pageSize] || pageSizes.a4;
      root.style.setProperty("--page-max-w", ps.w);
      root.style.setProperty("--page-min-h", ps.h);

      const fonts = {
        sans: '"Noto Sans TC", -apple-system, BlinkMacSystemFont, sans-serif',
        serif: '"Noto Serif TC", Georgia, serif',
        rounded: '"UD Digi Kyokasho N-R", "Hiragino Maru Gothic ProN", "Noto Sans TC", sans-serif',
        custom: '"UserCustomFont", "Noto Sans TC", sans-serif'
      };
      root.style.setProperty("--font-family", fonts[state.settings.fontPreset] || fonts.sans);

      const gfLink = document.getElementById("custom-google-font");
      if (state.settings.googleFontUrl) gfLink.href = state.settings.googleFontUrl;
      document.getElementById("custom-font-style").textContent = state.settings.customFontCss || "";

      const sheet = document.getElementById("paperSheet");
      sheet.className = `paper-sheet pattern-${state.settings.pattern || "dot"} ${state.drawMode ? "mode-draw" : ""}`;
    }

    function toggleSidebar(open) {
      state.sidebarOpen = open;
      document.getElementById("sidebarBackdrop").classList.toggle("open", open);
      document.getElementById("sidebarDrawer").classList.toggle("open", open);
    }

    function toggleSidebarSection(secKey) {
      state.sidebarSections[secKey] = !state.sidebarSections[secKey];
      saveState();
      renderSidebar();
    }

    function openModal(id) {
      document.getElementById(id).classList.add("open");
    }

    function closeModal(id) {
      document.getElementById(id).classList.remove("open");
    }

    function navigateTo(viewType, viewId = "", notebookId = "") {
      if (notebookId) state.activeNotebookId = notebookId;
      state.activeView = { type: viewType, id: viewId };
      toggleSidebar(false);
      saveState();
      render();
    }

    /* 側邊欄電子書目錄渲染（介紹與心理盤點預設收合並記憶狀態） */
    function renderSidebar() {
      const nb = getActiveNotebook();
      const v = state.activeView;
      const sec = state.sidebarSections || { intro: false, mental: false, notebooks: true };
      const isAct = (type, id = "", nbId = "") => {
        if (nbId && state.activeNotebookId !== nbId) return "";
        if (v.type !== type) return "";
        if (id && v.id !== id) return "";
        return "active";
      };

      const notebooksHtml = state.notebooks.map(book => {
        const isCurrentBook = book.id === nb.id;
        return `
          <div>
            <div class="sb-folder-row">
              <div class="sb-folder-title" onclick="toggleNotebookExpand('${book.id}')">
                <span>${book.expanded ? "▾" : "▸"}</span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(book.name)}</span>
              </div>
              <div class="row" style="gap:3px;flex-wrap:nowrap;">
                <button type="button" class="btn btn-sm" style="padding:2px 5px;font-size:11px;" title="重新命名" onclick="renameNotebook('${book.id}')">改名</button>
                ${state.notebooks.length > 1 ? `<button type="button" class="btn btn-sm" style="padding:2px 5px;font-size:11px;" title="刪除子彈筆記" onclick="deleteNotebook('${book.id}')">刪</button>` : ""}
              </div>
            </div>
            ${book.expanded ? `
              <div class="sb-sublist">
                <button type="button" class="sb-item ${isAct("index", "", book.id)}" onclick="navigateTo('index', '', '${book.id}')">
                  <span>索引 Index</span>
                </button>
                <button type="button" class="sb-item ${isAct("future", "", book.id)}" onclick="navigateTo('future', '', '${book.id}')">
                  <span>未來誌 Future Log</span>
                </button>
                <button type="button" class="sb-item ${isAct("monthly", "", book.id)}" onclick="navigateTo('monthly', '', '${book.id}')">
                  <span>月誌 Monthly Log</span>
                </button>
                <button type="button" class="sb-item ${isAct("daily", "", book.id)}" onclick="navigateTo('daily', '', '${book.id}')">
                  <span>日誌 Daily Log</span>
                </button>
                ${(book.customPages || []).map(cp => `
                  <button type="button" class="sb-item ${isCurrentBook && v.type === "customPage" && v.id === cp.id ? "active" : ""}"
                    onclick="navigateTo('customPage', '${cp.id}', '${book.id}')">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">• ${escapeHtml(cp.title)}</span>
                  </button>
                `).join("")}
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      document.getElementById("sidebarDrawer").innerHTML = `
        <div class="sidebar-top">
          <div>
            <div style="font-weight:700;font-size:15px;">子彈筆記目錄</div>
            <div style="font-size:11px;color:var(--muted);">${state.ownerName ? escapeHtml(state.ownerName) + " 的筆記本" : "離線本機儲存中"}</div>
          </div>
          <button type="button" class="btn btn-sm" onclick="toggleSidebar(false)">✕</button>
        </div>

        <div class="sidebar-scroll">
          <button type="button" class="sb-section-toggle" onclick="toggleSidebarSection('intro')">
            <span>子彈筆記介紹</span>
            <span>${sec.intro ? "▾" : "▸"}</span>
          </button>
          ${sec.intro ? `
            <div class="sb-sublist">
              <button type="button" class="sb-item ${isAct("introAuthor")}" onclick="navigateTo('introAuthor')">
                <span>• 作者的話與初衷</span>
              </button>
              <button type="button" class="sb-item ${isAct("introKey")}" onclick="navigateTo('introKey')">
                <span>• 快速記錄範本（Bullet Key）</span>
              </button>
              <button type="button" class="sb-item ${isAct("introPreview")}" onclick="navigateTo('introPreview')">
                <span>• 模板功能頁面設計預覽</span>
              </button>
            </div>
          ` : ""}

          <button type="button" class="sb-section-toggle" onclick="toggleSidebarSection('mental')">
            <span>心理盤點清單（Mental Inventory）</span>
            <span>${sec.mental ? "▾" : "▸"}</span>
          </button>
          ${sec.mental ? `
            <div class="sb-sublist">
              <button type="button" class="sb-item ${isAct("mental", "all")}" onclick="navigateTo('mental', 'all')">
                <span>三欄總覽（全部）</span>
              </button>
              <button type="button" class="sb-item ${isAct("mental", "doing")}" onclick="navigateTo('mental', 'doing')"><span>• 正在做</span></button>
              <button type="button" class="sb-item ${isAct("mental", "should")}" onclick="navigateTo('mental', 'should')"><span>• 應該做</span></button>
              <button type="button" class="sb-item ${isAct("mental", "want")}" onclick="navigateTo('mental', 'want')"><span>• 想要做</span></button>
            </div>
          ` : ""}

          <button type="button" class="sb-section-toggle" onclick="toggleSidebarSection('notebooks')">
            <span>子彈筆記本（全覽）</span>
            <span>${sec.notebooks ? "▾" : "▸"}</span>
          </button>
          ${sec.notebooks ? `
            ${notebooksHtml}
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="btn btn-sm" style="justify-content:flex-start;" onclick="createNewNotebook()">＋ 新增子彈筆記</button>
              <button type="button" class="btn btn-sm" style="justify-content:flex-start;" onclick="toggleSidebar(false); openModal('customTplModal');">＋ 新增自訂模板</button>
            </div>
          ` : ""}
        </div>

        <div class="sidebar-bottom">
          <button type="button" class="sb-icon-btn" onclick="navigateTo('settings')">
            <span style="font-size:16px;"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-settings preview-icon"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg></span>
            <span>設定</span>
          </button>
          <button type="button" class="sb-icon-btn" onclick="navigateTo('pdf')">
            <span style="font-size:16px;"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-arrow-up preview-icon"><circle cx="12" cy="12" r="10"/><path d="m16 12-4-4-4 4"/><path d="M12 16V8"/></svg></span>
            <span>輸出 PDF</span>
          </button>
          <button type="button" class="sb-icon-btn" onclick="toggleSidebar(false); document.getElementById('ownerNameInput').value=state.ownerName||''; openModal('accountModal');">
            <span style="font-size:16px;"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-circle-user preview-icon"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/></svg> </span>
            <span>登入/備份</span>
          </button>
        </div>
      `;
    }

    function toggleNotebookExpand(nbId) {
      const nb = state.notebooks.find(n => n.id === nbId);
      if (!nb) return;
      nb.expanded = !nb.expanded;
      saveState();
      renderSidebar();
    }

    function createNewNotebook() {
      const name = prompt("請輸入新子彈筆記名稱：", `子彈筆記 ${state.notebooks.length + 1}`);
      if (!name || !name.trim()) return;
      const today = getTodayStr();
      const month = getMonthStr(today);
      const id = "nb_" + Date.now();
      state.notebooks.push({
        id,
        name: name.trim(),
        expanded: true,
        selectedDate: today,
        selectedMonth: month,
        dailyLogs: {},
        futureItems: [],
        monthlyItems: {},
        habitLogs: {},
        customPages: [],
        drawings: {}
      });
      state.activeNotebookId = id;
      state.activeView = { type: "daily", id: today };
      toggleSidebar(false);
      saveState();
      render();
    }

    function renameNotebook(nbId) {
      const nb = state.notebooks.find(n => n.id === nbId);
      if (!nb) return;
      const name = prompt("修改子彈筆記名稱：", nb.name);
      if (!name || !name.trim()) return;
      nb.name = name.trim();
      saveState();
      render();
    }

    function deleteNotebook(nbId) {
      if (state.notebooks.length <= 1) return;
      if (!confirm("確定要刪除此子彈筆記及其內所有頁面嗎？")) return;
      state.notebooks = state.notebooks.filter(n => n.id !== nbId);
      state.activeNotebookId = state.notebooks[0].id;
      state.activeView = { type: "daily", id: getTodayStr() };
      saveState();
      render();
    }

    /* 待辦狀態三段循環：正常 -> 完成(X) -> 劃掉刪除(無X) -> 恢復原本符號 */
    function cycleEntryState(item) {
      if (!item.origSym) {
        item.origSym = (item.sym && item.sym !== "X") ? item.sym : "•";
      }
      if (!item.state || item.state === "normal") {
        item.state = "done";
        item.sym = "X";
      } else if (item.state === "done") {
        item.state = "strike";
        item.sym = "";
      } else {
        item.state = "normal";
        item.sym = item.origSym || "•";
      }
    }

    function renderEntryTextClass(item) {
      if (item.state === "done") return "text-done";
      if (item.state === "strike") return "text-strike";
      return "";
    }

    function renderSymBadge(item, clickHandler) {
      const displaySym = item.state === "strike" ? "" : (item.sym || "•");
      const emptyCls = item.state === "strike" ? "sym-empty" : "";
      return `<span class="sym-badge ${emptyCls}" title="點此移轉" onclick="${clickHandler}">${escapeHtml(displaySym)}</span>`;
    }

    /* 未來誌 <-> 月誌 <-> 日誌 三向自動連動 */
    function getLinkedItemsForMonth(nb, monthKey) {
      return (nb.futureItems || []).filter(f => {
        if (f.state === "done" || f.state === "strike") return false;
        const m = f.date ? getMonthStr(f.date) : f.month;
        return m === monthKey;
      });
    }

    function getLinkedItemsForDate(nb, dateStr) {
      const list = [];
      (nb.futureItems || []).forEach(f => {
        if (f.state === "done" || f.state === "strike") return;
        if (f.date === dateStr) {
          list.push({ source: "未來誌", sym: f.sym || "•", text: f.text });
        }
      });
      const mKey = getMonthStr(dateStr);
      const dayNum = String(Number(dateStr.slice(8, 10)));
      (nb.monthlyItems[mKey] || []).forEach(m => {
        if (m.state === "done" || m.state === "strike") return;
        if (String(m.day || "").trim() === dayNum || String(m.day || "").trim() === dateStr.slice(8, 10)) {
          list.push({ source: "月誌", sym: m.sym || "•", text: m.text });
        }
      });
      return list;
    }

    /* 固定快捷鍵列與輸入 */
    function renderSymbolBar() {
      const symbols = [
        { s: "•", label: "• 任務" },
        { s: "○", label: "○ 事件" },
        { s: "—", label: "— 註記" },
        { s: "★", label: "★ 優先" },
        { s: "X", label: "X 完成" },
        { s: "＞", label: "＞ 移轉" }
      ];
      document.getElementById("symBar").innerHTML = symbols.map(item => `
        <button type="button" class="sym-btn ${state.currentSymbol === item.s ? "active" : ""}"
          onclick="state.currentSymbol='${item.s}'; saveState(); renderSymbolBar();">
          ${item.label}
        </button>
      `).join("");
    }

    function addQuickEntry() {
      const input = document.getElementById("quickInput");
      const text = (input.value || "").trim();
      if (!text) return;

      const nb = getActiveNotebook();
      const v = state.activeView;
      const sym = state.currentSymbol || "•";
      const initState = sym === "X" ? "done" : "normal";
      const origSym = sym === "X" ? "•" : sym;

      if (v.type === "mental") {
        const col = ["doing", "should", "want"].includes(v.id) ? v.id : "doing";
        state.mentalInventory[col].push({
          id: "mi_" + Date.now(),
          text,
          struck: false,
          checked: false,
          migratedTo: ""
        });
      } else if (v.type === "future") {
        const m = nb.selectedMonth || getMonthStr(getTodayStr());
        nb.futureItems.push({ id: "f_" + Date.now(), month: m, date: "", sym, origSym, text, state: initState });
      } else if (v.type === "monthly") {
        const m = nb.selectedMonth || getMonthStr(getTodayStr());
        if (!nb.monthlyItems[m]) nb.monthlyItems[m] = [];
        nb.monthlyItems[m].push({ id: "m_" + Date.now(), day: "", sym, origSym, text, state: initState });
      } else if (v.type === "customPage") {
        const cp = (nb.customPages || []).find(p => p.id === v.id);
        if (cp) {
          if (!cp.items) cp.items = [];
          cp.items.push({ id: "g_" + Date.now(), sym, origSym, text, state: initState });
        }
      } else {
        const dKey = nb.selectedDate || getTodayStr();
        if (!nb.dailyLogs[dKey]) nb.dailyLogs[dKey] = [];
        nb.dailyLogs[dKey].push({ id: "d_" + Date.now(), sym, origSym, text, state: initState });
      }

      input.value = "";
      saveState();
      render();

      const lastEl = document.querySelector(".log-item:last-child");
      if (lastEl) {
        lastEl.classList.add("flash");
        lastEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    /* 各頁面視圖渲染 */
    function renderDailyView(nb) {
      const dateStr = nb.selectedDate || getTodayStr();
      const logs = nb.dailyLogs[dateStr] || [];
      const linked = getLinkedItemsForDate(nb, dateStr);
      const doneHabits = nb.habitLogs[dateStr] || [];

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">日誌 Daily Log</h1>
            <div class="sheet-subtitle">點文字：完成(X) → 劃掉刪除 → 恢復原符號 ｜ 點符號：移轉</div>
          </div>
          <div class="row" style="flex-wrap:nowrap;">
            <button type="button" class="btn btn-sm" onclick="shiftSelectedDate(-1)">‹</button>
            <input type="date" value="${dateStr}" style="width:auto;padding:4px 7px;font-size:12.5px;"
              onchange="setSelectedDate(this.value)" />
            <button type="button" class="btn btn-sm" onclick="shiftSelectedDate(1)">›</button>
          </div>
        </div>

        ${linked.length ? `
          <div class="module-box">
            <div class="module-title"><span>跨頁日期自動帶入（未來誌／月誌）</span><span>${linked.length}</span></div>
            <div class="log-list">
              ${linked.map(l => `
                <div class="log-item">
                  <div class="log-main">
                    <span class="sym-badge">${escapeHtml(l.sym)}</span>
                    <span>${escapeHtml(l.text)}</span>
                  </div>
                  <span style="font-size:11px;color:var(--muted);">${l.source}</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="module-box">
          <div class="module-title"><span>習慣追蹤</span><span>${doneHabits.length}/${state.habits.length}</span></div>
          <div class="habit-grid">
            ${state.habits.map(h => {
              const active = doneHabits.includes(h);
              return `<button type="button" class="habit-chip ${active ? "active" : ""}" onclick="toggleHabit('${dateStr}', '${escapeAttr(h)}')">${active ? "✓ " : ""}${escapeHtml(h)}</button>`;
            }).join("")}
          </div>
        </div>

        <div class="module-box" style="flex:1;">
          <div class="module-title"><span>當日快速記錄</span><span>${logs.length} 筆</span></div>
          <div class="log-list">
            ${logs.length ? logs.map((item, idx) => `
              <div class="log-item">
                <div class="log-main">
                  ${renderSymBadge(item, `openMigrateForEntry('daily', '${dateStr}', ${idx})`)}
                  <span class="${renderEntryTextClass(item)}" onclick="toggleDailyEntryState('${dateStr}', ${idx})">${escapeHtml(item.text)}</span>
                </div>
                <button type="button" class="btn btn-sm" onclick="deleteDailyEntry('${dateStr}', ${idx})">刪</button>
              </div>
            `).join("") : `<div style="font-size:13px;color:var(--muted);">空白頁面已備妥，直接在下方輸入或切換右上角手寫模式。</div>`}
          </div>
        </div>

        <div class="sheet-footer">
          <span>${escapeHtml(nb.name)}</span>
          <span>日誌 · ${dateStr}</span>
        </div>
      `;
    }

    function setSelectedDate(val) {
      const nb = getActiveNotebook();
      nb.selectedDate = val || getTodayStr();
      nb.selectedMonth = getMonthStr(nb.selectedDate);
      state.activeView = { type: "daily", id: nb.selectedDate };
      saveState();
      render();
    }

    function shiftSelectedDate(delta) {
      const nb = getActiveNotebook();
      const base = new Date((nb.selectedDate || getTodayStr()) + "T00:00:00");
      base.setDate(base.getDate() + delta);
      const d = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`;
      setSelectedDate(d);
    }

    function toggleHabit(dateStr, habit) {
      const nb = getActiveNotebook();
      if (!nb.habitLogs[dateStr]) nb.habitLogs[dateStr] = [];
      const arr = nb.habitLogs[dateStr];
      const idx = arr.indexOf(habit);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(habit);
      saveState();
      render();
    }

    function toggleDailyEntryState(dateStr, idx) {
      const nb = getActiveNotebook();
      const item = nb.dailyLogs[dateStr][idx];
      cycleEntryState(item);
      saveState();
      render();
    }

    function deleteDailyEntry(dateStr, idx) {
      const nb = getActiveNotebook();
      nb.dailyLogs[dateStr].splice(idx, 1);
      saveState();
      render();
    }

    /* 索引頁面 */
    function computePageMap(nb) {
      let page = 1;
      const map = { index: "1", future: "", monthly: "", custom: {} };
      if (state.pdfOptions.includeCover) page++;
      if (state.pdfOptions.includeIndex) {
        map.index = String(page);
        page++;
      }
      if (state.pdfOptions.includeFuture) {
        map.future = String(page);
        page++;
      }
      if (state.pdfOptions.includeMonthly) {
        map.monthly = String(page);
        page++;
      }
      if (state.pdfOptions.includeCustomPages) {
        (nb.customPages || []).forEach(cp => {
          map.custom[cp.id] = String(page);
          page++;
        });
      }
      return map;
    }

    function renderIndexView(nb) {
      const pageMap = computePageMap(nb);
      const customPages = nb.customPages || [];

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">索引 Index</h1>
            <div class="sheet-subtitle">新增非日誌頁面會自動列入目錄；輸出 PDF 時自動帶入頁碼</div>
          </div>
          <button type="button" class="btn btn-sm btn-primary" onclick="openNewPageModal()">＋ 新增主題頁</button>
        </div>

        <div class="module-box" style="flex:1;">
          <div class="module-title"><span>主題與預估 PDF 頁碼</span><span>點擊可前往</span></div>
          <div class="log-list">
            <div class="log-item" style="cursor:pointer;" onclick="navigateTo('future')">
              <div class="log-main"><span class="sym-badge">•</span><span><strong>未來誌 Future Log</strong></span></div>
              <span style="font-size:12px;color:var(--muted);">P.${pageMap.future || "2"}</span>
            </div>
            <div class="log-item" style="cursor:pointer;" onclick="navigateTo('monthly')">
              <div class="log-main"><span class="sym-badge">•</span><span><strong>月誌 Monthly Log（${escapeHtml(nb.selectedMonth)}）</strong></span></div>
              <span style="font-size:12px;color:var(--muted);">P.${pageMap.monthly || "3"}</span>
            </div>
            ${customPages.map(cp => `
              <div class="log-item" style="cursor:pointer;" onclick="navigateTo('customPage', '${cp.id}')">
                <div class="log-main"><span class="sym-badge">•</span><span>${escapeHtml(cp.title)}</span></div>
                <span style="font-size:12px;color:var(--muted);">P.${pageMap.custom[cp.id] || "-"}</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="sheet-footer">
          <span>${escapeHtml(nb.name)}</span>
          <span>索引 · P.${pageMap.index}</span>
        </div>
      `;
    }

    /* 未來誌（月份與日期雙向連動） */
    function renderFutureView(nb) {
      const baseMonth = nb.selectedMonth || getMonthStr(getTodayStr());
      const [by, bm] = baseMonth.split("-").map(Number);
      const sixMonths = [];
      for (let i = 0; i < 6; i++) {
        const d = new Date(by, (bm - 1) + i, 1);
        sixMonths.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
      }

      const defaultTargetMonth = sixMonths[1] || baseMonth;
      const bounds = getMonthDateBounds(defaultTargetMonth);

      const today = getTodayStr();
      const futureDailySync = [];
      Object.keys(nb.dailyLogs || {}).sort().forEach(dStr => {
        if (dStr > today) {
          (nb.dailyLogs[dStr] || []).forEach(it => {
            if (it.state !== "done" && it.state !== "strike") {
              futureDailySync.push({ date: dStr, month: getMonthStr(dStr), sym: it.sym, text: it.text });
            }
          });
        }
      });

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">未來誌 Future Log</h1>
            <div class="sheet-subtitle">記錄非當月任務；月份與日期雙向連動，填日期自動代入月誌與日誌</div>
          </div>
          <input type="month" value="${baseMonth}" style="width:auto;padding:4px 7px;font-size:12.5px;"
            onchange="getActiveNotebook().selectedMonth=this.value||getMonthStr(getTodayStr()); saveState(); render();" />
        </div>

        <div class="module-box">
          <div class="module-title"><span>新增未來任務或事件</span></div>
          <div class="row" style="margin-bottom:6px;">
            <input type="month" id="futMonthInput" value="${defaultTargetMonth}" style="width:auto;flex:1;"
              onchange="onFutureMonthInputChange()" />
            <input type="date" id="futDateInput" min="${bounds.min}" max="${bounds.max}" style="width:auto;flex:1;"
              title="指定日期（選填）" onchange="onFutureDateInputChange()" />
          </div>
          <div class="row">
            <input type="text" id="futTextInput" placeholder="輸入未來事件或任務..." style="flex:1;" />
            <button type="button" class="btn btn-primary btn-sm" onclick="addFutureEntry()">加入</button>
          </div>
        </div>

        <div class="future-grid" style="flex:1;">
          ${sixMonths.map(mKey => {
            const directItems = (nb.futureItems || []).map((f, idx) => ({ ...f, _idx: idx })).filter(f => {
              const targetM = f.date ? getMonthStr(f.date) : f.month;
              return targetM === mKey;
            });
            const syncedFromDaily = futureDailySync.filter(s => s.month === mKey);

            return `
              <div class="future-cell">
                <div class="module-title"><span>${mKey}</span><span>${directItems.length + syncedFromDaily.length}</span></div>
                <div class="log-list">
                  ${directItems.map(it => `
                    <div class="log-item" style="padding:5px 7px;font-size:13px;">
                      <div class="log-main">
                        ${renderSymBadge(it, `openMigrateForEntry('future', '', ${it._idx})`)}
                        <span class="${renderEntryTextClass(it)}" onclick="toggleFutureEntryState(${it._idx})">
                          ${it.date ? `<small style="color:var(--accent);">[${it.date.slice(5)}]</small> ` : ""}${escapeHtml(it.text)}
                        </span>
                      </div>
                      <button type="button" class="btn btn-sm" style="padding:2px 5px;" onclick="deleteFutureEntry(${it._idx})">刪</button>
                    </div>
                  `).join("")}
                  ${syncedFromDaily.map(s => `
                    <div class="log-item" style="padding:5px 7px;font-size:12.5px;opacity:0.88;">
                      <div class="log-main">
                        <span class="sym-badge">${escapeHtml(s.sym)}</span>
                        <span><small style="color:var(--accent);">[${s.date.slice(5)} 日誌]</small> ${escapeHtml(s.text)}</span>
                      </div>
                    </div>
                  `).join("")}
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="sheet-footer">
          <span>${escapeHtml(nb.name)}</span>
          <span>未來誌</span>
        </div>
      `;
    }

    function onFutureMonthInputChange() {
      const mEl = document.getElementById("futMonthInput");
      const dEl = document.getElementById("futDateInput");
      if (!mEl || !dEl) return;
      const mVal = mEl.value;
      if (!mVal) return;
      const bounds = getMonthDateBounds(mVal);
      dEl.min = bounds.min;
      dEl.max = bounds.max;
      if (dEl.value && !dEl.value.startsWith(mVal)) {
        dEl.value = "";
      }
    }

    function onFutureDateInputChange() {
      const mEl = document.getElementById("futMonthInput");
      const dEl = document.getElementById("futDateInput");
      if (!mEl || !dEl) return;
      if (dEl.value) {
        const mVal = getMonthStr(dEl.value);
        mEl.value = mVal;
        const bounds = getMonthDateBounds(mVal);
        dEl.min = bounds.min;
        dEl.max = bounds.max;
      }
    }

    function addFutureEntry() {
      const nb = getActiveNotebook();
      const dVal = document.getElementById("futDateInput").value || "";
      const mVal = dVal ? getMonthStr(dVal) : (document.getElementById("futMonthInput").value || getMonthStr(getTodayStr()));
      const text = (document.getElementById("futTextInput").value || "").trim();
      if (!text) return;
      const sym = state.currentSymbol || "•";
      nb.futureItems.push({
        id: "f_" + Date.now(),
        month: mVal,
        date: dVal,
        sym,
        origSym: sym === "X" ? "•" : sym,
        text,
        state: sym === "X" ? "done" : "normal"
      });
      saveState();
      render();
    }

    function toggleFutureEntryState(idx) {
      const nb = getActiveNotebook();
      cycleEntryState(nb.futureItems[idx]);
      saveState();
      render();
    }

    function deleteFutureEntry(idx) {
      const nb = getActiveNotebook();
      nb.futureItems.splice(idx, 1);
      saveState();
      render();
    }

    /* 月誌 */
    function renderMonthlyView(nb) {
      const mKey = nb.selectedMonth || getMonthStr(getTodayStr());
      const items = nb.monthlyItems[mKey] || [];
      const fromFuture = getLinkedItemsForMonth(nb, mKey);

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">月誌 Monthly Log</h1>
            <div class="sheet-subtitle">${mKey} 時間與任務安排（填寫日期會同步至當日日誌）</div>
          </div>
          <input type="month" value="${mKey}" style="width:auto;padding:4px 7px;font-size:12.5px;"
            onchange="getActiveNotebook().selectedMonth=this.value||getMonthStr(getTodayStr()); saveState(); render();" />
        </div>

        ${fromFuture.length ? `
          <div class="module-box">
            <div class="module-title"><span>從未來誌自動代入</span><span>${fromFuture.length}</span></div>
            <div class="log-list">
              ${fromFuture.map(f => `
                <div class="log-item">
                  <div class="log-main">
                    <span class="sym-badge">${escapeHtml(f.sym)}</span>
                    <span>${f.date ? `<small style="color:var(--accent);">[${f.date.slice(8,10)}日]</small> ` : ""}${escapeHtml(f.text)}</span>
                  </div>
                  <span style="font-size:11px;color:var(--muted);">未來誌</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="module-box" style="flex:1;">
          <div class="module-title"><span>當月任務與行事曆</span><span>${items.length} 項</span></div>
          <div class="row" style="margin-bottom:8px;">
            <input type="number" id="monDayInput" min="1" max="31" placeholder="日(選填)" style="width:86px;" />
            <input type="text" id="monTextInput" placeholder="新增本月任務或行程..." style="flex:1;min-width:130px;" />
            <button type="button" class="btn btn-primary btn-sm" onclick="addMonthlyEntry('${mKey}')">加入</button>
          </div>
          <div class="log-list">
            ${items.map((it, idx) => `
              <div class="log-item">
                <div class="log-main">
                  ${it.day
                    ? `<span class="sym-badge" onclick="openMigrateForEntry('monthly', '${mKey}', ${idx})">${it.day}日</span>`
                    : renderSymBadge(it, `openMigrateForEntry('monthly', '${mKey}', ${idx})`)}
                  <span class="${renderEntryTextClass(it)}" onclick="toggleMonthlyEntryState('${mKey}', ${idx})">${escapeHtml(it.text)}</span>
                </div>
                <button type="button" class="btn btn-sm" onclick="deleteMonthlyEntry('${mKey}', ${idx})">刪</button>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="sheet-footer">
          <span>${escapeHtml(nb.name)}</span>
          <span>月誌 · ${mKey}</span>
        </div>
      `;
    }

    function addMonthlyEntry(mKey) {
      const nb = getActiveNotebook();
      const day = (document.getElementById("monDayInput").value || "").trim();
      const text = (document.getElementById("monTextInput").value || "").trim();
      if (!text) return;
      if (!nb.monthlyItems[mKey]) nb.monthlyItems[mKey] = [];
      const sym = state.currentSymbol || "•";
      nb.monthlyItems[mKey].push({
        id: "m_" + Date.now(),
        day,
        sym,
        origSym: sym === "X" ? "•" : sym,
        text,
        state: sym === "X" ? "done" : "normal"
      });
      saveState();
      render();
    }

    function toggleMonthlyEntryState(mKey, idx) {
      const nb = getActiveNotebook();
      cycleEntryState(nb.monthlyItems[mKey][idx]);
      saveState();
      render();
    }

    function deleteMonthlyEntry(mKey, idx) {
      const nb = getActiveNotebook();
      nb.monthlyItems[mKey].splice(idx, 1);
      saveState();
      render();
    }

    /* 心理盤點清單 */
    function renderMentalView(filterCol) {
      const allCols = [
        { key: "doing", title: "正在做" },
        { key: "should", title: "應該做" },
        { key: "want", title: "想要做" }
      ];
      const cols = ["doing", "should", "want"].includes(filterCol)
        ? allCols.filter(c => c.key === filterCol)
        : allCols;

      const checkedCount = ["doing", "should", "want"].reduce((acc, k) => {
        return acc + (state.mentalInventory[k] || []).filter(i => i.checked).length;
      }, 0);

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">心理盤點清單</h1>
            <div class="sheet-subtitle">點文字劃掉 ｜ 長按項目或勾選後批次移轉（＞）</div>
          </div>
          ${checkedCount > 0 ? `<button type="button" class="btn btn-sm btn-primary" onclick="openBatchMigrateModal()">批次移轉 (${checkedCount})</button>` : ""}
        </div>

        <div class="module-box">
          <div class="row">
            <select id="miColPick" style="width:auto;max-width:110px;">
              <option value="doing" ${filterCol === "doing" ? "selected" : ""}>正在做</option>
              <option value="should" ${filterCol === "should" ? "selected" : ""}>應該做</option>
              <option value="want" ${filterCol === "want" ? "selected" : ""}>想要做</option>
            </select>
            <input type="text" id="miTextInput" placeholder="簡短寫下腦中的任務或想法..." style="flex:1;min-width:130px;" />
            <button type="button" class="btn btn-primary btn-sm" onclick="addMentalItem()">新增</button>
          </div>
        </div>

        <div class="mi-cols" style="flex:1;">
          ${cols.map(col => {
            const list = state.mentalInventory[col.key] || [];
            return `
              <div class="module-box">
                <div class="module-title"><span>${col.title}</span><span>${list.length}</span></div>
                <div class="log-list">
                  ${list.map(item => `
                    <div class="log-item"
                      onpointerdown="startMentalLongPress('${col.key}', '${item.id}')"
                      onpointerup="cancelMentalLongPress()"
                      onpointerleave="cancelMentalLongPress()">
                      <div class="log-main">
                        <input type="checkbox" ${item.checked ? "checked" : ""}
                          style="width:16px;height:16px;margin-top:3px;accent-color:var(--accent);"
                          onclick="event.stopPropagation(); toggleMentalCheck('${col.key}', '${item.id}')" />
                        <div style="flex:1;min-width:0;" onclick="toggleMentalStrike('${col.key}', '${item.id}')">
                          <span class="${item.struck ? "text-strike" : ""}">${escapeHtml(item.text)}</span>
                          ${item.migratedTo ? `<div style="font-size:11px;color:var(--accent);">＞ 已移轉至：${escapeHtml(item.migratedTo)}</div>` : ""}
                        </div>
                      </div>
                      <div class="row" style="gap:3px;flex-wrap:nowrap;">
                        <button type="button" class="btn btn-sm" style="padding:2px 6px;" title="移轉" onclick="openSingleMentalMigrate('${col.key}', '${item.id}')">＞</button>
                        <button type="button" class="btn btn-sm" style="padding:2px 6px;" title="刪除" onclick="deleteMentalItem('${col.key}', '${item.id}')">🗑</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="sheet-footer">
          <span>Mental Inventory</span>
          <span>問自己：重要嗎？非做不可嗎？</span>
        </div>
      `;
    }

    function startMentalLongPress(col, id) {
      cancelMentalLongPress();
      longPressTimer = setTimeout(() => {
        openSingleMentalMigrate(col, id);
      }, 520);
    }

    function cancelMentalLongPress() {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }

    function addMentalItem() {
      const col = document.getElementById("miColPick").value;
      const input = document.getElementById("miTextInput");
      const text = (input.value || "").trim();
      if (!text) return;
      state.mentalInventory[col].push({
        id: "mi_" + Date.now(),
        text,
        struck: false,
        checked: false,
        migratedTo: ""
      });
      input.value = "";
      saveState();
      render();
    }

    function toggleMentalStrike(col, id) {
      const item = (state.mentalInventory[col] || []).find(x => x.id === id);
      if (!item) return;
      item.struck = !item.struck;
      saveState();
      render();
    }

    function toggleMentalCheck(col, id) {
      const item = (state.mentalInventory[col] || []).find(x => x.id === id);
      if (!item) return;
      item.checked = !item.checked;
      saveState();
      render();
    }

    function deleteMentalItem(col, id) {
      state.mentalInventory[col] = (state.mentalInventory[col] || []).filter(x => x.id !== id);
      saveState();
      render();
    }

    /* 簡易 Markdown 渲染器 */
    function renderMarkdownHtml(mdText) {
      if (!mdText || !mdText.trim()) {
        return `<div style="color:var(--muted);font-size:13px;">尚無內容，點擊上方「編輯」開始書寫 Markdown 筆記。</div>`;
      }
      const lines = escapeHtml(mdText).split("\n");
      let html = "";
      let inList = false;

      lines.forEach(line => {
        const trimmed = line.trim();
        if (trimmed.startsWith("- [ ] ") || trimmed.startsWith("- [x] ") || trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          if (!inList) {
            html += "<ul>";
            inList = true;
          }
          let content = trimmed.replace(/^(- \[ \] |- \[x\] |- |\* )/, "");
          if (trimmed.startsWith("- [x] ")) content = `<del>${content}</del>`;
          else if (trimmed.startsWith("- [ ] ")) content = `☐ ${content}`;
          html += `<li>${formatInlineMd(content)}</li>`;
        } else {
          if (inList) {
            html += "</ul>";
            inList = false;
          }
          if (trimmed === "---" || trimmed === "***") {
            html += `<hr style="border:0;border-top:1px solid var(--border);margin:8px 0;" />`;
          } else if (trimmed.startsWith("### ")) {
            html += `<h3>${formatInlineMd(trimmed.slice(4))}</h3>`;
          } else if (trimmed.startsWith("## ")) {
            html += `<h2>${formatInlineMd(trimmed.slice(3))}</h2>`;
          } else if (trimmed.startsWith("# ")) {
            html += `<h1>${formatInlineMd(trimmed.slice(2))}</h1>`;
          } else if (trimmed.startsWith("&gt; ")) {
            html += `<blockquote>${formatInlineMd(trimmed.slice(5))}</blockquote>`;
          } else if (trimmed === "") {
            html += `<div style="height:8px;"></div>`;
          } else {
            html += `<div>${formatInlineMd(line)}</div>`;
          }
        }
      });

      if (inList) html += "</ul>";
      return html;
    }

    function formatInlineMd(str) {
      return str
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/~~(.+?)~~/g, "<del>$1</del>")
        .replace(/`(.+?)`/g, "<code>$1</code>");
    }

    function insertMdSyntax(pageId, prefix, suffix = "") {
      const ta = document.getElementById(`mdEditor_${pageId}`);
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const val = ta.value;
      const selected = val.slice(start, end) || "文字";
      const nextVal = val.slice(0, start) + prefix + selected + suffix + val.slice(end);
      ta.value = nextVal;
      updateCustomPageField(pageId, "freeText", nextVal);
      ta.focus();
    }

    /* 月曆模組 HTML 生成 */
    function buildCalendarModuleHtml(cp) {
      const calMonth = cp.calMonth || getMonthStr(getTodayStr());
      const [y, m] = calMonth.split("-").map(Number);
      const firstDow = new Date(y, m - 1, 1).getDay();
      const daysInMonth = new Date(y, m, 0).getDate();
      const weeks = ["日", "一", "二", "三", "四", "五", "六"];
      let cells = weeks.map(w => `<div class="mini-cal-head">${w}</div>`).join("");
      for (let i = 0; i < firstDow; i++) cells += `<div></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const dStr = `${calMonth}-${String(d).padStart(2, "0")}`;
        const isSel = cp.pageDate === dStr;
        cells += `<div class="mini-cal-day ${isSel ? "selected" : ""}" onclick="updateCustomPageField('${cp.id}', 'pageDate', '${dStr}'); render();">${d}</div>`;
      }
      return `
        <div class="module-box">
          <div class="module-title">
            <span>月曆檢視</span>
            <input type="month" value="${calMonth}" style="width:auto;padding:2px 6px;font-size:12px;"
              onchange="updateCustomPageField('${cp.id}', 'calMonth', this.value); render();" />
          </div>
          <div class="mini-cal-grid">${cells}</div>
        </div>
      `;
    }

    /* 自訂頁面／群組積木模板頁 */
    function renderCustomPageView(nb, pageId) {
      const cp = (nb.customPages || []).find(p => p.id === pageId);
      if (!cp) return renderIndexView(nb);
      const mods = cp.modules || ["rapid", "freeNote"];
      const today = nb.selectedDate || getTodayStr();
      const doneHabits = nb.habitLogs[today] || [];
      const mdMode = cp.mdMode || "edit";

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">${escapeHtml(cp.title)}</h1>
            <div class="sheet-subtitle">自訂模組頁面（已自動登錄於索引）</div>
          </div>
          <div class="row" style="flex-wrap:nowrap;">
            <button type="button" class="btn btn-sm" onclick="renameCustomPage('${cp.id}')">改標題</button>
            <button type="button" class="btn btn-sm" onclick="deleteCustomPage('${cp.id}')">刪頁</button>
          </div>
        </div>

        ${mods.includes("datePicker") ? `
          <div class="module-box">
            <div class="module-title"><span>選擇日期</span></div>
            <input type="date" value="${cp.pageDate || today}" onchange="updateCustomPageField('${cp.id}', 'pageDate', this.value); render();" />
          </div>
        ` : ""}

        ${mods.includes("calendar") ? buildCalendarModuleHtml(cp) : ""}

        ${mods.includes("image") ? `
          <div class="module-box">
            <div class="module-title">
              <span>頁面圖片</span>
              ${cp.imageData ? `<button type="button" class="btn btn-sm" onclick="updateCustomPageField('${cp.id}', 'imageData', ''); render();">移除</button>` : ""}
            </div>
            ${cp.imageData
              ? `<img src="${cp.imageData}" alt="頁面圖片" style="width:100%;max-height:260px;object-fit:contain;border-radius:6px;" />`
              : `<input type="file" accept="image/*" style="font-size:12px;" onchange="handleCustomPageImage(event, '${cp.id}')" />`}
          </div>
        ` : ""}

        ${mods.includes("goals") ? `
          <div class="module-box">
            <div class="module-title"><span>目標宣言與衝刺拆解（★ 優先事項）</span></div>
            <textarea rows="2" placeholder="寫下目標動機：我想要＿＿，藉由＿＿，讓自己＿＿"
              onchange="updateCustomPageField('${cp.id}', 'goalStatement', this.value)">${escapeHtml(cp.goalStatement || "")}</textarea>
          </div>
        ` : ""}

        ${mods.includes("habits") ? `
          <div class="module-box">
            <div class="module-title"><span>今日習慣追蹤 (${today})</span><span>${doneHabits.length}/${state.habits.length}</span></div>
            <div class="habit-grid">
              ${state.habits.map(h => {
                const active = doneHabits.includes(h);
                return `<button type="button" class="habit-chip ${active ? "active" : ""}" onclick="toggleHabit('${today}', '${escapeAttr(h)}')">${active ? "✓ " : ""}${escapeHtml(h)}</button>`;
              }).join("")}
            </div>
          </div>
        ` : ""}

        ${mods.includes("rapid") ? `
          <div class="module-box">
            <div class="module-title"><span>項目清單</span><span>${(cp.items || []).length} 筆</span></div>
            <div class="log-list">
              ${(cp.items || []).map((it, idx) => `
                <div class="log-item">
                  <div class="log-main">
                    ${renderSymBadge(it, `openMigrateForEntry('customPage', '${cp.id}', ${idx})`)}
                    <span class="${renderEntryTextClass(it)}" onclick="toggleCustomPageItemState('${cp.id}', ${idx})">${escapeHtml(it.text)}</span>
                  </div>
                  <button type="button" class="btn btn-sm" onclick="deleteCustomPageItem('${cp.id}', ${idx})">刪</button>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        ${mods.includes("freeNote") ? `
          <div class="module-box" style="flex:1;display:flex;flex-direction:column;">
            <div class="module-title">
              <span>文字區塊（Markdown 編輯器）</span>
              <div class="row" style="gap:4px;">
                <button type="button" class="btn btn-sm ${mdMode === "edit" ? "btn-primary" : ""}" onclick="updateCustomPageField('${cp.id}', 'mdMode', 'edit'); render();">編輯</button>
                <button type="button" class="btn btn-sm ${mdMode === "preview" ? "btn-primary" : ""}" onclick="updateCustomPageField('${cp.id}', 'mdMode', 'preview'); render();">預覽</button>
              </div>
            </div>
            ${mdMode === "edit" ? `
              <div class="md-toolbar">
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '# ', '')">H1</button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '## ', '')">H2</button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '**', '**')"><b>B</b></button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '*', '*')"><i>I</i></button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '~~', '~~')"><s>S</s></button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '- ', '')">• 清單</button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '- [ ] ', '')">☐ 待辦</button>
                <button type="button" class="md-btn" onclick="insertMdSyntax('${cp.id}', '> ', '')">❝ 引用</button>
              </div>
              <textarea id="mdEditor_${cp.id}" style="flex:1;min-height:190px;border:0;background:transparent;padding:2px;resize:vertical;"
                placeholder="支援 Markdown 語法（如 # 標題、**粗體**、- 清單、- [ ] 待辦、> 引用）..."
                oninput="updateCustomPageField('${cp.id}', 'freeText', this.value)">${escapeHtml(cp.freeText || "")}</textarea>
            ` : `
              <div class="md-preview" onclick="updateCustomPageField('${cp.id}', 'mdMode', 'edit'); render();">${renderMarkdownHtml(cp.freeText || "")}</div>
            `}
          </div>
        ` : ""}

        <div class="sheet-footer">
          <span>${escapeHtml(nb.name)}</span>
          <span>${escapeHtml(cp.title)}</span>
        </div>
      `;
    }

    function handleCustomPageImage(event, pageId) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        updateCustomPageField(pageId, "imageData", e.target.result);
        render();
      };
      reader.readAsDataURL(file);
    }

    function updateCustomPageField(pageId, field, value) {
      const nb = getActiveNotebook();
      const cp = (nb.customPages || []).find(p => p.id === pageId);
      if (!cp) return;
      cp[field] = value;
      saveState();
    }

    function toggleCustomPageItemState(pageId, idx) {
      const nb = getActiveNotebook();
      const cp = (nb.customPages || []).find(p => p.id === pageId);
      if (!cp) return;
      cycleEntryState(cp.items[idx]);
      saveState();
      render();
    }

    function deleteCustomPageItem(pageId, idx) {
      const nb = getActiveNotebook();
      const cp = (nb.customPages || []).find(p => p.id === pageId);
      if (!cp) return;
      cp.items.splice(idx, 1);
      saveState();
      render();
    }

    function renameCustomPage(pageId) {
      const nb = getActiveNotebook();
      const cp = (nb.customPages || []).find(p => p.id === pageId);
      if (!cp) return;
      const t = prompt("修改頁面標題：", cp.title);
      if (!t || !t.trim()) return;
      cp.title = t.trim();
      saveState();
      render();
    }

    function deleteCustomPage(pageId) {
      const nb = getActiveNotebook();
      if (!confirm("確定要刪除此頁面嗎？")) return;
      nb.customPages = (nb.customPages || []).filter(p => p.id !== pageId);
      state.activeView = { type: "index", id: "" };
      saveState();
      render();
    }

    /* 側邊欄介紹頁面 */
    function renderIntroAuthorView() {
      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">作者的話與設計初衷</h1>
            <div class="sheet-subtitle">《子彈思考整理術》核心精神 × 極簡數位體驗</div>
          </div>
        </div>
        <div class="module-box" style="flex:1;font-size:14px;line-height:1.75;">
          <p><strong>1. 為什麼做這個 App？</strong><br>
          紙本子彈筆記最迷人的地方在於「空白與自由」，但拿出本子坐下來書寫往往有啟動門檻；而市面上的數位工具又過於複雜，容易在設定版面上耗盡心力。這個網頁版子彈筆記旨在成為「像備忘錄一樣點開就能寫」的無干擾空間，取代無意識滑社群軟體的習慣。</p>
          <p><strong>2. 原作《子彈思考整理術》核心心法</strong><br>
          由 Ryder Carroll 提出，核心不在於華麗排版，而在於透過<strong>「快速記錄（Rapid Logging）」</strong>與定期<strong>「心理盤點與移轉（Migration）」</strong>，過濾掉不重要且非做不可的雜訊，把有限的時間與精力留給真正有意義的行動。</p>
          <p><strong>3. 一頁一頁的紙張儀式感</strong><br>
          每次翻開新頁面就像打開一張乾淨的紙張，支援手寫塗鴉、鍵盤快捷符號、日期跨頁自動連動，並能隨時自訂封面匯出成專屬 PDF 保存。</p>
        </div>
      `;
    }

    function renderIntroKeyView() {
      const keys = [
        { sym: "•", name: "任務（Task）", desc: "需要採取行動的待辦事項。點一下文字標記完成(X)，再點一下劃掉刪除，第三次恢復原本符號。" },
        { sym: "○", name: "事件（Event）", desc: "客觀發生的行程、約會或里程碑，盡量保持簡短客觀。" },
        { sym: "—", name: "註記（Note）", desc: "靈感、想法、事實記錄或備忘，不需立刻行動的資訊。" },
        { sym: "★", name: "優先事項（Priority）", desc: "標記最重要、散發光芒的核心目標或今日非完成不可的關鍵任務。" },
        { sym: "X", name: "已完成（Completed）", desc: "已執行完畢的任務，帶來明確的完成閉環感。" },
        { sym: "＞", name: "已移轉（Migrated）", desc: "點擊行首符號即可將項目移轉至未來誌、月誌、其他日期日誌或目標群組。" }
      ];
      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">快速記錄範本（Bullet Key）</h1>
            <div class="sheet-subtitle">用最精簡的符號區分想法類型，降低書寫阻力</div>
          </div>
        </div>
        <div class="log-list" style="flex:1;">
          ${keys.map(k => `
            <div class="module-box" style="margin-bottom:6px;">
              <div style="font-weight:700;font-size:15px;color:var(--accent);margin-bottom:3px;">${k.sym}　${k.name}</div>
              <div style="font-size:13px;color:var(--text);">${k.desc}</div>
            </div>
          `).join("")}
        </div>
      `;
    }

    function renderIntroPreviewView() {
      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">模板功能頁面設計預覽</h1>
            <div class="sheet-subtitle">像積木一樣按需求拼接的模組系統</div>
          </div>
          <button type="button" class="btn btn-sm btn-primary" onclick="openNewPageModal()">立即試用新頁</button>
        </div>
        <div class="log-list" style="flex:1;">
          <div class="module-box">
            <strong>1. 索引（Index）</strong>
            <div style="font-size:13px;color:var(--muted);">自動收錄未來誌、月誌與所有自訂頁面標題，輸出 PDF 時自動計算並標註頁碼。</div>
          </div>
          <div class="module-box">
            <strong>2. 未來誌（Future Log）</strong>
            <div style="font-size:13px;color:var(--muted);">六個月格狀一覽，月份與日期雙向連動，填寫日期後自動同步到該月月誌與當日日誌。</div>
          </div>
          <div class="module-box">
            <strong>3. 月誌（Monthly Log）</strong>
            <div style="font-size:13px;color:var(--muted);">承接未來誌中屬於該月的項目，管理當月日期與任務清單。</div>
          </div>
          <div class="module-box">
            <strong>4. 日誌（Daily Log）</strong>
            <div style="font-size:13px;color:var(--muted);">點開即寫的主畫面，自動彙整當日未來誌／月誌事件，搭配習慣打卡與手寫塗鴉層。</div>
          </div>
          <div class="module-box">
            <strong>5. 心理盤點清單（Mental Inventory）</strong>
            <div style="font-size:13px;color:var(--muted);">「正在做／應該做／想要做」三欄盤點，過濾雜訊並支援單筆長按或勾選批次移轉。</div>
          </div>
        </div>
      `;
    }

    /* 新增頁面彈窗 */
    function openNewPageModal() {
      const sel = document.getElementById("newPageTemplate");
      sel.innerHTML = state.customTemplates.map(t => `
        <option value="${t.id}" ${t.id === state.settings.defaultNewPageTemplate ? "selected" : ""}>${escapeHtml(t.name)}</option>
      `).join("");
      onNewPageTemplateChange();
      openModal("newPageModal");
    }

    function onNewPageTemplateChange() {
      const tplId = document.getElementById("newPageTemplate").value;
      const box = document.getElementById("newPageExtraFields");
      if (tplId === "tpl_daily") {
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">選擇日誌日期</label>
          <input type="date" id="newPageDateVal" value="${getTodayStr()}" />
        `;
      } else if (tplId === "tpl_monthly") {
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">選擇月誌月份</label>
          <input type="month" id="newPageMonthVal" value="${getMonthStr(getTodayStr())}" />
        `;
      } else if (tplId === "tpl_future") {
        box.innerHTML = `<div style="font-size:12px;color:var(--muted);">將開啟未來誌頁面並自動列入索引。</div>`;
      } else {
        const tpl = state.customTemplates.find(t => t.id === tplId);
        const defaultTitle = tplId === "tpl_blank" ? `隨手筆記 ${new Date().toLocaleDateString("zh-TW")}` : (tpl ? tpl.name.split("（")[0] : "新頁面");
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">頁面標題（將自動加入索引與側邊欄目錄）</label>
          <input type="text" id="newPageTitleVal" value="${escapeAttr(defaultTitle)}" placeholder="輸入自訂頁面標題..." />
        `;
      }
    }

    function confirmCreatePage() {
      const nb = getActiveNotebook();
      const tplId = document.getElementById("newPageTemplate").value;

      if (tplId === "tpl_daily") {
        const d = document.getElementById("newPageDateVal").value || getTodayStr();
        nb.selectedDate = d;
        nb.selectedMonth = getMonthStr(d);
        state.activeView = { type: "daily", id: d };
      } else if (tplId === "tpl_monthly") {
        const m = document.getElementById("newPageMonthVal").value || getMonthStr(getTodayStr());
        nb.selectedMonth = m;
        state.activeView = { type: "monthly", id: m };
      } else if (tplId === "tpl_future") {
        state.activeView = { type: "future", id: "" };
      } else {
        const tpl = state.customTemplates.find(t => t.id === tplId) || { modules: ["freeNote"] };
        const title = (document.getElementById("newPageTitleVal").value || "").trim() || "未命名頁面";
        const newId = "cp_" + Date.now();
        if (!nb.customPages) nb.customPages = [];
        nb.customPages.push({
          id: newId,
          title,
          templateId: tplId,
          modules: [...(tpl.modules || ["freeNote"])],
          items: [],
          freeText: "",
          mdMode: "edit"
        });
        state.activeView = { type: "customPage", id: newId };
      }

      saveState();
      closeModal("newPageModal");
      render();
    }

    function saveCustomTemplate() {
      const name = (document.getElementById("customTplName").value || "").trim();
      if (!name) return;
      const modules = [];
      if (document.getElementById("modDatePicker").checked) modules.push("datePicker");
      if (document.getElementById("modCalendar").checked) modules.push("calendar");
      if (document.getElementById("modImage").checked) modules.push("image");
      if (document.getElementById("modRapid").checked) modules.push("rapid");
      if (document.getElementById("modHabits").checked) modules.push("habits");
      if (document.getElementById("modGoals").checked) modules.push("goals");
      if (document.getElementById("modFreeNote").checked) modules.push("freeNote");
      if (!modules.length) modules.push("freeNote");

      state.customTemplates.push({
        id: "tpl_custom_" + Date.now(),
        name,
        builtin: false,
        modules
      });
      document.getElementById("customTplName").value = "";
      saveState();
      closeModal("customTplModal");
      alert(`已新增模板「${name}」，可在右上角「＋ 新頁」或「設定」中選用。`);
    }

    /* 移轉邏輯 */
    function openSingleMentalMigrate(col, id) {
      const item = (state.mentalInventory[col] || []).find(x => x.id === id);
      if (!item) return;
      migratePayload = { mode: "mentalSingle", items: [{ col, id, text: item.text }] };
      document.getElementById("migrateItemLabel").textContent = `移轉項目：「${item.text}」`;
      onMigrateTypeChange();
      openModal("migrateModal");
    }

    function openBatchMigrateModal() {
      const items = [];
      ["doing", "should", "want"].forEach(col => {
        (state.mentalInventory[col] || []).forEach(it => {
          if (it.checked) items.push({ col, id: it.id, text: it.text });
        });
      });
      if (!items.length) return;
      migratePayload = { mode: "mentalBatch", items };
      document.getElementById("migrateItemLabel").textContent = `批次移轉已勾選的 ${items.length} 個項目`;
      onMigrateTypeChange();
      openModal("migrateModal");
    }

    function openMigrateForEntry(sourceType, key, idx) {
      const nb = getActiveNotebook();
      let item = null;
      if (sourceType === "daily") item = nb.dailyLogs[key][idx];
      else if (sourceType === "monthly") item = nb.monthlyItems[key][idx];
      else if (sourceType === "future") item = nb.futureItems[idx];
      else if (sourceType === "customPage") {
        const cp = (nb.customPages || []).find(p => p.id === key);
        if (cp) item = cp.items[idx];
      }
      if (!item) return;
      migratePayload = { mode: "entry", sourceType, key, idx, text: item.text };
      document.getElementById("migrateItemLabel").textContent = `移轉項目：「${item.text}」`;
      onMigrateTypeChange();
      openModal("migrateModal");
    }

    function onMigrateTypeChange() {
      const nb = getActiveNotebook();
      const type = document.getElementById("migrateTargetType").value;
      const box = document.getElementById("migrateExtraInputs");
      const mDef = nb.selectedMonth || getMonthStr(getTodayStr());
      const dDef = nb.selectedDate || getTodayStr();
      const pages = nb.customPages || [];

      if (type === "future") {
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">目標月份</label>
          <input type="month" id="migFutureMonth" value="${mDef}" style="margin-bottom:6px;" />
          <label style="display:block;font-size:12px;margin-bottom:4px;">指定日期（選填，填寫後自動連動月誌與日誌）</label>
          <input type="date" id="migFutureDate" />
        `;
      } else if (type === "monthly") {
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">目標月份</label>
          <input type="month" id="migMonthVal" value="${mDef}" style="margin-bottom:6px;" />
          <label style="display:block;font-size:12px;margin-bottom:4px;">指定日期（選填，填寫後自動連動日誌）</label>
          <input type="date" id="migMonthDate" />
        `;
      } else if (type === "daily") {
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">目標日誌日期</label>
          <input type="date" id="migDailyDate" value="${dDef}" />
        `;
      } else {
        box.innerHTML = `
          <label style="display:block;font-size:12px;margin-bottom:4px;">選擇目標頁面／群組</label>
          <select id="migPageSelect" style="margin-bottom:6px;">
            ${pages.map(p => `<option value="${p.id}">${escapeHtml(p.title)}</option>`).join("")}
            <option value="__new__">＋ 新建自訂頁面／群組</option>
          </select>
          <input type="text" id="migNewPageTitle" placeholder="若新建頁面，請輸入標題（例如：衝刺目標）" />
        `;
      }
    }

    function confirmMigrate() {
      if (!migratePayload) return;
      const nb = getActiveNotebook();
      const type = document.getElementById("migrateTargetType").value;
      const texts = migratePayload.mode === "entry"
        ? [migratePayload.text]
        : migratePayload.items.map(i => i.text);

      let destLabel = "";
      if (type === "future") {
        const d = document.getElementById("migFutureDate").value || "";
        const m = d ? getMonthStr(d) : (document.getElementById("migFutureMonth").value || getMonthStr(getTodayStr()));
        texts.forEach(t => nb.futureItems.push({ id: "f_" + Date.now() + Math.random(), month: m, date: d, sym: "•", origSym: "•", text: t, state: "normal" }));
        destLabel = `未來誌 (${m}${d ? " / " + d : ""})`;
      } else if (type === "monthly") {
        const m = document.getElementById("migMonthVal").value || getMonthStr(getTodayStr());
        const d = document.getElementById("migMonthDate").value || "";
        const dayNum = d ? String(Number(d.slice(8, 10))) : "";
        if (!nb.monthlyItems[m]) nb.monthlyItems[m] = [];
        texts.forEach(t => nb.monthlyItems[m].push({ id: "m_" + Date.now() + Math.random(), day: dayNum, sym: "•", origSym: "•", text: t, state: "normal" }));
        destLabel = `月誌 (${m}${dayNum ? " / " + dayNum + "日" : ""})`;
      } else if (type === "daily") {
        const d = document.getElementById("migDailyDate").value || getTodayStr();
        if (!nb.dailyLogs[d]) nb.dailyLogs[d] = [];
        texts.forEach(t => nb.dailyLogs[d].push({ id: "d_" + Date.now() + Math.random(), sym: "•", origSym: "•", text: t, state: "normal" }));
        destLabel = `日誌 (${d})`;
      } else {
        const sel = document.getElementById("migPageSelect").value;
        const newTitle = (document.getElementById("migNewPageTitle").value || "").trim();
        let targetPage = (nb.customPages || []).find(p => p.id === sel);
        if (!targetPage || sel === "__new__" || newTitle) {
          const title = newTitle || "新群組";
          targetPage = { id: "cp_" + Date.now(), title, templateId: "tpl_group", modules: ["rapid", "freeNote"], items: [], freeText: "", mdMode: "edit" };
          if (!nb.customPages) nb.customPages = [];
          nb.customPages.push(targetPage);
        }
        if (!targetPage.items) targetPage.items = [];
        texts.forEach(t => targetPage.items.push({ id: "g_" + Date.now() + Math.random(), sym: "•", origSym: "•", text: t, state: "normal" }));
        destLabel = targetPage.title;
      }

      if (migratePayload.mode === "entry") {
        const { sourceType, key, idx } = migratePayload;
        if (sourceType === "daily") nb.dailyLogs[key][idx].sym = "＞";
        else if (sourceType === "monthly") nb.monthlyItems[key][idx].sym = "＞";
        else if (sourceType === "future") nb.futureItems[idx].sym = "＞";
        else if (sourceType === "customPage") {
          const cp = (nb.customPages || []).find(p => p.id === key);
          if (cp) cp.items[idx].sym = "＞";
        }
      } else {
        migratePayload.items.forEach(ref => {
          const orig = (state.mentalInventory[ref.col] || []).find(x => x.id === ref.id);
          if (orig) {
            orig.migratedTo = destLabel;
            orig.checked = false;
          }
        });
      }

      saveState();
      closeModal("migrateModal");
      render();
    }

    /* 手寫／塗鴉畫布功能（黑筆、橡皮擦、Undo、Redo） */
    function getCurrentDrawKey() {
      const nb = getActiveNotebook();
      const v = state.activeView;
      if (v.type === "daily") return `daily_${nb.selectedDate}`;
      if (v.type === "monthly") return `monthly_${nb.selectedMonth}`;
      return `${v.type}_${v.id || "main"}`;
    }

    function toggleDrawMode() {
      state.drawMode = !state.drawMode;
      saveState();
      render();
    }

    function renderDrawToolbar() {
      const host = document.getElementById("drawToolbarHost");
      if (!state.drawMode) {
        host.innerHTML = "";
        return;
      }
      const dKey = getCurrentDrawKey();
      const canUndo = (drawUndoStack[dKey] || []).length > 0;
      const canRedo = (drawRedoStack[dKey] || []).length > 0;

      host.innerHTML = `
        <div class="draw-toolbar no-print">
          <div class="row" style="gap:4px;">
            <button type="button" class="btn btn-sm ${state.drawTool !== "eraser" ? "btn-primary" : ""}"
              onclick="state.drawTool='pen'; renderDrawToolbar();" title="Pen">✒</button>
            <button type="button" class="btn btn-sm ${state.drawTool === "eraser" ? "btn-primary" : ""}"
              onclick="state.drawTool='eraser'; renderDrawToolbar();" title="Eraser">⌫</button>
            <button type="button" class="btn btn-sm" ${canUndo ? "" : "disabled"} onclick="undoDrawing()" title="Undo">↶</button>
            <button type="button" class="btn btn-sm" ${canRedo ? "" : "disabled"} onclick="redoDrawing()" title="Redo">↷</button>
            <button type="button" class="btn btn-sm" onclick="clearCurrentDrawing()" title="Clear">🗑</button>
          </div>
          <button type="button" class="btn btn-sm btn-primary" onclick="toggleDrawMode()">Done</button>
        </div>
      `;
    }

    function pushDrawSnapshot(dKey, currentDataUrl) {
      if (!drawUndoStack[dKey]) drawUndoStack[dKey] = [];
      drawUndoStack[dKey].push(currentDataUrl || "");
      if (drawUndoStack[dKey].length > 25) drawUndoStack[dKey].shift();
      drawRedoStack[dKey] = [];
    }

    function undoDrawing() {
      const nb = getActiveNotebook();
      const dKey = getCurrentDrawKey();
      const uStack = drawUndoStack[dKey] || [];
      if (!uStack.length) return;
      if (!drawRedoStack[dKey]) drawRedoStack[dKey] = [];
      drawRedoStack[dKey].push((nb.drawings || {})[dKey] || "");
      const prev = uStack.pop();
      if (!nb.drawings) nb.drawings = {};
      if (prev) nb.drawings[dKey] = prev;
      else delete nb.drawings[dKey];
      saveState();
      render();
    }

    function redoDrawing() {
      const nb = getActiveNotebook();
      const dKey = getCurrentDrawKey();
      const rStack = drawRedoStack[dKey] || [];
      if (!rStack.length) return;
      if (!drawUndoStack[dKey]) drawUndoStack[dKey] = [];
      drawUndoStack[dKey].push((nb.drawings || {})[dKey] || "");
      const next = rStack.pop();
      if (!nb.drawings) nb.drawings = {};
      if (next) nb.drawings[dKey] = next;
      else delete nb.drawings[dKey];
      saveState();
      render();
    }

    function initDrawCanvas() {
      const sheet = document.getElementById("paperSheet");
      const canvas = document.getElementById("drawCanvas");
      const nb = getActiveNotebook();
      const dKey = getCurrentDrawKey();

      const rect = sheet.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));

      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const savedData = (nb.drawings || {})[dKey];
      if (savedData) {
        const img = new Image();
        img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
        img.src = savedData;
      }

      let drawing = false;
      const getPos = e => {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      };

      canvas.onpointerdown = e => {
        if (!state.drawMode) return;
        drawing = true;
        pushDrawSnapshot(dKey, (nb.drawings || {})[dKey] || "");
        canvas.setPointerCapture(e.pointerId);
        const p = getPos(e);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
      };

      canvas.onpointermove = e => {
        if (!drawing || !state.drawMode) return;
        const p = getPos(e);
        if (state.drawTool === "eraser") {
          ctx.globalCompositeOperation = "destination-out";
          ctx.lineWidth = 18;
        } else {
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = "#1c1a17";
          ctx.lineWidth = 2.2;
        }
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      };

      const endStroke = () => {
        if (!drawing) return;
        drawing = false;
        ctx.globalCompositeOperation = "source-over";
        if (!nb.drawings) nb.drawings = {};
        nb.drawings[dKey] = canvas.toDataURL("image/png");
        saveState();
        renderDrawToolbar();
      };

      canvas.onpointerup = endStroke;
      canvas.onpointercancel = endStroke;
    }

    function clearCurrentDrawing() {
      const nb = getActiveNotebook();
      const dKey = getCurrentDrawKey();
      pushDrawSnapshot(dKey, (nb.drawings || {})[dKey] || "");
      if (nb.drawings) delete nb.drawings[dKey];
      saveState();
      render();
    }

    /* 封面設計與 PDF 輸出 */
    function renderPdfView(nb) {
      const c = state.cover;
      const p = state.pdfOptions;
      const imgStyle = c.imageFit === "contain"
        ? `object-fit:contain;max-height:${Math.max(120, Math.round(420 * (c.imageHeightPct / 100)))}px;object-position:${c.imagePosition};`
        : `object-fit:cover;height:${Math.max(120, Math.round(420 * (c.imageHeightPct / 100)))}px;object-position:${c.imagePosition};`;

      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">封面設計與 PDF 輸出</h1>
            <div class="sheet-subtitle">支援匯入自製封面、自由增減文字方塊，並自動帶入索引頁碼</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" onclick="triggerPdfExport()">輸出 PDF</button>
        </div>

        <div class="module-box">
          <div class="module-title"><span>選擇輸出章節（頁碼將自動帶入索引頁）</span></div>
          <label class="check-row"><input type="checkbox" ${p.includeCover ? "checked" : ""} onchange="state.pdfOptions.includeCover=this.checked; saveState();" /><span>包含自訂封面</span></label>
          <label class="check-row"><input type="checkbox" ${p.includeIndex ? "checked" : ""} onchange="state.pdfOptions.includeIndex=this.checked; saveState();" /><span>包含索引 Index（自動帶入各主題頁碼）</span></label>
          <label class="check-row"><input type="checkbox" ${p.includeFuture ? "checked" : ""} onchange="state.pdfOptions.includeFuture=this.checked; saveState();" /><span>包含未來誌 Future Log</span></label>
          <label class="check-row"><input type="checkbox" ${p.includeMonthly ? "checked" : ""} onchange="state.pdfOptions.includeMonthly=this.checked; saveState();" /><span>包含月誌 Monthly Log</span></label>
          <label class="check-row"><input type="checkbox" ${p.includeCustomPages ? "checked" : ""} onchange="state.pdfOptions.includeCustomPages=this.checked; saveState();" /><span>包含所有自訂頁面／目標群組</span></label>
          <label class="check-row"><input type="checkbox" ${p.includeDaily ? "checked" : ""} onchange="state.pdfOptions.includeDaily=this.checked; saveState();" /><span>包含日誌記錄 Daily Log</span></label>
          <label class="check-row"><input type="checkbox" ${p.includeMental ? "checked" : ""} onchange="state.pdfOptions.includeMental=this.checked; saveState();" /><span>包含心理盤點清單</span></label>
        </div>

        <div class="module-box">
          <div class="module-title"><span>封面圖片設定</span></div>
          <div class="row" style="margin-bottom:6px;">
            <input type="file" accept="image/*" onchange="handleCoverImage(event)" style="flex:1;font-size:12px;" />
            ${c.imageData ? `<button type="button" class="btn btn-sm" onclick="state.cover.imageData=''; saveState(); render();">移除圖片</button>` : ""}
          </div>
          <div class="row" style="margin-bottom:6px;">
            <select style="width:auto;" onchange="state.cover.imageFit=this.value; saveState(); render();">
              <option value="cover" ${c.imageFit === "cover" ? "selected" : ""}>滿版裁切 (Cover)</option>
              <option value="contain" ${c.imageFit === "contain" ? "selected" : ""}>完整顯示 (Contain)</option>
            </select>
            <select style="width:auto;" onchange="state.cover.imagePosition=this.value; saveState(); render();">
              <option value="center" ${c.imagePosition === "center" ? "selected" : ""}>置中</option>
              <option value="top" ${c.imagePosition === "top" ? "selected" : ""}>靠上</option>
              <option value="bottom" ${c.imagePosition === "bottom" ? "selected" : ""}>靠下</option>
            </select>
          </div>
          <div class="row">
            <label style="font-size:12px;">圖片佔比：${c.imageHeightPct}%</label>
            <input type="range" min="25" max="100" value="${c.imageHeightPct}" style="flex:1;"
              oninput="state.cover.imageHeightPct=Number(this.value); saveState(); render();" />
          </div>
        </div>

        <div class="module-box">
          <div class="module-title">
            <span>封面文字方塊（可自由刪減）</span>
            <button type="button" class="btn btn-sm" onclick="addCoverBlock()">＋ 新增方塊</button>
          </div>
          <div class="log-list">
            ${c.blocks.map((b, i) => `
              <div class="log-item" style="flex-direction:column;gap:5px;">
                <div class="row" style="justify-content:space-between;">
                  <input type="text" value="${escapeAttr(b.label)}" style="width:100px;padding:3px 7px;font-size:12px;"
                    onchange="state.cover.blocks[${i}].label=this.value; saveState();" />
                  <div class="row">
                    <button type="button" class="btn btn-sm" onclick="state.cover.blocks[${i}].bold=!state.cover.blocks[${i}].bold; saveState(); render();">粗體</button>
                    <button type="button" class="btn btn-sm" onclick="state.cover.blocks.splice(${i},1); saveState(); render();">刪方塊</button>
                  </div>
                </div>
                <input type="text" value="${escapeAttr(b.text)}" placeholder="輸入封面文字（純圖封面可全刪）"
                  oninput="state.cover.blocks[${i}].text=this.value; saveState();" />
              </div>
            `).join("")}
          </div>
        </div>

        <div class="cover-preview">
          <div style="font-size:11px;color:var(--muted);padding:5px 10px;border-bottom:1px solid var(--border);">封面預覽</div>
          ${c.imageData ? `<div class="cover-img-wrap"><img src="${c.imageData}" alt="封面圖片" style="${imgStyle}" /></div>` : ""}
          ${c.blocks.length ? `
            <div class="cover-blocks">
              ${c.blocks.map(b => `<div style="font-size:${b.size || 15}px;font-weight:${b.bold ? "700" : "400"};">${escapeHtml(b.text)}</div>`).join("")}
            </div>
          ` : ""}
        </div>
      `;
    }

    function handleCoverImage(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        state.cover.imageData = e.target.result;
        saveState();
        render();
      };
      reader.readAsDataURL(file);
    }

    function addCoverBlock() {
      state.cover.blocks.push({ id: "b_" + Date.now(), label: "自訂方塊", text: "新文字方塊", size: 14, bold: false });
      saveState();
      render();
    }

    function triggerPdfExport() {
      const nb = getActiveNotebook();
      const p = state.pdfOptions;
      const c = state.cover;
      const patClass = `pattern-${state.settings.pattern || "dot"}`;
      const root = document.getElementById("printExportRoot");
      const sections = [];
      const indexMeta = [];

      if (p.includeCover) {
        const imgStyle = c.imageFit === "contain"
          ? `object-fit:contain;max-height:${Math.max(140, Math.round(480 * (c.imageHeightPct / 100)))}px;object-position:${c.imagePosition};`
          : `object-fit:cover;height:${Math.max(140, Math.round(480 * (c.imageHeightPct / 100)))}px;object-position:${c.imagePosition};`;

        sections.push({
          key: "cover",
          html: `
            <div class="print-section print-cover-section" data-sec="cover">
              ${c.imageData ? `<div class="cover-img-wrap"><img src="${c.imageData}" alt="封面" style="${imgStyle}" /></div>` : ""}
              ${c.blocks.length ? `
                <div class="cover-blocks" style="padding:20px;">
                  ${c.blocks.map(b => `<div style="font-size:${(b.size || 15) + 2}px;font-weight:${b.bold ? "700" : "400"};">${escapeHtml(b.text)}</div>`).join("")}
                </div>
              ` : ""}
            </div>
          `
        });
      }

      const indexPos = p.includeIndex ? sections.length : -1;
      if (p.includeIndex) {
        sections.push({ key: "index", html: `<div id="printIndexMount"></div>` });
      }

      if (p.includeFuture) {
        indexMeta.push({ key: "future", title: "未來誌 Future Log" });
        sections.push({
          key: "future",
          html: `
            <div class="print-section ${patClass}" data-sec="future">
              <div class="print-section-header"><span>未來誌 Future Log</span><span>${escapeHtml(nb.name)}</span></div>
              <div class="print-sub-block">
                ${(nb.futureItems || []).length ? nb.futureItems.map(f => `
                  <div class="print-item">
                    <span class="sym-badge">${escapeHtml(f.sym)}</span>
                    <span class="${renderEntryTextClass(f)}"><strong>[${escapeHtml(f.month)}]</strong> ${f.date ? `(${escapeHtml(f.date)}) ` : ""}${escapeHtml(f.text)}</span>
                  </div>
                `).join("") : `<div style="color:var(--muted);font-size:13px;">尚無未來誌項目</div>`}
              </div>
              <div class="print-footer" data-page-for="future"></div>
            </div>
          `
        });
      }

      if (p.includeMonthly) {
        indexMeta.push({ key: "monthly", title: "月誌 Monthly Log" });
        const months = Object.keys(nb.monthlyItems || {}).sort();
        sections.push({
          key: "monthly",
          html: `
            <div class="print-section ${patClass}" data-sec="monthly">
              <div class="print-section-header"><span>月誌 Monthly Log</span><span>${escapeHtml(nb.name)}</span></div>
              ${months.length ? months.map(m => `
                <div class="print-sub-block">
                  <div style="font-weight:700;color:var(--accent);margin-bottom:5px;">${escapeHtml(m)}</div>
                  ${(nb.monthlyItems[m] || []).map(it => `
                    <div class="print-item">
                      <span class="sym-badge">${it.day ? it.day + "日" : escapeHtml(it.sym)}</span>
                      <span class="${renderEntryTextClass(it)}">${escapeHtml(it.text)}</span>
                    </div>
                  `).join("")}
                </div>
              `).join("") : `<div style="color:var(--muted);font-size:13px;">尚無月誌項目</div>`}
              <div class="print-footer" data-page-for="monthly"></div>
            </div>
          `
        });
      }

      if (p.includeCustomPages) {
        (nb.customPages || []).forEach(cp => {
          const secKey = `cp_${cp.id}`;
          indexMeta.push({ key: secKey, title: cp.title });
          sections.push({
            key: secKey,
            html: `
              <div class="print-section ${patClass}" data-sec="${secKey}">
                <div class="print-section-header"><span>${escapeHtml(cp.title)}</span><span>${escapeHtml(nb.name)}</span></div>
                ${cp.goalStatement ? `<div class="print-sub-block"><strong>目標宣言：</strong>${escapeHtml(cp.goalStatement)}</div>` : ""}
                ${(cp.items || []).length ? `
                  <div class="print-sub-block">
                    ${cp.items.map(it => `
                      <div class="print-item">
                        <span class="sym-badge">${escapeHtml(it.sym)}</span>
                        <span class="${renderEntryTextClass(it)}">${escapeHtml(it.text)}</span>
                      </div>
                    `).join("")}
                  </div>
                ` : ""}
                ${cp.freeText ? `<div class="print-sub-block">${renderMarkdownHtml(cp.freeText)}</div>` : ""}
                <div class="print-footer" data-page-for="${secKey}"></div>
              </div>
            `
          });
        });
      }

      if (p.includeMental) {
        indexMeta.push({ key: "mental", title: "心理盤點清單 Mental Inventory" });
        const cols = [{ k: "doing", t: "正在做" }, { k: "should", t: "應該做" }, { k: "want", t: "想要做" }];
        sections.push({
          key: "mental",
          html: `
            <div class="print-section ${patClass}" data-sec="mental">
              <div class="print-section-header"><span>心理盤點清單 Mental Inventory</span></div>
              ${cols.map(cItem => `
                <div class="print-sub-block">
                  <div style="font-weight:700;color:var(--accent);margin-bottom:4px;">${cItem.t}</div>
                  ${(state.mentalInventory[cItem.k] || []).map(it => `
                    <div class="print-item">
                      <span class="sym-badge">${it.migratedTo ? "＞" : "•"}</span>
                      <span class="${it.struck ? "text-strike" : ""}">${escapeHtml(it.text)} ${it.migratedTo ? `(→ ${escapeHtml(it.migratedTo)})` : ""}</span>
                    </div>
                  `).join("")}
                </div>
              `).join("")}
              <div class="print-footer" data-page-for="mental"></div>
            </div>
          `
        });
      }

      if (p.includeDaily) {
        const dKeys = Object.keys(nb.dailyLogs || {}).sort().filter(d => (nb.dailyLogs[d] || []).length > 0);
        if (dKeys.length) {
          indexMeta.push({ key: "daily", title: "日誌記錄 Daily Log" });
          sections.push({
            key: "daily",
            html: `
              <div class="print-section ${patClass}" data-sec="daily">
                <div class="print-section-header"><span>日誌記錄 Daily Log</span><span>共 ${dKeys.length} 天</span></div>
                ${dKeys.map(d => `
                  <div class="print-sub-block">
                    <div style="font-weight:700;color:var(--accent);margin-bottom:4px;">${escapeHtml(d)}</div>
                    ${(nb.dailyLogs[d] || []).map(it => `
                      <div class="print-item">
                        <span class="sym-badge">${escapeHtml(it.sym)}</span>
                        <span class="${renderEntryTextClass(it)}">${escapeHtml(it.text)}</span>
                      </div>
                    `).join("")}
                  </div>
                `).join("")}
                <div class="print-footer" data-page-for="daily"></div>
              </div>
            `
          });
        }
      }

      root.style.display = "block";
      root.style.position = "absolute";
      root.style.left = "-9999px";
      root.style.width = "700px";
      root.innerHTML = sections.map(s => s.html).join("");

      // 依每個章節高度（約 940px 為一頁基準）估算起始頁碼，避免長頁造成索引頁碼落差
      const PAGE_PX = 940;
      let runningPage = 1;
      const pageByKey = {};

      sections.forEach(s => {
        if (s.key === "index") {
          pageByKey.index = runningPage;
          runningPage += 1;
          return;
        }
        const el = root.querySelector(`[data-sec="${s.key}"]`);
        pageByKey[s.key] = runningPage;
        const h = el ? el.getBoundingClientRect().height : PAGE_PX;
        const spanPages = Math.max(1, Math.ceil(h / PAGE_PX));
        runningPage += spanPages;
      });

      if (indexPos >= 0) {
        const idxPageNum = pageByKey.index || 1;
        const idxHtml = `
          <div class="print-section ${patClass}" data-sec="index">
            <div class="print-section-header"><span>索引 Index</span><span>${escapeHtml(nb.name)}</span></div>
            <div class="print-sub-block">
              ${indexMeta.map(m => `
                <div class="print-item" style="justify-content:space-between;">
                  <span>• ${escapeHtml(m.title)}</span>
                  <strong>P.${pageByKey[m.key] || "-"}</strong>
                </div>
              `).join("")}
            </div>
            <div class="print-footer">第 ${idxPageNum} 頁</div>
          </div>
        `;
        sections[indexPos].html = idxHtml;
        root.innerHTML = sections.map(s => s.html).join("");
      }

      Object.keys(pageByKey).forEach(k => {
        const footer = root.querySelector(`[data-page-for="${k}"]`);
        if (footer) footer.textContent = `起自第 ${pageByKey[k]} 頁`;
      });

      // 還原為純 @media print 控制的隱藏狀態
      root.style.position = "";
      root.style.left = "";
      root.style.width = "";
      root.style.display = "";

      setTimeout(() => window.print(), 100);
    }

    /* 設定頁面 */
    function renderSettingsView() {
      const s = state.settings;
      return `
        <div class="sheet-header">
          <div>
            <h1 class="sheet-title">設定 Settings</h1>
            <div class="sheet-subtitle">預設模板、單頁大小、紙張底紋、字體與習慣設定</div>
          </div>
        </div>

        <div class="module-box">
          <div class="module-title"><span>頁面與預設模板</span></div>
          <div style="margin-bottom:8px;">
            <label style="display:block;font-size:12px;margin-bottom:4px;">新增頁面時的預設模板</label>
            <select onchange="state.settings.defaultNewPageTemplate=this.value; saveState();">
              ${state.customTemplates.map(t => `
                <option value="${t.id}" ${s.defaultNewPageTemplate === t.id ? "selected" : ""}>${escapeHtml(t.name)}</option>
              `).join("")}
            </select>
          </div>
          <div class="row">
            <label style="font-size:12px;">單頁尺寸比例：</label>
            <select style="width:auto;" onchange="state.settings.pageSize=this.value; saveState(); applyAppearance();">
              <option value="a4" ${s.pageSize === "a4" ? "selected" : ""}>A4 紙張比例（預設）</option>
              <option value="a5" ${s.pageSize === "a5" ? "selected" : ""}>A5 手帳比例</option>
              <option value="mobile" ${s.pageSize === "mobile" ? "selected" : ""}>滿寬行動閱讀比例</option>
            </select>
          </div>
        </div>

        <div class="module-box">
          <div class="module-title"><span>紙張模板樣式與配色</span></div>
          <div class="row" style="margin-bottom:8px;">
            <label style="font-size:12px;">紙張底紋：</label>
            <select style="width:auto;" onchange="state.settings.pattern=this.value; saveState(); applyAppearance();">
              <option value="dot" ${s.pattern === "dot" ? "selected" : ""}>點陣（Dot）</option>
              <option value="ruled" ${s.pattern === "ruled" ? "selected" : ""}>橫條（Ruled）</option>
              <option value="grid" ${s.pattern === "grid" ? "selected" : ""}>方格（Grid）</option>
              <option value="paper" ${s.pattern === "paper" ? "selected" : ""}>紙紋（Paper）</option>
              <option value="blank" ${s.pattern === "blank" ? "selected" : ""}>空白（Blank）</option>
            </select>
            <label style="font-size:12px;">主題配色：</label>
            <select style="width:auto;" onchange="state.settings.theme=this.value; saveState(); applyAppearance();">
              <option value="warm" ${s.theme === "warm" ? "selected" : ""}>暖米紙</option>
              <option value="clean" ${s.theme === "clean" ? "selected" : ""}>純白極簡</option>
              <option value="sage" ${s.theme === "sage" ? "selected" : ""}>鼠尾草綠</option>
              <option value="night" ${s.theme === "night" ? "selected" : ""}>深夜護眼</option>
            </select>
          </div>
          <div class="row">
            <label style="font-size:12px;">底紋間距：${s.patternSize || 20}px</label>
            <input type="range" min="14" max="32" value="${s.patternSize || 20}" style="flex:1;"
              oninput="state.settings.patternSize=Number(this.value); saveState(); applyAppearance(); render();" />
          </div>
        </div>

        <div class="module-box">
          <div class="module-title"><span>字體與導入字體</span></div>
          <div class="row" style="margin-bottom:8px;">
            <select style="width:auto;" onchange="state.settings.fontPreset=this.value; saveState(); applyAppearance();">
              <option value="sans" ${s.fontPreset === "sans" ? "selected" : ""}>思源黑體 / 系統無襯線</option>
              <option value="serif" ${s.fontPreset === "serif" ? "selected" : ""}>思源宋體 / 明體</option>
              <option value="rounded" ${s.fontPreset === "rounded" ? "selected" : ""}>圓體／手寫感</option>
              <option value="custom" ${s.fontPreset === "custom" ? "selected" : ""}>已導入自訂字體</option>
            </select>
          </div>
          <div style="margin-bottom:8px;">
            <label style="display:block;font-size:12px;margin-bottom:4px;">導入本機字體檔（.ttf / .otf / .woff2）</label>
            <input type="file" accept=".ttf,.otf,.woff,.woff2" onchange="handleFontFile(event)" style="font-size:12px;" />
          </div>
          <div>
            <label style="display:block;font-size:12px;margin-bottom:4px;">或貼上 Google Fonts CSS 連結</label>
            <div class="row">
              <input type="text" id="gfUrlInput" value="${escapeAttr(s.googleFontUrl || "")}" placeholder="https://fonts.googleapis.com/css2?family=..." style="flex:1;" />
              <button type="button" class="btn btn-sm" onclick="applyGoogleFont()">套用</button>
            </div>
          </div>
        </div>

        <div class="module-box">
          <div class="module-title"><span>習慣追蹤項目管理</span></div>
          <div class="row">
            <input type="text" id="newHabitInput" placeholder="新增習慣（如：伸展 5 分鐘）" style="flex:1;" />
            <button type="button" class="btn btn-primary btn-sm" onclick="addHabit()">新增</button>
          </div>
          <div class="habit-grid" style="margin-top:8px;">
            ${state.habits.map((h, i) => `
              <span class="habit-chip">${escapeHtml(h)} <b onclick="state.habits.splice(${i},1); saveState(); render();">×</b></span>
            `).join("")}
          </div>
        </div>
      `;
    }

    function handleFontFile(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        state.settings.customFontCss = `@font-face { font-family: "UserCustomFont"; src: url("${e.target.result}"); font-display: swap; }`;
        state.settings.fontPreset = "custom";
        saveState();
        applyAppearance();
        render();
      };
      reader.readAsDataURL(file);
    }

    function applyGoogleFont() {
      state.settings.googleFontUrl = (document.getElementById("gfUrlInput").value || "").trim();
      saveState();
      applyAppearance();
      render();
    }

    function addHabit() {
      const input = document.getElementById("newHabitInput");
      const val = (input.value || "").trim();
      if (!val) return;
      if (!state.habits.includes(val)) state.habits.push(val);
      input.value = "";
      saveState();
      render();
    }

    function saveOwnerName() {
      state.ownerName = (document.getElementById("ownerNameInput").value || "").trim();
      saveState();
      renderSidebar();
      alert("已儲存名稱。");
    }

    function exportJson() {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bullet-journal-backup-${getTodayStr()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }

    function importJson(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const parsed = JSON.parse(e.target.result);
          state = { ...getDefaultState(), ...parsed };
          saveState();
          render();
          alert("已成功還原備份資料。");
        } catch (err) {
          alert("JSON 備份檔格式無效。");
        }
      };
      reader.readAsText(file);
    }

    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function escapeAttr(str) {
      return String(str || "").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    /* 主渲染函式 */
    function render() {
      applyAppearance();
      renderSidebar();

      const nb = getActiveNotebook();
      const v = state.activeView;
      document.getElementById("headerNotebookName").textContent = nb.name;

      const titleMap = {
        daily: `日誌 · ${nb.selectedDate}`,
        index: "索引 Index",
        future: "未來誌 Future Log",
        monthly: `月誌 · ${nb.selectedMonth}`,
        mental: "心理盤點清單",
        introAuthor: "作者的話與初衷",
        introKey: "快速記錄範本",
        introPreview: "模板頁面設計預覽",
        pdf: "封面與 PDF 輸出",
        settings: "設定"
      };

      let pageTitle = titleMap[v.type] || "子彈筆記";
      if (v.type === "customPage") {
        const cp = (nb.customPages || []).find(p => p.id === v.id);
        pageTitle = cp ? cp.title : "自訂頁面";
      }
      document.getElementById("headerPageTitle").textContent = pageTitle;

      const drawBtn = document.getElementById("drawModeBtn");
      drawBtn.classList.toggle("btn-primary", !!state.drawMode);
      drawBtn.textContent = state.drawMode ? "✎ 手寫中" : "✎ 手寫";

      renderDrawToolbar();

      const host = document.getElementById("paperContent");
      if (v.type === "daily") host.innerHTML = renderDailyView(nb);
      else if (v.type === "index") host.innerHTML = renderIndexView(nb);
      else if (v.type === "future") host.innerHTML = renderFutureView(nb);
      else if (v.type === "monthly") host.innerHTML = renderMonthlyView(nb);
      else if (v.type === "mental") host.innerHTML = renderMentalView(v.id);
      else if (v.type === "customPage") host.innerHTML = renderCustomPageView(nb, v.id);
      else if (v.type === "introAuthor") host.innerHTML = renderIntroAuthorView();
      else if (v.type === "introKey") host.innerHTML = renderIntroKeyView();
      else if (v.type === "introPreview") host.innerHTML = renderIntroPreviewView();
      else if (v.type === "pdf") host.innerHTML = renderPdfView(nb);
      else if (v.type === "settings") host.innerHTML = renderSettingsView();

      const writableViews = ["daily", "future", "monthly", "mental", "customPage"];
      const showDock = writableViews.includes(v.type) && !state.drawMode;
      document.getElementById("quickDock").style.display = showDock ? "block" : "none";
      if (showDock) renderSymbolBar();

      setTimeout(initDrawCanvas, 20);
    }

    document.getElementById("quickAddBtn").addEventListener("click", addQuickEntry);
    document.getElementById("quickInput").addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        addQuickEntry();
      }
    });

    window.addEventListener("resize", () => initDrawCanvas());
        function syncQuickDockWithKeyboard() {
      const dock = document.getElementById("quickDock");
      if (!dock || !window.visualViewport) return;
      const vv = window.visualViewport;
      const offsetBottom = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      dock.style.bottom = `${offsetBottom}px`;
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncQuickDockWithKeyboard);
      window.visualViewport.addEventListener("scroll", syncQuickDockWithKeyboard);
    }
    render();