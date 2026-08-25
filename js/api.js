/* Shared API helper for all Busly pages.
   Talks to the backend at /api/* using httpOnly cookies. */
(function () {
  async function request(method, url, body) {
    const opts = {
      method: method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }
    };
    if (body !== undefined) opts.body = JSON.stringify(body);
    let res;
    try {
      res = await fetch(url, opts);
    } catch (e) {
      throw new Error('مش قادر نتواصل مع السيرفر. تأكد إنه شغال (npm start) وافتح الموقع من http://localhost:3000');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || 'خطأ غير متوقع');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  window.api = {
    get: function (url) { return request('GET', url); },
    post: function (url, body) { return request('POST', url, body); },
    put: function (url, body) { return request('PUT', url, body); },
    del: function (url) { return request('DELETE', url); }
  };
})();
