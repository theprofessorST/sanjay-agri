/* =========================================================
 * js_pro.js — 6 प्रो फीचर्स इंजन:
 * 1. Offline Service Worker   2. Diesel Drum Live Stock
 * 3. Farm GPS & Google Maps   4. Tractor Hour Meter Servicing
 * 5. Team Daily Attendance    6. PNG Photo Receipt & Profit Chart
 * ========================================================= */

// --- 1. 100% ऑफलाइन Service Worker रजिस्ट्रेशन ---
function registerOfflineSW() {
  if ("serviceWorker" in navigator && location.protocol === "https:" && location.hostname.indexOf("script.google.com") === -1) {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }
}

// --- डेटा संरचना सुनिश्चित करें ---
function ensureProData() {
  if (!Array.isArray(D.attendance)) D.attendance = [];
  if (D.settings.openingDrumLitre === undefined) D.settings.openingDrumLitre = 0;
  if (D.settings.drumAvgRate === undefined) D.settings.drumAvgRate = 90;
  if (!D.settings.hourMeter || typeof D.settings.hourMeter !== "object") {
    D.settings.hourMeter = {
      t1: { current: 0, mobil: 0, hydraulic: 0, filter: 0, blade: 0 },
      t2: { current: 0, mobil: 0, hydraulic: 0, filter: 0, blade: 0 },
      limits: { mobil: 250, hydraulic: 500, filter: 100, blade: 150 }
    };
  }
  ["t1", "t2"].forEach(function (k) {
    if (!D.settings.hourMeter[k]) D.settings.hourMeter[k] = { current: 0, mobil: 0, hydraulic: 0, filter: 0, blade: 0 };
  });
  if (!D.settings.hourMeter.limits) {
    D.settings.hourMeter.limits = { mobil: 250, hydraulic: 500, filter: 100, blade: 150 };
  }
}

function proInit() {
  ensureProData();
  registerOfflineSW();
  if ($("attDt") && !$("attDt").value) $("attDt").value = offISO(0);
  renderDrumStock();
  renderHourAlerts();
  renderAttendance();
}

