sap.ui.define([
    "aaic/cockpit/controller/BaseController",
    "sap/ui/core/UIComponent"
], (BaseController, UIComponent) => {
    "use strict";

    return BaseController.extend("aaic.cockpit.controller.Main", {
        
        onInit() {

            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.getRoute("RouteMain").attachPatternMatched(this.onRouteMatched, this);

            // The APIs may be loaded or changed after the tiles are displayed
            this._apisBinding = ownerComponent.getModel("apis").bindList("/apis");

            this._apisBinding.attachChange(() => this._setApisTilesVisibility(this.getView()));

        },

        onRouteMatched: function (event) {

            const ownerComponent = this.getOwnerComponent();

            ownerComponent.setOnHoldNavigation();

            const sideNavigation = ownerComponent.getSideNavigation();

            if (sideNavigation) {
                sideNavigation.setSelectedKey("home");
            }

            this._loadData();

        },

        onBeforeRendering() {

            const oView = this.getView();

            this._setApisTilesVisibility(oView);
        
        },

        handleLinkPress: function (api) {

            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.navTo("RouteApi", { id: api.toUpperCase() });

        },

        onApiTilePress: function (api) {

            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.navTo("RouteApi", { id: api.toUpperCase() });

        },

        onTilePress: function (route) {

            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.navTo(route);

        },

        //################ Private APIs ###################

        _loadData: async function() {

            //return;
            
            const view = this.getView();

            const model = view.getModel("stats");

            const modelData = model.getData();

            // Keep the previous numbers on the tiles while they are refreshed
            if (modelData.tools === undefined) {
                this._setTilesState('Loading');
            }
         
            const endpoint = this.getEndpoint('stats');
          
            try {
                
                const stats = await this.fetchData(endpoint);

                model.setData(stats);

                this._setTilesState('Loaded');

            } catch (error) {
                this._setTilesState('Failed');
            }

        },

        _setTilesState: async function(state) {

            const view = this.getView();

            const tilesIds = ['_IDMainGenericTileTools', 
                              '_IDMainGenericTileDocuments',
                              '_IDMainGenericTileAgents',
                              '_IDMainGenericTileChats',
                              '_IDMainGenericTileLogs',
                              '_IDMainGenericTileAsyncTasks'];

            tilesIds.forEach(tileId => {

                const tile = view.byId(tileId);

                tile.setState(state);
                
            });                          

        },

        _setApisTilesVisibility: async function(oView) {

            const oModel = oView.getModel("apis");

            const oModelData = oModel.getData();

            const tiles = {
                "OPENAI": "_IDMainGenericTileOpenAI",
                "ANTHROPIC": "_IDMainGenericTileAnthropic",
                "GOOGLE": "_IDMainGenericTileGoogle",
                "MISTRAL": "_IDMainGenericTileMistral",
                "OLLAMA": "_IDMainGenericTileOllama",
                "SAP_AI_CORE": "_IDMainGenericTileSapAICore",
                "DEEPSEEK": "_IDMainGenericTileDeepseek",
                "MOONSHOT": "_IDMainGenericTileMoonshot"
            };

            if (oModelData.apis) {
                
                oModelData.apis.forEach(api => {

                    const oTile = oView.byId(tiles[api.id]);

                    if (oTile) {
                        oTile.setVisible(api.disabled !== true);
                    }

                });

            }
        }

    });
});