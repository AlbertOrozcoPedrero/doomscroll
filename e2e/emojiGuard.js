// Watches every page of a browser context for UI text that still shows a raw emoji we draw as an icon
// (🧠 should always be the brain icon: render it through IconText / RichText, never a plain <Text>).
const RAW = ['🧠'];
async function emojiGuard(ctx) {
  const hits = new Set();
  await ctx.exposeBinding('__rawEmoji', (_src, text) => hits.add(text));
  await ctx.addInitScript((raw) => {
    const scan = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (raw.some((e) => n.nodeValue.includes(e))) {
          const el = n.parentElement;
          if (el && el.offsetParent !== null) window.__rawEmoji((el.textContent || '').slice(0, 90));
        }
      }
    };
    const start = () => {
      scan(document.body);
      new MutationObserver((ms) => ms.forEach((m) => {
        if (m.type === 'characterData') scan(m.target.parentNode || document.body);
        m.addedNodes.forEach((a) => scan(a.nodeType === 3 ? a.parentNode || document.body : a));
      })).observe(document.body, { subtree: true, childList: true, characterData: true });
    };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }, RAW);
  return hits;
}
module.exports = { emojiGuard };
