/** --- WEB APP & GSS SIDEBAR HOSTING --- **/

/**
 * Serves the HTML UI when users visit the web app URL.
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Support Quick Portal')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Opens the same HTML UI in a Google Spreadsheet sidebar.
 */
function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Support Quick Portal');
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * Called by the Web App / Sidebar form. It calls the Workspace Studio API.
 */
function submitTicketToStudio(title, description) {
  const props = PropertiesService.getUserProperties();
  const notifyUri = props.getProperty('notifyUri');
  const triggerId = props.getProperty('triggerId');

  if (!notifyUri || !triggerId) {
    throw new Error('Trigger URL missing! Make sure the flow is enabled in Workspace Studio.');
  }

  // Use ScriptApp.getOAuthToken() (requires the workspace.studio.trigger scope in manifest)
  const token = ScriptApp.getOAuthToken();
  const requestId = Utilities.getUuid();

  const payload = {
    "name": "triggers/" + triggerId,
    "outputs": {
      "ticketTitle": { "stringValues": [title] },
      "ticketDescription": { "stringValues": [description] }
    },
    "requestId": requestId
  };

  const options = {
    "method": "POST",
    "contentType": "application/json",
    "headers": { "Authorization": "Bearer " + token },
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };

  const response = UrlFetchApp.fetch(notifyUri, options);
  if (response.getResponseCode() !== 200) {
    console.error(response.getContentText());
    throw new Error('Workspace Studio API Error: ' + response.getResponseCode());
  }

  return 'Ticket successfully routed to Workspace Studio!';
}

/** --- STARTER LOGIC --- **/

function onConfigTrigger() {
  const section = CardService.newCardSection()
    .setHeader("Configure Web App Starter")
    .addWidget(CardService.newTextParagraph().setText("Ready to go! Once you enable this flow, deploy your Apps Script project as a Web App to submit tickets."));
  return CardService.newCardBuilder().addSection(section).build();
}

function onManageTrigger(event) {
  console.log('onManageTrigger event:', JSON.stringify(event, null, 2));
  const triggerCreation = event.workflow && event.workflow.triggerCreation;
  const triggerDeletion = event.workflow && event.workflow.triggerDeletion;
  const props = PropertiesService.getUserProperties();

  if (triggerCreation) {
    const notifyUri = triggerCreation.notifyUri || `https://workspacestudio.googleapis.com/v1/triggers/${triggerCreation.triggerId}:fire`;
    props.setProperty('notifyUri', notifyUri);
    props.setProperty('triggerId', triggerCreation.triggerId);
    console.log('Saved notifyUri:', notifyUri, 'triggerId:', triggerCreation.triggerId);
  } else if (triggerDeletion) {
    console.log('Deleting trigger properties');
    props.deleteProperty('notifyUri');
    props.deleteProperty('triggerId');
  } else {
    console.log('Neither triggerCreation nor triggerDeletion found');
  }
}

/** --- ACTION STEP 1: DETECT URGENCY --- **/

function onConfigUrgency() {
  const input = CardService.newTextInput()
    .setFieldName("ticketDescription")
    .setTitle("Source Description")
    .setHint('Select the description variable outputted by the starter')
    .setHostAppDataSource(
      CardService.newHostAppDataSource().setWorkflowDataSource(
        CardService.newWorkflowDataSource().setIncludeVariables(true)
      )
    );

  const section = CardService.newCardSection()
    .setHeader("Urgency Detector Step")
    .addWidget(input);

  return CardService.newCardBuilder().addSection(section).build();
}

function onExecuteUrgency(event) {
  let description = "";
  try {
    const vals = event.workflow.actionInvocation.inputs["ticketDescription"].stringValues;
    description = (Array.isArray(vals) && vals.length > 0) ? String(vals[0]) : "";
  } catch (e) {}

  const urgentKeywords = ['urgent', 'crash', 'broken', 'down', 'fire'];
  let urgencyLevel = 'Normal';
  if (urgentKeywords.some(keyword => description.toLowerCase().includes(keyword))) {
    urgencyLevel = 'High';
  }

  return outputVariables({
    "urgencyLevel": AddOnsResponseService.newVariableData().addStringValue(urgencyLevel)
  });
}