// =========================================================
// 2. खेत की GPS लोकेशन (Google Maps पिन व रास्ता)
// =========================================================
function captureGps(inputId) {
  if (!navigator.geolocation) {
    alertBox("इस ब्राउज़र में GPS उपलब्ध नहीं है।", "⚠️");
    return;
  }
  toast("📍 GPS लोकेशन ली जा रही है...");
  navigator.geolocation.getCurrentPosition(
    function (pos) {
      var coords = pos.coords.latitude.toFixed(6) + "," + pos.coords.longitude.toFixed(6);
      if ($(inputId)) $(inputId).value = coords;
      toast("✅ खेत की GPS लोकेशन सेव हो गई!");
    },
    function () {
      alertBox("GPS लोकेशन नहीं मिल सकी। फोन की Location चालू करें और अनुमति दें।", "📍");
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}

function gpsMapUrl(gps) {
  if (!gps) return "";
  var s = String(gps).trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(s);
}

function gpsBtnHtml(gps, label) {
  var u = gpsMapUrl(gps);
  if (!u) return "";
  if (label) {
    return '<a href="' + u + '" target="_blank" class="bsm" style="background:#0284c7;text-decoration:none;display:inline-flex;align-items:center;gap:3px">📍 ' + label + '</a>';
  }
  return '<a href="' + u + '" target="_blank" class="ib" style="background:#dbeafe;color:#1d4ed8" title="Google Maps रास्ता">📍</a>';
}

// =========================================================
// 3. डीजल ड्रम लाइव स्टॉक मीटर
// =========================================================
function getDrumStock() {
  ensureProData();
  var op = +D.settings.openingDrumLitre || 0;
  var boughtL = 0, boughtAmt = 0, usedL = 0;

  (D.pumpLedger || []).forEach(function (x) {
    // केवल ड्रम/बल्क खरीद (सीधी ट्रैक्टर एंट्री PMP-EXP- छोड़कर)
    if (x.type === "buy" && String(x.id || "").indexOf("PMP-EXP-") !== 0) {
      boughtL += +x.litre || 0;
      boughtAmt += +x.credit || 0;
    }
  });

  (D.expenses || []).forEach(function (e) {
    if (e.cat === "डीजल" && e.payMode === "ड्रम स्टॉक") {
      usedL += +e.litre || 0;
    }
  });

  var totalIn = rnd(op + boughtL);
  var rem = rnd(totalIn - usedL);
  var avgRate = boughtL > 0 ? rnd(boughtAmt / boughtL) : (+D.settings.drumAvgRate || 90);
  var pct = totalIn > 0 ? Math.max(0, Math.min(100, Math.round((rem / totalIn) * 100))) : 0;

  return { opening: op, boughtL: rnd(boughtL), usedL: rnd(usedL), rem: rem, avgRate: avgRate, pct: pct };
}

function renderDrumStock() {
  var box = $("drumStockBox");
  if (!box) return;
  var st = getDrumStock();
  var col = st.rem <= 15 ? "#dc2626" : (st.rem <= 40 ? "#d97706" : "#16a34a");
  var bg = st.rem <= 15 ? "#fef2f2" : (st.rem <= 40 ? "#fffbeb" : "#f0fdf4");

  box.style.background = bg;
  box.style.borderColor = col;
  box.innerHTML =
    '<div class="fl" style="margin-bottom:6px">' +
      '<span style="font-size:12px;font-weight:900;color:#0f172a">🛢️ डीजल ड्रम लाइव स्टॉक</span>' +
      '<span style="font-size:15px;font-weight:900;color:' + col + '">' + st.rem + ' L बचा</span>' +
    '</div>' +
    '<div style="background:#e2e8f0;height:8px;border-radius:10px;overflow:hidden;margin-bottom:7px">' +
      '<div style="width:' + st.pct + '%;height:100%;background:' + col + ';transition:width .3s"></div>' +
    '</div>' +
    '<div class="g3" style="text-align:center;font-size:10px;margin-bottom:8px;color:#475569">' +
      '<div>शुरुआती+खरीद<br><strong style="color:#0f172a">' + rnd(st.opening + st.boughtL) + ' L</strong></div>' +
      '<div>ट्रैक्टर में डाला<br><strong style="color:#dc2626">-' + st.usedL + ' L</strong></div>' +
      '<div>औसत दर<br><strong style="color:#1e40af">₹' + st.avgRate + '/L</strong></div>' +
    '</div>' +
    '<div class="g2">' +
      '<button type="button" class="bsm" style="background:#2563eb;padding:7px" onclick="openDrumFillModal()">⛽ ड्रम से ट्रैक्टर में भरें</button>' +
      '<button type="button" class="bsm" style="background:#475569;padding:7px" onclick="openDrumOpModal()">⚙️ शुरुआती स्टॉक सेट</button>' +
    '</div>';
}

function openDrumFillModal() {
  var st = getDrumStock();
  $("dfTr").options[0].text = "T-1: " + D.settings.t1Model;
  $("dfTr").options[1].text = "T-2: " + D.settings.t2Model;
  $("dfLtr").value = "";
  $("dfNt").value = "";
  $("dfRateHint").innerText = "बचा स्टॉक: " + st.rem + " L | अनुमानित लागत दर: ₹" + st.avgRate + "/L (रोकड़ नहीं घटेगा)";
  show("drumFillModal");
}

function saveDrumFill() {
  var tr = +$("dfTr").value || 1;
  var lt = +$("dfLtr").value || 0;
  var nt = $("dfNt").value.trim();
  if (lt <= 0) { alertBox("कृपया लीटर मात्रा भरें।", "⚠️"); return; }

  var st = getDrumStock();
  var estAmt = Math.round(lt * st.avgRate);
  var iso = offISO(0), ds = dispISO(iso).s, ts = Date.now();
  var trNm = tr === 1 ? D.settings.t1Model : D.settings.t2Model;

  D.expenses.unshift({
    id: "EXP-DRM-" + ts, dateISO: iso, date: ds, timestamp: ts,
    tractorId: tr, tractorName: trNm, cat: "डीजल", payMode: "ड्रम स्टॉक",
    amt: estAmt, litre: lt, note: "ड्रम स्टॉक से" + (nt ? " — " + nt : "")
  });

  saveLoc(); hide("drumFillModal"); renderDrumStock(); renderExp(); refDash();
  toast("✅ " + lt + " L डीजल ड्रम से " + trNm + " में दर्ज!");
  if (navigator.onLine) syncCloud(true);
}

function openDrumOpModal() {
  ensureProData();
  $("doLtr").value = D.settings.openingDrumLitre || 0;
  $("doRt").value = D.settings.drumAvgRate || 90;
  show("drumOpModal");
}

function saveDrumOp() {
  ensureProData();
  D.settings.openingDrumLitre = Math.max(0, +$("doLtr").value || 0);
  D.settings.drumAvgRate = Math.max(1, +$("doRt").value || 90);
  saveLoc(); hide("drumOpModal"); renderDrumStock();
  toast("✅ ड्रम शुरुआती स्टॉक अपडेट!");
  if (navigator.onLine) syncCloud(true);
}

// =========================================================
// 4. ट्रैक्टर घंटा-मीटर (Hour Meter) सर्विसिंग अलर्ट
// =========================================================
var HM_PARTS = [
  { key: "mobil", label: "मोबिल ऑयल", icon: "🛢️" },
  { key: "hydraulic", label: "हाइड्रोलिक ऑयल", icon: "⚙️" },
  { key: "filter", label: "एयर फ़िल्टर", icon: "🌬️" },
  { key: "blade", label: "रोटावेटर ब्लेड", icon: "🔪" }
];

function renderHourAlerts() {
  ensureProData();
  var hm = D.settings.hourMeter, lim = hm.limits;
  var alerts = [];

  [["t1", D.settings.t1Model], ["t2", D.settings.t2Model]].forEach(function (pair) {
    var tk = pair[0], nm = pair[1], cur = +hm[tk].current || 0;
    if (cur <= 0) return;
    HM_PARTS.forEach(function (p) {
      var used = rnd(cur - (+hm[tk][p.key] || 0));
      var maxH = +lim[p.key] || 200;
      if (used >= maxH) {
        alerts.push(
          '<div class="srow">' +
            '<span>' + p.icon + ' <strong>' + nm + ' — ' + p.label + '</strong>: ' + used + ' घं चला (सीमा ' + maxH + ' घं)</span>' +
            '<button type="button" class="bsm" style="background:#16a34a" onclick="resetCompService(\'' + tk + '\',\'' + p.key + '\')">✓ हुआ</button>' +
          '</div>'
        );
      }
    });
  });

  var el = $("hourSrvList");
  if (el) el.innerHTML = alerts.join("");
  if (alerts.length && $("srvBox")) $("srvBox").style.display = "block";
}

function openHourModal() {
  ensureProData();
  var hm = D.settings.hourMeter, lim = hm.limits;
  $("hmT1Lbl").innerText = "🚜 " + D.settings.t1Model + " (घंटे)";
  $("hmT2Lbl").innerText = "🚜 " + D.settings.t2Model + " (घंटे)";
  $("hmT1Cur").value = hm.t1.current || 0;
  $("hmT2Cur").value = hm.t2.current || 0;
  $("hmLimMob").value = lim.mobil || 250;
  $("hmLimHyd").value = lim.hydraulic || 500;
  $("hmLimFil").value = lim.filter || 100;
  $("hmLimBld").value = lim.blade || 150;
  renderHourGrid();
  show("hourModal");
}

function renderHourGrid() {
  ensureProData();
  var hm = D.settings.hourMeter, lim = hm.limits;
  var html = [["t1", D.settings.t1Model], ["t2", D.settings.t2Model]].map(function (pair) {
    var tk = pair[0], nm = pair[1], cur = +hm[tk].current || 0;
    var rows = HM_PARTS.map(function (p) {
      var last = +hm[tk][p.key] || 0;
      var used = Math.max(0, rnd(cur - last));
      var maxH = +lim[p.key] || 200;
      var rem = rnd(maxH - used);
      var due = rem <= 0;
      return '<div class="fl" style="font-size:11px;padding:4px 0;border-bottom:1px dashed #e2e8f0">' +
        '<span>' + p.icon + ' ' + p.label + '<br><span style="font-size:9.5px;color:' + (due ? "#dc2626" : "#64748b") + '">' +
          (due ? ("⚠️ " + Math.abs(rem) + " घं ओवरड्यू") : (used + "/" + maxH + " घं (" + rem + " बाकी)")) +
        '</span></span>' +
        '<button type="button" class="bsm" style="background:' + (due ? "#dc2626" : "#0f172a") + ';font-size:9.5px;padding:3px 6px" onclick="resetCompService(\'' + tk + '\',\'' + p.key + '\')">✓ रीसेट</button>' +
      '</div>';
    }).join("");
    return '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:8px;margin-bottom:8px">' +
      '<div style="font-size:12px;font-weight:900;color:#1e40af;margin-bottom:4px">🚜 ' + nm + ' — वर्तमान: ' + cur + ' घं</div>' + rows + '</div>';
  }).join("");
  $("hmGrid").innerHTML = html;
}

function saveHourMeters() {
  ensureProData();
  var hm = D.settings.hourMeter;
  hm.t1.current = Math.max(0, +$("hmT1Cur").value || 0);
  hm.t2.current = Math.max(0, +$("hmT2Cur").value || 0);
  hm.limits.mobil = Math.max(10, +$("hmLimMob").value || 250);
  hm.limits.hydraulic = Math.max(10, +$("hmLimHyd").value || 500);
  hm.limits.filter = Math.max(10, +$("hmLimFil").value || 100);
  hm.limits.blade = Math.max(10, +$("hmLimBld").value || 150);

  // पहली बार घंटे डालने पर लास्ट सर्विस 0 न रहे तो यूज़र आसानी से रीसेट कर सके
  saveLoc(); renderHourGrid(); chkSrv(); renderHourAlerts();
  toast("✅ ट्रैक्टर घंटे व सीमा सेव!");
  if (navigator.onLine) syncCloud(true);
}

function resetCompService(trKey, partKey) {
  ensureProData();
  var hm = D.settings.hourMeter;
  var trNm = trKey === "t1" ? D.settings.t1Model : D.settings.t2Model;
  var pObj = HM_PARTS.find(function (x) { return x.key === partKey; });
  confirmBox(trNm + " का " + (pObj ? pObj.label : partKey) + " बदल/सर्विस हो गया? (वर्तमान " + (hm[trKey].current || 0) + " घंटे पर रीसेट होगा)", function () {
    hm[trKey][partKey] = +hm[trKey].current || 0;
    saveLoc();
    if ($("hourModal") && $("hourModal").style.display === "flex") renderHourGrid();
    chkSrv(); renderHourAlerts();
    toast("✅ सर्विसिंग रिकॉर्ड रीसेट!");
    if (navigator.onLine) syncCloud(true);
  });
}

// =========================================================
// 5. ड्राइवर / टीम दैनिक हाजिरी शीट (1-टैप P / H / A)
// =========================================================
function renderAttendance() {
  ensureProData();
  var box = $("attList");
  if (!box) return;
  var iso = ($("attDt") && $("attDt").value) ? $("attDt").value : offISO(0);
  if ($("attDt") && !$("attDt").value) $("attDt").value = iso;
  var ym = iso.slice(0, 7);

  if (!D.workers.length) {
    box.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px">कोई टीम सदस्य नहीं</div>';
    return;
  }

  box.innerHTML = D.workers.map(function (w) {
    var rec = D.attendance.find(function (a) { return a.dateISO === iso && a.workerId === w.id; });
    var st = rec ? rec.status : "";

    // इस माह की कुल हाजिरी गिनती
    var mP = 0, mH = 0, mA = 0;
    D.attendance.forEach(function (a) {
      if (a.workerId === w.id && (a.dateISO || "").slice(0, 7) === ym) {
        if (a.status === "P") mP++;
        else if (a.status === "H") mH++;
        else if (a.status === "A") mA++;
      }
    });

    var autoDaily = (w.payType !== "quintal" && w.fixedPeriod === "दिन" && (+w.fixedRate || 0) > 0);
    var rateTag = autoDaily ? ("₹" + w.fixedRate + "/दिन ऑटो पासबुक") : (w.payType !== "quintal" ? ("₹" + w.fixedRate + "/" + w.fixedPeriod) : "प्रति क्विंटल");

    return '<div class="txi" style="padding:7px 0">' +
      '<div style="min-width:0"><strong style="font-size:13px">' + w.name + '</strong><br>' +
        '<span style="font-size:10px;color:#64748b">' + rateTag + ' | इस माह: <strong style="color:#15803d">' + (mP + mH * 0.5) + ' दिन</strong>' + (mA > 0 ? (' (' + mA + ' अनुप.)') : '') + '</span>' +
      '</div>' +
      '<div style="display:flex;gap:4px;flex-shrink:0">' +
        '<button type="button" class="bsm" style="padding:5px 8px;background:' + (st === "P" ? "#16a34a" : "#e2e8f0") + ';color:' + (st === "P" ? "#fff" : "#334155") + '" onclick="markAtt(\'' + w.id + '\',\'P\')">पूरा</button>' +
        '<button type="button" class="bsm" style="padding:5px 8px;background:' + (st === "H" ? "#d97706" : "#e2e8f0") + ';color:' + (st === "H" ? "#fff" : "#334155") + '" onclick="markAtt(\'' + w.id + '\',\'H\')">आधा</button>' +
        '<button type="button" class="bsm" style="padding:5px 8px;background:' + (st === "A" ? "#dc2626" : "#e2e8f0") + ';color:' + (st === "A" ? "#fff" : "#334155") + '" onclick="markAtt(\'' + w.id + '\',\'A\')">छुट्टी</button>' +
      '</div></div>';
  }).join("");
}

function markAtt(workerId, status) {
  ensureProData();
  var w = D.workers.find(function (x) { return x.id === workerId; });
  if (!w) return;
  var iso = ($("attDt") && $("attDt").value) ? $("attDt").value : offISO(0);
  var ds = dispISO(iso).s;
  var attId = "ATT-" + iso + "-" + w.id;
  var wlId = "WL-ATT-" + iso + "-" + w.id;

  var autoDaily = (w.payType !== "quintal" && w.fixedPeriod === "दिन" && (+w.fixedRate || 0) > 0);
  var credit = 0;
  if (autoDaily) {
    if (status === "P") credit = +w.fixedRate;
    else if (status === "H") credit = rnd((+w.fixedRate) / 2);
  }

  // हाजिरी अपडेट या जोड़ें
  var idx = D.attendance.findIndex(function (a) { return a.dateISO === iso && a.workerId === w.id; });
  var obj = { id: attId, dateISO: iso, dateDisplay: ds, workerId: w.id, workerName: w.name, status: status, credit: credit };
  if (idx !== -1) D.attendance[idx] = obj;
  else D.attendance.unshift(obj);

  // यदि दैनिक फिक्स सदस्य है तो पासबुक में अपने आप जोड़ें / अपडेट करें
  D.workerLedger = D.workerLedger.filter(function (l) { return l.id !== wlId; });
  if (credit > 0) {
    D.workerLedger.push({
      id: wlId, dateISO: iso, dateDisplay: ds,
      workerId: w.id, workerName: w.name, type: "fixed",
      quintal: 0, rate: credit, credit: credit, debit: 0,
      note: "दैनिक हाजिरी (" + (status === "P" ? "पूरा दिन" : "आधा दिन") + ")"
    });
  }

  normW(); saveLoc(); renderAttendance(); renderWList(); refDash();
  var stTxt = status === "P" ? "पूरा दिन" : (status === "H" ? "आधा दिन" : "छुट्टी");
  toast("✅ " + w.name + ": " + stTxt + (credit > 0 ? (" (+₹" + credit + " पासबुक)") : ""));
  if (navigator.onLine) syncCloud(true);
}

// =========================================================
// 6A. पक्की फोटो रसीद (PNG बिल डाउनलोड व WhatsApp शेयर)
// =========================================================
function wrapCanvasLines(ctx, text, maxW) {
  var words = String(text || "").split(/\s+/), lines = [], cur = "";
  words.forEach(function (w) {
    var test = cur ? (cur + " " + w) : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  });
  if (cur) lines.push(cur);
  return lines;
}

function generateReceiptPng() {
  var shop = ($("bmS") && $("bmS").innerText) || D.settings.shopName || "संजय एग्रीकल्चर वर्क्स";
  var title = ($("bmH") && $("bmH").innerText) || "पक्की रसीद";
  var rawHtml = ($("bmTxt") && $("bmTxt").innerHTML) || "";

  // HTML से साफ टेक्स्ट लाइनें निकालें
  var rawLines = rawHtml.split(/<br\s*\/?>/i).map(function (ln) {
    var tmp = document.createElement("div");
    tmp.innerHTML = ln;
    return (tmp.textContent || tmp.innerText || "").trim();
  }).filter(Boolean);

  var ownerPh = (D.teamContacts && D.teamContacts[0] && D.teamContacts[0].phone) ? D.teamContacts[0].phone : "";
  var upi = (D.settings && D.settings.upiId) ? D.settings.upiId.trim() : "";

  var W = 680;
  var tmpC = document.createElement("canvas");
  var tctx = tmpC.getContext("2d");
  tctx.font = "600 22px system-ui, sans-serif";

  var wrapped = [];
  rawLines.forEach(function (ln) {
    wrapCanvasLines(tctx, ln, W - 90).forEach(function (wln) { wrapped.push(wln); });
  });

  var drawReceipt = function (qrImg) {
    var qrH = qrImg ? 185 : 0;
    var H = 185 + (wrapped.length * 36) + qrH + 110;
    var cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    var ctx = cv.getContext("2d");

    // सफेद बैकग्राउंड व बाहरी बॉर्डर
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, W - 24, H - 24);

    // नीला हेडर बैनर
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(18, 18, W - 36, 118);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText("🚜 " + shop, W / 2, 66);
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.fillStyle = "#dbeafe";
    ctx.fillText(title, W / 2, 98);
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText((ownerPh ? ("संपर्क: " + ownerPh + "  |  ") : "") + "दिनांक: " + dispISO(offISO(0)).s, W / 2, 124);

    // रसीद विवरण लाइनें
    ctx.textAlign = "left";
    var y = 178;
    wrapped.forEach(function (ln, idx) {
      var isLast = (idx === wrapped.length - 1);
      if (isLast) {
        ctx.fillStyle = "#fef2f2";
        ctx.fillRect(36, y - 26, W - 72, 42);
        ctx.fillStyle = "#b91c1c";
        ctx.font = "900 24px system-ui, sans-serif";
      } else {
        ctx.fillStyle = "#0f172a";
        ctx.font = "600 21px system-ui, sans-serif";
      }
      ctx.fillText(ln, 48, y);
      y += 36;
    });

    // UPI QR बॉक्स (यदि लोड हुआ हो)
    if (qrImg) {
      y += 12;
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - 75, y, 150, 150);
      ctx.drawImage(qrImg, W / 2 - 70, y + 5, 140, 140);
      y += 172;
      ctx.textAlign = "center";
      ctx.fillStyle = "#4338ca";
      ctx.font = "700 17px system-ui, sans-serif";
      ctx.fillText("UPI: " + upi, W / 2, y);
    }

    // फुटर धन्यवाद
    ctx.textAlign = "center";
    ctx.fillStyle = "#64748b";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText("धन्यवाद! — " + shop, W / 2, H - 38);

    // शेयर या डाउनलोड करें
    cv.toBlob(function (blob) {
      if (!blob) { toast("⚠️ रसीद इमेज नहीं बन सकी"); return; }
      var fName = "Receipt_" + Date.now() + ".png";
      var file = new File([blob], fName, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: shop + " रसीद" }).catch(function () {
          triggerPngDownload(blob, fName);
        });
      } else {
        triggerPngDownload(blob, fName);
      }
    }, "image/png");
  };

  if (upi && navigator.onLine) {
    var qr = new Image();
    qr.crossOrigin = "anonymous";
    qr.onload = function () {
      try { drawReceipt(qr); } catch (e) { drawReceipt(null); }
    };
    qr.onerror = function () { drawReceipt(null); };
    qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=" +
      encodeURIComponent("upi://pay?pa=" + upi + "&pn=" + shop + "&cu=INR");
  } else {
    drawReceipt(null);
  }
}

