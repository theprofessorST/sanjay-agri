/* =========================================================
 * js_booking.js — बुकिंग, आज कौन सी मशीन ले जानी है, खेत GPS पिन व QR रिक्वेस्ट
 * ========================================================= */

function bkWorkBadge(wt) {
  var t = wt || "धान कुटाई";
  if (t === "धान कुटाई") {
    return '<span style="display:inline-block;background:#dcfce7;color:#166534;border:1px solid #86efac;font-size:10px;font-weight:900;padding:1px 6px;border-radius:4px">🌾 धान कुटाई</span>';
  }
  return '<span style="display:inline-block;background:#ede9fe;color:#5b21b6;border:1px solid #c4b5fd;font-size:10px;font-weight:900;padding:1px 6px;border-radius:4px">🚜 ' + t + '</span>';
}

function onBkWorkTypeChg() {
  var isKutai = ($('bkWorkType').value || "धान कुटाई") === "धान कुटाई";
  $('bkPaddyWrap').style.display = isKutai ? 'block' : 'none';
  $('bkMcEstWrap').style.display = isKutai ? 'none' : 'block';
}

function sortBk(iso) {
  var l = D.bookings.filter(function(b) { return b.dateISO === iso; });
  l.sort(function(a, b) {
    return ((+a.order || 999) - (+b.order || 999)) || (a.timeRaw || "99:99").localeCompare(b.timeRaw || "99:99");
  });
  l.forEach(function(b, i) { b.order = i + 1; });
  return l;
}

function setBkOff(n) {
  fDateISO = offISO(n);
  $('fBkDate').value = fDateISO;
  [0, 1, 2].forEach(function(i) { $('ch' + i).className = (i === n) ? 'chip act' : 'chip'; });
  renderBookings();
}

function onBkDatePick() {
  var v = $('fBkDate').value; if (!v) return;
  fDateISO = v;
  [0, 1, 2].forEach(function(i) { $('ch' + i).className = (v === offISO(i)) ? 'chip act' : 'chip'; });
  renderBookings();
}

function setBkMode(m) {
  bkMode = m;
  $('bBkOld').className = m === 'select' ? 'tbtn act' : 'tbtn';
  $('bBkNew').className = m === 'new' ? 'tbtn act' : 'tbtn';
  $('bxBkOld').style.display = m === 'select' ? 'block' : 'none';
  $('bxBkNew').style.display = m === 'new' ? 'block' : 'none';
  if (m === 'select') onBkCustChg();
  else {
    $('bkQty').value = "";
    if ($('bkGps')) $('bkGps').value = "";
  }
}

function onBkCustChg() {
  var c = D.customers.find(function(x) { return x.id === $('sBkCust').value; });
  $('bkQty').value = (c && c.paddyQty) ? c.paddyQty : "";
  if (c && c.paddyUnit) $('bkUnit').value = c.paddyUnit;
  if ($('bkGps')) $('bkGps').value = (c && c.gps) ? c.gps : "";
}

function mvBk(id, dir) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं। क्रम नहीं बदल सकते।", "🔒"); return; }
  var t = D.bookings.find(function(b) { return b.id === id; }); if (!t) return;
  var l = sortBk(t.dateISO), i = l.findIndex(function(b) { return b.id === id; }), ni = i + dir;
  if (ni < 0 || ni >= l.length) return;
  var tmp = l[i].order; l[i].order = l[ni].order; l[ni].order = tmp;
  saveLoc(); renderBookings(); refDash();
  if (navigator.onLine) syncCloud(true);
}

