// Arabic pages read right to left. Without isolation a figure drifts away from its sign and unit.
const marks = /[\u200e\u200f\u061c]/g;
const sign = "[-+\u2212]?";
const unit = "(?:\\s?(?:[\u00d7%]|[A-Z]{0,3}[$\u20ac\u00a3\u20ba](?:/[A-Za-z]+)?|[A-Za-z$\u20ac\u00b0][A-Za-z$\u20ac\u20ba\u00b2\u00b3/\u00b0]*(?:\\sAC)?))?";
const figure = new RegExp(
  `${sign}(?:[A-Z]{0,3}[$\u20ac\u00a3\u20ba])?\\d[\\d.,]*(?:\\s?[\u2013\u2014/:-]\\s?\\d[\\d.,]*)*${unit}`,
  "g",
);
const skip = "script,style,textarea,select,[data-plain]";

export function isolate(text) {
  if (text.includes("\u2066")) return text;
  return text.replace(marks, "").replace(figure, "\u2066$&\u2069");
}
function walk(root) {
  const nodes = [];
  if (root.nodeType === Node.TEXT_NODE) nodes.push(root);
  else if (root.nodeType === Node.ELEMENT_NODE) {
    const list = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (list.nextNode()) nodes.push(list.currentNode);
  }
  for (const node of nodes) {
    if (!/\d/.test(node.data) || !node.parentElement || node.parentElement.closest(skip)) continue;
    const next = isolate(node.data);
    if (next !== node.data) node.data = next;
  }
}
let watcher;
export function bidi(on) {
  watcher?.disconnect();
  watcher = null;
  if (!on) return;
  walk(document.body);
  watcher = new MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === "characterData") walk(c.target);
      else c.addedNodes.forEach(walk);
    }
  });
  watcher.observe(document.body, { childList: true, characterData: true, subtree: true });
}