/** --- ACTION STEP 2: ASK GEMI & SAVE --- **/

function onConfigAskGemi() {
  const input = CardService.newTextInput()
    .setFieldName("promptText")
    .setTitle("Input / Workflow Output")
    .setHint('Bind ticketDescription or output from a previous step')
    .setHostAppDataSource(
      CardService.newHostAppDataSource().setWorkflowDataSource(
        CardService.newWorkflowDataSource().setIncludeVariables(true)
      )
    );

  const section = CardService.newCardSection()
    .setHeader("Ask Gemi & Save Step")
    .addWidget(input);

  return CardService.newCardBuilder().addSection(section).build();
}

function onExecuteAskGemi(event) {
  let inputText = "";
  try {
    const vals = event.workflow.actionInvocation.inputs["promptText"].stringValues;
    inputText = (Array.isArray(vals) && vals.length > 0) ? String(vals[0]) : "";
  } catch (e) {}

  const scriptProps = PropertiesService.getScriptProperties();
  const geminiKey = scriptProps.getProperty("GEMINI_API_KEY");

  // 1. GEMINI_API_KEY が設定されていれば Gemini API に問い合わせ
  let reply = inputText;
  if (geminiKey && inputText) {
    reply = callGeminiQuick_(geminiKey, inputText);
  }

  // 2. LOG_SPREADSHEET_ID が設定されていれば GSS の先頭シートに記録
  const ssId = scriptProps.getProperty("LOG_SPREADSHEET_ID");
  if (ssId) {
    try {
      const ss = SpreadsheetApp.openById(ssId);
      const sheet = ss.getSheets()[0];
      if (sheet) {
        sheet.appendRow([new Date(), inputText, reply]);
      }
    } catch (e) {
      console.error("GSS write skipped:", e);
    }
  }

  // 3. SUPABASE_URL & KEY が設定されていれば Supabase (chat_history) に記録
  const sbUrl = (scriptProps.getProperty("SUPABASE_URL") || "").replace(/\/+$/, "");
  const sbKey = scriptProps.getProperty("SUPABASE_SERVICE_ROLE_KEY") || scriptProps.getProperty("SUPABASE_ANON_KEY") || "";
  if (sbUrl && sbKey && reply) {
    try {
      UrlFetchApp.fetch(`${sbUrl}/rest/v1/chat_history`, {
        method: "post",
        contentType: "application/json",
        headers: {
          "apikey": sbKey,
          "Authorization": `Bearer ${sbKey}`,
          "Prefer": "return=minimal"
        },
        payload: JSON.stringify({ role: "assistant", content: reply }),
        muteHttpExceptions: true
      });
    } catch (e) {
      console.error("Supabase write skipped:", e);
    }
  }

  return outputVariables({
    "gemiReply": AddOnsResponseService.newVariableData().addStringValue(String(reply || ""))
  });
}

function callGeminiQuick_(apiKey, promptText) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = {
    contents: [{ parts: [{ text: "次の内容に日本語で簡潔に回答・要約してください:\n" + promptText }] }]
  };
  const res = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) {
    console.error("Gemini API error:", res.getContentText());
    return `[Gemini Error ${res.getResponseCode()}] ${promptText}`;
  }
  const data = JSON.parse(res.getContentText() || "{}");
  return (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || promptText;
}

/** --- HELPER --- **/

function outputVariables(variableDataMap) {
  const workflowAction = AddOnsResponseService.newReturnOutputVariablesAction()
    .setVariableDataMap(variableDataMap);
  const hostAppAction = AddOnsResponseService.newHostAppAction()
    .setWorkflowAction(workflowAction);
  return AddOnsResponseService.newRenderActionBuilder()
    .setHostAppAction(hostAppAction)
    .build();
}
