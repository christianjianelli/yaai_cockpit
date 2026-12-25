sap.ui.define([
    "aaic/cockpit/controller/BaseController",
    "sap/ui/core/Messaging",
    "sap/m/MessageBox",
    "aaic/cockpit/controller/Chat",
    "aaic/cockpit/controller/SequenceDiagram",
    "aaic/cockpit/controller/Markdown"
], (BaseController, Messaging, MessageBox, Chat, SequenceDiagram, Markdown) => {
    "use strict";

    return BaseController.extend("aaic.cockpit.controller.Chat", {

        onInit() {

            const ownerComponent = this.getOwnerComponent();

            const router = ownerComponent.getRouter();

            router.getRoute("RouteChat").attachPatternMatched(this.onRouteMatched, this);

        },

        onRouteMatched: function (event) {

            let args = event.getParameter("arguments");

            let view = this.getView();

            let model = view.getModel("chats");

            let modelData = model.getData();

            this._id = args.id;

            if (modelData.chats) {

                let index = modelData.chats.findIndex( chat => chat.id === this._id );
                
                view.bindElement({
                    path: `/chats/${index}`,
                    model: "chats"
                });

            }

            const ownerComponent = this.getOwnerComponent();

            ownerComponent.setOnHoldNavigation();

            const sideNavigation = ownerComponent.getSideNavigation();

            if (sideNavigation) {
                sideNavigation.setSelectedKey("chats");
            }
            
            Messaging.removeAllMessages();

            const iconTabBar = view.byId("_IDChatIconTabBar");

            iconTabBar.setSelectedKey("messages");            
            
            this._loadData();

        },

        onAfterRendering: function (event) {

            const view = this.getView();

            this.setMessagePopover(view);

        },

        onAfterRenderingHTMLControlSD: async function (event) {

            let view = this.getView();

            let model = view.getModel("chats");

            let modelData = model.getData();

            let chat = {};

            if (modelData.chats) {

                let index = modelData.chats.findIndex( chat => chat.id === this._id );

                chat = modelData.chats[index];

            }

            let mermaidSequenceDiagram;

            switch (chat.api) {
                case 'OPENAI':
                    mermaidSequenceDiagram = SequenceDiagram.createMermaidSequenceDiagramOpenAI(chat);
                    break;

                case 'ANTHROPIC':
                    mermaidSequenceDiagram = SequenceDiagram.createMermaidSequenceDiagramAnthropic(chat);
                    break;
                
                case 'GOOGLE':
                    mermaidSequenceDiagram = SequenceDiagram.createMermaidSequenceDiagramGoogle(chat);
                    break;
                
                case 'MISTRAL':
                case 'SAP_AI_CORE':
                case 'DEEPSEEK':
                case 'MOONSHOT':
                    mermaidSequenceDiagram = SequenceDiagram.createMermaidSequenceDiagramOpenAI(chat);
                    break;

                case 'OLLAMA':
                    mermaidSequenceDiagram = SequenceDiagram.createMermaidSequenceDiagramOllama(chat);
                    break;
                
                default:
                    mermaidSequenceDiagram = SequenceDiagram.createMermaidSequenceDiagramOpenAI(chat);
                    break;
            }
            
            const container = document.getElementById('aaic-sequence-diagram-container');

            if (!container) {
                return;
            }
            
            let pre = document.getElementById('aaic-sequence-diagram-source-code');

            if (!pre) {
                pre = document.createElement('pre');
                pre.id = 'aaic-sequence-diagram-source-code';
                pre.className = 'mermaid';
                pre.style = 'display:none';
                pre.textContent = mermaid;
                container.appendChild(pre);
            } else {
                pre.textContent = mermaid;
            }

            let div = document.getElementById('aaic-sequence-diagram-output');

            if (!div) {
                div = document.createElement('div');
                div.id = 'aaic-sequence-diagram-output';
                div.style = 'width:100%; text-align:center';
                container.appendChild(div);
            }

            // Render accepts an ID for the temporary SVG and the code
            const { svg } = await mermaid.render('mermaidSequenceDiagram', mermaidSequenceDiagram);
            
            // Insert the SVG into the output div
            div.innerHTML = svg;
        },

        onResumeChat: function(event) {
          
            const sidePanel = Chat.getSidePanel();

            if (sidePanel) {

                const view = this.getView();

                const apiInput = view.byId("_IDChatApiInput");

                if (apiInput) {
                    
                    Chat.api = apiInput.getValue();

                    const selectApiControl = Chat.getSelectApiControl();

                    if (selectApiControl) {
                        selectApiControl.setSelectedKey(Chat.api);
                    }

                }
                
                sidePanel.setActionBarExpanded(true);
                
                Chat.resumeChat(this._id);

            }

        },

        onRefreshChat: async function() {

            await this._loadData();

            this.onAfterRenderingHTMLControlSD();

        },

        onIconTabSelect: async function(event) {

            const selectedTabKey = event.getParameter("key");

            if (selectedTabKey === "planning") {

                const view = this.getView();

                document.getElementById('aaic-agent-plan-container').innerHTML = '';

                const model = view.getModel("chats");

                const modelData = model.getData();

                const index = modelData.chats.findIndex( chat => chat.id === this._id );

                const planRagId = modelData.chats[index].planRagId

                if (planRagId === ""){
                    return;
                }

                const endpoint = this.getEndpoint('rag_doc');

                view.setBusy(true);

                const responseData = await this.fetchItem(endpoint + "&id=" + encodeURIComponent(planRagId), "document");

                view.setBusy(false);

                if (!responseData?.document.content) {
                    return;
                }

                document.getElementById('aaic-agent-plan-container').innerHTML = Markdown.toHtml(responseData.document.content);

            }

        },

         onPrintAgentPlan: function (event) {

            const view = this.getView();

            const resourceBundle = view.getModel("i18n").getResourceBundle();

            const printWindow = window.open("", "_blank");

            const plan = document.getElementById('aaic-agent-plan-container').innerHTML;

            const title = resourceBundle.getText("agentPlan");

            printWindow.document.write(`
                <html>
                <head>
                    <title>${title}</title>
                </head>
                <body>
                    ${plan}
                </body>
                </html>
            `);

            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();

        },

        onGetSequenceDiagramScreenShot: async function() {
          
            const element = document.getElementById('aaic-sequence-diagram-container');
            
            if (element) {

                const view = this.getView();
                
                view.setBusy(true);

                await html2canvas(element).then(canvas => {
                    const link = document.createElement('a');
                    link.href = canvas.toDataURL();
                    link.download = this._id + '_sd.png';
                    link.click();
                });

                view.setBusy(false);

            } else {
                console.error('sequence diagram element not found.');
            }

        },

        onApproveApprovalRequest: async function(event) {

            const buttonId = event.getSource().getId();

            let scope = 'ONE_TIME';

            if (buttonId.includes("ApproveAll")) {
                scope = 'CHAT';
            }
            
            const view = this.getView();
            
            const resourceBundle = view.getModel("i18n").getResourceBundle();
            
            const table = view.byId("_IDChatApprovalsTable");
            
            let selectedItems = [];

            if (table) {
                selectedItems = table.getSelectedItems();
            }

            if (selectedItems.length === 0) {
                return;
            }

            if (selectedItems.length > 1) {
                MessageBox.information(resourceBundle.getText("multipleApprovalsNotAllowed"));
                return;
            }

            const chatId = this._id;
            const endpoint = this.getEndpoint('approval');

            selectedItems.forEach(async (item) => {

                const context = item.getBindingContext("chats");

                if (context) {
                    
                    const formData = new FormData();

                    // Fill form data
                    formData.append('chat_id', chatId);
                    formData.append('class_name', context.getProperty("className"));
                    formData.append('method_name', context.getProperty("methodName"));
                    formData.append('scope', scope);
                    formData.append('action', 'approve');

                    try {

                        // Await the fetch call. This pauses execution until the response is received.
                        const response = await fetch(endpoint, {
                            method: 'PUT',
                            body: formData
                        });

                        if (!response.ok) {
                            throw new Error(`HTTP error! status: ${response.status}`);
                        }

                        // Await the response.json() call to parse the body.
                        const responseData = await response.json();

                        // Handle the successful data
                        if (responseData.updated) {
                            
                            console.log('Approval request approved successfully:', responseData);   

                            this._loadData();

                        } else {
                            throw new Error(responseData.error || resourceBundle.getText("updateError"));
                        }

                    } catch (error) {
                
                        // Handle any errors during the fetch or parsing process
                        console.error('Update operation failed:', error);

                        this.showRequestError(error, "updateError");
                        
                    }    
                }
            });

        },

        onDownloadFile: function(event) {

            const view = this.getView();

            const model = view.getModel("chats");

            const modelData = model.getData();

            const source = event.getSource();

            const context = source.getBindingContext("chats");

            if (!context) {
                return;
            }

            const filename = context.getProperty("filename");

            modelData.chats.forEach(chat => {

                if (chat.id === this._id) {
                    
                    chat.files.forEach(file => {

                        if (file.filename === filename) {
                            const dataUrl = `data:${file.contentType};base64,${file.content}`;
                            this._downloadBase64File(dataUrl, file.filename);
                        }

                    });

                }
            
            });
        },

        //################ Private APIs ###################

        _loadData: async function() {

            const view = this.getView();

            view.setBusy(true);
         
            const endpoint = this.getEndpoint('chat');
          
            const responseData = await this.fetchItem(endpoint + "&id=" + encodeURIComponent(this._id), "chat");

            if (!responseData) {
                return;
            }

            const chat = {
                    id: responseData.chat.id,
                    api: responseData.chat.api,
                    username: responseData.chat.username,
                    chatDate: responseData.chat.chatDate,
                    chatTime: responseData.chat.chatTime,
                    maxSeqNo: responseData.chat.maxSeqNo,
                    tokens: responseData.chat.tokens,
                    blocked: responseData.chat.blocked,
                    planRagId: responseData.chat.planRagId,
                    messages: responseData.chat.messages,
                    approvals: responseData.chat.approvals,
                    log: responseData.chat.log,
                    tools: responseData.chat.tools,
                    files: responseData.chat.files,
                    taskFlow: responseData.chat.taskFlow
                };

            if (chat.planRagId.length > 0) {
                view.byId("_IDChatIconTabFilterAgentPlan").setVisible(true);
            } else {
                view.byId("_IDChatIconTabFilterAgentPlan").setVisible(false);
            }

            if (chat.tools.length > 0) {
                view.byId("_IDChatIconTabFilterLoadedTools").setVisible(true);
            } else {
                view.byId("_IDChatIconTabFilterLoadedTools").setVisible(false);
            }    

            if (chat.taskFlow.length > 0) {
                view.byId("_IDChatIconTabFilterTaskflow").setVisible(true);
            } else {
                view.byId("_IDChatIconTabFilterTaskflow").setVisible(false);
            }

            let model = view.getModel("chats");

            let modelData = model.getData();

            let index = 0;

            if (!modelData.chats) {
            
                modelData.chats = [];
            
                modelData.chats.push(chat);
            
            } else {
                
                index = modelData.chats.findIndex( chat => chat.id === this._id );
                
                if(!modelData.chats[index]) {
                   
                    modelData.chats.push(chat);

                    index = modelData.chats.length - 1;
                
                } else {
                    
                    modelData.chats[index] = chat;
                }

                model.setData(modelData);
            }

            view.bindElement({
                path: `/chats/${index}`,
                model: "chats"
            });

            view.setBusy(false);

        },

        _downloadBase64File: function(dataUrl, filename) {
            
            const link = document.createElement("a");
                        
            link.href = dataUrl;
            
            link.download = filename;
            
            document.body.appendChild(link);
            
            link.click();

            document.body.removeChild(link);
        }
    });
});