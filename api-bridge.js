/**
 * संजय एग्रीकल्चर वर्क्स — GitHub Pages से Google Apps Script API ब्रिज
 */
(function () {
  if (window.google && window.google.script && window.google.script.run) return;

  function getApiUrl() {
    var u = (window.API_URL || "").trim();
    if (!u || u.indexOf("PASTE_YOUR_EXEC_URL") !== -1) return "";
    return u;
  }

  function callPost(payload, okCb, errCb) {
    var url = getApiUrl();
    if (!url) {
      if (errCb) errCb(new Error("config.js में /exec लिंक नहीं डाला गया है।"));
      return;
    }
    fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.text(); })
      .then(function (txt) {
        var data = JSON.parse(txt);
        if (okCb) okCb(data);
      })
      .catch(function (err) {
        if (errCb) errCb(err);
      });
  }

  function makeRunner(okCb, errCb) {
    return {
      withSuccessHandler: function (fn) { return makeRunner(fn, errCb); },
      withFailureHandler: function (fn) { return makeRunner(okCb, fn); },

      getWebAppUrl: function () {
        var base = window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, "/");
        setTimeout(function () { if (okCb) okCb(base); }, 10);
      },

      loadDataFromDrive: function () {
        var url = getApiUrl();
        if (!url) {
          if (errCb) errCb(new Error("config.js में /exec लिंक नहीं डाला गया है।"));
          return;
        }
        var sep = url.indexOf("?") === -1 ? "?" : "&";
        fetch(url + sep + "action=load&t=" + Date.now(), {
          method: "GET",
          redirect: "follow"
        })
          .then(function (r) { return r.text(); })
          .then(function (txt) {
            var data = JSON.parse(txt);
            if (okCb) okCb(data);
          })
          .catch(function (err) {
            if (errCb) errCb(err);
          });
      },

      saveAllDataToDriveAndSheet: function (appData) {
        callPost({ action: "save", data: appData }, okCb, errCb);
      },

      archiveSeasonData: function (seasonName, appData) {
        callPost({ action: "archive", seasonName: seasonName, data: appData }, okCb, errCb);
      },

      submitPublicBooking: function (req) {
        callPost({ action: "publicBooking", req: req }, okCb, errCb);
      }
    };
  }

  window.google = { script: { run: makeRunner(null, null) } };
})();
