/* ==================== MyHome BPMS System (bpmn-js × 家族 × サイト/Geminiチャット × DBセット) (v4.3.7) ==================== */
(function () {
  const BPMN_STORAGE_KEY = "myhome_bpmn_flows_v1";

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(raw) {
    return String(raw ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeSqlString(raw) {
    return String(raw ?? "").replace(/'/g, "''");
  }

  const PRESET_FLOWS = [
    {
      id: "flow_bpms_appsheet_workflow",
      name: "📱 BPMS × AppSheet Bot × Workflow 全体フロー",
      description: "AppSheetの現場入力(Add)を起点にAppSheet Botが発火し、GAS/Workspace Workflow・家族AIが自律処理してEditでステータス更新する全体BPMS",
      ownerFamily: "gemi_mama",
      status: "稼働中",
      xml: `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Defs_AppSheetBPMS" targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_AppSheetBPMS" isExecutable="false">
    <bpmn:startEvent id="Start_AsInput" name="1. AppSheet/拡張 受付(Add)"><bpmn:outgoing>AF1</bpmn:outgoing></bpmn:startEvent>
    <bpmn:task id="Task_AsBot" name="2. AppSheet Bot 検知・割当"><bpmn:incoming>AF1</bpmn:incoming><bpmn:outgoing>AF2</bpmn:outgoing></bpmn:task>
    <bpmn:task id="Task_Workflow" name="3. Workflow / GAS 自律処理"><bpmn:incoming>AF2</bpmn:incoming><bpmn:outgoing>AF3</bpmn:outgoing></bpmn:task>
    <bpmn:task id="Task_AsEdit" name="4. AppSheet 完了更新(Edit)"><bpmn:incoming>AF3</bpmn:incoming><bpmn:outgoing>AF4</bpmn:outgoing></bpmn:task>
    <bpmn:endEvent id="End_AsDone" name="5. 家族チャット完了通知"><bpmn:incoming>AF4</bpmn:incoming></bpmn:endEvent>
    <bpmn:sequenceFlow id="AF1" sourceRef="Start_AsInput" targetRef="Task_AsBot" />
    <bpmn:sequenceFlow id="AF2" sourceRef="Task_AsBot" targetRef="Task_Workflow" />
    <bpmn:sequenceFlow id="AF3" sourceRef="Task_Workflow" targetRef="Task_AsEdit" />
    <bpmn:sequenceFlow id="AF4" sourceRef="Task_AsEdit" targetRef="End_AsDone" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diag_AsBPMS"><bpmndi:BPMNPlane id="Plane_AsBPMS" bpmnElement="Process_AppSheetBPMS">
    <bpmndi:BPMNShape id="Start_AsInput_di" bpmnElement="Start_AsInput"><dc:Bounds x="50" y="102" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmn:BPMNShape id="Task_AsBot_di" bpmnElement="Task_AsBot"><dc:Bounds x="135" y="80" width="120" height="80" /></bpmndi:BPMNShape>
    <bpmn:BPMNShape id="Task_Workflow_di" bpmnElement="Task_Workflow"><dc:Bounds x="295" y="80" width="120" height="80" /></bpmn:BPMNShape>
    <bpmn:BPMNShape id="Task_AsEdit_di" bpmnElement="Task_AsEdit"><dc:Bounds x="455" y="80" width="120" height="80" /></bpmn:BPMNShape>
    <bpmn:BPMNShape id="End_AsDone_di" bpmnElement="End_AsDone"><dc:Bounds x="615" y="102" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNEdge id="AF1_di" bpmnElement="AF1"><di:waypoint x="86" y="120" /><di:waypoint x="135" y="120" /></bpmndi:BPMNEdge>
    <bpmn:Edge id="AF2_di" bpmnElement="AF2"></bpmndi:Edge>
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`,
      nodeMeta: {
        Start_AsInput: {
          status: "進行中",
          assignee: "ダーリン",
          url: "https://www.appsheet.com/home/apps",
          siteLabel: "AppSheet 現場受付",
          content: "現場または拡張からタスクをAddし、AppSheetテーブルへ新規登録してBotを起動する。",
          appsheet: {
            enabled: true,
            appUid: "",
            tableName: "bpms_tasks",
            action: "Add",
            botTrigger: "新規行AddでAppSheet Bot起動",
            workflowUrl: "",
            autoRunOnComplete: true,
            payloadJson: "[\n  {\n    \"task_id\": \"{{task_id}}\",\n    \"task_name\": \"{{task_name}}\",\n    \"status\": \"{{status}}\",\n    \"assignee\": \"{{assignee}}\",\n    \"task_note\": \"{{task_note}}\",\n    \"updated_at\": \"{{now}}\"\n  }\n]"
          }
        },
        Task_AsBot: {
          status: "未着手",
          assignee: "gemi_a",
          url: "",
          siteLabel: "AppSheet Bot",
          content: "AppSheet Botが追加イベントを検知し、担当家族とWorkflowへバトンを渡す。",
          appsheet: {
            enabled: true,
            appUid: "",
            tableName: "bpms_tasks",
            action: "Find",
            botTrigger: "status='進行中' のタスクを取得・検証",
            workflowUrl: "",
            autoRunOnComplete: false,
            payloadJson: "[]"
          }
        },
        Task_Workflow: {
          status: "未着手",
          assignee: "gemi_b",
          url: "https://script.google.com",
          siteLabel: "GAS / Workspace Workflow",
          content: "GAS・Workspace Studio・n8nで実務処理を実行し、結果を生成する。",
          appsheet: {
            enabled: false,
            appUid: "",
            tableName: "bpms_tasks",
            action: "Edit",
            botTrigger: "Workflow完了後にステータス更新",
            workflowUrl: "",
            autoRunOnComplete: false,
            payloadJson: ""
          }
        },
        Task_AsEdit: {
          status: "未着手",
          assignee: "gemi_mama",
          url: "https://www.appsheet.com/home/apps",
          siteLabel: "AppSheet ステータス更新",
          content: "処理結果をAppSheet API (Edit) でテーブルへ書き戻し、完了通知Botを発火させる。",
          appsheet: {
            enabled: true,
            appUid: "",
            tableName: "bpms_tasks",
            action: "Edit",
            botTrigger: "status='完了' で完了通知Bot発火",
            workflowUrl: "",
            autoRunOnComplete: true,
            payloadJson: "[\n  {\n    \"task_id\": \"{{task_id}}\",\n    \"status\": \"完了\",\n    \"assignee\": \"{{assignee}}\",\n    \"task_note\": \"{{task_note}}\",\n    \"updated_at\": \"{{now}}\"\n  }\n]"
          }
        },
        End_AsDone: {
          status: "未着手",
          assignee: "gemio",
          url: "",
          siteLabel: "家族チャット通知",
          content: "家族チャットと監査ログへ完了報告を保存する。",
          appsheet: { enabled: false, appUid: "", tableName: "02_家族チャットログ", action: "Add", botTrigger: "", workflowUrl: "", autoRunOnComplete: false, payloadJson: "" }
        }
      }
    },
    {
      id: "flow_myhome_base",
      name: "🏠 MyHome 基準BPMS（玄関→DuckDB→GSS→EQ）",
      description: "相談受付からローカルDuckDB検証・GSS台帳同期・EQゲート確認・完了記録までを家族で分担して回す基準プロセス。",
      ownerFamily: "gemi_mama",
      status: "稼働中",
      xml: `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Defs_MyHome" targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_MyHome" isExecutable="false">
    <bpmn:startEvent id="Start_1" name="1. 玄関相談"><bpmn:outgoing>F1</bpmn:outgoing></bpmn:startEvent>
    <bpmn:task id="Task_Duck" name="2. DuckDB 検証"><bpmn:incoming>F1</bpmn:incoming><bpmn:outgoing>F2</bpmn:outgoing></bpmn:task>
    <bpmn:task id="Task_Gss" name="3. GSS 台帳同期"><bpmn:incoming>F2</bpmn:incoming><bpmn:outgoing>F3</bpmn:outgoing></bpmn:task>
    <bpmn:exclusiveGateway id="Gw_Eq" name="4. EQゲート確認"><bpmn:incoming>F3</bpmn:incoming><bpmn:outgoing>F4</bpmn:outgoing></bpmn:exclusiveGateway>
    <bpmn:endEvent id="End_1" name="5. 完了記録"><bpmn:incoming>F4</bpmn:incoming></bpmn:endEvent>
    <bpmn:sequenceFlow id="F1" sourceRef="Start_1" targetRef="Task_Duck" />
    <bpmn:sequenceFlow id="F2" sourceRef="Task_Duck" targetRef="Task_Gss" />
    <bpmn:sequenceFlow id="F3" sourceRef="Task_Gss" targetRef="Gw_Eq" />
    <bpmn:sequenceFlow id="F4" sourceRef="Gw_Eq" targetRef="End_1" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diag_1"><bpmndi:BPMNPlane id="Plane_1" bpmnElement="Process_MyHome">
    <bpmndi:BPMNShape id="Start_1_di" bpmnElement="Start_1"><dc:Bounds x="50" y="102" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmn:BPMNShape id="Task_Duck_di" bpmnElement="Task_Duck"><dc:Bounds x="135" y="80" width="110" height="80" /></bpmndi:BPMNShape>
    <bpmn:BPMNShape id="Task_Gss_di" bpmnElement="Task_Gss"><dc:Bounds x="285" y="80" width="110" height="80" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Gw_Eq_di" bpmnElement="Gw_Eq" isMarkerVisible="true"><dc:Bounds x="435" y="95" width="50" height="50" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="End_1_di" bpmnElement="End_1"><dc:Bounds x="530" y="102" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNEdge id="F1_di" bpmnElement="F1"><di:waypoint x="86" y="120" /><di:waypoint x="135" y="120" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="F2_di" bpmnElement="F2"><di:waypoint x="245" y="120" /><di:waypoint x="285" y="120" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="F3_di" bpmnElement="F3"><di:waypoint x="395" y="120" /><di:waypoint x="435" y="120" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="F4_di" bpmnElement="F4"><di:waypoint x="485" y="120" /><di:waypoint x="530" y="120" /></bpmndi:BPMNEdge>
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`,
      nodeMeta: {
        Start_1: { status: "完了", assignee: "ダーリン", url: "", siteLabel: "", content: "相談テーマや業務課題を整理して玄関チャットへ投げる。" },
        Task_Duck: { status: "進行中", assignee: "gemi_a", url: "", siteLabel: "", content: "CSVや履歴データをブラウザ内DuckDBで集計・クレンジングする。" },
        Task_Gss: { status: "未着手", assignee: "gemi_b", url: "", siteLabel: "", content: "整形済みデータをGSS（1シート=1テーブル）へ同期する。" },
        Gw_Eq: { status: "未着手", assignee: "gemi_mama", url: "", siteLabel: "", content: "秘密情報・権限・丸投げリスクをEQゲートで確認する。" },
        End_1: { status: "未着手", assignee: "gemio", url: "", siteLabel: "", content: "完了証跡を履歴・DBへ記録して次工程へ引き継ぐ。" }
      }
    },
    {
      id: "flow_job_hunting",
      name: "💼 案件取得・提案作成BPMS（履歴クロール→分析→提案）",
      description: "Chrome閲覧履歴から案件を抽出し、HTML構造分析・見積/デモ1HTML作成・提案送信までを管理するプロセス。",
      ownerFamily: "ダーリン",
      status: "稼働中",
      xml: `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Defs_Jobs" targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_Jobs" isExecutable="false">
    <bpmn:startEvent id="Start_Job" name="1. 履歴から案件発見"><bpmn:outgoing>J1</bpmn:outgoing></bpmn:startEvent>
    <bpmn:task id="Task_Crawl" name="2. HTML分析＆仕事保存"><bpmn:incoming>J1</bpmn:incoming><bpmn:outgoing>J2</bpmn:outgoing></bpmn:task>
    <bpmn:task id="Task_Demo" name="3. Gemi相談＆1HTMLデモ"><bpmn:incoming>J2</bpmn:incoming><bpmn:outgoing>J3</bpmn:outgoing></bpmn:task>
    <bpmn:task id="Task_Apply" name="4. 提案文作成・応募"><bpmn:incoming>J3</bpmn:incoming><bpmn:outgoing>J4</bpmn:outgoing></bpmn:task>
    <bpmn:endEvent id="End_Job" name="5. 案件台帳更新"><bpmn:incoming>J4</bpmn:incoming></bpmn:endEvent>
    <bpmn:sequenceFlow id="J1" sourceRef="Start_Job" targetRef="Task_Crawl" />
    <bpmn:sequenceFlow id="J2" sourceRef="Task_Crawl" targetRef="Task_Demo" />
    <bpmn:sequenceFlow id="J3" sourceRef="Task_Demo" targetRef="Task_Apply" />
    <bpmn:sequenceFlow id="J4" sourceRef="Task_Apply" targetRef="End_Job" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diag_Jobs"><bpmndi:BPMNPlane id="Plane_Jobs" bpmnElement="Process_Jobs">
    <bpmndi:BPMNShape id="Start_Job_di" bpmnElement="Start_Job"><dc:Bounds x="50" y="102" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Task_Crawl_di" bpmnElement="Task_Crawl"><dc:Bounds x="135" y="80" width="110" height="80" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Task_Demo_di" bpmnElement="Task_Demo"><dc:Bounds x="285" y="80" width="110" height="80" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Task_Apply_di" bpmnElement="Task_Apply"><dc:Bounds x="435" y="80" width="110" height="80" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="End_Job_di" bpmnElement="End_Job"><dc:Bounds x="585" y="102" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNEdge id="J1_di" bpmnElement="J1"><di:waypoint x="86" y="120" /><di:waypoint x="135" y="120" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="J2_di" bpmnElement="J2"><di:waypoint x="245" y="120" /><di:waypoint x="285" y="120" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="J3_di" bpmnElement="J3"><di:waypoint x="395" y="120" /><di:waypoint x="435" y="120" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="J4_di" bpmnElement="J4"><di:waypoint x="545" y="120" /><di:waypoint x="585" y="120" /></bpmndi:BPMNEdge>
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`,
      nodeMeta: {
        Start_Job: { status: "進行中", assignee: "ダーリン", url: "", siteLabel: "", content: "サイトタブの閲覧履歴から案件ページを見つける。" },
        Task_Crawl: { status: "未着手", assignee: "gemi_a", url: "", siteLabel: "", content: "HTML分析＆クロールで予算・要件・セレクターを取得し仕事リストへ保存。" },
        Task_Demo: { status: "未着手", assignee: "gemi_b", url: "", siteLabel: "", content: "要件に合う1HTMLモックやDuckDBデモ案を組み立てる。" },
        Task_Apply: { status: "未着手", assignee: "gemi_mama", url: "", siteLabel: "", content: "EQチェック付きの提案文を作成して応募する。" },
        End_Job: { status: "未着手", assignee: "gemio", url: "", siteLabel: "", content: "応募済みステータスを仕事管理ボードとDBへ記録。" }
      }
    }
  ];

  let flows = [];
  let activeFlowId = "";
  let selectedNode = null; // { id, name, type }
  let parsedNodes = [];
  let isExpanded = false;
  let lastGenerated1Html = "";
  let sandboxReady = false;

  function loadFlows() {
    try {
      const raw = localStorage.getItem(BPMN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(PRESET_FLOWS));
  }

  function saveFlows() {
    try {
      localStorage.setItem(BPMN_STORAGE_KEY, JSON.stringify(flows));
    } catch (_) {}
  }

  function getActiveFlow() {
    return flows.find((f) => f.id === activeFlowId) || flows[0];
  }

  function setStatus(msg, isErr = false) {
    const el = $("bpmnFlowStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isErr ? "#dc2626" : "#0f766e";
  }

  function postToSandbox(type, extra = {}) {
    const frame = $("bpmnSandboxFrame");
    if (!frame || !frame.contentWindow) return;
    frame.contentWindow.postMessage({ target: "myhome-bpmn-sandbox", type, ...extra }, "*");
  }

  function parseNodesFromXml(xmlStr) {
    const out = [];
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(String(xmlStr || ""), "text/xml");
      const tags = ["startEvent", "task", "userTask", "serviceTask", "scriptTask", "exclusiveGateway", "parallelGateway", "endEvent"];
      tags.forEach((tag) => {
        Array.from(doc.getElementsByTagNameNS("*", tag)).forEach((el) => {
          const id = el.getAttribute("id");
          if (!id) return;
          out.push({
            id,
            name: el.getAttribute("name") || id,
            type: tag
          });
        });
      });
    } catch (_) {}
    return out;
  }

  function getFlowNodes(flow) {
    if (!flow) return [];
    if (parsedNodes.length > 0 && flow.id === activeFlowId) return parsedNodes;
    const fromXml = parseNodesFromXml(flow.xml);
    if (fromXml.length > 0) return fromXml;
    return Object.keys(flow.nodeMeta || {}).map((id) => ({ id, name: id, type: "task" }));
  }

  function getFamilyOptions() {
    const defaults = [
      { id: "ダーリン", label: "👤 ダーリン (オーナー)" },
      { id: "gemi_mama", label: "🌸 Gemiママ (統括)" },
      { id: "gemi_a", label: "🤖 gemi_a (実務・分析)" },
      { id: "gemi_b", label: "🛠️ gemi_b (構築・連携)" },
      { id: "gemio", label: "🐣 gemio (記録・連絡)" },
      { id: "audit_guard", label: "🛡️ audit_guard (EQ確認)" }
    ];
    try {
      const members = window.myhomeFamilyPlugin?.getMembers?.() || [];
      if (Array.isArray(members) && members.length > 0) {
        const map = new Map();
        defaults.forEach((d) => map.set(d.id, d));
        members.forEach((m) => {
          const fid = String(m.family_id || m.name || "").trim();
          if (!fid) return;
          const label = `${m.name || fid} (${fid})`;
          map.set(fid, { id: fid, label });
        });
        return Array.from(map.values());
      }
    } catch (_) {}
    return defaults;
  }

  function getGeminiChatOptions() {
    const out = [];
    try {
      const raw = localStorage.getItem("myhome_gemini_chat_index_v1");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          arr.forEach((c) => {
            if (c && c.url) {
              out.push({
                label: `🤖 ${c.chat_no ? `[${c.chat_no}] ` : ""}${c.title || c.url}`,
                url: c.url,
                title: c.title || c.url
              });
            }
          });
        }
      }
    } catch (_) {}
    try {
      const tbl = typeof state !== "undefined" && state.csvTables ? state.csvTables["gemini_chats"] : null;
      if (tbl && Array.isArray(tbl.rows)) {
        tbl.rows.forEach((r) => {
          if (r && r.url && !out.some((x) => x.url === r.url)) {
            out.push({
              label: `🤖 ${r.chat_no ? `[${r.chat_no}] ` : ""}${r.title || r.url}`,
              url: r.url,
              title: r.title || r.url
            });
          }
        });
      }
    } catch (_) {}
    return out;
  }

  function getSiteLinkOptions() {
    const out = [];
    try {
      const tbl = typeof state !== "undefined" && state.csvTables ? state.csvTables["site_links"] : null;
      if (tbl && Array.isArray(tbl.rows)) {
        tbl.rows.forEach((r) => {
          if (r && r.url) {
            out.push({
              label: `🌐 [${r.category || "サイト"}] ${r.name || r.url}`,
              url: r.url,
              title: r.name || r.url
            });
          }
        });
      }
    } catch (_) {}
    return out;
  }

  async function openUrlInBrowser(url) {
    const clean = String(url || "").trim();
    if (!clean) {
      setStatus("⚠️ 紐付けURLが未設定です", true);
      return;
    }
    try {
      if (window.chrome && chrome.tabs && typeof chrome.tabs.query === "function") {
        const all = await chrome.tabs.query({ windowType: "normal" });
        const existing = all.find((t) => t.url && (t.url === clean || t.url.startsWith(clean)));
        if (existing) {
          await chrome.tabs.update(existing.id, { active: true });
          if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
          setStatus(`✨ 既存タブへ移動しました: ${existing.title || clean}`);
          return;
        }
        await chrome.tabs.create({ url: clean });
        setStatus(`🚀 新規タブで開きました: ${clean}`);
        return;
      }
    } catch (_) {}
    window.open(clean, "_blank", "noopener");
  }

  function sendTaskToGemiChat(flow, node, meta) {
    const text = [
      `【BPMSタスク相談】`,
      `- プロセス: ${flow.name}`,
      `- プロセス内容: ${flow.description || "-"}`,
      `- タスク: ${node.name} (${node.id})`,
      `- 担当家族: ${meta.assignee || "未設定"}`,
      `- ステータス: ${meta.status || "未着手"}`,
      `- 対象サイト: ${meta.siteLabel ? `${meta.siteLabel} (${meta.url})` : meta.url || "未設定"}`,
      `- タスク内容: ${meta.content || "未記入"}`,
      ``,
      `このタスクの進め方や次の改善案を一緒に相談しよう！`
    ].join("\n");

    const chatInp = $("chatInput");
    if (chatInp) {
      chatInp.value = text;
      chatInp.focus();
    }
    const isDual = document.body.classList.contains("dual-pane-active");
    if (!isDual && window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
      window.myhomePanelApi.switchTab("chat");
    }
    setStatus(`💬 タスク「${node.name}」の情報をチャット入力欄へ送りました！`);
  }

  function renderFlowSelect() {
    const sel = $("bpmnFlowSelect");
    if (!sel) return;
    sel.innerHTML = flows
      .map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.name)}</option>`)
      .join("");
    if (activeFlowId && flows.some((f) => f.id === activeFlowId)) {
      sel.value = activeFlowId;
    } else if (flows[0]) {
      activeFlowId = flows[0].id;
      sel.value = activeFlowId;
    }
  }

  function renderProcessSummary() {
    const flow = getActiveFlow();
    if (!flow) return;
    const nameInp = $("bpmsProcessNameInput");
    const descInp = $("bpmsProcessDescInput");
    const ownerSel = $("bpmsProcessOwnerSelect");
    const statusSel = $("bpmsProcessStatusSelect");

    if (nameInp) nameInp.value = flow.name || "";
    if (descInp) descInp.value = flow.description || "";

    if (ownerSel) {
      const famOpts = getFamilyOptions();
      const curOwner = flow.ownerFamily || "gemi_mama";
      if (!famOpts.some((o) => o.id === curOwner)) {
        famOpts.push({ id: curOwner, label: curOwner });
      }
      ownerSel.innerHTML = famOpts
        .map((o) => `<option value="${escapeHtml(o.id)}" ${o.id === curOwner ? "selected" : ""}>${escapeHtml(o.label)}</option>`)
        .join("");
    }
    if (statusSel) {
      statusSel.value = flow.status || "稼働中";
    }
    const kgi = flow.kgi || { targetMinutes: 30, targetSuccessRate: 95, targetAutoRate: 70 };
    if ($("bpmsKgiMinutesInput")) $("bpmsKgiMinutesInput").value = kgi.targetMinutes ?? 30;
    if ($("bpmsKgiSuccessInput")) $("bpmsKgiSuccessInput").value = kgi.targetSuccessRate ?? 95;
    if ($("bpmsKgiAutoInput")) $("bpmsKgiAutoInput").value = kgi.targetAutoRate ?? 70;
  }

  let cachedAppSheetProfiles = { apps: [] };

  async function refreshAppSheetProfilesCache() {
    if (window.myhomeAppSheetTab && typeof window.myhomeAppSheetTab.getProfiles === "function") {
      try {
        cachedAppSheetProfiles = await window.myhomeAppSheetTab.getProfiles();
      } catch (_) {}
    }
    return cachedAppSheetProfiles;
  }

  function buildDefaultAppSheetPayload(flow, node, meta) {
    return JSON.stringify(
      [
        {
          process_id: flow?.id || "",
          process_name: flow?.name || "",
          task_id: node?.id || "",
          task_name: node?.name || "",
          status: meta?.status || "進行中",
          assignee: meta?.assignee || "gemi_a",
          site_url: meta?.url || "",
          task_note: meta?.content || "",
          updated_at: new Date().toISOString()
        }
      ],
      null,
      2
    );
  }

  function resolveAppSheetTemplate(rawJson, flow, node, meta) {
    const vars = {
      flow_id: flow?.id || "",
      flow_name: flow?.name || "",
      task_id: node?.id || "",
      task_name: node?.name || "",
      status: meta?.status || "",
      assignee: meta?.assignee || "",
      task_note: meta?.content || "",
      url: meta?.url || "",
      now: new Date().toISOString()
    };
    let text = String(rawJson || "").trim();
    if (!text) return [];
    Object.keys(vars).forEach((k) => {
      const safeVal = String(vars[k]).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
      text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), safeVal);
    });
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [parsed];
  }

  async function executeTaskAppSheetApi(flow, node, meta, showResultEl = null) {
    const asCfg = meta?.appsheet || {};
    if (!window.myhomeAppSheetTab || typeof window.myhomeAppSheetTab.callApi !== "function") {
      throw new Error("AppSheetプラグインが読み込まれていません。");
    }
    const tableName = String(asCfg.tableName || "").trim();
    if (!tableName) {
      throw new Error("AppSheetのテーブル名が未設定です。");
    }
    const action = asCfg.action || "Add";
    const rows = action === "Find" && !String(asCfg.payloadJson || "").trim()
      ? []
      : resolveAppSheetTemplate(asCfg.payloadJson || buildDefaultAppSheetPayload(flow, node, meta), flow, node, meta);

    setStatus(`⏳ タスク「${node.name}」の AppSheet API (${tableName} / ${action}) を実行中...`);
    const result = await window.myhomeAppSheetTab.callApi({
      appUid: asCfg.appUid || "",
      tableName,
      action,
      rows
    });

    let wfInfo = "";
    if (asCfg.workflowUrl && /^https?:\/\//i.test(asCfg.workflowUrl.trim())) {
      try {
        const wfRes = await fetch(asCfg.workflowUrl.trim(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: "myhome_bpms_task",
            process_id: flow?.id || "",
            task_id: node?.id || "",
            task_name: node?.name || "",
            assignee: meta?.assignee || "",
            status: meta?.status || "",
            appsheet_table: tableName,
            appsheet_action: action,
            appsheet_result: result
          })
        });
        wfInfo = ` / Workflow HTTP ${wfRes.status}`;
      } catch (wfErr) {
        wfInfo = ` / Workflow通知エラー: ${wfErr.message}`;
      }
    }

    if (window.myhomeExecHistoryPlugin && typeof window.myhomeExecHistoryPlugin.record === "function") {
      window.myhomeExecHistoryPlugin.record({
        tab: "bpms",
        kind: "appsheet_api",
        title: `BPMSタスク実行: ${node.name} → ${tableName} (${action})`,
        detail: `${asCfg.botTrigger ? `Bot: ${asCfg.botTrigger} | ` : ""}${JSON.stringify(result).slice(0, 200)}`,
        ok: true
      });
    }

    if (showResultEl) {
      showResultEl.style.display = "block";
      showResultEl.textContent = JSON.stringify(result, null, 2);
    }
    setStatus(`✅ AppSheet API (${tableName} / ${action}) 実行完了${wfInfo}！`);
    return result;
  }

  function renderNodeInspector() {
    const box = $("bpmnNodeInspector");
    if (!box) return;
    const flow = getActiveFlow();
    if (!flow) return;

    if (!selectedNode) {
      box.innerHTML = `<div style="font-size:11px; color:var(--muted);">👆 上の bpmn-js 図のノード（または下のタスク一覧）をクリックすると、ここで <strong>担当家族・サイト/Geminiチャット・タスク内容・ステータス</strong> を編集できます。</div>`;
      return;
    }

    const rawMeta = (flow.nodeMeta && flow.nodeMeta[selectedNode.id]) || {};
    const inferredKpi = inferNodeKpi(selectedNode, rawMeta);
    const meta = {
      status: rawMeta.status || "未着手",
      assignee: rawMeta.assignee || "gemi_a",
      url: rawMeta.url || "",
      siteLabel: rawMeta.siteLabel || "",
      content: rawMeta.content || "",
      kpi: inferredKpi,
      appsheet: {
        enabled: Boolean(rawMeta.appsheet?.enabled),
        appUid: rawMeta.appsheet?.appUid || "",
        tableName: rawMeta.appsheet?.tableName || "",
        action: rawMeta.appsheet?.action || "Add",
        botTrigger: rawMeta.appsheet?.botTrigger || "",
        workflowUrl: rawMeta.appsheet?.workflowUrl || "",
        autoRunOnComplete: Boolean(rawMeta.appsheet?.autoRunOnComplete),
        payloadJson: rawMeta.appsheet?.payloadJson || ""
      }
    };
    const asApps = (cachedAppSheetProfiles && cachedAppSheetProfiles.apps) || [];
    const selectedAppObj = asApps.find((a) => a.uid === meta.appsheet.appUid) || asApps[0] || null;
    const asTables = (selectedAppObj && selectedAppObj.tables) || [];

    const famOpts = getFamilyOptions();
    const curAssignee = meta.assignee || "gemi_a";
    if (!famOpts.some((o) => o.id === curAssignee)) {
      famOpts.push({ id: curAssignee, label: curAssignee });
    }

    const geminiOpts = getGeminiChatOptions();
    const siteOpts = getSiteLinkOptions();

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-wrap:wrap;">
        <strong style="font-size:11.5px; color:var(--teal-dark);">📌 タスク編集: ${escapeHtml(selectedNode.name)} <span style="font-weight:400; color:#64748b;">(${escapeHtml(selectedNode.id)})</span></strong>
        <span class="pill">${escapeHtml(meta.status || "未着手")}</span>
      </div>
      <div style="display:grid; grid-template-columns: 1.3fr 100px 1fr; gap:4px; margin-bottom:6px;">
        <input id="bpmnNodeNameInput" type="text" value="${escapeHtml(selectedNode.name)}" placeholder="タスク名" style="font-size:11px;" />
        <select id="bpmnNodeStatusSelect" style="font-size:11px;">
          ${["未着手", "進行中", "確認待ち", "完了", "保留"].map((s) => `<option value="${s}" ${meta.status === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
        <select id="bpmnNodeAssigneeSelect" style="font-size:11px;" title="担当家族を選択">
          ${famOpts.map((o) => `<option value="${escapeHtml(o.id)}" ${o.id === curAssignee ? "selected" : ""}>${escapeHtml(o.label)}</option>`).join("")}
        </select>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; margin-bottom:5px;">
        <select id="bpmnPickGeminiChatSelect" style="font-size:10.5px;">
          <option value="">🤖 Geminiチャットから選ぶ (${geminiOpts.length}件)</option>
          ${geminiOpts.map((g, i) => `<option value="${i}">${escapeHtml(g.label)}</option>`).join("")}
        </select>
        <select id="bpmnPickSiteLinkSelect" style="font-size:10.5px;">
          <option value="">🌐 関連サイトから選ぶ (${siteOpts.length}件)</option>
          ${siteOpts.map((s, i) => `<option value="${i}">${escapeHtml(s.label)}</option>`).join("")}
        </select>
      </div>

      <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
        <input id="bpmnNodeSiteLabelInput" type="text" value="${escapeHtml(meta.siteLabel || "")}" placeholder="サイト表示名（例: 011_workadventure）" style="width:150px; font-size:11px;" />
        <input id="bpmnNodeUrlInput" type="url" value="${escapeHtml(meta.url || "")}" placeholder="対象URL（Geminiチャット / GSS / アプリURL）" style="flex:1; min-width:150px; font-size:11px;" />
        <button id="bpmnBindTabUrlBtn" type="button" class="btn btn-sub btn-xs" title="今開いているタブURLをセット">📌 今のタブ</button>
      </div>

      <textarea id="bpmnNodeContentInput" rows="2" placeholder="📝 タスク内容（具体的な作業内容・Gemiへの指示・確認メモ）" style="width:100%; font-size:11px; margin-bottom:6px;">${escapeHtml(meta.content || "")}</textarea>

      <div style="margin-bottom:6px; padding:6px 8px; border:1px solid #fde68a; border-radius:8px; background:#fffbeb;">
        <div style="font-size:10.5px; font-weight:700; color:#92400e; margin-bottom:4px;">📊 KPI・実行主体（シミュレーション用）</div>
        <div style="display:grid; grid-template-columns: 1.2fr 70px 70px 75px; gap:4px; align-items:center;">
          <select id="bpmnNodeActorSelect" style="font-size:10.5px;" title="誰が実行するか">
            <option value="human" ${meta.kpi.actorType === "human" ? "selected" : ""}>👤 人間作業</option>
            <option value="rpa" ${meta.kpi.actorType === "rpa" ? "selected" : ""}>🤖 画面RPA</option>
            <option value="api" ${meta.kpi.actorType === "api" ? "selected" : ""}>⚡ API/自動</option>
          </select>
          <input id="bpmnNodeMinInput" type="number" step="0.5" min="0" value="${escapeHtml(String(meta.kpi.avgMin))}" title="想定時間(分)" placeholder="分" style="font-size:10.5px;" />
          <input id="bpmnNodeErrInput" type="number" step="1" min="0" max="100" value="${escapeHtml(String(meta.kpi.errorRate))}" title="手戻り・不備率(%)" placeholder="不備%" style="font-size:10.5px;" />
          <input id="bpmnNodeCostInput" type="number" step="10" min="0" value="${escapeHtml(String(meta.kpi.costYen))}" title="コスト(円/回)" placeholder="円" style="font-size:10.5px;" />
        </div>
        <div style="display:grid; grid-template-columns: 1.2fr 70px 70px 75px; gap:4px; font-size:9px; color:#b45309; margin-top:2px;">
          <span>実行主体</span><span>時間(分)</span><span>不備(%)</span><span>コスト(円)</span>
        </div>
      </div>

      <details style="margin-bottom:6px; padding:6px 8px; border:1px solid #99f6e4; border-radius:8px; background:#f0fdfa;" ${meta.appsheet.enabled || meta.appsheet.tableName ? "open" : ""}>
        <summary style="cursor:pointer; font-size:11px; font-weight:700; color:#0f766e;">
          📱 AppSheet API × Bot × Workflow 連携設定 ${meta.appsheet.tableName ? `(${escapeHtml(meta.appsheet.tableName)} / ${escapeHtml(meta.appsheet.action)})` : "(未設定)"}
        </summary>
        <div style="margin-top:6px; display:flex; flex-direction:column; gap:5px;">
          <div style="display:grid; grid-template-columns: 1.2fr 1fr 85px; gap:4px;">
            <select id="bpmnAsAppSelect" style="font-size:10.5px;">
              <option value="">📱 AppSheetアプリを選択 (${asApps.length}件)</option>
              ${asApps.map((a) => `<option value="${escapeHtml(a.uid)}" ${a.uid === meta.appsheet.appUid ? "selected" : ""}>${escapeHtml(a.name)}</option>`).join("")}
            </select>
            <input id="bpmnAsTableInput" type="text" list="bpmnAsTableDatalist" value="${escapeHtml(meta.appsheet.tableName)}" placeholder="テーブル名 (例: bpms_tasks)" style="font-size:10.5px;" />
            <datalist id="bpmnAsTableDatalist">
              ${asTables.map((t) => `<option value="${escapeHtml(t.tableName)}"></option>`).join("")}
            </datalist>
            <select id="bpmnAsActionSelect" style="font-size:10.5px;">
              ${["Add", "Edit", "Find", "Delete"].map((act) => `<option value="${act}" ${meta.appsheet.action === act ? "selected" : ""}>${act}</option>`).join("")}
            </select>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px;">
            <input id="bpmnAsBotTriggerInput" type="text" value="${escapeHtml(meta.appsheet.botTrigger)}" placeholder="🤖 AppSheet Bot条件 (例: AddでBot発火)" style="font-size:10.5px;" />
            <input id="bpmnAsWorkflowUrlInput" type="url" value="${escapeHtml(meta.appsheet.workflowUrl)}" placeholder="🔗 Workflow/GAS/n8n URL (任意)" style="font-size:10.5px;" />
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
            <label style="display:inline-flex; align-items:center; gap:4px; font-size:10.5px; color:#0f766e; cursor:pointer;">
              <input id="bpmnAsAutoRunChk" type="checkbox" ${meta.appsheet.autoRunOnComplete ? "checked" : ""} style="width:auto;" />
              <span>「✅ 完了＆次へ」時に自動でAppSheet API実行</span>
            </label>
            <div style="display:flex; gap:4px;">
              <button id="bpmnAsFillTplBtn" type="button" class="btn btn-sub btn-xs">🧪 雛形セット</button>
              <button id="bpmnAsRunNowBtn" type="button" class="btn btn-primary btn-xs">🚀 AppSheet API実行</button>
            </div>
          </div>
          <textarea id="bpmnAsPayloadInput" rows="3" placeholder='Rows JSON (例: [{"task_id":"{{task_id}}","status":"{{status}}","assignee":"{{assignee}}"}])' style="width:100%; font-family:monospace; font-size:10px;">${escapeHtml(meta.appsheet.payloadJson)}</textarea>
          <pre id="bpmnAsResultPre" style="display:none; margin:0; padding:6px; background:#0f172a; color:#a7f3d0; border-radius:6px; font-size:10px; max-height:110px; overflow:auto; white-space:pre-wrap;"></pre>
        </div>
      </details>

      <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
        <button id="bpmnSaveNodeMetaBtn" type="button" class="btn btn-primary btn-xs">💾 タスク保存</button>
        <button id="bpmnOpenNodeUrlBtn" type="button" class="btn btn-teal btn-xs">🔗 サイトを開く</button>
        <button id="bpmnSendTaskChatBtn" type="button" class="btn btn-sub btn-xs">💬 Gemiに相談</button>
        <button id="bpmnCompleteAndNextBtn" type="button" class="btn btn-teal btn-xs" style="margin-left:auto;">✅ 完了＆次へ</button>
      </div>
    `;

    $("bpmnPickGeminiChatSelect")?.addEventListener("change", (e) => {
      const idx = e.target.value;
      if (idx === "" || !geminiOpts[idx]) return;
      const g = geminiOpts[idx];
      if ($("bpmnNodeUrlInput")) $("bpmnNodeUrlInput").value = g.url;
      if ($("bpmnNodeSiteLabelInput")) $("bpmnNodeSiteLabelInput").value = g.title.slice(0, 60);
      setStatus(`🤖 Geminiチャット「${g.title}」をセットしました`);
    });

    $("bpmnPickSiteLinkSelect")?.addEventListener("change", (e) => {
      const idx = e.target.value;
      if (idx === "" || !siteOpts[idx]) return;
      const s = siteOpts[idx];
      if ($("bpmnNodeUrlInput")) $("bpmnNodeUrlInput").value = s.url;
      if ($("bpmnNodeSiteLabelInput")) $("bpmnNodeSiteLabelInput").value = s.title.slice(0, 60);
      setStatus(`🌐 関連サイト「${s.title}」をセットしました`);
    });

    $("bpmnBindTabUrlBtn")?.addEventListener("click", async () => {
      try {
        const tab = await window.myhomePanelApi?.getActiveTab?.();
        if (tab && tab.url) {
          if ($("bpmnNodeUrlInput")) $("bpmnNodeUrlInput").value = tab.url;
          if ($("bpmnNodeSiteLabelInput") && !$("bpmnNodeSiteLabelInput").value.trim()) {
            $("bpmnNodeSiteLabelInput").value = (tab.title || "").slice(0, 60);
          }
          setStatus(`📌 タブURLをセットしました: ${tab.title || tab.url}`);
        }
      } catch (_) {}
    });

    const saveCurrentNode = (overrideStatus = null) => {
      const f = getActiveFlow();
      if (!f || !selectedNode) return null;
      const newName = ($("bpmnNodeNameInput")?.value || "").trim() || selectedNode.name;
      const newStatus = overrideStatus || $("bpmnNodeStatusSelect")?.value || "未着手";
      const newAssignee = ($("bpmnNodeAssigneeSelect")?.value || "").trim() || "gemi_a";
      const newUrl = ($("bpmnNodeUrlInput")?.value || "").trim();
      const newSiteLabel = ($("bpmnNodeSiteLabelInput")?.value || "").trim();
      const newContent = ($("bpmnNodeContentInput")?.value || "").trim();

      const asAppUid = ($("bpmnAsAppSelect")?.value || "").trim();
      const asTableName = ($("bpmnAsTableInput")?.value || "").trim();
      const asAction = $("bpmnAsActionSelect")?.value || "Add";
      const asBotTrigger = ($("bpmnAsBotTriggerInput")?.value || "").trim();
      const asWorkflowUrl = ($("bpmnAsWorkflowUrlInput")?.value || "").trim();
      const asAutoRun = Boolean($("bpmnAsAutoRunChk")?.checked);
      const asPayloadJson = ($("bpmnAsPayloadInput")?.value || "").trim();

      const actorType = $("bpmnNodeActorSelect")?.value || inferNodeKpi(selectedNode, f.nodeMeta?.[selectedNode.id]).actorType;
      const avgMin = Math.max(0, Number($("bpmnNodeMinInput")?.value ?? 5));
      const errorRate = Math.min(100, Math.max(0, Number($("bpmnNodeErrInput")?.value ?? 5)));
      const costYen = Math.max(0, Number($("bpmnNodeCostInput")?.value ?? 50));

      f.nodeMeta = f.nodeMeta || {};
      f.nodeMeta[selectedNode.id] = {
        status: newStatus,
        assignee: newAssignee,
        url: newUrl,
        siteLabel: newSiteLabel,
        content: newContent,
        kpi: { actorType, avgMin, errorRate, costYen },
        appsheet: {
          enabled: Boolean(asTableName || asAppUid || asPayloadJson),
          appUid: asAppUid,
          tableName: asTableName,
          action: asAction,
          botTrigger: asBotTrigger,
          workflowUrl: asWorkflowUrl,
          autoRunOnComplete: asAutoRun,
          payloadJson: asPayloadJson
        }
      };
      if (newName !== selectedNode.name) {
        selectedNode.name = newName;
        postToSandbox("bpmn:updateNodeName", { nodeId: selectedNode.id, name: newName });
      }
      saveFlows();
      renderTaskTable();
      syncTablesToMemoryOnly();
      return f.nodeMeta[selectedNode.id];
    };

    $("bpmnSaveNodeMetaBtn")?.addEventListener("click", () => {
      saveCurrentNode();
      renderNodeInspector();
      setStatus(`✅ タスク「${selectedNode.name}」を保存しました`);
    });

    $("bpmnOpenNodeUrlBtn")?.addEventListener("click", () => {
      openUrlInBrowser($("bpmnNodeUrlInput")?.value || meta.url);
    });

    $("bpmnSendTaskChatBtn")?.addEventListener("click", () => {
      const saved = saveCurrentNode() || meta;
      sendTaskToGemiChat(flow, selectedNode, saved);
    });

    $("bpmnAsAppSelect")?.addEventListener("change", () => {
      const uid = $("bpmnAsAppSelect")?.value || "";
      const appObj = (cachedAppSheetProfiles.apps || []).find((a) => a.uid === uid);
      if (appObj && appObj.tables && appObj.tables[0] && $("bpmnAsTableInput") && !$("bpmnAsTableInput").value.trim()) {
        $("bpmnAsTableInput").value = appObj.tables[0].tableName;
      }
    });

    $("bpmnAsFillTplBtn")?.addEventListener("click", () => {
      const saved = saveCurrentNode() || meta;
      if ($("bpmnAsPayloadInput")) {
        $("bpmnAsPayloadInput").value = buildDefaultAppSheetPayload(flow, selectedNode, saved);
        setStatus("🧪 AppSheet Rows JSON 雛形をセットしたよ！");
      }
    });

    $("bpmnAsRunNowBtn")?.addEventListener("click", async () => {
      const saved = saveCurrentNode() || meta;
      try {
        await executeTaskAppSheetApi(flow, selectedNode, saved, $("bpmnAsResultPre"));
      } catch (err) {
        setStatus(`❌ AppSheet APIエラー: ${err.message}`, true);
      }
    });

    $("bpmnCompleteAndNextBtn")?.addEventListener("click", async () => {
      const savedDone = saveCurrentNode("完了");
      if (savedDone && savedDone.appsheet && savedDone.appsheet.autoRunOnComplete && savedDone.appsheet.tableName) {
        try {
          await executeTaskAppSheetApi(flow, selectedNode, savedDone, $("bpmnAsResultPre"));
        } catch (err) {
          setStatus(`⚠️ タスク完了時のAppSheet API自動送信でエラー: ${err.message}`, true);
        }
      }
      const nodes = getFlowNodes(flow);
      const curIdx = nodes.findIndex((n) => n.id === selectedNode.id);
      if (curIdx >= 0 && curIdx + 1 < nodes.length) {
        const nextNode = nodes[curIdx + 1];
        flow.nodeMeta = flow.nodeMeta || {};
        flow.nodeMeta[nextNode.id] = {
          ...(flow.nodeMeta[nextNode.id] || { assignee: "gemi_a", url: "", siteLabel: "", content: "" }),
          status: "進行中"
        };
        selectedNode = { ...nextNode };
        saveFlows();
        renderNodeInspector();
        renderTaskTable();
        syncTablesToMemoryOnly();
        setStatus(`✅ 完了！次のタスク「${nextNode.name}」を進行中にしました🚀`);
      } else {
        renderNodeInspector();
        setStatus(`🎉 全タスク完了！お疲れさま、ダーリン！`);
      }
    });
  }

  function renderTaskTable() {
    const wrap = $("bpmsTaskTableWrap");
    if (!wrap) return;
    const flow = getActiveFlow();
    if (!flow) return;
    const nodes = getFlowNodes(flow);
    if (nodes.length === 0) {
      wrap.innerHTML = `<div style="font-size:11px; color:var(--muted); padding:8px;">タスクノードがありません。上のBPMN図から追加してね。</div>`;
      return;
    }

    wrap.innerHTML = "";
    nodes.forEach((n, idx) => {
      const meta = (flow.nodeMeta && flow.nodeMeta[n.id]) || {
        status: "未着手",
        assignee: "gemi_a",
        url: "",
        siteLabel: "",
        content: ""
      };
      const isSelected = selectedNode && selectedNode.id === n.id;
      const stColor =
        meta.status === "完了"
          ? "#15803d"
          : meta.status === "進行中"
            ? "#0369a1"
            : meta.status === "確認待ち"
              ? "#b45309"
              : "#475569";

      const card = document.createElement("div");
      card.style.cssText = `padding:6px 8px; border-radius:8px; border:1px solid ${isSelected ? "#0d9488" : "#e2e8f0"}; background:${isSelected ? "#f0fdfa" : "#fff"}; display:flex; flex-direction:column; gap:4px; cursor:pointer;`;
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <div style="font-size:11.5px; font-weight:700; color:#1e293b;">${idx + 1}. ${escapeHtml(n.name)}</div>
          <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
            <span style="font-size:10px; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:1px 6px; border-radius:999px; font-weight:700;">👤 ${escapeHtml(meta.assignee || "未割当")}</span>
            <span style="font-size:10px; background:#f1f5f9; color:${stColor}; padding:1px 6px; border-radius:999px; font-weight:700;">${escapeHtml(meta.status || "未着手")}</span>
          </div>
        </div>
        ${meta.content ? `<div style="font-size:10.5px; color:#334155; line-height:1.35;">📝 ${escapeHtml(meta.content)}</div>` : ""}
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <div style="font-size:10px; color:#0f766e; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:270px;">
            ${meta.url ? `🔗 ${escapeHtml(meta.siteLabel || meta.url)}` : `<span style="color:#94a3b8;">サイト未設定</span>`}
            ${meta.appsheet?.tableName ? ` · <span style="color:#0369a1; font-weight:700;">📱 ${escapeHtml(meta.appsheet.tableName)} (${escapeHtml(meta.appsheet.action || "Add")})</span>` : ""}
          </div>
          <div style="display:flex; gap:4px;">
            ${meta.appsheet?.tableName ? `<button type="button" class="btn btn-primary btn-xs bpms-row-appsheet">📱 実行</button>` : ""}
            ${meta.url ? `<button type="button" class="btn btn-teal btn-xs bpms-row-open">🔗 開く</button>` : ""}
            <button type="button" class="btn btn-sub btn-xs bpms-row-chat">💬 相談</button>
            <button type="button" class="btn btn-sub btn-xs bpms-row-edit">✏️ 編集</button>
          </div>
        </div>
      `;

      card.addEventListener("click", () => {
        selectedNode = { ...n };
        renderNodeInspector();
        renderTaskTable();
      });

      card.querySelector(".bpms-row-appsheet")?.addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          await executeTaskAppSheetApi(flow, n, meta, null);
        } catch (err) {
          setStatus(`❌ AppSheet APIエラー: ${err.message}`, true);
        }
      });
      card.querySelector(".bpms-row-open")?.addEventListener("click", (e) => {
        e.stopPropagation();
        openUrlInBrowser(meta.url);
      });
      card.querySelector(".bpms-row-chat")?.addEventListener("click", (e) => {
        e.stopPropagation();
        sendTaskToGemiChat(flow, n, meta);
      });
      card.querySelector(".bpms-row-edit")?.addEventListener("click", (e) => {
        e.stopPropagation();
        selectedNode = { ...n };
        renderNodeInspector();
        renderTaskTable();
        $("bpmnNodeInspector")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });

      wrap.appendChild(card);
    });
  }

  function syncTablesToMemoryOnly() {
    if (typeof state === "undefined") return;
    if (!state.csvTables || typeof state.csvTables !== "object") state.csvTables = {};

    const nowIso = new Date().toISOString();
    const procRows = flows.map((f) => ({
      process_id: f.id,
      process_name: f.name,
      process_description: f.description || "",
      owner_family: f.ownerFamily || "gemi_mama",
      status: f.status || "稼働中",
      updated_at: nowIso
    }));

    const taskRows = [];
    flows.forEach((f) => {
      const nodes = getFlowNodes(f);
      nodes.forEach((n, idx) => {
        const meta = (f.nodeMeta && f.nodeMeta[n.id]) || {};
        taskRows.push({
          process_id: f.id,
          process_name: f.name,
          task_id: n.id,
          task_order: idx + 1,
          task_name: n.name,
          node_type: n.type,
          assignee_family: meta.assignee || "gemi_a",
          site_label: meta.siteLabel || "",
          site_url: meta.url || "",
          task_content: meta.content || "",
          status: meta.status || "未着手",
          updated_at: nowIso
        });
      });
    });

    state.csvTables["bpms_processes"] = {
      name: "bpms_processes",
      columns: ["process_id", "process_name", "process_description", "owner_family", "status", "updated_at"],
      rows: procRows,
      source: "myhome_bpms"
    };
    state.csvTables["bpms_tasks"] = {
      name: "bpms_tasks",
      columns: ["process_id", "process_name", "task_id", "task_order", "task_name", "node_type", "assignee_family", "site_label", "site_url", "task_content", "status", "updated_at"],
      rows: taskRows,
      source: "myhome_bpms"
    };

    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
      window.myhomeCsvPlugin.saveTables();
    }
    if (typeof refreshLocalTableChips === "function") {
      refreshLocalTableChips();
    }
  }

  function syncFlowToDuckDb() {
    const flow = getActiveFlow();
    if (!flow) return;
    syncTablesToMemoryOnly();

    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql !== "function") {
      setStatus("🦆 state.csvTables (bpms_processes / bpms_tasks) へ保存したよ！（SQLタブで即検索できるよ）");
      return;
    }
    const nodes = getFlowNodes(flow);
    const nowIso = new Date().toISOString();
    try {
      window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
        `CREATE TABLE IF NOT EXISTS bpms_processes (process_id VARCHAR, process_name VARCHAR, process_description VARCHAR, owner_family VARCHAR, status VARCHAR, updated_at VARCHAR);`
      );
      window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
        `DELETE FROM bpms_processes WHERE process_id = '${escapeSqlString(flow.id)}';`
      );
      window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
        `INSERT INTO bpms_processes VALUES ('${escapeSqlString(flow.id)}', '${escapeSqlString(flow.name)}', '${escapeSqlString(flow.description || "")}', '${escapeSqlString(flow.ownerFamily || "gemi_mama")}', '${escapeSqlString(flow.status || "稼働中")}', '${escapeSqlString(nowIso)}');`
      );

      window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
        `CREATE TABLE IF NOT EXISTS bpms_tasks (flow_id VARCHAR, flow_name VARCHAR, task_id VARCHAR, task_name VARCHAR, node_type VARCHAR, status VARCHAR, assignee VARCHAR, site_label VARCHAR, target_url VARCHAR, task_content VARCHAR, updated_at VARCHAR);`
      );
      window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
        `DELETE FROM bpms_tasks WHERE flow_id = '${escapeSqlString(flow.id)}';`
      );
      nodes.forEach((n) => {
        const meta = (flow.nodeMeta && flow.nodeMeta[n.id]) || {};
        window.myhomeCsvPlugin.tryExecuteLocalCsvSql(
          `INSERT INTO bpms_tasks VALUES ('${escapeSqlString(flow.id)}', '${escapeSqlString(flow.name)}', '${escapeSqlString(n.id)}', '${escapeSqlString(n.name)}', '${escapeSqlString(n.type)}', '${escapeSqlString(meta.status || "未着手")}', '${escapeSqlString(meta.assignee || "gemi_a")}', '${escapeSqlString(meta.siteLabel || "")}', '${escapeSqlString(meta.url || "")}', '${escapeSqlString(meta.content || "")}', '${escapeSqlString(nowIso)}');`
        );
      });
      setStatus(`🦆 DuckDB「bpms_processes」「bpms_tasks」へ ${nodes.length} タスクを同期したよ！`);
    } catch (err) {
      setStatus(`🦆 ローカルテーブルへ保存済み（DuckDB SQL補足: ${err.message || err}）`);
    }
  }

  function buildSupabaseDdlSql() {
    return `-- ============================================================================
-- MYHOME 自律型BPMS System 統合DBセット (Supabase / PostgreSQL)
-- 1. bpms_processes : プロセス定義・プロセス内容・BPMN XML
-- 2. bpms_tasks     : タスクごとの担当家族・サイト/GeminiチャットURL・タスク内容
-- 3. bpms_task_logs : 実行/ステータス変更履歴
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bpms_processes (
  process_id TEXT PRIMARY KEY,
  process_name TEXT NOT NULL,
  process_description TEXT DEFAULT '',
  owner_family TEXT DEFAULT 'gemi_mama',
  status TEXT DEFAULT '稼働中',
  bpmn_xml TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bpms_tasks (
  id BIGSERIAL PRIMARY KEY,
  process_id TEXT NOT NULL REFERENCES public.bpms_processes(process_id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  task_order INT DEFAULT 1,
  task_name TEXT NOT NULL,
  node_type TEXT DEFAULT 'task',
  assignee_family TEXT DEFAULT 'gemi_a',
  site_label TEXT DEFAULT '',
  site_url TEXT DEFAULT '',
  task_content TEXT DEFAULT '',
  status TEXT DEFAULT '未着手',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (process_id, task_id)
);

CREATE TABLE IF NOT EXISTS public.bpms_task_logs (
  id BIGSERIAL PRIMARY KEY,
  process_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  actor_family TEXT DEFAULT 'ダーリン',
  action TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bpms_tasks_process ON public.bpms_tasks(process_id);
CREATE INDEX IF NOT EXISTS idx_bpms_tasks_assignee ON public.bpms_tasks(assignee_family);

-- Realtime 購読（既存登録済みの場合はエラーを無視）
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bpms_processes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bpms_tasks;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
`;
  }

  function buildGasSetupCode() {
    return `/**
 * MYHOME BPMS System — 1GSS / 1GAS 初期化 ＆ JSON API セット
 * シート構成:
 *  - 01_BPMSプロセス
 *  - 02_BPMSタスク管理
 *  - 03_BPMS実行ログ
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🗺️ MYHOME BPMS')
    .addItem('BPMS 3シートを初期化', 'setupBpmsSheets')
    .addToUi();
}

function setupBpmsSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const defs = [
    {
      name: '01_BPMSプロセス',
      headers: ['process_id', 'process_name', 'process_description', 'owner_family', 'status', 'bpmn_xml', 'updated_at']
    },
    {
      name: '02_BPMSタスク管理',
      headers: ['process_id', 'task_id', 'task_order', 'task_name', 'node_type', 'assignee_family', 'site_label', 'site_url', 'task_content', 'status', 'updated_at']
    },
    {
      name: '03_BPMS実行ログ',
      headers: ['log_at', 'process_id', 'task_id', 'actor_family', 'action', 'detail']
    }
  ];
  defs.forEach((d) => {
    let sh = ss.getSheetByName(d.name);
    if (!sh) {
      sh = ss.insertSheet(d.name);
      sh.appendRow(d.headers);
      sh.setFrozenRows(1);
    }
  });
  return { ok: true, message: 'BPMS 3シートを初期化したよ！' };
}

function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = (e && e.parameter && e.parameter.sheet) || '02_BPMSタスク管理';
  const sh = ss.getSheetByName(sheetName);
  if (!sh) return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Sheet not found' })).setMimeType(ContentService.MimeType.JSON);
  const values = sh.getDataRange().getValues();
  const headers = values.shift() || [];
  const rows = values.map((r) => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = r[i]; });
    return obj;
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true, sheet: sheetName, rows: rows })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  setupBpmsSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const now = new Date().toISOString();
  if (body.action === 'upsert_process' && body.process) {
    const sh = ss.getSheetByName('01_BPMSプロセス');
    const p = body.process;
    sh.appendRow([p.process_id, p.process_name, p.process_description || '', p.owner_family || '', p.status || '稼働中', p.bpmn_xml || '', now]);
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  }
  if (body.action === 'append_task' && body.task) {
    const sh = ss.getSheetByName('02_BPMSタスク管理');
    const t = body.task;
    sh.appendRow([t.process_id, t.task_id, t.task_order || 1, t.task_name, t.node_type || 'task', t.assignee_family || '', t.site_label || '', t.site_url || '', t.task_content || '', t.status || '未着手', now]);
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unknown action' })).setMimeType(ContentService.MimeType.JSON);
}
`;
  }

  async function pushActiveFlowToSupabase() {
    const flow = getActiveFlow();
    if (!flow) return;
    const sbUrl = (typeof state !== "undefined" && state.config?.sbUrl) ? String(state.config.sbUrl).trim().replace(/\/+$/, "") : "";
    const sbKey = (typeof state !== "undefined" && state.config?.sbKey) ? String(state.config.sbKey).trim() : "";
    if (!sbUrl || !sbKey) {
      setStatus("⚠️ 設定タブで Supabase URL と API Key を設定してから実行してね", true);
      return;
    }
    try {
      setStatus("⏳ Supabase (bpms_processes / bpms_tasks) へ保存中...");
      const headers = {
        "Content-Type": "application/json",
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        Prefer: "resolution=merge-duplicates,return=minimal"
      };
      const procRes = await fetch(`${sbUrl}/rest/v1/bpms_processes`, {
        method: "POST",
        headers,
        body: JSON.stringify([{
          process_id: flow.id,
          process_name: flow.name,
          process_description: flow.description || "",
          owner_family: flow.ownerFamily || "gemi_mama",
          status: flow.status || "稼働中",
          bpmn_xml: flow.xml,
          updated_at: new Date().toISOString()
        }])
      });
      if (!procRes.ok) {
        const txt = await procRes.text();
        throw new Error(`bpms_processes ${procRes.status}: ${txt.slice(0, 120)}`);
      }

      const nodes = getFlowNodes(flow);
      const taskPayloads = nodes.map((n, idx) => {
        const meta = (flow.nodeMeta && flow.nodeMeta[n.id]) || {};
        return {
          process_id: flow.id,
          task_id: n.id,
          task_order: idx + 1,
          task_name: n.name,
          node_type: n.type || "task",
          assignee_family: meta.assignee || "gemi_a",
          site_label: meta.siteLabel || "",
          site_url: meta.url || "",
          task_content: meta.content || "",
          status: meta.status || "未着手",
          updated_at: new Date().toISOString()
        };
      });
      if (taskPayloads.length > 0) {
        const taskRes = await fetch(`${sbUrl}/rest/v1/bpms_tasks?on_conflict=process_id,task_id`, {
          method: "POST",
          headers,
          body: JSON.stringify(taskPayloads)
        });
        if (!taskRes.ok) {
          const txt = await taskRes.text();
          throw new Error(`bpms_tasks ${taskRes.status}: ${txt.slice(0, 120)}`);
        }
      }
      setStatus(`☁️ Supabase へプロセス＆ ${taskPayloads.length} タスクを保存したよ！`);
    } catch (err) {
      setStatus(`❌ Supabase保存エラー（先にDDLを実行してね）: ${err.message}`, true);
    }
  }

  function buildStandalone1Html(flow) {
    const nodes = getFlowNodes(flow);
    const seedRows = nodes.map((n) => {
      const meta = (flow.nodeMeta && flow.nodeMeta[n.id]) || { status: "未着手", assignee: "gemi_a", url: "", siteLabel: "", content: "" };
      return {
        task_id: n.id,
        task_name: n.name,
        node_type: n.type,
        status: meta.status || "未着手",
        assignee: meta.assignee || "gemi_a",
        site_label: meta.siteLabel || "",
        target_url: meta.url || "",
        task_content: meta.content || ""
      };
    });

    return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(flow.name)} — MYHOME BPMS</title>
  <link rel="stylesheet" href="https://unpkg.com/bpmn-js@18.3.1/dist/assets/diagram-js.css" />
  <link rel="stylesheet" href="https://unpkg.com/bpmn-js@18.3.1/dist/assets/bpmn-js.css" />
  <link rel="stylesheet" href="https://unpkg.com/bpmn-js@18.3.1/dist/assets/bpmn-font/css/bpmn.css" />
  <script src="https://unpkg.com/bpmn-js@18.3.1/dist/bpmn-modeler.development.js"><\/script>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0f172a; color: #e2e8f0; }
    header { padding: 10px 16px; background: #1e293b; border-bottom: 1px solid #334155; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 12px; padding: 12px; height: calc(100vh - 54px); }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; height: auto; } }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; min-height: 360px; overflow: auto; }
    #bpmn-canvas { flex: 1; background: #f8fafc; border-radius: 8px; min-height: 320px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { border-bottom: 1px solid #334155; padding: 6px; text-align: left; }
    th { color: #38bdf8; }
    button { background: #0d9488; color: #fff; border: none; border-radius: 6px; padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
    button.sub { background: #334155; }
    .bjs-powered-by { display: none !important; }
  </style>
</head>
<body>
  <header>
    <div><strong>🗺️ ${escapeHtml(flow.name)}</strong></div>
    <div style="display:flex; gap:6px;">
      <button id="btnExportXml" type="button" class="sub">📥 BPMN XML保存</button>
    </div>
  </header>
  <div class="grid">
    <div class="card">
      <div style="font-size:12px; font-weight:700; margin-bottom:6px;">🗺️ BPMN 2.0 (bpmn-js)</div>
      <div id="bpmn-canvas"></div>
    </div>
    <div class="card">
      <div style="font-size:12px; font-weight:700; margin-bottom:6px;">📋 プロセス内容</div>
      <div style="font-size:12px; color:#cbd5e1; margin-bottom:10px;">${escapeHtml(flow.description || "")}</div>
      <div style="font-size:12px; font-weight:700;">📌 タスク一覧</div>
      <table>
        <thead><tr><th>タスク</th><th>担当家族</th><th>サイト</th><th>内容</th><th>状態</th></tr></thead>
        <tbody>
          ${seedRows.map((r) => `<tr><td>${escapeHtml(r.task_name)}</td><td>${escapeHtml(r.assignee)}</td><td>${r.target_url ? `<a href="${escapeHtml(r.target_url)}" target="_blank" style="color:#38bdf8;">${escapeHtml(r.site_label || "開く")}</a>` : "-"}</td><td>${escapeHtml(r.task_content)}</td><td>${escapeHtml(r.status)}</td></tr>`).join("")}
        </tbody>
      </table>
    </div>
  </div>
  <script>
    const INITIAL_XML = ${JSON.stringify(flow.xml)};
    const modeler = new BpmnJS({ container: "#bpmn-canvas" });
    modeler.importXML(INITIAL_XML).then(() => modeler.get("canvas").zoom("fit-viewport")).catch(console.error);
    document.getElementById("btnExportXml").addEventListener("click", async () => {
      const { xml } = await modeler.saveXML({ format: true });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([xml], { type: "application/xml" }));
      a.download = "workflow.bpmn";
      a.click();
    });
  <\/script>
</body>
</html>`;
  }

  async function generateBpmnWithAi() {
    const promptInput = $("bpmnAiPromptInput");
    const desc = (promptInput?.value || "").trim();
    if (!desc) {
      setStatus("⚠️ 生成したい業務内容を入力してください（例: 見積→確認→承認→請求）", true);
      return;
    }
    if (!window.myhomePanelApi?.isAiConfigured?.()) {
      setStatus("⚠️ AIプロバイダ未設定のため、ローカルテンプレートからBPMフローを生成します");
    }

    const steps = desc.split(/[→\->＞,、\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
    if (steps.length < 2) {
      setStatus("⚠️ 「A → B → C」のように2ステップ以上で入力してね", true);
      return;
    }

    let x = 50;
    const shapes = [];
    const edges = [];
    const elements = [];
    const seqs = [];
    const meta = {};

    steps.forEach((label, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === steps.length - 1;
      const id = isFirst ? "Start_AI" : isLast ? "End_AI" : `Task_AI_${idx}`;
      const tag = isFirst ? "startEvent" : isLast ? "endEvent" : "task";
      const w = isFirst || isLast ? 36 : 110;
      const h = isFirst || isLast ? 36 : 80;
      const y = isFirst || isLast ? 102 : 80;

      const inc = idx > 0 ? `<bpmn:incoming>F_AI_${idx}</bpmn:incoming>` : "";
      const out = idx < steps.length - 1 ? `<bpmn:outgoing>F_AI_${idx + 1}</bpmn:outgoing>` : "";
      elements.push(`<bpmn:${tag} id="${id}" name="${escapeHtml(label)}">${inc}${out}</bpmn:${tag}>`);
      shapes.push(`<bpmndi:BPMNShape id="${id}_di" bpmnElement="${id}"><dc:Bounds x="${x}" y="${y}" width="${w}" height="${h}" /></bpmndi:BPMNShape>`);
      meta[id] = { status: isFirst ? "進行中" : "未着手", assignee: isFirst ? "ダーリン" : "gemi_a", url: "", siteLabel: "", content: `${label} を実施する。` };

      if (idx > 0) {
        const prevId = idx - 1 === 0 ? "Start_AI" : `Task_AI_${idx - 1}`;
        const fid = `F_AI_${idx}`;
        seqs.push(`<bpmn:sequenceFlow id="${fid}" sourceRef="${prevId}" targetRef="${id}" />`);
        edges.push(`<bpmndi:BPMNEdge id="${fid}_di" bpmnElement="${fid}"><di:waypoint x="${x - 40}" y="120" /><di:waypoint x="${x}" y="120" /></bpmndi:BPMNEdge>`);
      }
      x += w + 40;
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" id="Defs_AI" targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="Process_AI" isExecutable="false">
    ${elements.join("\n    ")}
    ${seqs.join("\n    ")}
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diag_AI"><bpmndi:BPMNPlane id="Plane_AI" bpmnElement="Process_AI">
    ${shapes.join("\n    ")}
    ${edges.join("\n    ")}
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`;

    const newFlow = {
      id: `flow_${Date.now()}`,
      name: `✨ ${steps[0]}〜${steps[steps.length - 1]}`,
      description: desc,
      ownerFamily: "gemi_mama",
      status: "稼働中",
      xml,
      nodeMeta: meta
    };
    flows.unshift(newFlow);
    activeFlowId = newFlow.id;
    selectedNode = null;
    saveFlows();
    renderFlowSelect();
    renderProcessSummary();
    postToSandbox("bpmn:loadXml", { xml: newFlow.xml });
    renderNodeInspector();
    renderTaskTable();
    syncTablesToMemoryOnly();
    setStatus(`✨ BPMNプロセス「${newFlow.name}」を生成したよ！`);
  }

  function mountUi() {
    const panel = $("panel-bpms") || $("panel-flow");
    if (!panel || $("myhomeBpmnFlowCard")) return;

    const card = document.createElement("div");
    card.id = "myhomeBpmnFlowCard";
    card.className = "card";
    card.style.cssText = "border-color:#0d9488; background:linear-gradient(180deg,#f0fdfa 0%,#ffffff 100%);";
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
        <h2 style="margin:0; color:#0f766e;">🗺️ MYHOME BPMS エディター (bpmn-js)</h2>
        <div style="display:flex; gap:4px; align-items:center;">
          <button id="bpmnToggleExpandBtn" type="button" class="btn btn-sub btn-xs">⛶ 拡大</button>
          <button id="bpmnSyncDuckBtn" type="button" class="btn btn-teal btn-xs" title="プロセスとタスクをDuckDBへ同期">🦆 DuckDB同期</button>
        </div>
      </div>

      <div style="display:flex; gap:4px; align-items:center; margin-top:6px; flex-wrap:wrap;">
        <select id="bpmnFlowSelect" style="flex:1; min-width:160px; font-size:11px;"></select>
        <button id="bpmnNewFlowBtn" type="button" class="btn btn-primary btn-xs">＋ 新規</button>
        <button id="bpmnExportXmlBtn" type="button" class="btn btn-sub btn-xs">📥 XML</button>
        <button id="bpmnGen1HtmlBtn" type="button" class="btn btn-teal btn-xs">📄 1HTML生成</button>
      </div>

      <div style="display:flex; gap:4px; align-items:center; margin-top:6px; flex-wrap:wrap;">
        <input id="bpmnAiPromptInput" type="text" placeholder="例: 履歴クロール → HTML分析 → Gemi相談 → 提案作成" style="flex:1; min-width:160px; font-size:11px;" />
        <button id="bpmnAiGenBtn" type="button" class="btn btn-teal btn-xs">✨ ステップから生成</button>
      </div>

      <!-- 📋 プロセス内容管理 -->
      <div style="margin-top:8px; padding:8px; border:1px solid #99f6e4; border-radius:8px; background:#fff;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px;">
          <strong style="font-size:11.5px; color:#0f766e;">📋 プロセス概要・内容</strong>
          <button id="bpmsSaveProcessBtn" type="button" class="btn btn-primary btn-xs">💾 プロセス保存</button>
        </div>
        <div style="display:grid; grid-template-columns: 1.4fr 1fr 90px; gap:4px; margin-bottom:5px;">
          <input id="bpmsProcessNameInput" type="text" placeholder="プロセス名" style="font-size:11px;" />
          <select id="bpmsProcessOwnerSelect" style="font-size:11px;" title="プロセス責任家族"></select>
          <select id="bpmsProcessStatusSelect" style="font-size:11px;">
            <option value="稼働中">稼働中</option>
            <option value="設計中">設計中</option>
            <option value="停止中">停止中</option>
            <option value="完了">完了</option>
          </select>
        </div>
        <textarea id="bpmsProcessDescInput" rows="2" placeholder="プロセスの内容・目的・業務ゴール..." style="width:100%; font-size:11px; margin-bottom:6px;"></textarea>
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; padding-top:5px; border-top:1px dashed #cbd5e1;">
          <div>
            <div style="font-size:9.5px; color:#0f766e; font-weight:700;">🎯 KGI 目標時間(分)</div>
            <input id="bpmsKgiMinutesInput" type="number" min="1" step="1" value="30" style="width:100%; font-size:11px;" />
          </div>
          <div>
            <div style="font-size:9.5px; color:#0f766e; font-weight:700;">🎯 KGI 目標完了率(%)</div>
            <input id="bpmsKgiSuccessInput" type="number" min="1" max="100" step="1" value="95" style="width:100%; font-size:11px;" />
          </div>
          <div>
            <div style="font-size:9.5px; color:#0f766e; font-weight:700;">🎯 KGI 自動化率(%)</div>
            <input id="bpmsKgiAutoInput" type="number" min="0" max="100" step="5" value="70" style="width:100%; font-size:11px;" />
          </div>
        </div>
      </div>

      <!-- BPMN.js キャンバス -->
      <div style="margin-top:8px; border:1px solid var(--border); border-radius:8px; overflow:hidden; background:#f8fafc;">
        <iframe id="bpmnSandboxFrame" src="sandbox_bpmn.html" style="width:100%; height:300px; border:0; display:block;"></iframe>
      </div>

      <!-- 🌳 KPI / KGI シミュレーション実行（森の全体ビュー） -->
      <div id="bpmsSimPanel" style="margin-top:8px; padding:8px; border:1px solid #f59e0b; border-radius:8px; background:linear-gradient(180deg,#fffbeb 0%,#ffffff 100%);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
          <strong style="font-size:11.5px; color:#b45309;">🌳 KPI / KGI シミュレーション（森の全体分析）</strong>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            <button id="bpmsSimRunBtn" type="button" class="btn btn-primary btn-xs" style="background:#d97706; border-color:#b45309;">▶️ シミュレーション実行</button>
            <button id="bpmsSimHistoryBtn" type="button" class="btn btn-sub btn-xs" title="拡張機能の実行履歴から実測傾向を取り込む">⚡ 履歴反映</button>
            <button id="bpmsSimAskGemiBtn" type="button" class="btn btn-teal btn-xs">🧠 森の作戦会議</button>
          </div>
        </div>
        <div id="bpmsSimResultBox" style="font-size:11px; color:#64748b;">
          「▶️ シミュレーション実行」を押すと、全ノードを順番に走査して <strong>KGI達成度・リードタイム・人/RPA/API比率・ボトルネック</strong> を測定します。
        </div>
      </div>

      <!-- 📌 選択タスク編集 -->
      <div id="bpmnNodeInspector" style="margin-top:8px; padding:8px; border:1px solid #99f6e4; border-radius:8px; background:#ffffff;"></div>

      <!-- 📋 タスクごと管理一覧 -->
      <div style="margin-top:8px; padding:8px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <strong style="font-size:11.5px; color:#334155;">📋 タスクごと管理一覧（家族・サイト・内容）</strong>
          <button id="bpmsRefreshTasksBtn" type="button" class="btn btn-sub btn-xs">🔄 更新</button>
        </div>
        <div id="bpmsTaskTableWrap" style="display:flex; flex-direction:column; gap:5px; max-height:260px; overflow-y:auto;"></div>
      </div>

      <!-- 🗄️ DB作成セット (DuckDB / Supabase / GSS+GAS) -->
      <div style="margin-top:8px; padding:8px; border:1px solid #93c5fd; border-radius:8px; background:linear-gradient(180deg,#eff6ff 0%,#ffffff 100%);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
          <strong style="font-size:11.5px; color:#1d4ed8;">🗄️ BPMS DB作成セット（DuckDB・Supabase・GSS+GAS）</strong>
        </div>
        <div style="display:flex; gap:4px; flex-wrap:wrap;">
          <button id="bpmsDbDuckBtn" type="button" class="btn btn-teal btn-xs">🦆 DuckDBへ保存</button>
          <button id="bpmsDbCopySbSqlBtn" type="button" class="btn btn-primary btn-xs">📋 Supabase DDLコピー</button>
          <button id="bpmsDbDlSbSqlBtn" type="button" class="btn btn-sub btn-xs">💾 .sql保存</button>
          <button id="bpmsDbPushSbBtn" type="button" class="btn btn-teal btn-xs">☁️ SBへ保存</button>
          <button id="bpmsDbCopyGasBtn" type="button" class="btn btn-sub btn-xs">📊 GSS+GASセットコピー</button>
          <button id="bpmsDbDlGasBtn" type="button" class="btn btn-sub btn-xs">💾 Code.gs保存</button>
        </div>
        <pre id="bpmsDbPreviewPre" style="display:none; margin:6px 0 0; padding:6px; background:#0f172a; color:#bae6fd; border-radius:6px; font-size:10px; max-height:130px; overflow:auto; white-space:pre-wrap;"></pre>
      </div>

      <div id="bpmn1HtmlDrawer" style="display:none; margin-top:8px; padding:8px; border:1px solid #99f6e4; border-radius:8px; background:#f0fdfa;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px; flex-wrap:wrap;">
          <strong style="font-size:11px; color:var(--teal-dark);">📄 bpmn-js × DuckDB 1HTML</strong>
          <div style="display:flex; gap:4px;">
            <button id="bpmn1HtmlGasupBtn" type="button" class="btn btn-teal btn-xs">🚀 gasupへ送る</button>
            <button id="bpmn1HtmlCopyBtn" type="button" class="btn btn-sub btn-xs">📋 コピー</button>
            <button id="bpmn1HtmlDlBtn" type="button" class="btn btn-primary btn-xs">💾 HTML保存</button>
          </div>
        </div>
        <pre id="bpmn1HtmlPreview" style="margin:0; padding:6px; background:#0f172a; color:#a7f3d0; border-radius:6px; font-size:10px; max-height:110px; overflow:auto; white-space:pre-wrap;"></pre>
      </div>

      <div id="bpmnFlowStatus" class="status-bar" style="margin-top:6px;">待機中</div>
    `;

    panel.insertBefore(card, panel.firstChild);
  }

  function bindEvents() {
    $("bpmnFlowSelect")?.addEventListener("change", (e) => {
      activeFlowId = e.target.value;
      selectedNode = null;
      const flow = getActiveFlow();
      if (flow) postToSandbox("bpmn:loadXml", { xml: flow.xml });
      renderProcessSummary();
      renderNodeInspector();
      renderTaskTable();
    });

    $("bpmsSaveProcessBtn")?.addEventListener("click", () => {
      const flow = getActiveFlow();
      if (!flow) return;
      flow.name = ($("bpmsProcessNameInput")?.value || "").trim() || flow.name;
      flow.description = ($("bpmsProcessDescInput")?.value || "").trim();
      flow.ownerFamily = $("bpmsProcessOwnerSelect")?.value || "gemi_mama";
      flow.status = $("bpmsProcessStatusSelect")?.value || "稼働中";
      flow.kgi = {
        targetMinutes: Math.max(1, Number($("bpmsKgiMinutesInput")?.value ?? 30)),
        targetSuccessRate: Math.min(100, Math.max(1, Number($("bpmsKgiSuccessInput")?.value ?? 95))),
        targetAutoRate: Math.min(100, Math.max(0, Number($("bpmsKgiAutoInput")?.value ?? 70)))
      };
      saveFlows();
      renderFlowSelect();
      syncTablesToMemoryOnly();
      setStatus(`💾 プロセス「${flow.name}」の内容を保存しました！`);
    });

    $("bpmsRefreshTasksBtn")?.addEventListener("click", () => {
      renderProcessSummary();
      renderNodeInspector();
      renderTaskTable();
    });

    $("bpmnToggleExpandBtn")?.addEventListener("click", () => {
      isExpanded = !isExpanded;
      const frame = $("bpmnSandboxFrame");
      const btn = $("bpmnToggleExpandBtn");
      if (frame) frame.style.height = isExpanded ? "520px" : "300px";
      if (btn) btn.textContent = isExpanded ? "🗗 縮小" : "⛶ 拡大";
    });

    $("bpmnNewFlowBtn")?.addEventListener("click", () => {
      const name = window.prompt("新しい業務プロセス名を入力してください", "🆕 新規業務プロセス");
      if (!name || !name.trim()) return;
      const base = PRESET_FLOWS[0];
      const nf = {
        id: `flow_${Date.now()}`,
        name: name.trim(),
        description: "",
        ownerFamily: "gemi_mama",
        status: "設計中",
        xml: base.xml,
        nodeMeta: {}
      };
      flows.unshift(nf);
      activeFlowId = nf.id;
      selectedNode = null;
      saveFlows();
      renderFlowSelect();
      renderProcessSummary();
      postToSandbox("bpmn:loadXml", { xml: nf.xml });
      renderNodeInspector();
      renderTaskTable();
      setStatus(`🆕 プロセス「${nf.name}」を作成しました`);
    });

    $("bpmnExportXmlBtn")?.addEventListener("click", () => {
      const flow = getActiveFlow();
      if (!flow) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([flow.xml], { type: "application/xml;charset=utf-8" }));
      a.download = `${flow.id}.bpmn`;
      a.click();
      setStatus("📥 BPMN 2.0 XML をダウンロードしました");
    });

    $("bpmnSyncDuckBtn")?.addEventListener("click", syncFlowToDuckDb);
    $("bpmsDbDuckBtn")?.addEventListener("click", syncFlowToDuckDb);
    $("bpmnAiGenBtn")?.addEventListener("click", generateBpmnWithAi);

    $("bpmsDbCopySbSqlBtn")?.addEventListener("click", async () => {
      const sql = buildSupabaseDdlSql();
      const pre = $("bpmsDbPreviewPre");
      if (pre) { pre.style.display = "block"; pre.textContent = sql; }
      try {
        await navigator.clipboard.writeText(sql);
        setStatus("📋 Supabase用 BPMS DDL（bpms_processes / bpms_tasks / bpms_task_logs）をコピーしたよ！");
      } catch (_) {}
    });

    $("bpmsDbDlSbSqlBtn")?.addEventListener("click", () => {
      const sql = buildSupabaseDdlSql();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([sql], { type: "text/sql;charset=utf-8" }));
      a.download = "myhome_bpms_supabase_ddl.sql";
      a.click();
      setStatus("💾 myhome_bpms_supabase_ddl.sql を保存しました！");
    });

    $("bpmsDbPushSbBtn")?.addEventListener("click", () => pushActiveFlowToSupabase());

    $("bpmsDbCopyGasBtn")?.addEventListener("click", async () => {
      const gs = buildGasSetupCode();
      const pre = $("bpmsDbPreviewPre");
      if (pre) { pre.style.display = "block"; pre.textContent = gs; }
      try {
        await navigator.clipboard.writeText(gs);
        setStatus("📋 GSS + GAS (3シート初期化 & API) Code.gs をコピーしたよ！");
      } catch (_) {}
    });

    $("bpmsDbDlGasBtn")?.addEventListener("click", () => {
      const gs = buildGasSetupCode();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([gs], { type: "text/plain;charset=utf-8" }));
      a.download = "myhome_bpms_Code.gs";
      a.click();
      setStatus("💾 myhome_bpms_Code.gs を保存しました！");
    });

    $("bpmnGen1HtmlBtn")?.addEventListener("click", () => {
      const flow = getActiveFlow();
      if (!flow) return;
      lastGenerated1Html = buildStandalone1Html(flow);
      const drawer = $("bpmn1HtmlDrawer");
      const pre = $("bpmn1HtmlPreview");
      if (drawer) drawer.style.display = "block";
      if (pre) pre.textContent = lastGenerated1Html.slice(0, 1200) + "\n... (以下省略)";
      setStatus("📄 bpmn-js × 1HTML を生成しました！");
    });

    $("bpmn1HtmlCopyBtn")?.addEventListener("click", async () => {
      if (!lastGenerated1Html) return;
      try {
        await navigator.clipboard.writeText(lastGenerated1Html);
        setStatus("📋 1HTML をコピーしました");
      } catch (_) {}
    });

    $("bpmn1HtmlDlBtn")?.addEventListener("click", () => {
      if (!lastGenerated1Html) return;
      const flow = getActiveFlow();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([lastGenerated1Html], { type: "text/html;charset=utf-8" }));
      a.download = `${flow?.id || "myhome_bpmn"}_1html.html`;
      a.click();
      setStatus("💾 1HTML ファイルを保存しました");
    });

    $("bpmn1HtmlGasupBtn")?.addEventListener("click", () => {
      if (!lastGenerated1Html) return;
      if (window.myhomeGasUp && typeof window.myhomeGasUp.openGasUpModal === "function") {
        window.myhomeGasUp.openGasUpModal({
          fileName: "bpmn_workflow_poc",
          fileType: "HTML",
          code: lastGenerated1Html
        });
      } else {
        setStatus("⚠️ gasup モジュールが見つかりません", true);
      }
    });


    $("bpmsSimRunBtn")?.addEventListener("click", runBpmsKpiSimulation);
    $("bpmsSimHistoryBtn")?.addEventListener("click", () => {
      const flow = getActiveFlow();
      if (!flow) return;
      const report = computeSimulationMetrics(flow);
      lastSimReport = report;
      renderSimulationReport(report);
      setStatus(`⚡ 履歴ログ(${report.historyStats.execCount}件)を反映して再計算しました`);
    });
    $("bpmsSimAskGemiBtn")?.addEventListener("click", askGemiAboutSimulation);

    window.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (!msg || msg.source !== "myhome-bpmn-sandbox") return;
      if (msg.type === "bpmn:ready") {
        sandboxReady = true;
        const flow = getActiveFlow();
        if (flow) postToSandbox("bpmn:loadXml", { xml: flow.xml });
      } else if (msg.type === "bpmn:nodesParsed") {
        parsedNodes = (msg.payload && msg.payload.nodes) || [];
        renderTaskTable();
      } else if (msg.type === "bpmn:elementSelected") {
        selectedNode = msg.payload || null;
        renderNodeInspector();
        renderTaskTable();
      } else if (msg.type === "bpmn:changed") {
        const flow = getActiveFlow();
        if (flow && msg.payload && msg.payload.xml) {
          flow.xml = msg.payload.xml;
          if (Array.isArray(msg.payload.nodes)) parsedNodes = msg.payload.nodes;
          saveFlows();
          renderTaskTable();
        }
      }
    });
  }


  let lastSimReport = null;
  let simRunning = false;

  function inferNodeKpi(node, rawMeta) {
    if (rawMeta && rawMeta.kpi && rawMeta.kpi.actorType) {
      return {
        actorType: rawMeta.kpi.actorType,
        avgMin: Number(rawMeta.kpi.avgMin ?? 5),
        errorRate: Number(rawMeta.kpi.errorRate ?? 5),
        costYen: Number(rawMeta.kpi.costYen ?? 50)
      };
    }
    const name = String(node?.name || "");
    const type = String(node?.type || "task");
    let actorType = "human";
    if (type === "serviceTask" || type === "scriptTask" || /api|gas|workflow|duckdb|supabase|自動|同期/i.test(name)) {
      actorType = "api";
    } else if (/rpa|クロール|自動入力|スキャン/i.test(name)) {
      actorType = "rpa";
    } else if (type === "startEvent" || type === "endEvent") {
      actorType = "api";
    }
    const defaults = {
      human: { avgMin: 12, errorRate: 12, costYen: 300 },
      rpa: { avgMin: 2.5, errorRate: 6, costYen: 40 },
      api: { avgMin: 0.5, errorRate: 1, costYen: 5 }
    };
    const d = defaults[actorType];
    return { actorType, avgMin: d.avgMin, errorRate: d.errorRate, costYen: d.costYen };
  }

  function readExecutionHistoryStats() {
    try {
      const rawExec = localStorage.getItem("myhome_exec_history_v1");
      const execList = rawExec ? JSON.parse(rawExec) : [];
      const rawSite = localStorage.getItem("myhome_site_history_v1");
      const siteList = rawSite ? JSON.parse(rawSite) : [];
      return {
        execCount: Array.isArray(execList) ? execList.length : 0,
        siteCount: Array.isArray(siteList) ? siteList.length : 0,
        rpaCount: Array.isArray(execList) ? execList.filter((x) => /rpa/i.test(String(x.type || x.kind || ""))).length : 0,
        apiCount: Array.isArray(execList) ? execList.filter((x) => /api|gas|sql|workflow/i.test(String(x.type || x.kind || ""))).length : 0
      };
    } catch (_) {
      return { execCount: 0, siteCount: 0, rpaCount: 0, apiCount: 0 };
    }
  }

  function computeSimulationMetrics(flow) {
    const nodes = getFlowNodes(flow);
    const kgi = flow.kgi || { targetMinutes: 30, targetSuccessRate: 95, targetAutoRate: 70 };
    let totalMinutes = 0;
    let totalCost = 0;
    let passProb = 1.0;
    const actorCounts = { human: 0, rpa: 0, api: 0 };
    const actorMinutes = { human: 0, rpa: 0, api: 0 };
    const steps = [];

    nodes.forEach((n, idx) => {
      const rawMeta = (flow.nodeMeta && flow.nodeMeta[n.id]) || {};
      const kpi = inferNodeKpi(n, rawMeta);
      const stepImpact = kpi.avgMin * (1 + kpi.errorRate / 100);
      totalMinutes += stepImpact;
      totalCost += kpi.costYen;
      passProb *= Math.max(0.01, 1 - kpi.errorRate / 100);
      actorCounts[kpi.actorType] = (actorCounts[kpi.actorType] || 0) + 1;
      actorMinutes[kpi.actorType] = (actorMinutes[kpi.actorType] || 0) + stepImpact;

      steps.push({
        index: idx + 1,
        id: n.id,
        name: n.name || n.id,
        assignee: rawMeta.assignee || "gemi_a",
        actorType: kpi.actorType,
        avgMin: kpi.avgMin,
        errorRate: kpi.errorRate,
        costYen: kpi.costYen,
        impactScore: stepImpact + kpi.errorRate * 0.5
      });
    });

    const totalNodes = Math.max(1, steps.length);
    const successRate = Math.round(passProb * 1000) / 10;
    const autoCount = (actorCounts.rpa || 0) + (actorCounts.api || 0);
    const autoRate = Math.round((autoCount / totalNodes) * 100);
    const bottleneck = steps.slice().sort((a, b) => b.impactScore - a.impactScore)[0] || null;
    const savedIfApiMin = bottleneck ? Math.max(0, Math.round((bottleneck.avgMin * (1 + bottleneck.errorRate / 100) - 0.5) * 10) / 10) : 0;

    const kgiPass =
      totalMinutes <= (kgi.targetMinutes || 30) &&
      successRate >= (kgi.targetSuccessRate || 95) &&
      autoRate >= (kgi.targetAutoRate || 70);

    return {
      flowName: flow.name || flow.id,
      kgi,
      kgiPass,
      totalMinutes: Math.round(totalMinutes * 10) / 10,
      successRate,
      autoRate,
      totalCost: Math.round(totalCost),
      actorCounts,
      actorMinutes,
      bottleneck,
      savedIfApiMin,
      steps,
      historyStats: readExecutionHistoryStats()
    };
  }

  function renderSimulationReport(report) {
    const box = $("bpmsSimResultBox");
    if (!box || !report) return;
    const totalN = Math.max(1, report.steps.length);
    const hPct = Math.round((report.actorCounts.human / totalN) * 100);
    const rPct = Math.round((report.actorCounts.rpa / totalN) * 100);
    const aPct = Math.max(0, 100 - hPct - rPct);

    const badge = report.kgiPass
      ? `<span style="padding:2px 8px; border-radius:999px; background:#dcfce7; color:#166534; font-weight:800; font-size:10.5px;">🌟 KGI 達成見込み</span>`
      : `<span style="padding:2px 8px; border-radius:999px; background:#fee2e2; color:#b91c1c; font-weight:800; font-size:10.5px;">⚠️ KGI ギャップあり</span>`;

    const bnHtml = report.bottleneck
      ? `<div style="margin-top:6px; padding:6px 8px; border-radius:6px; background:#fef2f2; border:1px solid #fecaca; color:#991b1b; font-size:10.5px;">
           🔥 <strong>ボトルネック Top1:</strong> ${escapeHtml(report.bottleneck.name)}
           （${report.bottleneck.actorType === "human" ? "👤人間" : report.bottleneck.actorType === "rpa" ? "🤖RPA" : "⚡API"} / ${report.bottleneck.avgMin}分 / 不備${report.bottleneck.errorRate}%）
           <div style="margin-top:2px; color:#b45309;">💡 ここを ⚡API / Workflow 化すると <strong>約 ${report.savedIfApiMin} 分短縮</strong> できます！</div>
         </div>`
      : "";

    const traceHtml = report.steps
      .map((s) => {
        const icon = s.actorType === "human" ? "👤" : s.actorType === "rpa" ? "🤖" : "⚡";
        const isBn = report.bottleneck && report.bottleneck.id === s.id;
        return `<div style="display:flex; justify-content:space-between; gap:6px; padding:2px 4px; border-bottom:1px solid #f1f5f9; ${isBn ? "background:#fef2f2; font-weight:700;" : ""}">
          <span>${s.index}. ${icon} ${escapeHtml(s.name)} <span style="color:#64748b;">(${escapeHtml(s.assignee)})</span></span>
          <span>${s.avgMin}分 / 不備${s.errorRate}%</span>
        </div>`;
      })
      .join("");

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px; margin-bottom:6px;">
        ${badge}
        <span style="font-size:10px; color:#64748b;">履歴ログ参照: 実行${report.historyStats.execCount}件 / サイト${report.historyStats.siteCount}件</span>
      </div>
      <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:4px; text-align:center;">
        <div style="padding:5px; background:#fff; border:1px solid #e2e8f0; border-radius:6px;">
          <div style="font-size:9px; color:#64748b;">総時間 (目標${report.kgi.targetMinutes}分)</div>
          <div style="font-size:12.5px; font-weight:800; color:${report.totalMinutes <= report.kgi.targetMinutes ? "#0f766e" : "#dc2626"};">${report.totalMinutes}分</div>
        </div>
        <div style="padding:5px; background:#fff; border:1px solid #e2e8f0; border-radius:6px;">
          <div style="font-size:9px; color:#64748b;">完了率 (目標${report.kgi.targetSuccessRate}%)</div>
          <div style="font-size:12.5px; font-weight:800; color:${report.successRate >= report.kgi.targetSuccessRate ? "#0f766e" : "#dc2626"};">${report.successRate}%</div>
        </div>
        <div style="padding:5px; background:#fff; border:1px solid #e2e8f0; border-radius:6px;">
          <div style="font-size:9px; color:#64748b;">自動化 (目標${report.kgi.targetAutoRate}%)</div>
          <div style="font-size:12.5px; font-weight:800; color:${report.autoRate >= report.kgi.targetAutoRate ? "#0f766e" : "#d97706"};">${report.autoRate}%</div>
        </div>
        <div style="padding:5px; background:#fff; border:1px solid #e2e8f0; border-radius:6px;">
          <div style="font-size:9px; color:#64748b;">コスト/回</div>
          <div style="font-size:12.5px; font-weight:800; color:#334155;">¥${report.totalCost}</div>
        </div>
      </div>
      <div style="margin-top:6px;">
        <div style="display:flex; justify-content:space-between; font-size:9.5px; color:#475569; margin-bottom:2px;">
          <span>👤 人間 ${hPct}% (${report.actorCounts.human})</span>
          <span>🤖 RPA ${rPct}% (${report.actorCounts.rpa})</span>
          <span>⚡ API ${aPct}% (${report.actorCounts.api})</span>
        </div>
        <div style="display:flex; height:8px; border-radius:999px; overflow:hidden; background:#e2e8f0;">
          <div style="width:${hPct}%; background:#f97316;" title="人間"></div>
          <div style="width:${rPct}%; background:#3b82f6;" title="RPA"></div>
          <div style="width:${aPct}%; background:#10b981;" title="API"></div>
        </div>
      </div>
      ${bnHtml}
      <details style="margin-top:6px; font-size:10px;">
        <summary style="cursor:pointer; color:#475569; font-weight:700;">🪵 ステップ実行トレース (${report.steps.length}ノード)</summary>
        <div style="margin-top:4px; max-height:110px; overflow-y:auto; background:#fff; border:1px solid #e2e8f0; border-radius:6px; padding:4px;">
          ${traceHtml}
        </div>
      </details>
    `;
  }

  async function runBpmsKpiSimulation() {
    if (simRunning) return;
    const flow = getActiveFlow();
    if (!flow) return;
    simRunning = true;
    const btn = $("bpmsSimRunBtn");
    if (btn) btn.disabled = true;

    const report = computeSimulationMetrics(flow);
    lastSimReport = report;
    postToSandbox("bpmn:simClear");

    for (const step of report.steps) {
      setStatus(`▶️ シミュ実行中 (${step.index}/${report.steps.length}): ${step.name}`);
      postToSandbox("bpmn:simHighlight", { nodeId: step.id, isBottleneck: false });
      await new Promise((r) => setTimeout(r, 380));
    }

    if (report.bottleneck) {
      postToSandbox("bpmn:simHighlight", {
        nodeId: report.bottleneck.id,
        isBottleneck: true,
        keepBottleneck: true
      });
    }

    renderSimulationReport(report);
    setStatus(
      report.kgiPass
        ? `🌟 シミュレーション完了: 総時間 ${report.totalMinutes}分 / 完了率 ${report.successRate}% (KGI達成)`
        : `⚠️ シミュレーション完了: ボトルネック「${report.bottleneck?.name || "-"}」で改善余地あり`
    );
    simRunning = false;
    if (btn) btn.disabled = false;
  }

  function askGemiAboutSimulation() {
    const flow = getActiveFlow();
    if (!flow) return;
    const report = lastSimReport || computeSimulationMetrics(flow);
    const promptText = [
      `【BPMS 森の作戦会議：KPI / KGI シミュレーション結果】`,
      `プロセス: ${report.flowName}`,
      `🎯 KGI目標: ${report.kgi.targetMinutes}分以内 / 完了率${report.kgi.targetSuccessRate}%以上 / 自動化率${report.kgi.targetAutoRate}%以上`,
      `📊 実測・予測: 総時間 ${report.totalMinutes}分 / 推定完了率 ${report.successRate}% / 自動化率 ${report.autoRate}% / コスト ¥${report.totalCost}`,
      `👥 主体比率: 人間 ${report.actorCounts.human}件 / RPA ${report.actorCounts.rpa}件 / API ${report.actorCounts.api}件`,
      report.bottleneck
        ? `🔥 ボトルネックTop1: ${report.bottleneck.name} (${report.bottleneck.actorType}, ${report.bottleneck.avgMin}分, 不備${report.bottleneck.errorRate}%) → API化で${report.savedIfApiMin}分短縮可能`
        : "",
      `このシミュレーション結果をもとに、どこを人・RPA・APIのどれに寄せれば森全体（KGI）が良くなるか、操作の問題点と改善案を一緒に推論して！`
    ]
      .filter(Boolean)
      .join("\n");

    const chatInput = document.getElementById("chatInput");
    if (chatInput) {
      chatInput.value = promptText;
      chatInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const chatTabBtn = document.querySelector('[data-tab="chat"], button[data-tab-target="chat"]');
    if (chatTabBtn) chatTabBtn.click();
    setStatus("🧠 シミュレーション結果を Gemi チャットへセットしたよ！");
  }

  function refresh() {
    refreshAppSheetProfilesCache().then(() => { if (selectedNode) renderNodeInspector(); });
    renderFlowSelect();
    renderProcessSummary();
    renderNodeInspector();
    renderTaskTable();
  }

  window.myhomeBpmsPlugin = {
    refresh,
    getFlows: () => flows,
    getActiveFlow,
    syncFlowToDuckDb,
    buildSupabaseDdlSql,
    buildGasSetupCode
  };

  function boot() {
    flows = loadFlows();
    if (flows[0]) activeFlowId = flows[0].id;
    mountUi();
    bindEvents();
    refresh();
    setTimeout(syncTablesToMemoryOnly, 500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
