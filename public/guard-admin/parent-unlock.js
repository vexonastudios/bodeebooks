// This isolated dashboard uses several independent clients for the same
// authenticated bridge. Ask the top-level parent page only on a server
// challenge. A PIN never enters the dashboard frame or the message channel.
(() => {
  if (window.parent === window) return;
  const send = window.fetch.bind(window);
  window.fetch = async (url, init) => {
    const response = await send(url, init);
    if (response.status !== 428 || init?.method !== 'POST' || typeof url !== 'string' ||
        typeof init.body !== 'string') return response;
    const target = new URL(url, location.href);
    if (target.origin !== location.origin || !/^\/guard\/dashboard\/(bridge|legacy)\/?$/.test(target.pathname)) return response;
    const approved = await new Promise(resolve => {
      const {port1, port2} = new MessageChannel();
      const done = ok => {
        clearTimeout(timeout);
        port1.close();
        init.signal?.removeEventListener('abort', cancel);
        resolve(ok);
      };
      // A network timeout can elapse while a parent verifies their identity.
      // Explicit cancellation still discards the pending change.
      const cancel = () => {
        if (init.signal?.reason?.name !== 'TimeoutError') done(false);
      };
      const timeout = setTimeout(() => done(false), 300000);
      port1.onmessage = event => done(event.data === true);
      if (init.signal?.aborted && init.signal.reason?.name !== 'TimeoutError') return cancel();
      init.signal?.addEventListener('abort', cancel, {once:true});
      window.parent.postMessage('guard-parent-unlock', location.origin, [port2]);
    });
    if (!approved) return Response.json({error:'The original dashboard change wasn’t approved.'},{status:428});
    if (init.signal?.aborted && init.signal.reason?.name !== 'TimeoutError')
      return Response.json({error:'The original dashboard change wasn’t approved.'},{status:428});
    return send(url, {...init, signal:AbortSignal.timeout(15000)});
  };
})();
