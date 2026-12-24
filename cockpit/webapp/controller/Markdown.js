sap.ui.define([], function () {
    "use strict";

    let markdown;

    return {

        /**
         * Convert markdown to sanitized HTML that is safe to assign to innerHTML.
         * HTML tags in the source are displayed as text (only <br> is kept), so
         * ABAP field symbols such as <ls_data> are not lost.
         */
        toHtml: function (text) {

            if (!markdown) {

                markdown = new window.marked.Marked({
                    tokenizer: {
                        // No token returned: the source is handled as regular text and escaped
                        html() {
                            return undefined;
                        },
                        tag(src) {
                            const match = /^<br\s*\/?>/i.exec(src);
                            if (match) {
                                return { type: "html", raw: match[0], text: "<br>", block: false };
                            }
                            return undefined;
                        }
                    }
                });

            }

            return window.DOMPurify.sanitize(markdown.parse(String(text ?? "")));

        },

        /**
         * Escape plain text to be used in HTML content or attribute values.
         */
        escapeHtml: function (text) {

            const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

            return String(text ?? "").replace(/[&<>"']/g, char => entities[char]);

        }

    };

});
