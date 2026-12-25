sap.ui.define(
  [
    "aaic/cockpit/controller/BaseController",
    "aaic/cockpit/controller/Chat",
    "sap/ui/core/UIComponent",
    "sap/ui/core/Messaging",
    "sap/ui/core/message/Message",
	  "sap/ui/core/message/MessageType",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment"
  ], (BaseController, Chat, UIComponent, Messaging, Message, MessageType, MessageBox, Fragment) => {
    "use strict";

    return BaseController.extend("aaic.cockpit.controller.App", {

      _remainingTextTemplate: "",

      onInit() {

        const view = this.getView();

        const sidePanel = view.byId("_IDAppSidePanel");

        const selectApiControl = view.byId("_IDAppSelectApi");

        const sideNavigation = view.byId("_IDAppSideNavigation");

        const ownerComponent = this.getOwnerComponent();

        const resourceBundle = ownerComponent.getModel("i18n").getResourceBundle();

        if (sideNavigation) {
          ownerComponent.setSideNavigation(sideNavigation);
        }
        
        if (selectApiControl) {
          Chat.setSelectApiControl(selectApiControl);
        }

        Chat.setSidePanel(sidePanel);

        Chat.setResourceBundle(resourceBundle);

        const model = ownerComponent.getModel("settings");

        const modelData = model.getData();

        if (modelData.DefaultAPI) {
          Chat.api = modelData.DefaultAPI;
        }

        if (modelData.DefaultAgentId) {
          Chat.agentId = modelData.DefaultAgentId;
        }

      },

      onBeforeRendering() {

        this._loadNavigation();

        const ownerComponent = this.getOwnerComponent();

        // The version may arrive only after the page is displayed
        ownerComponent._versionCheck.then(() => {

          const button = this.byId("_IDAppOverflowToolbarButtonVersionCheck");

          if (button && ownerComponent._versionCheckWarning !== "") {
            button.setVisible(true);
          }

        });
                
      },

      onAfterRenderingHTMLControl: function (event) {

        Chat.addWelcomeMessage();

        const view = this.getView();

        const resourceBundle = view.getModel("i18n").getResourceBundle();

        this._remainingTextTemplate = resourceBundle.getText("remainingTextTemplate");

        const selectApi = view.byId("_IDAppSelectApi");

        if (selectApi) {
          selectApi.setSelectedKey(Chat.api);
        }

        const textApiKey = view.byId("_IDAppTextApiKey");

        if (textApiKey) {
          textApiKey.setValue(Chat.apiKey);
        }

        const textAgentId = view.byId("_IDAppTextAgentId");

        if (textAgentId) {
          textAgentId.setValue(Chat.agentId);
        }

        const textArea = view.byId("_IDAppTextAreaUserPrompt");
       
        if (textArea) {
          textArea.detachBrowserEvent("paste", this._onTextAreaPaste);
          textArea.attachBrowserEvent("paste", this._onTextAreaPaste);

          textArea.detachBrowserEvent("dragover", this._onTextAreaDragOver);
          textArea.attachBrowserEvent("dragover", this._onTextAreaDragOver);

          textArea.detachBrowserEvent("dragleave", this._onTextAreaDragLeave);
          textArea.attachBrowserEvent("dragleave", this._onTextAreaDragLeave);          

          textArea.detachBrowserEvent("drop", this._onTextAreaDrop);
          textArea.attachBrowserEvent("drop", this._onTextAreaDrop);
        }
      
      },

      onSidePanelToggle: async function (event) {

        await this._loadApis();

        Chat.resumeChat();

      },

      onSideNavButtonPress: function () {

        const toolPage = this.byId("_IDAppToolPage");

        const sideExpanded = toolPage.getSideExpanded();

        toolPage.setSideExpanded(!sideExpanded);

      },

      onItemSelect: function (event) {

        const router = UIComponent.getRouterFor(this);

        const ownerComponent = this.getOwnerComponent();

        switch (event.getSource().getSelectedKey()) {

          case "home":
            ownerComponent.setOnHoldNavigation("RouteMain");
            break;

          case "apis":
            ownerComponent.setOnHoldNavigation();
            break;

          case "openai-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "OPENAI" });
            break;

          case "anthropic-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "ANTHROPIC" });
            break;

          case "google-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "GOOGLE" });
            break;

          case "mistral-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "MISTRAL" });
            break;

          case "ollama-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "OLLAMA" });
            break;  

          case "sap_ai_core-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "SAP_AI_CORE" });
            break;  
          
          case "deepseek-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "DEEPSEEK" });
            break;  
          
          case "moonshot-api":
            ownerComponent.setOnHoldNavigation("RouteApi", { id: "MOONSHOT" });
            break; 
            
          case "all-apis":
            ownerComponent.setOnHoldNavigation("RouteApis");
            break;

          case "agents":
            ownerComponent.setOnHoldNavigation("RouteAgents");
            break;

          case "tools":
            ownerComponent.setOnHoldNavigation("RouteTools");
            break;

          case "documents":
            ownerComponent.setOnHoldNavigation("RouteDocuments");
            break;

          case "tasks":
            ownerComponent.setOnHoldNavigation("RouteTasks");
            break;
          
          case "taskflows":
            ownerComponent.setOnHoldNavigation("RouteTaskflows");
            break;

          case "chats":
            ownerComponent.setOnHoldNavigation("RouteChats");
            break;

          case "logs":
            ownerComponent.setOnHoldNavigation("RouteLogs");
            break;

          case "async-tasks":
            ownerComponent.setOnHoldNavigation("RouteAsyncTasks");
            break;

          case "documentation":
            window.open("https://github.com/christianjianelli/yaai_cockpit");  
            break;

          case "bug":
            window.open("https://github.com/christianjianelli/yaai_cockpit/issues/new");  
            break;
          
          case "idea":
            window.open("https://github.com/christianjianelli/yaai_cockpit/discussions");  
            break;
            
          default:
            break;
        }
        
        const preventDataLoss = ownerComponent.preventDataLoss();

        if (preventDataLoss === true) {
          return;
        } else {

          const onHoldNavigation = ownerComponent.getOnHoldNavigation();

          if (onHoldNavigation.route === "") {
            return;
          } 

          router.navTo(onHoldNavigation.route, onHoldNavigation.params);

        }
      },

      onSend: async function (event) {

        const view = this.getView();

        const textArea = view.byId("_IDAppTextAreaUserPrompt");

        const userPrompt = textArea.getValue();

        if (userPrompt === "") {
          return;
        }

        const selectApi = view.byId("_IDAppSelectApi");

        const api = selectApi.getSelectedKey();

        if (api === "") {
          return;
        }

        const textApiKey = view.byId("_IDAppTextApiKey");

        const apiKey = textApiKey.getValue();

        const textAgentId = view.byId("_IDAppTextAgentId");

        const agentId = textAgentId.getValue();

        // Disable the buttons before waiting, otherwise a double-click sends the message twice
        const buttonsIds = ["_IDAppButtonRefresh", "_IDAppButtonSend", "_IDAppButtonClear", "_IDAppButtonNewChat"];

        for (const buttonId of buttonsIds) {
          const button = view.byId(buttonId);  
          button.setEnabled(false);
        }

        textArea.setValue("");

        textArea.fireLiveChange();

        await new Promise(resolve => setTimeout(resolve, 300));

        const stopButton = view.byId("_IDAppButtonStop");

        stopButton.setVisible(true);

        // Send User Prompt
        const sent = await Chat.sendUserPromptAsync(userPrompt, api, apiKey, agentId);

        if (!sent) {

          // Give the prompt back, before anything typed in the meantime
          const newText = textArea.getValue();

          textArea.setValue(newText === "" ? userPrompt : userPrompt + "\n" + newText);

          textArea.fireLiveChange();

        }

        for (const buttonId of buttonsIds) {
          const button = view.byId(buttonId);  
          button.setEnabled(true);
        }

        stopButton.setVisible(false);
        
      },

      onRefresh: async function (event) {

        if (Chat.chatId === "") {
          return;
        }

        Chat.resumeChat();

      },

      onClear: function (event) {

        const view = this.getView();

        const textArea = view.byId("_IDAppTextAreaUserPrompt");

        textArea.setValue("");

        textArea.fireLiveChange();

      },

      onNewChat: function (event) {

        this.onClear(event);

        Chat.clear();

        this._applyChatDefaults();

        const view = this.getView();

        const button = view.byId("_IDAppButtonSend");

        button.setEnabled(true);

      },

      onSelectApiChange: function (event) {

        const select = event.getSource();

        Chat.api = select.getSelectedKey();

      },

      onTextApiKeyChange: function (event) {

        const text = event.getSource();

        Chat.apiKey = text.getValue();

      },

      onTextAgentIdChange: function (event) {

        const text = event.getSource();

        Chat.agentId = text.getValue();

      },

      onUserPromptLiveChange: function (event) {

        const textArea = event.getSource();

        const maxLength = textArea.getMaxLength();

        const userPrompt = textArea.getValue();

        const view = this.getView();

        const remainingLength = maxLength - userPrompt.length;

        const remainingLengthText = view.byId("_IDAppTextUserPromptRemainingLength");

        //remainingLengthText.setText( remainingLength + ' of ' + maxLength + ' remaining' );

        remainingLengthText.setText(this._remainingTextTemplate.replace("&1", remainingLength.toString()).replace("&2", maxLength.toString()));

      },

      onDisplayUserInfo: async function (event) {
        
        // Create popover lazily
        this.UserInfoPopover ??= await this.loadFragment({
          name: "aaic.cockpit.fragment.UserInfo",
          controller: this
        });

			  this.UserInfoPopover.openBy(event.getSource());

      },

      onCloseUserInfo: function(event) {
        this.UserInfoPopover.close();
			},

      onDisplayUserSettings: async function (event) {

        const settingsButton = event.getSource();

        await this._loadApis();
        
        // Create popover lazily
        this.UserSettingsDialog ??= await this.loadFragment({
          name: "aaic.cockpit.fragment.UserSettings",
          controller: this
        });

        // The fields change the model directly: keep the saved values to restore them if the user does not save
        if (!this.UserSettingsDialog.isOpen()) {
          this._savedUserSettings = { ...this.getView().getModel("settings").getData() };
        }

			  this.UserSettingsDialog.openBy(settingsButton);

      },

      onSaveUserSettings: function(event) {

        const view = this.getView();

        const model = view.getModel("settings");

        // Convert to string before storing
        localStorage.setItem('userSettings', JSON.stringify(model.getData()));

        const previousSettings = this._savedUserSettings;

        this._savedUserSettings = { ...model.getData() };

        this._defaultsChanged = this._defaultsChanged ||
          previousSettings.DefaultAPI !== this._savedUserSettings.DefaultAPI ||
          previousSettings.DefaultAgentId !== this._savedUserSettings.DefaultAgentId;

        // A chat that is already running keeps its API and agent, the new defaults apply to the next chat
        if (!Chat.chatId && !view.byId("_IDAppButtonStop").getVisible()) {
          this._applyChatDefaults();
        }

        this.UserSettingsDialog.close();
			},

      // Called however the settings are closed: Save, Cancel, Escape or a click outside
      onAfterCloseUserSettings: function() {

        const view = this.getView();

        view.getModel("settings").setData({ ...this._savedUserSettings });

        // Show the new maximum length, if the chat was already displayed
        if (this._remainingTextTemplate) {
          view.byId("_IDAppTextAreaUserPrompt").fireLiveChange();
        }

      },

      onCloseUserSettings: function(event) {
        this.UserSettingsDialog.close();
			},

      onDisplayBackendVersionWarning: function(event) {
        
        const ownerComponent = this.getOwnerComponent();

        const view = this.getView();

        if (ownerComponent) {

          MessageBox.information(ownerComponent._versionCheckWarning, {
            actions: [MessageBox.Action.OK, MessageBox.Action.IGNORE],
            emphasizedAction: MessageBox.Action.OK,
            onClose: function (sAction) {
              if (sAction === MessageBox.Action.IGNORE) {
                
                localStorage.setItem('IgnoreVersionCheck', 'yes');

                ownerComponent._versionCheckWarning = "";

                const button = view.byId("_IDAppOverflowToolbarButtonVersionCheck");

                if (button) {
                  button.setVisible(false);
                }

              } 
            }
          });
        }

			},

      onStopChat: function(event) {

        Chat.setAbortMonitorAsyncExecution(true);

        const view = this.getView();

        const buttonsIds = ["_IDAppButtonRefresh", "_IDAppButtonSend", "_IDAppButtonClear", "_IDAppButtonNewChat"];

        for (const buttonId of buttonsIds) {
          const button = view.byId(buttonId);  
          button.setEnabled(true);
        }

      },

      //################ Private APIs ###################

      // Uses the default API and agent in the chat, if they were changed in the user settings
      _applyChatDefaults: function () {

        if (!this._defaultsChanged) {
          return;
        }

        this._defaultsChanged = false;

        const view = this.getView();

        Chat.api = this._savedUserSettings.DefaultAPI;
        Chat.agentId = this._savedUserSettings.DefaultAgentId;

        view.byId("_IDAppSelectApi").setSelectedKey(Chat.api);
        view.byId("_IDAppTextAgentId").setValue(Chat.agentId);

      },

      _loadNavigation: async function () {

        const view = this.getView();

        const resourceBundle = view.getModel("i18n").getResourceBundle();

        const navigationModel = view.getModel("navigation");

        await this._loadApis();
        
        const apisModel = view.getModel("apis");

        const apisData = apisModel.getData();

        let apiItems = [];

        apiItems.push({
          title: resourceBundle.getText("allAPIs"),
          key: 'all-apis'
        });

        if (apisData && apisData.apis) {

          apisData.apis.forEach(api => {

            if (api.disabled === true) {
              return;
            }
            
            switch (api.id) {

              case "OPENAI":
                
                apiItems.push({
                  title: resourceBundle.getText("openai"),
                  key: api.id.toLowerCase() + "-api"
                });
                
                break;

              case "ANTHROPIC": 

                apiItems.push({
                  title: resourceBundle.getText("anthropic"),
                  key: api.id.toLowerCase() + "-api"
                });

                break;
              
              case "GOOGLE":
              
                apiItems.push({
                  title: resourceBundle.getText("google"),
                  key: api.id.toLowerCase() + "-api"
                });
                
                break;
              
              case "MISTRAL":
                
                apiItems.push({
                  title: resourceBundle.getText("mistral"),
                  key: api.id.toLowerCase() + "-api"
                });
              
                break;
              
              case "OLLAMA":
              
                apiItems.push({
                  title: resourceBundle.getText("ollama"),
                  key: api.id.toLowerCase() + "-api"
                });
              
                break;
              
              case "SAP_AI_CORE":
              
                apiItems.push({
                  title: resourceBundle.getText("sapAICore"),
                  key: api.id.toLowerCase() + "-api"
                });
              
                break;
              
              case "DEEPSEEK":
                
                apiItems.push({
                  title: resourceBundle.getText("deepseek"),
                  key: api.id.toLowerCase() + "-api"
                });
                
                break;
                
              case "MOONSHOT":
                
                apiItems.push({
                  title: resourceBundle.getText("moonshot"),
                  key: api.id.toLowerCase() + "-api"
                });
                
                break;
              
              default:
    
                apiItems.push({
                  title: api.id,
                  key: api.id.toLowerCase() + "-api"
                });

                return;
            }
          });

        } else {

          apiItems = [{
              title: "OpenAI",
              key: "openai-api"
            },{
              title: "Anthropic",
              key: "anthropic-api"
            },{
              title: "Google Gemini",
              key: "google-api"
            },{
              title: "Mistral",
              key: "mistral-api"
            },{
              title: "Ollama",
              key: "ollama-api"
            },{
              title: "SAP AI Core",
              key: "sap_ai_core-api"
            },{
              title: "Deepseek",
              key: "deepseek-api"
            },{
              title: "Moonshot",
              key: "moonshot-api"
            },{
              title: resourceBundle.getText("allAPIs"),
              key: "all-apis"
            }
          ];
        }

        const navigationData = {
          navigation: [
            {
              title: resourceBundle.getText("home"),
              icon: "sap-icon://home",
              key: "home"
            },
            {
              title: resourceBundle.getText("LLM_APIs"),
              icon: "sap-icon://ai",
              expanded: true,
              key: "apis",
              items: apiItems
            },
            {
              title: resourceBundle.getText("tools"),
              icon: "sap-icon://syntax",
              key: "tools"
            },
            {
              title: resourceBundle.getText("ragDocuments"),
              icon: "sap-icon://documents",
              key: "documents"
            },
            {
              title: resourceBundle.getText("agents"),
              icon: "sap-icon://enablement",
              key: "agents"
            },
            {
              title: resourceBundle.getText("tasks"),
              icon: "sap-icon://task",
              key: "tasks"
            },
            {
              title: resourceBundle.getText("taskflows"),
              icon: "sap-icon://process",
              key: "taskflows"
            },
            {
              title: resourceBundle.getText("chats"),
              icon: "sap-icon://discussion",
              key: "chats"
            },
            {
              title: resourceBundle.getText("logs"),
              icon: "sap-icon://command-line-interfaces",
              key: "logs"
            },
            {
              title: resourceBundle.getText("asyncTasks"),
              icon: "sap-icon://future",
              key: "async-tasks"
            }				
          ],
          fixedNavigation: [
            {
              title: resourceBundle.getText("documentation"),
              icon: "sap-icon://learning-assistant",
              key: "documentation"
            },
            {
              title: resourceBundle.getText("reportBug"),
              icon: "sap-icon://quality-issue",
              key: "bug"
            },
            {
              title: resourceBundle.getText("suggestImprovement"),
              icon: "sap-icon://lightbulb",
              key: "idea"
            }
          ],
          selectedKey: "home"
        };

        navigationModel.setData(navigationData);

      },

      _loadApis: async function () {

        const view = this.getView();

        const model = view.getModel("apis");

        // The model is shared with the API page: keep the changes the user has not saved yet
        if (model.hasChanges()) {
          return;
        }

        const sidePanel = view.byId("_IDAppVBoxChat");

        if (sidePanel) {
          sidePanel.setBusy(true);
        }

        try {

          const endpoint = this.getEndpoint('llm_api');

          const modelData = await this.fetchData(endpoint);

          // No data is returned if the request failed. The user may also have started editing meanwhile
          if (modelData && modelData.apis && !model.hasChanges()) {
            model.setModelData(modelData);
          }

          if (sidePanel) {            
            sidePanel.setBusy(false);
          }

        } catch (error) {

          if (sidePanel) {
            sidePanel.setBusy(false);
          }

          MessageBox.error(error.message);

          const resourceBundle = view.getModel("i18n").getResourceBundle();

          const message = new Message({
              message: error.message,
              description: resourceBundle.getText("communicationError"),
              type: MessageType.Error
          });
          
          Messaging.addMessages(message);
          
        }

      },

      _loadChatMessages: async function () {

        const view = this.getView();

        let model = view.getModel("chat");

        const endpoint = this.getEndpoint("chat");

        try {
        
          const modelData = await this.fetchData(endpoint + "&id=" + encodeURIComponent(Chat.chatId));

          model.setData(modelData);

          return modelData;

        } catch (error) {

          MessageBox.error(error.message);

          const message = new Message({
              message: error.message,
              description: resourceBundle.getText("communicationError"),
              type: MessageType.Error
          });
          
          Messaging.addMessages(message);

          return false;
          
        }

      },
      
      _onTextAreaPaste: async function(event) {

        const files = event.originalEvent.clipboardData.files;
        
        if (!files) {
            return;
        }

        if (!files.length) {
            return;
        }

        for (const file of files) {

          const id = crypto.randomUUID();

          if (file.name === file.type.replace('/', '.')) {
              const ext = file.type.split('/')[1];
              const newName = `image-${id}.${ext}`;
              const renamedFile = new File([file], newName, { type: file.type });
              // Use renamedFile
              Chat.attachments.set(id, renamedFile);
              Chat.addGhostAttachment(renamedFile, id);
          } else {
            // Use file as-is
            Chat.attachments.set(id, file);
            Chat.addGhostAttachment(file, id);
          }

        }
      },

      _onTextAreaDragOver: async function(event) {
        // Allow dropping
        event.originalEvent.preventDefault();

        this.addStyleClass("aaic-chat-file-drop-target");
      },

      _onTextAreaDragLeave: async function(event) {
        this.removeStyleClass("aaic-chat-file-drop-target");
      },

      _onTextAreaDrop: async function(event) {
        
        event.originalEvent.preventDefault();

        this.removeStyleClass("aaic-chat-file-drop-target");
          
        const files = event.originalEvent.dataTransfer.files;

        for (const file of files) {

          const id = crypto.randomUUID();

          Chat.attachments.set(id, file);
          
          Chat.addGhostAttachment(file, id);
        }
      }
    });
  });