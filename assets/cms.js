(function () {
  "use strict";
  const page = document.body && document.body.dataset.cmsPage;
  if (!page) return;
  function applyText(el, value) {
    // Split-word animation wraps text in spans. Updating its original text nodes
    // after that split leaves a second copy of the sentence overlapping the words.
    // For CMS-managed copy, use plain text and disable only that text-splitting
    // animation so the paragraph always lays out correctly.
    if (el.hasAttribute("data-8b-split")) {
      el.textContent = String(value == null ? "" : value);
      el.removeAttribute("data-8b-split");
      el.removeAttribute("data-8b-motion");
      return;
    }
    // Preserve inline emphasis, spans and nested links instead of flattening the markup.
    const childText = Array.from(el.children).map(child => child.textContent || "");
    let remaining = String(value == null ? "" : value);
    childText.forEach((part, index) => {
      if (!part) return;
      const marker = "\u0000CMS_CHILD_" + index + "\u0000";
      const at = remaining.indexOf(part);
      if (at !== -1) remaining = remaining.slice(0, at) + marker + remaining.slice(at + part.length);
    });
    remaining = remaining.replace(/\u0000CMS_CHILD_\d+\u0000/g, "");
    const directText = Array.from(el.childNodes).filter(node => node.nodeType === Node.TEXT_NODE);
    if (!el.children.length) {
      el.textContent = String(value == null ? "" : value);
    } else if (directText.length) {
      directText[0].nodeValue = remaining;
      directText.slice(1).forEach(node => { node.nodeValue = ""; });
    }
  }
  fetch("/data/site-content.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("CMS content unavailable");
      return response.json();
    })
    .then(data => {
      const config = data.pages && data.pages[page];
      if (!config || !config.elements) return;
      if (config.title) document.title = config.title;
      if (config.description) {
        let meta = document.querySelector('meta[name="description"]');
        if (meta) meta.setAttribute("content", config.description);
      }
      document.querySelectorAll("[data-cms-key]").forEach(element => {
        const item = config.elements[element.dataset.cmsKey];
        if (!item) return;
        if (item.type === "image") {
          if (item.src) element.setAttribute("src", item.src);
          if (item.alt !== undefined) element.setAttribute("alt", item.alt);
        } else if (item.type === "text") {
          applyText(element, item.value);
        }
      });
    })
    .catch(error => console.warn("The Broguys CMS:", error.message));
})();