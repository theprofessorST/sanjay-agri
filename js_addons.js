/* =========================================================
 * डीजल ड्रम लाइव स्टॉक — इतिहास, एडिट व डिलीट मॉड्यूल
 * ========================================================= */
var drumEditCtx = { kind: "", id: "" };

function decorateDrumStockBox() {
  var box = $("drumStockBox");
  if (!box || $("btnDrumHist")) return;
  var btn = document.createElement("button");
  btn.id = "btnDrumHist";
  btn.type = "button";
  btn.className = "bsm";
  btn.style.cssText = "width:100%;margin-top:6px;padding:7px;background:#0f172a;color:#fff;font-size:11.5px";
  btn.innerHTML = "📋 ड्रम स्टॉक इतिहास (एडिट / डिलीट)";
  btn.onclick = openDrumHistModal;
  box.appendChild(btn);
}

function ensureDrumModals() {
  if ($("cfModal")) $("cfModal").style.zIndex = "5000";
  if ($("alModal")) $("alModal").style.zIndex = "5001";

  if (!$("drumHistModal")) {
    var hm = document.createElement("div");
    hm.id = "drumHistModal";
    hm.className = "ov";
    hm.style.zIndex = "2700";
    hm.innerHTML =
      '<div class="mbox" style="max-width:450px">' +
        '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
          '<span style="font-weight:900;font-size:15px;color:#0f172a">🛢️ डीजल ड्रम स्टॉक (एडिट / डिलीट)</span>' +
          '<button type="button" onclick="hide(\'drumHistModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
        '</div>' +
        '<div id="dhSummary" style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:9px;padding:8px;margin-bottom:9px;font-size:11.5px"></div>' +
        '<div id="dhBody" style="max-height:58vh;overflow-y:auto;padding-right:2px"></div>' +
        '<button type="button" class="tbtn" onclick="hide(\'drumHistModal\')" style="width:100%;margin-top:9px;padding:8px">✕ बंद करें</button>' +
      '</div>';
    document.body.appendChild(hm);
  }

  if (!$("drumEditModal")) {
    var em = document.createElement("div");
    em.id = "drumEditModal";
    em.className = "ov";
    em.style.zIndex = "2850";
    em.innerHTML =
      '<div class="mbox" style="max-width:410px">' +
        '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
          '<span style="font-weight:900;font-size:14.5px;color:#1e40af" id="deTitle">✏️ ड्रम एंट्री एडिट</span>' +
          '<button type="button" onclick="hide(\'drumEditModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
        '</div>' +
        '<div class="g2" style="margin-bottom:7px">' +
          '<div><label class="lbl">📅 तारीख *</label><input type="date" id="deDt" class="inp" style="font-weight:800"></div>' +
          '<div id="deTrWrap"><label class="lbl">🚜 ट्रैक्टर *</label><select id="deTr" class="inp"></select></div>' +
          '<div id="dePumpWrap" style="display:none"><label class="lbl">🛢️ पंप का नाम</label><input id="dePump" class="inp" placeholder="पेट्रोल पंप"></div>' +
        '</div>' +
        '<div class="g2" style="margin-bottom:7px">' +
          '<div><label class="lbl">डीजल मात्रा (लीटर) *</label><input type="number" step="0.01" id="deLtr" class="inp" oninput="onDrumEditCalc()" style="font-size:15px;font-weight:900;color:#2563eb"></div>' +
          '<div id="deRtWrap" style="display:none"><label class="lbl">दर (₹/लीटर)</label><input type="number" step="0.1" id="deRt" class="inp" oninput="onDrumEditCalc()" style="font-weight:800"></div>' +
          '<div id="deAmtWrap"><label class="lbl">राशि (₹)</label><input type="number" step="0.01" id="deAmt" class="inp" style="font-weight:900;color:#16a34a"></div>' +
        '</div>' +
        '<div class="g2" id="deBuyExtra" style="display:none;margin-bottom:7px">' +
          '<div><label class="lbl">कुल बिल राशि (₹) *</label><input type="number" step="0.01" id="deBuyAmt" class="inp" style="font-weight:900;color:#dc2626"></div>' +
          '<div><label class="lbl">माध्यम</label><select id="deMd" class="inp"><option value="उधार">उधार</option><option value="नकद">💵 नकद</option><option value="UPI">📱 UPI</option></select></div>' +
        '</div>' +
        '<div class="fg"><label class="lbl">विवरण / नोट</label><input id="deNt" class="inp" placeholder="विवरण लिखें"></div>' +
        '<div class="g2">' +
          '<button type="button" class="tbtn" onclick="hide(\'drumEditModal\')">रद्द</button>' +
          '<button type="button" class="btn" onclick="saveDrumEntryEdit()" style="padding:9px;font-size:13px">💾 बदलाव सेव करें</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(em);
  }
}

