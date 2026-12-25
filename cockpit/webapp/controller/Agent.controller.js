sap.ui.define([
    "aaic/cockpit/controller/BaseController",
    "sap/ui/core/Messaging",
    "sap/ui/core/message/Message",
	"sap/ui/core/message/MessageType",
    "sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], (BaseController, Messaging, Message, MessageType, Filter, FilterOperator, MessageToast, MessageBox) => {
    "use strict";

    return BaseController.extend("aaic.cockpit.controller.Agent", {
        
        _id: "",

        _valueHelpInputId: "",

        _addDocVHRequest: false,

        _hasChanges: false,

        _edit: false,

        _apis: ["OPENAI", "ANTHROPIC", "GOOGLE", "MISTRAL", "OLLAMA", "SAP_AI_CORE", "DEEPSEEK", "MOONSHOT"],

        _selectedApi: 0,

        onInit() {
        
            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.getRoute("RouteAgent").attachPatternMatched(this.onRouteMatched, this);
        
        },

        onRouteMatched: function (event) {

            let args = event.getParameter("arguments");

            let view = this.getView();

            let model = view.getModel("agents");

            let modelData = model.getData();

            let index = -1;

            if (modelData.agents) {

                index = modelData.agents.findIndex( agent => agent.id === args.id );

                view.bindElement({
                    path: `/agents/${index}`,
                    model: "agents"
                });
            }

            this._id = args.id;

            this._edit = model.hasChanges();

            this._setEditMode(this._edit);

            const ownerComponent = this.getOwnerComponent();

            ownerComponent.setOnHoldNavigation();

            const sideNavigation = ownerComponent.getSideNavigation();

            if (sideNavigation) {
                sideNavigation.setSelectedKey("agents");
            }

            Messaging.removeAllMessages();

            if (!this._edit) {
                this._loadData();
            }
        },

        onAfterRendering: function (event) {

            const view = this.getView();

            this.setMessagePopover(view);

        },

        onToogleEdit: function(event) {
            
            this._edit = !this._edit;
            
            this._setEditMode(this._edit);
        },

        onSaveChanges: async function(event) {

            const view = this.getView();

            const resourceBundle = view.getModel("i18n").getResourceBundle();

            Messaging.removeAllMessages();
            
            view.setBusy(true);

            const model = view.getModel("agents");

            const modelData = model.getData();

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            let agent = modelData.agents[index];
            
            if ( agent.name === "" || agent.description === "") {

                MessageToast.show(resourceBundle.getText("fillAllRequiredFields"));

                view.setBusy(false);

                return;
            }
            
            const endpoint = this.getEndpoint('agent');

            try {

                // 1. Await the fetch call. This pauses execution until the response is received.
                const response = await fetch(endpoint, {
                    method: 'PUT',
                    body: JSON.stringify(agent)
                });
                 
                if (!response.ok) {
                    // Throw an error to be caught by the catch block
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                // 2. Await the response.json() call to parse the body.
                const responseData = await response.json();

                // 3. Handle the successful data

                if (responseData.updated === true) {
                    
                    console.log('Agent updated:', responseData);

                    MessageToast.show(resourceBundle.getText("agentUpdated"));

                    // The changes are saved, even if reading the agent again fails
                    model.commit();

                } else {

                    console.error('Update failed:', responseData);

                    const message = new Message({
                        message: responseData.error,
                        type: MessageType.Error
                    });
                    
                    Messaging.addMessages(message);

                    view.setBusy(false);

                    this.openMessagePopover(event);	

                    return;

                }
                
                await this._loadData();

            } catch (error) {

                // 4. Handle any errors during the fetch or parsing process
                const message = new Message({
                    message: error.message,
                    type: MessageType.Error
                });
                
                Messaging.addMessages(message);

                view.setBusy(false);

                this.openMessagePopover(event);	

                console.error('Operation failed:', error);

                return;
            }

            view.setBusy(false);

        },

        onDocumentValueHelpRequest: async function(event) {

            this._addDocVHRequest = false;
            this._valueHelpInputId = event.getSource().getId();

            if ( this._valueHelpInputId.includes("_IDAgentButtonAddDoc")) {
                this._valueHelpInputId = "";
                this._addDocVHRequest = true;
            } 

			// Create dialog lazily
			this.DocumentVHDialog ??= await this.loadFragment({
				name: "aaic.cockpit.fragment.DocumentValueHelp",
                controller: this
			});

			this.DocumentVHDialog.open();

            this.DocumentVHDialog.setBusy(true);
            
            try {
            
                await this._loadDocumentsData(this.getView());

                this.DocumentVHDialog.setBusy(false);
                
            } catch (error) {

                this.DocumentVHDialog.setBusy(false);

                this.showRequestError(error);

            }
		},

        onDocumentValueHelpDialogClose: function (event) {
            
            // Read the selection before clearing the filter
            const context = event.getParameter("selectedItem")?.getBindingContext("rag");

            const binding = event.getSource().getBinding("items");

            if (binding) {
                binding.filter([]);
            }

            if (!context) {
				return;
			}

            if (this._valueHelpInputId !== "" ) {

                const input = this.byId(this._valueHelpInputId);

                if (input) {

                    const filename = context.getProperty("filename");

                    input.setValue(filename);

                }

                return;
            }
		
            if (this._addDocVHRequest === true) {

                const view = this.getView();

                const model = view.getModel("agents");

                const modelData = model.getData();

                const index = modelData.agents.findIndex( agent => agent.id === this._id );

                const ragId = context.getProperty("id");
                const filename = context.getProperty("filename");
                const description = context.getProperty("description");

                modelData.agents[index].docs.push({
                    ragId: ragId,
                    filename: filename,
                    description: description
                });

                model.updateModelData(modelData);
            }
		},

        onToolValueHelpRequest: async function(event) {

            this._valueHelpInputId = event.getSource().getId();

			// Create dialog lazily
			this.ToolVHDialog ??= await this.loadFragment({
				name: "aaic.cockpit.fragment.ToolValueHelp",
                controller: this
			});

			this.ToolVHDialog.open();

            this.ToolVHDialog.setBusy(true);
            
            try {
                
                await this._loadToolsData(this.getView());

                this.ToolVHDialog.setBusy(false);

            } catch (error) {

                this.ToolVHDialog.setBusy(false);

                this.showRequestError(error);

            }

		},

        onToolValueHelpDialogClose: function (event) {
          
            const context = event.getParameter("selectedItem")?.getBindingContext("tools");

            const binding = event.getSource().getBinding("items");

            if (binding) {
                binding.filter([]);
            }

			if (!context) {
				return;
			}

            const className = context.getProperty("className");
            const methodName = context.getProperty("methodName");
            const proxyClass = context.getProperty("proxyClass");
            const description = context.getProperty("description");

            const view = this.getView();

            const table = view.byId("_IDAgentToolsTable");

            if (table) {
                table.removeSelections(true);
            }

            const model = view.getModel("agents");

            const modelData = model.getData();

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            modelData.agents[index].tools.push({
                className: className,
                methodName: methodName,
                proxyClass: proxyClass,
                description: description
            });

            model.updateModelData(modelData);

		},

        onOpenAddModelDialog: async function() {

            // Create dialog lazily
			this.AddModelDialog ??= await this.loadFragment({
				name: "aaic.cockpit.fragment.AddAgentModel",
                controller: this
			});

			this.AddModelDialog.open();

            const view = this.getView();

            const apis = view.getModel("apis");

            let apisModelData = apis.getData();

            if (!apisModelData.apis) {
                
                const endpoint = this.getEndpoint('llm_api');
                
                view.setBusy(true);
                
                try {

                    apisModelData = await this.fetchData(endpoint);

                    apis.setModelData(apisModelData);

                } catch (error) {

                    this.showRequestError(error);

                }
                
            }

            if (!apisModelData.apis) {
                view.setBusy(false);
                return;
            }

            const modelsvh = view.getModel("modelsvh");

            modelsvh.setData({});

            apisModelData.apis.forEach(element => {
                if (element.disabled === false && element.id === this._apis[this._selectedApi]) {
                    modelsvh.setData(element);
                }
            });

            view.setBusy(false);
			
		},

        onCloseAddModelDialog: function(event) {
            this.AddModelDialog.close();
        },

        onTaskFlowIdValueHelpRequest: async function(event) {

            // Create dialog lazily
			this.TaskflowsVHDialog ??= await this.loadFragment({
				name: "aaic.cockpit.fragment.TaskflowValueHelp",
                controller: this
			});

			this.TaskflowsVHDialog.open();

            this.TaskflowsVHDialog.setBusy(true);

            try {
                
                await this._loadTaskflowsData(this.getView());

                this.TaskflowsVHDialog.setBusy(false);

            } catch (error) {

                this.TaskflowsVHDialog.setBusy(false);

                this.showRequestError(error);

            }

        },

        onTaskflowValueHelpDialogClose: function(event) {

            // Read the selection before clearing the filter
            const context = event.getParameter("selectedItem")?.getBindingContext("taskflows");

            const binding = event.getSource().getBinding("items");

            if (binding) {
                binding.filter([]);
            }

            if (!context) {
                return;
            }
            
            const taskFlowId = context.getProperty("id");
            
            const input = this.byId("_IDAgentTaskFlowIdInput");

            if (input) {
                input.setValue(taskFlowId);
            }

        },

        onDeleteTool: function(event) {

            const view = this.getView();

            const table = view.byId("_IDAgentToolsTable");

            const model = view.getModel("agents");
            
            const modelData = model.getData();

            const selectedItems = table.getSelectedItems();

            const selectedTools = [];

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            if (selectedItems.length > 0) {

                selectedItems.forEach(element => {
                    selectedTools.push({ 
                        className: element.getBindingContext("agents").getProperty("className"),
                        methodName: element.getBindingContext("agents").getProperty("methodName")
                    });
                }); 

                for (const selectedTool of selectedTools) {

                    // Remove deleted tool from the local JSON Model
                    modelData.agents[index].tools = modelData.agents[index].tools.filter((tool) => !(tool.className === selectedTool.className && tool.methodName === selectedTool.methodName));

                    model.updateModelData(modelData);

                }

                table.removeSelections(true);

            }

        },

        onDeleteModel: function(event) {

            const view = this.getView();

            const table = view.byId("_IDAgentModelsTable");

            if (!table) {
                return;
            }

            const model = view.getModel("agents");
            
            const modelData = model.getData();

            const selectedItems = table.getSelectedItems();

            const selectedModels = [];

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            if (selectedItems.length > 0) {

                selectedItems.forEach(element => {
                    selectedModels.push({ 
                        api: element.getBindingContext("agents").getProperty("api")
                    });
                }); 

                for (const selectedModel of selectedModels) {

                    // Remove deleted model from the local JSON Model
                    modelData.agents[index].models = modelData.agents[index].models.filter((model) => model.api !== selectedModel.api );

                    model.updateModelData(modelData);

                }

                table.removeSelections(true);

            }

        },

        onDeleteDocument: function(event) {

            const view = this.getView();

            const table = view.byId("_IDAgentDocsTable");

            if (!table) {
                return;
            }

            const model = view.getModel("agents");
            
            const modelData = model.getData();

            const selectedItems = table.getSelectedItems();

            const selectedDocs = [];

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            if (selectedItems.length > 0) {

                selectedItems.forEach(element => {
                    selectedDocs.push({ 
                        ragId: element.getBindingContext("agents").getProperty("ragId")
                    });
                }); 

                for (const selectedDocument of selectedDocs) {

                    // Remove deleted document from the local JSON Model
                    modelData.agents[index].docs = modelData.agents[index].docs.filter((document) => document.ragId !== selectedDocument.ragId );

                    model.updateModelData(modelData);

                }

                table.removeSelections(true);

            }

        },

        onApiSelect: function(event) {

            this._selectApi(event.getSource().getSelectedIndex());

        },

        // Shows the fields and the model suggestions of the selected API in the Add Model dialog
        _selectApi: function(selectedIndex) {

            this._selectedApi = selectedIndex;

            //let visibility = true;

            /*
            if (selectedIndex !== 0) {
                visibility = false;
            }

            const view = this.getView();

            view.byId("_IDAddAgentModelLabelVerbosity").setVisible(visibility);
            view.byId("_IDAddAgentModelRBGVerbosity").setVisible(visibility);
            
            view.byId("_IDAddAgentModelLabelReasoning").setVisible(visibility);
            view.byId("_IDAddAgentModelRBGReasoning").setVisible(visibility);
            */

            const view = this.getView();

            switch (this._apis[selectedIndex]) {
                
                case 'OPENAI':
                    
                    view.byId("_IDAddAgentModelLabelVerbosity").setVisible(true);
                    view.byId("_IDAddAgentModelRBGVerbosity").setVisible(true);

                    view.byId("_IDAddAgentModelLabelThink").setVisible(false);
                    view.byId("_IDAddAgentModelRBGThink").setVisible(false);
                    
                    view.byId("_IDAddAgentModelLabelReasoning").setVisible(true);
                    view.byId("_IDAddAgentModelRBGReasoning").setVisible(true);

                    break;
                
                case 'OLLAMA':

                    view.byId("_IDAddAgentModelLabelVerbosity").setVisible(false);
                    view.byId("_IDAddAgentModelRBGVerbosity").setVisible(false);

                    view.byId("_IDAddAgentModelLabelThink").setVisible(true);
                    view.byId("_IDAddAgentModelRBGThink").setVisible(true);
                    
                    view.byId("_IDAddAgentModelLabelReasoning").setVisible(true);
                    view.byId("_IDAddAgentModelRBGReasoning").setVisible(true);

                    break;

                default:

                    view.byId("_IDAddAgentModelLabelVerbosity").setVisible(false);
                    view.byId("_IDAddAgentModelRBGVerbosity").setVisible(false);
                    
                    view.byId("_IDAddAgentModelLabelThink").setVisible(false);
                    view.byId("_IDAddAgentModelRBGThink").setVisible(false);

                    view.byId("_IDAddAgentModelLabelReasoning").setVisible(false);
                    view.byId("_IDAddAgentModelRBGReasoning").setVisible(false);

                    break;
            }

            const apiModel = view.getModel("apis");

            const apiModelData = apiModel.getData();

            const modelsvh = view.getModel("modelsvh");

            modelsvh.setData({});

            apiModelData.apis?.forEach(element => {
                if (element.disabled === false && element.id === this._apis[selectedIndex]) {
                    modelsvh.setData(element);
                }
            });

        },

        onAddAgentModel: function(event) {

            const verbosity = ["low", "medium", "high"];
            const think = [true, false];
            const reasoning = ["none", "minimal", "low", "medium", "high", "xhigh", "max"];
            
            const view = this.getView();
            const table = view.byId("_IDAgentModelsTable");
            const apiRBG = view.byId("_IDAddAgentModelRBGApi");
            const modelInput = view.byId("_IDAddAgentModelInputModel");
            const temperatureSlider = view.byId("_IDAddAgentModelSliderTemperature");
            const verbosityRBG = view.byId("_IDAddAgentModelRBGVerbosity");
            const reasoningRBG = view.byId("_IDAddAgentModelRBGReasoning");
            const thinkRBG = view.byId("_IDAddAgentModelRBGThink");
            const maxToolCallsSlider = view.byId("_IDAddAgentModelSliderMaxToolCalls");

            table.removeSelections(true);

            let agentModel = {
                api: this._apis[apiRBG.getSelectedIndex()],
                model: modelInput.getValue(),
                temperature: temperatureSlider.getValue(),
                verbosity: verbosity[verbosityRBG.getSelectedIndex()],
                think: think[thinkRBG.getSelectedIndex()],
                reasoning: reasoning[reasoningRBG.getSelectedIndex()],
                maxToolCalls: maxToolCallsSlider.getValue()
            };

            const apiModel = view.getModel("apis");

            const apiModelData = apiModel.getData();

            let isAPIDisabled = false;

            apiModelData.apis?.forEach(element => {
                if (element.disabled === true && element.id === agentModel.api) {
                    isAPIDisabled = true;
                }
            });

            if (isAPIDisabled) {
                const resourceBundle = view.getModel("i18n").getResourceBundle();
                MessageBox.error(resourceBundle.getText("llmApiDisabled"));
                return;
            }

            if (agentModel.model === "") {
                const resourceBundle = view.getModel("i18n").getResourceBundle();
                MessageBox.error(resourceBundle.getText("llmModelFieldRequired"));
                return;
            }
            
            const model = view.getModel("agents");

            const modelData = model.getData();

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            // The backend stores only one model per API for each agent
            if (modelData.agents[index].models.some(element => element.api === agentModel.api)) {
                const resourceBundle = view.getModel("i18n").getResourceBundle();
                MessageBox.error(resourceBundle.getText("llmApiAlreadyAssigned"));
                return;
            }

            modelData.agents[index].models.push(agentModel);

            model.updateModelData(modelData);

            // Reset the dialog to its initial values
            apiRBG.setSelectedIndex(0);
            this._selectApi(0);
            modelInput.setValue("");
            temperatureSlider.setValue(1);
            verbosityRBG.setSelectedIndex(1);
            thinkRBG.setSelectedIndex(1);
            reasoningRBG.setSelectedIndex(3);
            maxToolCallsSlider.setValue(10);
            
            this.AddModelDialog.close();

        },

        onSearchTaskflow: function (event) {

            this.filterSelectDialog(event, ["id", "name", "description"]);

        },

        onSearchTool: function (event) {
			const value = event.getParameter("value");
			const filter = new Filter({
                filters: [
                    new Filter({
                        path: 'className',
                        operator: FilterOperator.Contains,
                        value1: value
                    }),
                    new Filter({
                        path: 'methodName',
                        operator: FilterOperator.Contains,
                        value1: value
                    })
                ],
                and: false
            });
			var binding = event.getParameter("itemsBinding");
			binding.filter([filter]);
		},

        onSearchDocument: function (event) {
			const value = event.getParameter("value");
			const filter = new Filter({
                filters: [
                    new Filter({
                        path: 'description',
                        operator: FilterOperator.Contains,
                        value1: value
                    }),
                    new Filter({
                        path: 'keywords',
                        operator: FilterOperator.Contains,
                        value1: value
                    })
                ],
                and: false
            });
			const binding = event.getParameter("itemsBinding");
			binding.filter([filter]);
		},

        onToggleLoadOnDemand: function() {

            const view = this.getView();

            const table = view.byId("_IDAgentToolsTable");

            const model = view.getModel("agents");
            
            const modelData = model.getData();

            const selectedItems = table.getSelectedItems();

            const index = modelData.agents.findIndex( agent => agent.id === this._id );

            if (selectedItems.length > 0) {

                selectedItems.forEach(element => {

                    let className = element.getBindingContext("agents").getProperty("className");
                    let methodName = element.getBindingContext("agents").getProperty("methodName");

                    modelData.agents[index].tools.forEach(tool => {

                        if (tool.className === className && tool.methodName === methodName) {

                            tool.loadOnDemand = !tool.loadOnDemand;

                        }

                    });    

                }); 

                model.updateModelData(modelData);

                if (table) {
                    table.removeSelections(true);
                }

            }

        },

        onOpenAddToTransportDialog: async function(event) {

            // Create dialog lazily
			this.addToTransportDialog ??= await this.loadFragment({
				name: "aaic.cockpit.fragment.AddToTransport",
                controller: this
			});

			this.addToTransportDialog.open();

        },

        onCloseDialogAddToTransport: function(event) {
            this.addToTransportDialog.close();
        },

        onAddToTransport: async function(event) {

            const view = this.getView();

            const resourceBundle = view.getModel("i18n").getResourceBundle();

            const transportRequest = view.byId("_IDAddToTransportInputTransportRequest").getValue();

            if (!transportRequest) {
                MessageToast.show(resourceBundle.getText("pleaseEnterTransport"));
                return;
            }

            this.addToTransportDialog.close();

            view.setBusy( true );

            const endpoint = this.getEndpoint('transp_config');

            const config = { 
                entity: 'AGENT',
                keys: [{ id: this._id }],
                transport: transportRequest
            };

            const options = {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
                body: JSON.stringify(config)
			};

            try {
                
                const responseData = await this.fetchData(endpoint, options);

                if (responseData.success === true) {
                
                    MessageToast.show(resourceBundle.getText('configAddedToTransport') + ': ' + transportRequest);

                } else {

                    MessageBox.error(responseData.error);

                }

                view.setBusy( false );

            } catch (error) {

                view.setBusy( false );

                MessageBox.error(error.message);

                const message = new Message({
                    message: error.message,
                    description: resourceBundle.getText("communicationError"),
                    type: MessageType.Error
                });
                
                Messaging.addMessages(message);

            }

        },  

        //################ Private APIs ###################

        _loadData: async function() {
            
            const view = this.getView();

            view.setBusy(true);

            const endpoint = this.getEndpoint('agent');

            let agent = {};

            try {
              
                const responseData = await this.fetchData(endpoint + "&id=" + encodeURIComponent(this._id));

                agent = { id: responseData.agent.id,
                          name: responseData.agent.name,
                          description: responseData.agent.description,
                          sysInstId: responseData.agent.sysInstId,
                          filenameSi: responseData.agent.filenameSi,
                          fileSiDescr: responseData.agent.fileSiDescr,
                          ragCtxId: responseData.agent.ragCtxId,
                          filenameCtx: responseData.agent.filenameCtx,
                          fileCtxDescr: responseData.agent.fileCtxDescr,
                          promptTemplate: responseData.agent.promptTemplate,
                          taskFlowId: responseData.agent.taskFlowId,
                          autonomous: responseData.agent.autonomous,
                          blocked: responseData.agent.blocked,
                          startMessage: responseData.agent.startMessage,
                          hitlMessage: responseData.agent.hitlMessage,
                          tools: responseData.agent.tools,
                          docs: responseData.agent.docs,
                          models: responseData.agent.models  
                    };

            } catch (error) {

                view.setBusy(false);

                MessageBox.error(error.message);

                const resourceBundle = view.getModel("i18n").getResourceBundle();

                const message = new Message({
                    message: error.message,
                    description: resourceBundle.getText("communicationError"),
                    type: MessageType.Error
                });
                
                Messaging.addMessages(message);

                // Without the current data the agent must not be changed
                view.byId("_IDAgentButtonEdit").setEnabled(false);

                return;
            }

            view.byId("_IDAgentButtonEdit").setEnabled(true);

            let model = view.getModel("agents");

            let modelData = model.getData();

            let index = 0;

            if (!modelData.agents) {
            
                modelData.agents = [];
            
                modelData.agents.push(agent);
            
            } else {
                
                index = modelData.agents.findIndex( agent => agent.id === this._id );
                
                if(!modelData.agents[index]) {
                   
                    modelData.agents.push(agent);

                    index = modelData.agents.length - 1;
                
                } else {
                    
                    modelData.agents[index] = agent;

                }

            }

            this._clearTableSelections();

            model.setModelData(modelData);

            view.bindElement({
                path: `/agents/${index}`,
                model: "agents"
            });

            view.setBusy(false);

        },

        _loadDocumentsData: async function(view) {
         
            let model = view.getModel("rag");

            const endpoint = this.getEndpoint('rag_doc');
          
            const modelData = await this.fetchData(endpoint);

            model.setModelData(modelData);
        },

        _loadToolsData: async function(view) {
         
            let model = view.getModel("tools");

            const endpoint = this.getEndpoint('llm_tool');
          
            const modelData = await this.fetchData(endpoint);

            model.setModelData(modelData);
        },

        _loadTaskflowsData: async function(view) {
         
            let model = view.getModel("taskflows");

            const endpoint = this.getEndpoint('task_flow');
          
            const modelData = await this.fetchData(endpoint);

            model.setModelData(modelData);
        },

        _setEditMode: function(editable) {

            const view = this.getView();

            const idsEditable = ["_IDAgentNameInput", 
                                 "_IDAgentDescriptionInput", 
                                 "_IDAgentFilenameSystemInstructionsInput",
                                 "_IDAgentFilenameContextInput",
                                 "_IDAgentPromptTemplateInput",
                                 "_IDAgentTaskFlowIdInput",
                                 "_IDAgentFormElementCheckBoxAutonomous",
                                 "_IDAgentFormElementCheckBoxBlocked",
                                 "_IDAgentStartMessageInput",
                                 "_IDAgentHitlMessageInput"];

            const idsEnable = ["_IDAgentButtonAdd", 
                               "_IDAgentButtonDelete", 
                               "_IDAgentButtonSave", 
                               "_IDAgentButtonAddModel", 
                               "_IDAgentButtonLoadOnDemand", 
                               "_IDAgentButtonDeleteModel",
                               "_IDAgentButtonAddDoc",
                               "_IDAgentButtonDeleteDoc"];                

            idsEditable.forEach(id => {
                let control = view.byId(id);
                if (control) {
                    control.setEditable(editable);
                }
            });
            
            idsEnable.forEach(id => {
                let control = view.byId(id);
                if (control) {
                    control.setEnabled(editable);
                }
            });
        },
        
        _clearTableSelections: function(all=true) {

            const view = this.getView();         

            const toolsTable = view.byId("_IDAgentToolsTable");

            const docsTable = view.byId("_IDAgentDocsTable");

            const modelsTable = view.byId("_IDAgentModelsTable");         

            if(toolsTable){
                toolsTable.removeSelections(all);
            }

            if(docsTable){
                docsTable.removeSelections(all);
            }

            if(modelsTable){
                modelsTable.removeSelections(all);
            }
        }

    });
});