function addBooking() {
  if (!fDateISO) { alertBox("कृपया तारीख चुनें।", "⚠️"); return; }
  var wt = $('bkWorkType') ? ($('bkWorkType').value || "धान कुटाई") : "धान कुटाई";
  var isKutai = wt === "धान कुटाई";
  var pq = isKutai ? $('bkQty').value.trim() : "";
  var pu = $('bkUnit').value || "कुंतल";
  var mcEst = !isKutai && $('bkMcEst') ? $('bkMcEst').value.trim() : "";
  var gps = $('bkGps') ? $('bkGps').value.trim() : "";
  var tm = $('bkTm').value || "09:00", c = null;

  if (bkMode === 'new') {
    var nm = $('bkN').value.trim();
    if (!nm) { alertBox("ग्राहक का नाम लिखें।", "⚠️"); return; }
    c = {
      id: "CUST-" + Date.now(), name: nm, phone: $('bkP').value.trim() || "-",
      village: $('bkV').value.trim() || "-", paddyQty: pq, paddyUnit: pu,
      currentBalance: 0, promiseDate: "", gps: gps
    };
    D.customers.push(c); updCustDD();
  } else {
    c = D.customers.find(function(x) { return x.id === $('sBkCust').value; }) || D.customers[0];
    if (pq && c) { c.paddyQty = pq; c.paddyUnit = pu; }
    if (gps && c && c.id !== "CUST-CASH") c.gps = gps;
  }

  var tr = +$('bkTr').value || 1, inf = dispISO(fDateISO), ex = sortBk(fDateISO);
  D.bookings.push({
    id: "BK-" + Date.now(), dateISO: fDateISO, dateDisplay: inf.s, dayName: inf.day,
    order: ex.length + 1, timeRaw: tm, timeDisplay: tm12(tm),
    workType: wt, workEst: mcEst, gps: gps || (c && c.gps) || "",
    custId: c.id, custName: c.name, custPhone: c.phone, custVillage: c.village,
    paddyQty: isKutai ? (pq || c.paddyQty || "") : "", paddyUnit: pu || c.paddyUnit || "कुंतल",
    tractorId: tr, tractorName: tr === 1 ? D.settings.t1Model : D.settings.t2Model,
    estTeena: isKutai ? (+$('bkEst').value || 0) : 0,
    note: $('bkNt').value.trim(), status: "PENDING"
  });

  saveLoc(); updVilFil();
  ['bkN', 'bkP', 'bkV', 'bkQty', 'bkEst', 'bkNt', 'bkMcEst', 'bkGps'].forEach(function(k) { if ($(k)) $(k).value = ""; });
  setBkMode('select'); renderBookings(); renderCusts(); refDash();
  toast("✅ #" + (ex.length + 1) + " " + c.name + " (" + wt + ") बुक!");
  if (navigator.onLine) syncCloud(true);
}

