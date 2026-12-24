sap.ui.define(
	[
		"sap/ui/core/UIComponent",
		"sap/ui/core/mvc/Controller",
		"sap/ui/core/Messaging",
		"sap/ui/core/message/Message",
		"sap/ui/core/message/MessageType",
		"sap/ui/core/routing/History",
		"sap/m/MessageBox",
		"sap/m/MessagePopover",
		'sap/m/MessageItem',
		"sap/ui/model/Filter",
		"sap/ui/model/FilterOperator"
	],
	function (UIComponent, Controller, Messaging, Message, MessageType, History, MessageBox, MessagePopover, MessageItem, Filter, FilterOperator) {
		"use strict";

		return Controller.extend("aaic.cockpit.controller.BaseController", {

			getRouter: function () {
				return UIComponent.getRouterFor(this);
			},

			onNavBack: function (event) {

				let history, previousHash;

				history = History.getInstance();
				previousHash = history.getPreviousHash();

				Messaging.removeAllMessages();

				if (previousHash !== undefined) {
					window.history.go(-1);
				} else {
					this.getRouter().navTo("RouteMain", {}, true /*no history*/);
				}
			},

			onNavBackMaster: function (route) {

				const ownerComponent = this.getOwnerComponent();

				ownerComponent.setOnHoldNavigation(route);
        
				const preventDataLoss = ownerComponent.preventDataLoss();

				if (preventDataLoss === true) {
					return;
				} else {

					// Clear on hold navigation 
					ownerComponent.setOnHoldNavigation();

					Messaging.removeAllMessages();

					const router = this.getRouter();

					router.navTo(route);

				}

			},

			setMessagePopover: function (view) {

				this._getMessagePopover();

				view.addDependent(this._messagePopover);

			},

			openMessagePopover: function (event) {

				this.onMessagePopoverPress(event);

			},

			onMessagePopoverPress: function (event) {

				if (this._messagePopover.isOpen()) {
					this._messagePopover.focus();
					return;
				}

				this._messagePopover.toggle(event.getSource());
			},

			getEndpoint: function (resource) {

				let baseUrl = '/sap/yaai/';
				let urlParams = '?r=' + Date.now();

				return baseUrl + resource + urlParams;

			},

			fetchData: async function (url, options = {}) {

				const defaultOptions = {
					method: 'GET',
					headers: {
						'Cache-Control': 'no-cache',
						'Pragma': 'no-cache',
						'Content-Type': 'application/json'
					},
					...options
				};

				try {
					const response = await fetch(url, defaultOptions);

					if (!response.ok) {
						throw new Error(`HTTP error! status: ${response.status}`);
					}

					// Handle different response types
					const contentType = response.headers.get('content-type');
					if (contentType && contentType.includes('application/json')) {
						return await response.json();
					} else {
						return await response.text();
					}
				} catch (error) {
					console.log('Error fetching data:', error);
					throw error;
				}
			},

			/**
			 * Read a single item from the backend and return the response.
			 * If the request fails or the item does not exist, the error is shown, the
			 * view is released and undefined is returned.
			 */
			fetchItem: async function (url, property) {

				try {

					const responseData = await this.fetchData(url);

					const value = responseData?.[property];

					const item = Array.isArray(value) ? value[0] : value;

					// For an unknown id the backend may return an empty list or an initial item
					if (!item || item.id === "" || item.className === "") {
						const resourceBundle = this.getView().getModel("i18n").getResourceBundle();
						throw new Error(resourceBundle.getText("resourceNotFound"));
					}

					return responseData;

				} catch (error) {

					this.getView().setBusy(false);

					this.showRequestError(error);

				}

			},

			// Shows only the entries of a SelectDialog that contain the search text in one of the properties
			filterSelectDialog: function (event, paths) {

				const value = event.getParameter("value");

				const filters = paths.map(path => new Filter({
					path: path,
					operator: FilterOperator.Contains,
					value1: value
				}));

				event.getParameter("itemsBinding").filter(value ? [new Filter({ filters: filters, and: false })] : []);

			},

			showRequestError: function (error, descriptionKey = "communicationError") {

				const resourceBundle = this.getView().getModel("i18n").getResourceBundle();

				MessageBox.error(error.message);

				Messaging.addMessages(new Message({
					message: error.message,
					description: resourceBundle.getText(descriptionKey),
					type: MessageType.Error
				}));

			},

			isAPIEnabled: function (apiName) {

				const view = this.getView();
				
				const apisModel = view.getModel("apis");

        		const apisModelData = apisModel.getData();

				apisModelData.apis.forEach(element => {
                    if (element.id === apiName) {
                        return !element.disabled;
                    }
                });

			},

			//################ Private APIs ###################

			_getMessagePopover: function () {

				if (!this._messagePopover) {
					this._messagePopover = new MessagePopover({
						items: {
							path: "message>/",
							template: new MessageItem(
								{
									title: "{message>message}",
									subtitle: "{message>additionalText}",
									type: "{message>type}",
									description: "{message>description}"
								})
						}
					});
				}

				return this._messagePopover;

			},

			_formatDateYYYYMMDD: function (date) {
				const year = date.getFullYear();
				const month = String(date.getMonth() + 1).padStart(2, '0');
				const day = String(date.getDate()).padStart(2, '0');
				return `${year}${month}${day}`;
			},

			_formatTimeHHMMSS: function (date) {
				const hours = String(date.getHours()).padStart(2, '0');
				const minutes = String(date.getMinutes()).padStart(2, '0');
				const seconds = String(date.getSeconds()).padStart(2, '0');
				return `${hours}${minutes}${seconds}`;
			},

			_isDirty: function() {

				const ownerComponent = this.getOwnerComponent();

				return ownerComponent.isDirty();        	

			}

		});
	}
);
