sap.ui.define([
    "sap/m/MessageToast"
],
    function (MessageToast) {
        "use strict";
        return {

            createMermaidSequenceDiagramOpenAI: function (chat) {

                const roleMap = {
                    system: "System",
                    developer: "Developer",
                    user: "User",
                    assistant: "Assistant"
                };

                const participantOrder = [
                    "System",
                    "Developer",
                    "User",
                    "Assistant",
                    "Tool"
                ];

                // Reordered collected participants
                const orderedParticipants = [];

                if (!chat.messages) {
                    return "sequenceDiagram\n";
                }

                const messages = chat.messages;

                // Use only a Set to collect participants in order of appearance
                const participantsSet = new Set();

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    let { role, type } = msg;
                    if (type === "function_call" || type === "function_call_output") {
                        participantsSet.add("Assistant");
                        participantsSet.add("Tool");
                    } else if (role) {
                        const mappedRole = roleMap[role] || role;
                        participantsSet.add(mappedRole);
                    }
                }

                for (const participant of participantOrder) {
                    if (participantsSet.has(participant)) {
                        orderedParticipants.push(participant);
                    }
                }

                // Clear the original Set and populate it in the new order
                participantsSet.clear();

                for (const participant of orderedParticipants) {
                    participantsSet.add(participant);
                }

                let mermaid = "---\nconfig:\n  theme: neutral\n---\nsequenceDiagram\n";

                for (const p of participantsSet) {
                    mermaid += `participant ${p}\n`;
                }

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    let { role, content, type, name, output } = msg;

                    // Tool call
                    if (type === "function_call") {
                        mermaid += `Assistant ->> Tool: Tool call: ${this._toLabel(name)}\n`;
                    }
                    // Tool response
                    else if (type === "function_call_output") {
                        mermaid += `Tool ->> Assistant: Tool response: ${this._toLabel(output)}\n`;
                    }
                    // Normal message
                    else if (role) {
                        let from = roleMap[role] || role;
                        let to;
                        if (from === "Developer" || from === "System") to = "Assistant";
                        else if (from === "User") to = "Assistant";
                        else if (from === "Assistant") to = "User";
                        mermaid += `${from} ->> ${to}: ${this._toLabel(this._getText(content))}\n`;
                    }
                }
                return mermaid;
            },

            createMermaidSequenceDiagramAnthropic: function (chat) {

                const roleMap = {
                    system: "System",
                    user: "User",
                    assistant: "Assistant",
                    tool: "Tool"
                };

                if (!chat.messages) {
                    return "sequenceDiagram\n";
                }

                const messages = chat.messages;

                // Use only a Set to collect participants in order of appearance
                const participantsSet = new Set();

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    
                    let { role } = msg;

                    if (role) {
                        const mappedRole = roleMap[role] || role;
                        participantsSet.add(mappedRole);
                    }

                    const content = this._parseList(msg.content);

                    if (Array.isArray(content)) {

                        content.forEach(element => {

                            if (element.type === "tool_use" || element.type === "tool_result") {
                                participantsSet.add("Assistant");
                                participantsSet.add("Tool");
                            }
                            
                        });

                    }
                    
                }

                let mermaid = "---\nconfig:\n  theme: neutral\n---\nsequenceDiagram\n";

                for (const p of participantsSet) {
                    mermaid += `participant ${p}\n`;
                }

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    const role = msg.role;

                    let content = this._parseList(msg.content);

                    //The default content type is text 
                    if (!Array.isArray(content)) {
                        content = [{ type: "text", text: content }];
                    }

                    content.forEach(element => {
                        // Tool call
                        if (element.type === "tool_use") {
                            mermaid += `Assistant ->> Tool: Tool call: ${this._toLabel(element.name)}\n`;
                        }
                        // Tool response
                        else if (element.type === "tool_result") {
                            mermaid += `Tool ->> Assistant: Tool response: ${this._toLabel(element.content)}\n`;
                        }
                        // Normal message
                        else if (role) {
                            let from = roleMap[role] || role;
                            let to;
                            if (from === "User") to = "Assistant";
                            else if (from === "System") to = "Assistant";
                            else if (from === "Assistant" && element.type === "tool_use") to = "Tool";
                            else if (from === "Assistant") to = "User";
                            mermaid += `${from} ->> ${to}: ${this._toLabel(this._getText([element]))}\n`;
                        }

                    });
                }
                return mermaid;

            },

            createMermaidSequenceDiagramGoogle: function (chat) {

                const roleMap = {
                    system: "System",
                    user: "User",
                    model: "Model"
                };

                if (!chat.messages) {
                    return "sequenceDiagram\n";
                }

                const messages = chat.messages;

                // Use only a Set to collect participants in order of appearance
                const participantsSet = new Set();

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    
                    let { role, parts } = msg;

                    if (role) {
                        const mappedRole = roleMap[role] || role;
                        participantsSet.add(mappedRole);
                    }

                    try {
                        parts = JSON.parse(parts);
                    } catch {
                        //No problem ...
                    }

                    if (Array.isArray(parts)) {

                        parts.forEach(element => {

                            if (element.function_call || element.function_response) {
                                participantsSet.add("Model");
                                participantsSet.add("Tool");
                            }
                            
                        });

                    }
                    
                }

                let mermaid = "---\nconfig:\n  theme: neutral\n---\nsequenceDiagram\n";

                for (const p of participantsSet) {
                    mermaid += `participant ${p}\n`;
                }

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    let { role, parts } = msg;

                    try {
                        parts = JSON.parse(parts);
                    } catch {
                        //No problem ...
                    }

                    if (Array.isArray(parts)) {

                        parts.forEach(element => {
                            // Tool call
                            if (element.function_call) {
                                mermaid += `Model ->> Tool: Tool call: ${this._toLabel(element.function_call.name)}\n`;
                            }
                            // Tool response
                            else if (element.function_response) {
                                mermaid += `Tool ->> Model: Tool response: ${this._toLabel(element.function_response.response?.text ?? element.function_response.response)}\n`;
                            }
                            // Normal message
                            else if (role) {
                                let from = roleMap[role] || role;
                                let to;
                                if (from === "User") to = "Model";
                                else if (from === "System") to = "Model";
                                else if (from === "Model") to = "User";
                                mermaid += `${from} ->> ${to}: ${this._toLabel(this._getText([element]))}\n`;
                            }

                        });

                    }

                }
                return mermaid;

            },

            createMermaidSequenceDiagramOllama: function (chat) {

                const roleMap = {
                    system: "System",
                    user: "User",
                    assistant: "Assistant",
                    tool: "Tool"
                };

                if (!chat.messages) {
                    return "sequenceDiagram\n";
                }

                const messages = chat.messages;

                // Use only a Set to collect participants in order of appearance
                const participantsSet = new Set();

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    let { role } = msg;
                    if (role) {
                        const mappedRole = roleMap[role] || role;
                        participantsSet.add(mappedRole);
                    }
                }

                let mermaid = "---\nconfig:\n  theme: neutral\n---\nsequenceDiagram\n";

                for (const p of participantsSet) {
                    mermaid += `participant ${p}\n`;
                }

                for (const msgObj of messages) {
                    let msg;
                    try {
                        msg = JSON.parse(msgObj.msg);
                    } catch {
                        continue;
                    }
                    let { role, content, tool_calls, tool_name} = msg;

                    // Tool call
                    if (Array.isArray(tool_calls) && tool_calls.length > 0) {
                        tool_calls.forEach(tool_call => {
                            mermaid += `Assistant ->> Tool: Tool call: ${this._toLabel(tool_call.function?.name)}\n`;
                        });
                    }
                    // Tool response
                    else if (tool_name) {
                        mermaid += `Tool ->> Assistant: Tool response: ${this._toLabel(content)}\n`;
                    }
                    // Normal message
                    else if (role) {
                        let from = roleMap[role] || role;
                        let to;
                        if (from === "System") to = "Assistant";
                        else if (from === "User") to = "Assistant";
                        else if (from === "Assistant") to = "User";
                        mermaid += `${from} ->> ${to}: ${this._toLabel(this._getText(content))}\n`;
                    }
                }
                return mermaid;
            },
            
            //################ Private APIs ###################

            /**
             * Return the list if the content is a list of blocks, also if it was stored
             * as a JSON string. Any other content is returned unchanged.
             */
            _parseList: function(content) {

                if (typeof content !== "string") {
                    return content;
                }

                try {
                    const parsed = JSON.parse(content);
                    const isList = Array.isArray(parsed) && parsed.length > 0 && parsed.every(element => element && element.type);
                    return isList ? parsed : content;
                } catch {
                    return content;
                }

            },

            /**
             * Get the text of a message. Blocks without text, such as images, are shown by their type.
             */
            _getText: function(content) {

                if (!Array.isArray(content)) {
                    return content;
                }

                return content.map(element => element?.text ?? element?.type ?? "").join(" ");

            },

            /**
             * Convert any value to a short, single-line text that is valid in the diagram.
             */
            _toLabel: function(value) {

                let text = value ?? "";

                if (typeof text !== "string") {
                    text = JSON.stringify(text);
                }

                text = text.replace(/[\r\n]+/g, " ");

                if (text.length > 60) {
                    // Spread the text to not cut an emoji in half
                    text = [...text.slice(0, 120)].slice(0, 57).join("") + "...";
                }

                return this._escapeForMermaid(text);

            },

            _escapeForMermaid: function(text) {
                if (text === null || text === undefined) {
                    return "";
                }
                if (typeof text !== 'string') {
                    let converted = JSON.stringify(text);
                    converted = converted.slice(0, 57) + "...";
                    return converted.replace(/[&<>();#\n\r]/g, "");
                }    
                return text.replace(/[&<>();#\n\r]/g, "");
            }

        };
    });