function openDrumHistModal() {
  if (role !== "owner") { alertBox("केवल मालिक ड्रम स्टॉक एडिट/डिलीट कर सकते हैं।", "🔒"); return; }
  ensureDrumModals();
  renderDrumHistModal();
  show("drumHistModal");
}

function renderDrumHistModal() {
  var sumEl = $("dhSummary"), bodyEl = $("dhBody");
  if (!sumEl || !bodyEl || typeof getDrumStock !== "function") return;

  var st = getDrumStock();
  sumEl.innerHTML =
    '<div class="g3" style="text-align:center">' +
      '<div><div style="font-size:9.5px;color:#475569">शुरुआती + खरीद</div><strong style="color:#0f172a">' + rnd(st.opening + st.boughtL) + ' L</strong></div>' +
      '<div><div style="font-size:9.5px;color:#475569">ट्रैक्टर में डाला</div><strong style="color:#dc2626">-' + st.usedL + ' L</strong></div>' +
      '<div><div style="font-size:9.5px;color:#475569">बचा स्टॉक</div><strong style="color:#15803d;font-size:14px">' + st.rem + ' L</strong></div>' +
    '</div>';

  // 1. शुरुआती स्टॉक
  var html =
    '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;margin-bottom:10px" class="fl">' +
      '<div><strong style="font-size:12px">⚙️ शुरुआती स्टॉक (Opening)</strong><br>' +
        '<span style="font-size:11px;color:#475569">' + st.opening + ' L | औसत दर: ₹' + (+D.settings.drumAvgRate || 90) + '/L</span></div>' +
      '<div style="display:flex;gap:4px">' +
        '<button type="button" class="ib ie" onclick="hide(\'drumHistModal\');openDrumOpModal()" title="शुरुआती स्टॉक बदलें">✏️</button>' +
        (st.opening > 0 ? '<button type="button" class="ib id" onclick="resetDrumOpeningZero()" title="0 करें">🗑️</button>' : '') +
      '</div>' +
    '</div>';

  // 2. ड्रम से ट्रैक्टर में डाला गया डीजल (-)
  var fills = (D.expenses || []).filter(function (e) {
    return e && e.cat === "डीजल" && e.payMode === "ड्रम स्टॉक";
  });
  html += '<div style="font-size:11.5px;font-weight:900;color:#b91c1c;margin:6px 0 4px">⛽ ट्रैक्टर में डाला गया डीजल (' + fills.length + ')</div>';
  if (!fills.length) {
    html += '<div style="font-size:11px;color:#94a3b8;padding:4px 0 8px">ड्रम से ट्रैक्टर में कोई एंट्री नहीं है</div>';
  } else {
    html += fills.map(function (e, i) {
      if (!e.id) e.id = "EXP-DRM-FIX-" + Date.now() + "-" + i;
      return '<div class="txi" style="padding:6px 0">' +
        '<div style="min-width:0">' +
          '<strong style="font-size:12.5px;color:#dc2626">-' + (+e.litre || 0) + ' L</strong> ' +
          '<span style="font-size:11px;font-weight:800;color:#1e293b">(' + escAddHtml(e.tractorName || "ट्रैक्टर") + ')</span><br>' +
          '<span style="font-size:10px;color:#64748b">' + escAddHtml(e.date || recISO(e)) + ' | ₹' + (+e.amt || 0) + (e.note ? ' | ' + escAddHtml(e.note) : '') + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:4px;flex-shrink:0">' +
          '<button type="button" class="ib ie" onclick="openDrumEntryEdit(\'exp\',\'' + e.id + '\')" title="एडिट करें">✏️</button>' +
          '<button type="button" class="ib id" onclick="delDrumEntry(\'exp\',\'' + e.id + '\')" title="डिलीट करें">🗑️</button>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  // 3. पंप से ड्रम डीजल खरीद (+)
  var buys = (D.pumpLedger || []).filter(function (p) {
    return p && p.type === "buy" && String(p.id || "").indexOf("PMP-EXP-") !== 0;
  });
  html += '<div style="font-size:11.5px;font-weight:900;color:#15803d;margin:10px 0 4px">🛢️ ड्रम डीजल खरीद (' + buys.length + ')</div>';
  if (!buys.length) {
    html += '<div style="font-size:11px;color:#94a3b8;padding:4px 0">कोई ड्रम खरीद एंट्री नहीं है</div>';
  } else {
    html += buys.map(function (p, i) {
      if (!p.id) p.id = "PMP-FIX-" + Date.now() + "-" + i;
      return '<div class="txi" style="padding:6px 0">' +
        '<div style="min-width:0">' +
          '<strong style="font-size:12.5px;color:#15803d">+' + (+p.litre || 0) + ' L</strong> ' +
          '<span style="font-size:11px;font-weight:800;color:#1e293b">(' + escAddHtml(p.pumpName || "पेट्रोल पंप") + ')</span><br>' +
          '<span style="font-size:10px;color:#64748b">' + escAddHtml(p.dateDisplay || p.dateISO || "") + ' | ₹' + (+p.credit || 0) +
            (+p.ratePerLitre > 0 ? (' @ ₹' + p.ratePerLitre + '/L') : '') + ' | ' + escAddHtml(p.payMode || "उधार") +
            (p.note ? ' | ' + escAddHtml(p.note) : '') + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:4px;flex-shrink:0">' +
          '<button type="button" class="ib ie" onclick="openDrumEntryEdit(\'pump\',\'' + p.id + '\')" title="एडिट करें">✏️</button>' +
          '<button type="button" class="ib id" onclick="delDrumEntry(\'pump\',\'' + p.id + '\')" title="डिलीट करें">🗑️</button>' +
        '</div>' +
      '</div>';
    }).join("");
  }

  bodyEl.innerHTML = html;
}

function resetDrumOpeningZero() {
  confirmBox("शुरुआती ड्रम स्टॉक को 0 लीटर करें?", function () {
    D.settings.openingDrumLitre = 0;
    saveLoc(); renderDrumStock(); renderDrumHistModal();
    toast("🗑️ शुरुआती स्टॉक 0 L हो गया!");
    if (navigator.onLine) syncCloud(true);
  });
}

function openDrumEntryEdit(kind, id) {
  ensureDrumModals();
  drumEditCtx = { kind: kind, id: id };

  if (kind === "exp") {
    var e = (D.expenses || []).find(function (x) { return x.id === id; });
    if (!e) return;
    $("deTitle").innerText = "✏️ ट्रैक्टर में डाला डीजल एडिट";
    $("deTrWrap").style.display = "block";
    $("dePumpWrap").style.display = "none";
    $("deRtWrap").style.display = "none";
    $("deAmtWrap").style.display = "block";
    $("deBuyExtra").style.display = "none";

    $("deTr").innerHTML =
      '<option value="1">T-1: ' + escAddHtml(D.settings.t1Model) + '</option>' +
      '<option value="2">T-2: ' + escAddHtml(D.settings.t2Model) + '</option>';
    $("deTr").value = (+e.tractorId === 2) ? "2" : "1";
    $("deDt").value = recISO(e);
    $("deLtr").value = +e.litre || 0;
    $("deAmt").value = +e.amt || 0;
    $("deNt").value = e.note || "";
  } else {
    var p = (D.pumpLedger || []).find(function (x) { return x.id === id; });
    if (!p) return;
    $("deTitle").innerText = "✏️ ड्रम डीजल खरीद एडिट";
    $("deTrWrap").style.display = "none";
    $("dePumpWrap").style.display = "block";
    $("deRtWrap").style.display = "block";
    $("deAmtWrap").style.display = "none";
    $("deBuyExtra").style.display = "grid";

    $("deDt").value = p.dateISO || offISO(0);
    $("dePump").value = p.pumpName || D.settings.defaultPumpName || "पेट्रोल पंप";
    $("deLtr").value = +p.litre || 0;
    $("deRt").value = +p.ratePerLitre || (p.litre > 0 ? rnd((+p.credit || 0) / (+p.litre || 1)) : 0);
    $("deBuyAmt").value = +p.credit || 0;
    $("deMd").value = p.payMode || "उधार";
    $("deNt").value = p.note || "";
  }
  show("drumEditModal");
}

function onDrumEditCalc() {
  var ltr = +$("deLtr").value || 0;
  if (drumEditCtx.kind === "exp") {
    var st = getDrumStock();
    if (ltr > 0) $("deAmt").value = Math.round(ltr * st.avgRate);
  } else {
    var rt = +$("deRt").value || 0;
    if (ltr > 0 && rt > 0) $("deBuyAmt").value = rnd(ltr * rt);
  }
}

function saveDrumEntryEdit() {
  var iso = $("deDt").value || offISO(0);
  var ds = dispISO(iso).s;
  var ltr = +$("deLtr").value || 0;
  var nt = $("deNt").value.trim();

  if (drumEditCtx.kind === "exp") {
    var e = (D.expenses || []).find(function (x) { return x.id === drumEditCtx.id; });
    if (!e) return;
    if (ltr <= 0) { alertBox("कृपया सही लीटर मात्रा भरें।", "⚠️"); return; }
    var tr = +$("deTr").value === 2 ? 2 : 1;
    e.dateISO = iso;
    e.date = ds;
    e.tractorId = tr;
    e.tractorName = tr === 1 ? D.settings.t1Model : D.settings.t2Model;
    e.litre = rnd(ltr);
    e.amt = Math.max(0, +$("deAmt").value || 0);
    e.note = nt;
    toast("✅ डीजल एंट्री अपडेट हो गई!");
  } else {
    var p = (D.pumpLedger || []).find(function (x) { return x.id === drumEditCtx.id; });
    if (!p) return;
    var amt = Math.max(0, +$("deBuyAmt").value || 0);
    if (ltr <= 0 && amt <= 0) { alertBox("कृपया सही लीटर या राशि भरें।", "⚠️"); return; }
    p.dateISO = iso;
    p.dateDisplay = ds;
    p.pumpName = $("dePump").value.trim() || "पेट्रोल पंप";
    p.litre = rnd(ltr);
    p.ratePerLitre = rnd(+$("deRt").value || (ltr > 0 ? (amt / ltr) : 0));
    p.credit = rnd(amt);
    p.payMode = $("deMd").value || "उधार";
    p.note = nt;
    toast("✅ ड्रम खरीद एंट्री अपडेट हो गई!");
  }

  hide("drumEditModal");
  saveLoc(); renderDrumStock(); renderExp(); refDash(); renderDrumHistModal();
  if (navigator.onLine) syncCloud(true);
}

function delDrumEntry(kind, id) {
  if (kind === "exp") {
    var idx = (D.expenses || []).findIndex(function (x) { return x.id === id; });
    if (idx === -1) return;
    var e = D.expenses[idx];
    confirmBox((e.tractorName || "ट्रैक्टर") + " में डाले गए " + (+e.litre || 0) + " L डीजल (" + (e.date || "") + ") को हटाएँ? (ड्रम स्टॉक वापस बढ़ जाएगा)", function () {
      D.expenses.splice(idx, 1);
      saveLoc(); renderDrumStock(); renderExp(); refDash(); renderDrumHistModal();
      toast("🗑️ एंट्री हट गई व ड्रम स्टॉक अपडेट!");
      if (navigator.onLine) syncCloud(true);
    });
  } else {
    var pIdx = (D.pumpLedger || []).findIndex(function (x) { return x.id === id; });
    if (pIdx === -1) return;
    var p = D.pumpLedger[pIdx];
    confirmBox((p.pumpName || "पेट्रोल पंप") + " की " + (+p.litre || 0) + " L (₹" + (+p.credit || 0) + ") खरीद एंट्री हटाएँ? (ड्रम स्टॉक व पंप हिसाब दोनों अपडेट हो जाएँगे)", function () {
      D.pumpLedger.splice(pIdx, 1);
      saveLoc(); renderDrumStock(); renderExp(); refDash(); renderDrumHistModal();
      toast("🗑️ खरीद एंट्री हट गई व स्टॉक अपडेट!");
      if (navigator.onLine) syncCloud(true);
    });
  }
}

if (typeof renderDrumStock === "function" && !renderDrumStock._histPatched) {
  var _origRenderDrumStock = renderDrumStock;
  renderDrumStock = function () {
    _origRenderDrumStock.apply(this, arguments);
    decorateDrumStockBox();
  };
  renderDrumStock._histPatched = true;
}
setTimeout(decorateDrumStockBox, 350);
