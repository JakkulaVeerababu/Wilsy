// Runs on wilsy.in pages only. Lets the page know the helper is installed, passes the person's "Auto apply"
// request to the background runner (auto.js), and passes progress back. Only messages from the page itself
// (same window, same origin) are passed on.
(function () {
  const origin = location.origin;
  document.documentElement.dataset.wilsyHelper = '2';
  const toPage = message => window.postMessage({source: 'wilsy-helper', ...message}, origin);
  toPage({type: 'ready', version: 2});
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== origin) return;
    const m = event.data;
    if (!m || m.source !== 'wilsy-page' || !['auto-start', 'auto-stop', 'auto-status', 'ping'].includes(m.type)) return;
    if (m.type === 'ping') return toPage({type: 'ready', version: 2, id: m.id});
    const {source, id, ...message} = m;
    chrome.runtime.sendMessage(message).then(reply => toPage({type: 'reply', id, reply}))
      .catch(() => toPage({type: 'reply', id, reply: {error: 'The WILSY Apply Helper did not answer. Reload this page.'}}));
  });
  chrome.runtime.onMessage.addListener(message => { if (message?.type === 'auto-progress') toPage(message); });
})();