function delBk(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  confirmBox("क्या यह बुकिंग हटानी है?", function() {
    D.bookings = D.bookings.filter(function(b) { return b.id !== id; });
    saveLoc(); renderBookings(); refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function bkWa(b) {
  var wt = b.workType || "धान कुटाई";
  var workLine = wt === "धान कुटाई"
    ? " आपका *धान कूटने* का नंबर (*#" + (b.order || 1) + "*) है।"
    : " आपका *" + wt + "* कार्य का नंबर (*#" + (b.order || 1) + "*) है।";
  var msg = "🌾 *" + D.settings.shopName + "* 🌾\nनमस्ते " + b.custName + " जी,\n" +
    "📅 *" + b.dateDisplay + " (" + b.dayName + ")* को" + (b.timeDisplay ? " *" + b.timeDisplay + "* पर" : "") +
    workLine + "\n🚜 ट्रैक्टर: " + (b.tractorName || "T-1") + "\nकृपया तैयारी रखें। धन्यवाद! 🙏";
  var pc = (b.custPhone || "").replace(/\D/g, "");
  return (pc.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + pc + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(msg);
}

function getBkGps(b) {
  if (b.gps) return b.gps;
  var c = D.customers.find(function(x) { return x.id === b.custId; });
  return (c && c.gps) ? c.gps : "";
}

function appReq(id) {
  var r = D.bookingRequests.find(function(x) { return x.id === id; }); if (!r) return;
  var c = D.customers.find(function(x) { return x.name === r.custName && x.phone === r.custPhone; });
  if (!c) {
    c = { id: "CUST-" + Date.now(), name: r.custName, phone: r.custPhone || "-", village: r.custVillage || "-", paddyQty: r.paddyQty || "", paddyUnit: r.paddyUnit || "कुंतल", currentBalance: 0, promiseDate: "", gps: "" };
    D.customers.push(c);
  }
  var iso = r.dateISO || offISO(0), inf = dispISO(iso), l = sortBk(iso);
  D.bookings.push({
    id: "BK-" + Date.now(), dateISO: iso, dateDisplay: inf.s, dayName: inf.day,
    order: l.length + 1, timeRaw: r.timeRaw || "09:00", timeDisplay: tm12(r.timeRaw || "09:00"),
    workType: r.workType || "धान कुटाई", workEst: "", gps: c.gps || "",
    custId: c.id, custName: c.name, custPhone: c.phone, custVillage: c.village,
    paddyQty: r.paddyQty || "", paddyUnit: r.paddyUnit || "कुंतल",
    tractorId: 1, tractorName: D.settings.t1Model, estTeena: 0, note: r.note || "", status: "PENDING"
  });
  D.bookingRequests = D.bookingRequests.filter(function(x) { return x.id !== id; });
  if (D.handledRequestIds.indexOf(id) === -1) D.handledRequestIds.push(id);
  fDateISO = iso; $('fBkDate').value = iso;
  saveLoc(); updCustDD(); updVilFil(); renderBookings(); refDash();
  toast("✅ " + r.custName + " कन्फर्म हो गए!");
  if (navigator.onLine) syncCloud(true);
}

function rejReq(id) {
  confirmBox("यह QR बुकिंग रिक्वेस्ट हटाएँ?", function() {
    D.bookingRequests = D.bookingRequests.filter(function(x) { return x.id !== id; });
    if (D.handledRequestIds.indexOf(id) === -1) D.handledRequestIds.push(id);
    saveLoc(); renderBookings(); refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function startBk(id) {
  var b = D.bookings.find(function(x) { return x.id === id; }); if (!b) return;
  if (!D.customers.some(function(c) { return c.id === b.custId; })) {
    D.customers.push({ id: b.custId || ("CUST-" + Date.now()), name: b.custName, phone: b.custPhone || "-", village: b.custVillage || "-", paddyQty: b.paddyQty || "", paddyUnit: b.paddyUnit || "कुंतल", currentBalance: 0, promiseDate: "", gps: b.gps || "" });
    updCustDD();
  }

  var wt = b.workType || "धान कुटाई";
  if (wt !== "धान कुटाई" && typeof startMcFromBooking === 'function') {
    startMcFromBooking(b);
    return;
  }

  cancelEditTx();
  actBkId = id;
  selTr(+b.tractorId || 1);
  setCMode('select');
  $('sCust').value = b.custId;
  onCustChg();
  if (b.note) $('iNt').value = b.note;
  var pt = pTxt(b.paddyQty, b.paddyUnit);
  $('bkATxt').innerHTML = "📅 <strong>#" + (b.order || 1) + " | " + b.dateDisplay + "</strong> — " + b.custName + (pt ? " (" + pt + ")" : "");
  $('bkABan').style.display = "flex";
  switchTab('newEntry');
  setTimeout(function() { $('iTn').focus(); }, 120);
}

function clearActBk() { actBkId = null; $('bkABan').style.display = "none"; }

function renderBookings() {
  if (role === 'owner' && D.bookingRequests.length) {
    $('qrReqCard').style.display = 'block';
    $('qrReqList').innerHTML = D.bookingRequests.map(function(r) {
      var pt = pTxt(r.paddyQty, r.paddyUnit);
      return '<div class="reqc"><div style="font-size:13px;font-weight:900">' + r.custName +
        ' <span style="font-size:10px;background:#fde68a;padding:1px 5px;border-radius:4px">' + r.custVillage + '</span></div>' +
        '<div style="font-size:10.5px;color:#475569;margin-top:2px">📱 ' + r.custPhone + ' | 📅 <strong>' + r.dateDisplay + '</strong> | ⏰ ' + tm12(r.timeRaw) + (pt ? ' | 🌾 ' + pt : '') + '</div>' +
        (r.note ? '<div style="font-size:10px;color:#64748b">नोट: ' + r.note + '</div>' : '') +
        '<div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="bsm" style="background:#16a34a;flex:1" onclick="appReq(\'' + r.id + '\')">✓ कन्फर्म करें</button>' +
        '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626" onclick="rejReq(\'' + r.id + '\')">✕</button></div></div>';
    }).join("");
  } else $('qrReqCard').style.display = 'none';

  var inf = dispISO(fDateISO), vil = $('fBkVil').value || "";
  $('bkBoldDate').innerHTML = "📅 " + inf.s + " — " + inf.day + inf.tag;
  var dl = sortBk(fDateISO).filter(function(b) { return !vil || b.custVillage === vil; });

  var sumEl = $('bkMachineSummary');
  if (sumEl) {
    var pendingDay = dl.filter(function(b) { return b.status !== "DONE"; });
    if (pendingDay.length) {
      var trMap = {};
      pendingDay.forEach(function(b) {
        var trNm = b.tractorName || (+b.tractorId === 2 ? D.settings.t2Model : D.settings.t1Model);
        var wt = b.workType || "धान कुटाई";
        if (!trMap[trNm]) trMap[trNm] = {};
        trMap[trNm][wt] = (trMap[trNm][wt] || 0) + 1;
      });
      var lines = Object.keys(trMap).map(function(trNm) {
        var mList = Object.keys(trMap[trNm]).map(function(wt) {
          return bkWorkBadge(wt) + ' <strong style="color:#0f172a">× ' + trMap[trNm][wt] + '</strong>';
        }).join(" &nbsp;");
        return '<div style="margin-top:5px;background:#fff;padding:6px 8px;border-radius:7px;border:1px solid #fcd34d">🚜 <strong>' + trNm + ':</strong> &nbsp;' + mList + '</div>';
      }).join("");
      sumEl.innerHTML = '<div style="font-weight:900;font-size:12.5px;color:#b45309">📋 इस तारीख को ले जाने वाली मशीनें (' + pendingDay.length + ' ऑर्डर):</div>' + lines;
      sumEl.style.display = 'block';
    } else if (dl.length) {
      sumEl.innerHTML = '<div style="font-weight:900;color:#15803d;text-align:center">✅ इस तारीख के सभी ' + dl.length + ' काम पूरे हो चुके हैं!</div>';
      sumEl.style.display = 'block';
    } else {
      sumEl.style.display = 'none';
    }
  }

  $('bkDayList').innerHTML = !dl.length
    ? '<div style="text-align:center;color:#64748b;font-size:12px;padding:12px;background:#f8fafc;border-radius:8px">इस तारीख/गाँव में कोई बुकिंग नहीं है।</div>'
    : dl.map(function(b, i) {
      var dn = b.status === "DONE", wt = b.workType || "धान कुटाई", isKutai = wt === "धान कुटाई";
      var pt = isKutai ? pTxt(b.paddyQty, b.paddyUnit) : (b.workEst || "");
      var btnBg = isKutai ? '#16a34a' : '#7c3aed';
      var btnLbl = isKutai ? '▶ कुटाई' : '▶ मशीन';
      var gpsBtn = (typeof gpsBtnHtml === 'function') ? gpsBtnHtml(getBkGps(b)) : '';
      return '<div class="bkc ' + (dn ? 'done' : '') + '"><div style="min-width:0"><div style="font-size:13px;font-weight:900"><span class="prbdg">#' + (b.order || i + 1) + '</span>' + b.custName +
        (b.custVillage && b.custVillage !== '-' ? ' <span style="font-size:10px;background:#e2e8f0;padding:1px 5px;border-radius:4px">' + b.custVillage + '</span>' : '') +
        '</div><div style="margin-top:3px;display:flex;gap:4px;flex-wrap:wrap">' + bkWorkBadge(wt) +
        (b.timeDisplay ? '<span class="tbdg">⏰ ' + b.timeDisplay + '</span>' : '') +
        (pt ? '<span class="pbdg">' + (isKutai ? '🌾 ' : '📐 ') + pt + '</span>' : '') +
        '</div><div style="font-size:10px;color:#475569;margin-top:2px">🚜 ' + (b.tractorName || 'T-1') + (isKutai && b.estTeena > 0 ? ' | ~' + b.estTeena + ' टीना' : '') + (b.note ? ' | ' + b.note : '') + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end"><div style="display:flex;gap:4px;align-items:center">' +
        (dn ? '<span style="font-size:11px;font-weight:900;color:#16a34a">✓ पूर्ण</span>' : '<button type="button" class="bsm" style="background:' + btnBg + '" onclick="startBk(\'' + b.id + '\')">' + btnLbl + '</button>') +
        gpsBtn +
        '<a href="' + bkWa(b) + '" target="_blank" class="ib iw">💬</a></div>' +
        (role === 'owner' ? '<div style="display:flex;gap:3px">' +
          (i > 0 ? '<button type="button" class="bmv" onclick="mvBk(\'' + b.id + '\',-1)">⬆️</button>' : '') +
          (i < dl.length - 1 ? '<button type="button" class="bmv" onclick="mvBk(\'' + b.id + '\',1)">⬇️</button>' : '') +
          '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626" onclick="delBk(\'' + b.id + '\')">🗑️</button></div>' : '') +
        '</div></div>';
    }).join("");

  var grp = {};
  D.bookings.forEach(function(b) {
    if (!vil || b.custVillage === vil) {
      if (!grp[b.dateISO]) grp[b.dateISO] = [];
      grp[b.dateISO].push(b);
    }
  });
  var dts = Object.keys(grp).sort();
  if (!dts.length) { $('bkAllGrp').innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:8px">अभी कोई बुकिंग नहीं है।</div>'; return; }

  $('bkAllGrp').innerHTML = dts.map(function(dt) {
    var di = dispISO(dt), its = sortBk(dt).filter(function(b) { return !vil || b.custVillage === vil; });
    return '<div class="bkh"><span>📅 ' + di.s + ' (' + di.day + ')' + di.tag + '</span><span style="font-size:11px;background:#3b82f6;padding:2px 7px;border-radius:10px">' + its.length + ' ग्राहक</span></div>' +
      its.map(function(b, i) {
        var dn = b.status === "DONE", wt = b.workType || "धान कुटाई", isKutai = wt === "धान कुटाई";
        var pt = isKutai ? pTxt(b.paddyQty, b.paddyUnit) : (b.workEst || "");
        var gpsBtn = (typeof gpsBtnHtml === 'function') ? gpsBtnHtml(getBkGps(b)) : '';
        return '<div class="bkc ' + (dn ? 'done' : '') + '"><div><span class="prbdg">#' + (b.order || i + 1) + '</span><strong>' + b.custName + '</strong> ' +
          bkWorkBadge(wt) + ' ' + (b.timeDisplay ? '<span class="tbdg">⏰ ' + b.timeDisplay + '</span>' : '') +
          (pt ? ' <span class="pbdg">' + (isKutai ? '🌾 ' : '📐 ') + pt + '</span>' : '') +
          '<br><span style="font-size:10px;color:#64748b">🚜 ' + (b.tractorName || 'T-1') + (b.note ? ' | ' + b.note : '') + '</span></div>' +
          '<div style="display:flex;gap:4px;align-items:center">' +
          (dn ? '<span style="color:#16a34a;font-weight:900">✓</span>' : '<button type="button" class="bsm" style="background:' + (isKutai ? '#16a34a' : '#7c3aed') + '" onclick="startBk(\'' + b.id + '\')">▶</button>') +
          gpsBtn +
          '<a href="' + bkWa(b) + '" target="_blank" class="ib iw">💬</a>' +
          (role === 'owner' ? '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626" onclick="delBk(\'' + b.id + '\')">🗑️</button>' : '') +
          '</div></div>';
      }).join("");
  }).join("");
}
