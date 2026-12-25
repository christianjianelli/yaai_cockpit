sap.ui.define([
    "aaic/cockpit/controller/BaseController",
    "sap/ui/core/Messaging",
    "sap/ui/core/message/Message",
	"sap/ui/core/message/MessageType",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], (BaseController, Messaging, Message, MessageType, MessageToast, MessageBox) => {
    "use strict";

    return BaseController.extend("aaic.cockpit.controller.Api", {
        
        _api: "",

        _edit: false,
        
        onInit() {
        
            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.getRoute("RouteApi").attachPatternMatched(this.onRouteMatched, this);
        
        },

        onRouteMatched: function (event) {

            let args = event.getParameter("arguments");
            
            this._api = args.id.toUpperCase();

            this._edit = false;

            Messaging.removeAllMessages();

            const ownerComponent = this.getOwnerComponent();

            ownerComponent.setOnHoldNavigation();

            const sideNavigation = ownerComponent.getSideNavigation();

            if (sideNavigation) {
                sideNavigation.setSelectedKey(this._api.toLowerCase() + "-api");
            }

            this._setEditMode(this._edit);

            this._loadData();

            this.getView().focus();

        },

        onSave: function (event) {

            this._updateApi(this.getView());

        },

        onSetDefault: function (event) {

            const view = this.getView();

            const resourceBundle = view.getModel("i18n").getResourceBundle();

            const table = view.byId("_IDApiModelsTable");

            const selectedItems = table.getSelectedItems();

            if (selectedItems.length === 0) {
                return;
            }

            if (selectedItems.length > 1) {

                MessageToast.show(resourceBundle.getText("multipleDefaultModelErrorDescription"));

                return;

            }

            const model = view.getModel("apis");

            const modelData = model.getData();

            const index = modelData.apis.findIndex(api => api.id === this._api);

            const selectedModel = selectedItems[0].getBindingContext("apis").getProperty("model");

            modelData.apis[index].models.forEach(element => {               
                if (element.model !== selectedModel) {
                    element.defaultModel = false;
                    return;
                }
                element.defaultModel = true;
            });

            model.updateModelData(modelData);

        },

        onAdd: function(event) {
           
            this.onOpenDialog();  

        },

        onDelete: function(event) {
           
            const view = this.getView();

            const table = view.byId("_IDApiModelsTable");

            let selectedItems = [];

            if (table) {
                selectedItems = table.getSelectedItems();
            }

            if (selectedItems.length === 0) {
                return;
            }

            const model = view.getModel("apis");

            const modelData = model.getData();

            const index = modelData.apis.findIndex(api => api.id === this._api);

            let models = modelData.apis[index].models;

            selectedItems.forEach(element => {
                let deletedModel = element.getBindingContext("apis").getProperty("model");
                console.log(deletedModel);
                models = models.filter(item => item.model !== deletedModel);
            });

            if (table) {
                table.removeSelections(true);
            }

            modelData.apis[index].models = models;
            
            model.updateModelData(modelData);

        },

        onAfterRendering: function (event) {

            const view = this.getView();

            this.setMessagePopover(view);

        },

        onAddModel: function(event) {
           
            const view = this.getView();

            const model = view.getModel('apis');

            const modelData = model.getData();

            const llm = view.byId('_IDAddModelInput').getValue().trim();

            const resourceBundle = view.getModel("i18n").getResourceBundle();

            if (llm === "") {
                MessageBox.error(resourceBundle.getText("llmModelFieldRequired"));
                return;
            }

            const tools = view.byId('_IDAddModelToolsCheckBox').getSelected();
            const vision = view.byId('_IDAddModelVisionCheckBox').getSelected();
            const files = view.byId('_IDAddModelFilesCheckBox').getSelected();
            const audio = view.byId('_IDAddModelAudioCheckBox').getSelected();

            const index = modelData.apis.findIndex(api => api.id === this._api);

            // The backend stores each model only once per API
            if (modelData.apis[index].models.some(element => element.model === llm)) {
                MessageBox.error(resourceBundle.getText("modelAlreadyExists"));
                return;
            }

            modelData.apis[index].models.push({
                "model": llm,
                "defaultModel": false,
                "tools": tools,
                "vision": vision,
                "files": files,
                "audio": audio
            });

            model.updateModelData(modelData);

            this.Dialog.close();
   
        },

        onOpenDialog: async function() {

			// Create dialog lazily
			this.Dialog ??= await this.loadFragment({
				name: "aaic.cockpit.fragment.AddModel",
                controller: this
			});

            // Always start empty, also after the dialog was cancelled
            const view = this.getView();

            view.byId('_IDAddModelInput').setValue("");
            view.byId('_IDAddModelToolsCheckBox').setSelected(false);
            view.byId('_IDAddModelVisionCheckBox').setSelected(false);
            view.byId('_IDAddModelFilesCheckBox').setSelected(false);
            view.byId('_IDAddModelAudioCheckBox').setSelected(false);

			this.Dialog.open();
		},

        onCloseDialog: function(event) {
            
            this.Dialog.close();

        },

        onToogleEdit: function(event) {

            if (this._edit === true) {

                const view = this.getView();

                const model = view.getModel("apis");

                if (model.hasChanges()) {

                    model.rollback();

                }

            }
            
            this._edit = !this._edit;

            this._setEditMode(this._edit);
            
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
                entity: 'API',
                keys: [{ id: this._api }],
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

            let model = view.getModel("apis");
            
            const endpoint = this.getEndpoint('llm_api');

            try {
                
                const modelData = await this.fetchData(endpoint);

                const index = modelData.apis.findIndex(api => api.id === this._api);

                model.setModelData(modelData);

                view.bindElement({
                    path: `/apis/${index}`,
                    model: "apis"
                });

                view.setBusy(false);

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

            }

        },

        _isValid: function(view) {

            Messaging.removeAllMessages();

            let modelData = view.getModel('apis').getData();

            let index = modelData.apis.findIndex(api => api.id === this._api);
            
            let isValid = modelData.apis[index].models.filter(m => m.defaultModel).length <= 1;

            if (isValid === false) {

                const resourceBundle = view.getModel("i18n").getResourceBundle();

                const message = new Message({
                    message: resourceBundle.getText("multipleDefaultModelError"),
                    description: resourceBundle.getText("multipleDefaultModelErrorDescription"),
                    type: MessageType.Error
                });
                
                Messaging.addMessages(message);
            }    

            return isValid;

        },

        _updateApi: async function(view) {

            let model = view.getModel('apis');

            let modelData = model.getData();

            if (this._isValid(view) === false) {
                return;
            }

            let index = modelData.apis.findIndex(api => api.id === this._api);
            
            const options = {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
				},
                body: JSON.stringify(modelData.apis[index])
			};

            view.setBusy( true );

            const resourceBundle = view.getModel("i18n").getResourceBundle();

            const endpoint = this.getEndpoint('llm_api');

            try {
                
                const responseData = await this.fetchData(endpoint, options);

                if (responseData.updated === true) {
                
                    MessageToast.show(resourceBundle.getText('changesSaved'));

                    model.commit();

                } else {

                    this.showRequestError(new Error(responseData.error || resourceBundle.getText("updateError")), "updateError");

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

        _setEditMode: function(editable) {
                        
            const view = this.getView();

            const idsEditable = ["_IDApiBaseUrlInput", 
                                 "_IDApiOAuthBaseUrlInput", 
                                 "_IDApiDisabledCheckbox", 
                                 "_IDApiClientIdInput", 
                                 "_IDApiClientSecretInput"];

            const idsEnable = ["_IDApiButtonSave",
                               "_IDApiOverflowToolbarButtonAdd",
                               "_IDApiOverflowToolbarButtonSetDefault",
                               "_IDApiOverflowToolbarButtonDelete"];                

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

        }

    });
});