function triggerPngDownload(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  toast("🖼️ पक्की फोटो रसीद (PNG) डाउनलोड हो गई!");
}

// =========================================================
// 6B. मशीन-वार कमाई व मुनाफा ग्राफ़ (रिपोर्ट टैब में)
// =========================================================
function renderMachineProfitChart() {
  var box = $("mcChartBox");
  if (!box) return;

  var totals = {};
  var addVal = function (k, v) {
    if (v <= 0) return;
    totals[k] = rnd((totals[k] || 0) + v);
  };

  D.transactions.forEach(function (x) {
    if (inPer(recISO(x))) addVal("🌾 धान कुटाई", +x.charge || 0);
  });

  (D.machineWorks || []).forEach(function (m) {
    if (!inPer(recISO(m))) return;
    var gross = +m.grossCharge || +m.charge || 0;
    var net = +m.charge || 0;
    var ratio = gross > 0 ? (net / gross) : 1;
    if (Array.isArray(m.items) && m.items.length) {
      m.items.forEach(function (it) {
        addVal("🚜 " + (it.machine || "अन्य मशीन"), rnd((+it.amount || 0) * ratio));
      });
    } else {
      addVal("🚜 कृषि मशीन", net);
    }
  });

  D.otherIncomes.forEach(function (i) {
    if (inPer(recISO(i))) addVal("💰 " + (i.cat || "अन्य कमाई"), +i.amt || 0);
  });

  var keys = Object.keys(totals).sort(function (a, b) { return totals[b] - totals[a]; });
  if (!keys.length) {
    box.innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:10px">इस अवधि में कोई कमाई डेटा नहीं है</div>';
    return;
  }

  var grand = 0, maxV = totals[keys[0]] || 1;
  keys.forEach(function (k) { grand += totals[k]; });
  var colors = ["#2563eb", "#7c3aed", "#16a34a", "#0891b2", "#d97706", "#db2777", "#4f46e5"];

  box.innerHTML = keys.map(function (k, idx) {
    var val = totals[k];
    var pctShare = grand > 0 ? Math.round((val / grand) * 100) : 0;
    var barW = Math.max(6, Math.round((val / maxV) * 100));
    var col = colors[idx % colors.length];
    return '<div style="margin-bottom:8px">' +
      '<div class="fl" style="font-size:11.5px;margin-bottom:3px">' +
        '<strong style="color:#1e293b">' + k + '</strong>' +
        '<span><strong style="color:' + col + '">₹' + Math.round(val) + '</strong> <span style="font-size:10px;color:#64748b">(' + pctShare + '%)</span></span>' +
      '</div>' +
      '<div style="background:#e2e8f0;height:9px;border-radius:8px;overflow:hidden">' +
        '<div style="width:' + barW + '%;height:100%;background:' + col + ';border-radius:8px"></div>' +
      '</div></div>';
  }).join("");
}
