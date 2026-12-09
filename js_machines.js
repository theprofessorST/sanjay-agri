/* =========================================================
 * js_machines.js — कृषि मशीन (रोटावेटर, जुताई, बुवाई, लेवलर, कॉम्बो बिल व रेट कार्ड)
 * ========================================================= */

var DEF_MC_RATES = [
  { name: "रोटावेटर",                   unit: "बीघा", rate: 600 },
  { name: "ज़ीरो टिलेज (बुवाई)",        unit: "बीघा", rate: 700 },
  { name: "डिस्क प्लाऊ",                unit: "बीघा", rate: 800 },
  { name: "डिस्क हैरो",                 unit: "बीघा", rate: 500 },
  { name: "लेज़र लैंड लेवलर",           unit: "घंटा", rate: 1200 },
  { name: "कल्टीवेटर (जुताई)",          unit: "बीघा", rate: 450 },
  { name: "रबी फसल कटाई (रीपर/थ्रेशर)", unit: "घंटा", rate: 1000 },
  { name: "ट्रॉली / ढुलाई",             unit: "फेरा", rate: 500 },
  { name: "अन्य मशीन",                 unit: "घंटा", rate: 500 }
];

var MC_UNITS = ["बीघा", "कट्ठा", "एकड़", "घंटा", "फेरा", "फिक्स"];

var mcTrId = 1;
var mcCMode = "select";
var mcRows = [];
var mcCalcNet = 0;
var mcEdId = null;

function ensureMachineData() {
  if (!Array.isArray(D.machineWorks)) D.machineWorks = [];
  if (!D.settings) D.settings = {};
  if (!Array.isArray(D.settings.machineRates) || !D.settings.machineRates.length) {
    D.settings.machineRates = DEF_MC_RATES.map(function (r) { return Object.assign({}, r); });
  }
}

function getMcRateObj(name) {
  ensureMachineData();
  var found = D.settings.machineRates.find(function (r) { return r.name === name; });
  return found || D.settings.machineRates[0] || { name: name || "रोटावेटर", unit: "बीघा", rate: 600 };
}

function mcInitUI() {
  ensureMachineData();
  var st = role === "staff";

  if ($("mcDt") && !$("mcDt").value) $("mcDt").value = offISO(0);
  if ($("btnMcRates")) $("btnMcRates").style.display = st ? "none" : "inline-block";
  if ($("mcRateCardBox") && st) $("mcRateCardBox").style.display = "none";
  if ($("mcHistoryCard")) $("mcHistoryCard").style.display = st ? "none" : "block";
  if ($("mcDrvWageBox")) $("mcDrvWageBox").style.display = st ? "none" : "block";

  if ($("mcDisc")) {
    $("mcDisc").readOnly = st;
    $("mcDisc").classList.toggle("lock", st);
    if (st) $("mcDisc").value = "";
  }

  // फ़िल्टर ड्रॉपडाउन अपडेट करें
  if ($("mcFilType")) {
    var prevF = $("mcFilType").value;
    $("mcFilType").innerHTML = '<option value="">सभी मशीनें</option>' +
      D.settings.machineRates.map(function (r) {
        return '<option value="' + r.name + '">' + r.name + '</option>';
      }).join("");
    if (prevF) $("mcFilType").value = prevF;
  }

  if (!mcRows.length) {
    var def = D.settings.machineRates[0] || DEF_MC_RATES[0];
    mcRows = [{ machine: def.name, unit: def.unit, qty: "", passes: 1, rate: def.rate, amount: 0 }];
  }

  mcSelTr(mcTrId);
  mcRenderRows();
  mcOnCustChg();
  mcRenderList();
}

function mcSelTr(i) {
  mcTrId = (+i === 2) ? 2 : 1;
  if ($("mcTr1")) $("mcTr1").className = mcTrId === 1 ? "trbtn act" : "trbtn";
  if ($("mcTr2")) $("mcTr2").className = mcTrId === 2 ? "trbtn act" : "trbtn";
}

function mcSetCMode(m) {
  mcCMode = m;
  if ($("mcCMode1")) $("mcCMode1").className = m === "select" ? "tbtn act" : "tbtn";
  if ($("mcCMode2")) $("mcCMode2").className = m === "new" ? "tbtn act" : "tbtn";
  if ($("mcBxCOld")) $("mcBxCOld").style.display = m === "select" ? "block" : "none";
  if ($("mcBxCNew")) $("mcBxCNew").style.display = m === "new" ? "block" : "none";
  if (m === "new") {
    if ($("mcOldDue")) $("mcOldDue").innerText = "₹0 (नया)";
  } else {
    mcOnCustChg();
  }
  mcRecalc();
}

function mcGetEffOldDue(cust) {
  if (!cust) return 0;
  var bal = +cust.currentBalance || 0;
  if (mcEdId) {
    var oldMc = (D.machineWorks || []).find(function (x) { return x.id === mcEdId; });
    if (oldMc && (oldMc.custId === cust.id || (!oldMc.custId && oldMc.custName === cust.name))) {
      bal = rnd(bal - ((+oldMc.charge || 0) - (+oldMc.paid || 0)));
    }
  }
  return bal;
}

function mcOnCustChg() {
  if (mcCMode === "new") return;
  var c = D.customers.find(function (x) { return x.id === ($("mcCust") ? $("mcCust").value : ""); });
  if ($("mcOldDue")) $("mcOldDue").innerText = c ? ("₹" + mcGetEffOldDue(c)) : "₹0";
  mcRecalc();
}

// --- रेट कार्ड खोलना / सेव करना ---
function mcToggleRates() {
  if (role === "staff") { alertBox("आप एडमिन नहीं हैं। रेट कार्ड नहीं बदल सकते।", "🔒"); return; }
  ensureMachineData();
  var bx = $("mcRateCardBox");
  if (!bx) return;
  if (bx.style.display === "block") {
    bx.style.display = "none";
    return;
  }
  mcRenderRateCard();
  bx.style.display = "block";
}

function mcRenderRateCard() {
  ensureMachineData();
  var listEl = $("mcRateCardList");
  if (!listEl) return;
  listEl.innerHTML = D.settings.machineRates.map(function (r, idx) {
    var uOpts = MC_UNITS.map(function (u) {
      return '<option value="' + u + '"' + (r.unit === u ? " selected" : "") + '>' + u + '</option>';
    }).join("");
    return '<div style="display:grid;grid-template-columns:1.4fr 0.85fr 0.85fr;gap:5px;align-items:center;margin-bottom:6px">' +
      '<div style="font-size:11.5px;font-weight:800;color:#1e293b">' + r.name + '</div>' +
      '<select id="mcRcU_' + idx + '" class="inp" style="padding:5px;font-size:11.5px">' + uOpts + '</select>' +
      '<input type="number" id="mcRcR_' + idx + '" class="inp" value="' + (+r.rate || 0) + '" placeholder="₹" style="padding:5px;font-size:12px;font-weight:800">' +
    '</div>';
  }).join("");
}

function mcSaveRateCard() {
  ensureMachineData();
  D.settings.machineRates.forEach(function (r, idx) {
    var uEl = $("mcRcU_" + idx);
    var rEl = $("mcRcR_" + idx);
    if (uEl) r.unit = uEl.value || r.unit;
    if (rEl) r.rate = Math.max(0, +rEl.value || 0);
  });
  saveLoc();
  if ($("mcRateCardBox")) $("mcRateCardBox").style.display = "none";
  // खाली रो की दरें अपडेट कर दें
  mcRows.forEach(function (row) {
    if (!(+row.qty > 0)) {
      var ro = getMcRateObj(row.machine);
      row.unit = ro.unit;
      row.rate = ro.rate;
    }
  });
  mcRenderRows();
  mcRecalc();
  toast("✅ मशीन रेट कार्ड सुरक्षित हो गया!");
  if (navigator.onLine) syncCloud(true);
}

// --- मशीन कॉम्बो रो प्रबंधन ---
function mcAddRow(presetName) {
  ensureMachineData();
  var def = presetName ? getMcRateObj(presetName) : (D.settings.machineRates[0] || DEF_MC_RATES[0]);
  mcRows.push({
    machine: presetName || def.name,
    unit: def.unit || "बीघा",
    qty: "",
    passes: 1,
    rate: +def.rate || 0,
    amount: 0
  });
  mcRenderRows();
  mcRecalc();
}

function mcDelRow(idx) {
  if (mcRows.length <= 1) {
    toast("कम से कम 1 मशीन होना ज़रूरी है");
    return;
  }
  mcRows.splice(idx, 1);
  mcRenderRows();
  mcRecalc();
}

function mcRowMachineChg(idx, val) {
  var row = mcRows[idx];
  if (!row) return;
  row.machine = val;
  var ro = getMcRateObj(val);
  row.unit = ro.unit;
  row.rate = +ro.rate || 0;
  mcRenderRows();
  mcRecalc();
}

function mcRowFieldIn(idx, field, val) {
  var row = mcRows[idx];
  if (!row) return;
  if (field === "unit") {
    row.unit = val;
  } else if (field === "qty") {
    row.qty = val === "" ? "" : (+val || 0);
  } else if (field === "passes") {
    row.passes = Math.max(1, +val || 1);
  } else if (field === "rate") {
    row.rate = Math.max(0, +val || 0);
  }
  var q = +row.qty || 0;
  var ps = Math.max(1, +row.passes || 1);
  var rt = +row.rate || 0;
  row.amount = rnd(q * ps * rt);
  var amtEl = $("mcRowAmt_" + idx);
  if (amtEl) amtEl.innerText = "₹" + row.amount;
  mcRecalc();
}

function mcRenderRows() {
  ensureMachineData();
  var box = $("mcRowsBox");
  if (!box) return;
  var st = role === "staff";

  box.innerHTML = mcRows.map(function (row, idx) {
    var mOpts = D.settings.machineRates.map(function (r) {
      return '<option value="' + r.name + '"' + (row.machine === r.name ? " selected" : "") + '>' + r.name + '</option>';
    }).join("");
    if (!D.settings.machineRates.some(function (r) { return r.name === row.machine; })) {
      mOpts = '<option value="' + row.machine + '" selected>' + row.machine + '</option>' + mOpts;
    }

    var uOpts = MC_UNITS.map(function (u) {
      return '<option value="' + u + '"' + (row.unit === u ? " selected" : "") + '>' + u + '</option>';
    }).join("");

    var q = +row.qty || 0;
    var ps = Math.max(1, +row.passes || 1);
    var rt = +row.rate || 0;
    row.amount = rnd(q * ps * rt);

    return '<div style="background:#fff;border:1px solid #cbd5e1;border-radius:9px;padding:8px;margin-bottom:7px">' +
      '<div class="fl" style="margin-bottom:6px;gap:6px">' +
        '<select class="inp" onchange="mcRowMachineChg(' + idx + ',this.value)" style="padding:6px;font-size:12.5px;font-weight:800;color:#1e40af">' + mOpts + '</select>' +
        (mcRows.length > 1
          ? '<button type="button" class="ib id" onclick="mcDelRow(' + idx + ')" title="हटाएँ">✕</button>'
          : '') +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 0.75fr 1fr;gap:5px">' +
        '<div><label class="lbl" style="font-size:9.5px">मात्रा *</label>' +
          '<input type="number" step="0.05" class="inp" value="' + (row.qty === "" ? "" : row.qty) + '" placeholder="उदा. 2" oninput="mcRowFieldIn(' + idx + ',\'qty\',this.value)" style="padding:6px;font-size:13px;font-weight:900;color:#2563eb"></div>' +
        '<div><label class="lbl" style="font-size:9.5px">इकाई</label>' +
          '<select class="inp" onchange="mcRowFieldIn(' + idx + ',\'unit\',this.value)" style="padding:6px;font-size:11.5px;font-weight:700">' + uOpts + '</select></div>' +
        '<div><label class="lbl" style="font-size:9.5px">बार</label>' +
          '<input type="number" min="1" step="1" class="inp" value="' + ps + '" oninput="mcRowFieldIn(' + idx + ',\'passes\',this.value)" style="padding:6px;font-size:12.5px;font-weight:800;text-align:center"></div>' +
        '<div><label class="lbl" style="font-size:9.5px">दर (₹)' + (st ? ' 🔒' : '') + '</label>' +
          '<input type="number" class="inp' + (st ? ' lock' : '') + '" ' + (st ? 'readonly onclick="chkOwn(this)" ' : '') + 'value="' + rt + '" oninput="mcRowFieldIn(' + idx + ',\'rate\',this.value)" style="padding:6px;font-size:12.5px;font-weight:800;color:#15803d"></div>' +
      '</div>' +
      '<div class="fl" style="margin-top:5px;padding-top:4px;border-top:1px dashed #e2e8f0;font-size:11px">' +
        '<span style="color:#64748b">इस काम का बिल:</span>' +
        '<strong id="mcRowAmt_' + idx + '" style="color:#0f172a">₹' + row.amount + '</strong>' +
      '</div>' +
    '</div>';
  }).join("");
}

function mcRecalc() {
  var gross = 0;
  mcRows.forEach(function (row) {
    var q = +row.qty || 0, ps = Math.max(1, +row.passes || 1), rt = +row.rate || 0;
    row.amount = rnd(q * ps * rt);
    gross += row.amount;
  });
  gross = rnd(gross);

  var disc = role === "staff" ? 0 : Math.max(0, +($("mcDisc") ? $("mcDisc").value : 0) || 0);
  if (disc > gross) disc = gross;
  var net = rnd(gross - disc);
  mcCalcNet = net;

  var pc = +($("mcCash") ? $("mcCash").value : 0) || 0;
  var pu = +($("mcUpi") ? $("mcUpi").value : 0) || 0;
  var pd = rnd(pc + pu);

  if ($("mcSumCount")) $("mcSumCount").innerText = mcRows.length + " मशीन";
  if ($("mcGross")) $("mcGross").innerText = "₹" + gross;
  if ($("mcRowDisc")) $("mcRowDisc").style.display = disc > 0 ? "flex" : "none";
  if ($("mcDiscVal")) $("mcDiscVal").innerText = "-₹" + disc;
  if ($("mcNetChg")) $("mcNetChg").innerText = "₹" + net;
  if ($("mcPaidSub")) {
    $("mcPaidSub").innerText = "आज जमा: ₹" + pd + ((pc > 0 || pu > 0) ? (" (नकद ₹" + pc + " + UPI ₹" + pu + ")") : "");
  }

  if (net > 0 && $("mcBxQr")) {
    $("mcBxQr").style.display = "block";
    if ($("mcAutoUpi")) $("mcAutoUpi").innerText = "✓ पूरा शुल्क (₹" + net + ") UPI में भरें";
    var upiData = "upi://pay?pa=" + encodeURIComponent((D.settings.upiId || "").trim()) +
      "&pn=" + encodeURIComponent(D.settings.shopName || "") + "&am=" + net + "&cu=INR";
    if ($("mcImgQr")) {
      $("mcImgQr").src = (typeof makeQrUrl === "function")
        ? makeQrUrl(upiData, 180)
        : ("https://quickchart.io/qr?size=180&text=" + encodeURIComponent(upiData));
    }
  } else if ($("mcBxQr")) {
    $("mcBxQr").style.display = "none";
  }

  var od = 0;
  if (mcCMode === "select") {
    var c = D.customers.find(function (x) { return x.id === ($("mcCust") ? $("mcCust").value : ""); });
    if (c) od = mcGetEffOldDue(c);
  }
  var fb = rnd(od + net - pd);
  if ($("mcFinDue")) {
    $("mcFinDue").innerText = "₹" + Math.abs(fb);
    $("mcFinDue").style.color = fb >= 0 ? "#dc2626" : "#16a34a";
  }
  if ($("mcFinTag")) $("mcFinTag").innerText = fb >= 0 ? "बाकी" : "एडवांस";
}

function mcFillUpi() {
  if (mcCalcNet <= 0) return;
  if ($("mcCash")) $("mcCash").value = "";
  if ($("mcUpi")) $("mcUpi").value = mcCalcNet;
  mcRecalc();
}

// --- बुकिंग से मशीन एंट्री शुरू करना ---
function startMcFromBooking(b) {
  if (!b) return;
  mcCancelEdit();
  mcActBkId = b.id;
  mcSelTr(+b.tractorId || 1);
  if ($("mcDt")) $("mcDt").value = b.dateISO || offISO(0);
  mcSetCMode("select");
  if ($("mcCust")) $("mcCust").value = b.custId;
  mcOnCustChg();

  var wt = b.workType || "रोटावेटर";
  var ro = getMcRateObj(wt);
  mcRows = [{ machine: wt, unit: ro.unit, qty: "", passes: 1, rate: +ro.rate || 0, amount: 0 }];
  if ($("mcNt")) $("mcNt").value = b.note || "";

  if ($("mcBkATxt")) {
    $("mcBkATxt").innerHTML = "📅 <strong>#" + (b.order || 1) + " | " + b.dateDisplay + "</strong> — " + b.custName + " (" + wt + ")";
  }
  if ($("mcBkABan")) $("mcBkABan").style.display = "flex";
  mcRenderRows();
  mcRecalc();
  switchTab("machines");
}

function mcClearActBk(goBack) {
  mcActBkId = null;
  if ($("mcBkABan")) $("mcBkABan").style.display = "none";
  if (goBack && role === "staff") switchTab("booking");
}

// --- रिवर्स, एडिट, डिलीट व सेव ---
function mcRevWork(mc) {
  var c = D.customers.find(function (x) { return x.id === mc.custId || (!mc.custId && x.name === mc.custName); });
  if (c) {
    c.currentBalance = rnd((+c.currentBalance || 0) - ((+mc.charge || 0) - (+mc.paid || 0)));
  }
  D.workerLedger = D.workerLedger.filter(function (l) {
    return !(l.mcId && l.mcId === mc.id);
  });
  normW();
}

function mcEdit(id) {
  if (role === "staff") { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var m = (D.machineWorks || []).find(function (x) { return x.id === id; });
  if (!m) return;

  mcEdId = id;
  mcClearActBk(false);
  if ($("mcEBan")) $("mcEBan").style.display = "flex";
  if ($("mcTitle")) $("mcTitle").innerText = "✏️ कृषि मशीन एंट्री एडिट";
  if ($("mcBtnSave")) $("mcBtnSave").innerText = "💾 बदलाव सेव करें";

  mcSelTr(+m.tractorId || 1);
  if ($("mcDt")) $("mcDt").value = recISO(m);
  if ($("mcDrv")) $("mcDrv").value = m.driverId || "";

  mcSetCMode("select");
  var c = D.customers.find(function (x) { return x.id === m.custId || x.name === m.custName; });
  if (c && $("mcCust")) $("mcCust").value = c.id;
  mcOnCustChg();

  if (Array.isArray(m.items) && m.items.length) {
    mcRows = m.items.map(function (it) {
      return {
        machine: it.machine || "रोटावेटर",
        unit: it.unit || "बीघा",
        qty: +it.qty || 0,
        passes: Math.max(1, +it.passes || 1),
        rate: +it.rate || 0,
        amount: +it.amount || 0
      };
    });
  } else {
    mcRows = [{ machine: m.summary || "रोटावेटर", unit: "बीघा", qty: 1, passes: 1, rate: +m.charge || 0, amount: +m.charge || 0 }];
  }

  if ($("mcDisc")) $("mcDisc").value = (+m.discount > 0) ? m.discount : "";
  if ($("mcDrvWage")) $("mcDrvWage").value = (+m.driverWage > 0) ? m.driverWage : "";
  if ($("mcCash")) $("mcCash").value = (+m.paidCash > 0) ? m.paidCash : "";
  if ($("mcUpi")) $("mcUpi").value = (+m.paidUpi > 0) ? m.paidUpi : "";
  if ($("mcNt")) $("mcNt").value = m.note || "";

  mcRenderRows();
  mcRecalc();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function mcCancelEdit() {
  mcEdId = null;
  if ($("mcEBan")) $("mcEBan").style.display = "none";
  if ($("mcTitle")) $("mcTitle").innerText = "🚜 कृषि मशीन / जुताई-बुवाई एंट्री";
  if ($("mcBtnSave")) $("mcBtnSave").innerText = "💾 कृषि कार्य सुरक्षित करें";
  ["mcDisc", "mcDrvWage", "mcCash", "mcUpi", "mcNt"].forEach(function (k) {
    if ($(k)) $(k).value = "";
  });
  if ($("mcDt")) $("mcDt").value = offISO(0);
  ensureMachineData();
  var def = D.settings.machineRates[0] || DEF_MC_RATES[0];
  mcRows = [{ machine: def.name, unit: def.unit, qty: "", passes: 1, rate: def.rate, amount: 0 }];
  mcRenderRows();
  mcOnCustChg();
  mcRecalc();
}

function mcDel(id) {
  if (role === "staff") { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var idx = (D.machineWorks || []).findIndex(function (x) { return x.id === id; });
  if (idx === -1) return;
  var m = D.machineWorks[idx];
  confirmBox('"' + m.custName + '" की ₹' + m.charge + ' की मशीन एंट्री डिलीट करें? (बकाया व ड्राइवर कमीशन भी अपडेट हो जाएगा)', function () {
    mcRevWork(m);
    D.machineWorks.splice(idx, 1);
    saveLoc(); renderWList(); renderCusts(); mcRenderList(); refDash();
    toast("🗑️ मशीन एंट्री डिलीट हो गई!");
    if (navigator.onLine) syncCloud(true);
  });
}

function mcSave() {
  ensureMachineData();
  var validItems = [];
  var gross = 0;

  mcRows.forEach(function (row) {
    var q = +row.qty || 0, ps = Math.max(1, +row.passes || 1), rt = +row.rate || 0;
    var amt = rnd(q * ps * rt);
    if (q > 0 && amt > 0) {
      validItems.push({
        machine: row.machine || "अन्य मशीन",
        unit: row.unit || "बीघा",
        qty: rnd(q),
        passes: ps,
        rate: rnd(rt),
        amount: amt
      });
      gross += amt;
    }
  });

  if (!validItems.length) {
    alertBox("कृपया कम से कम 1 मशीन की मात्रा और दर भरें।", "⚠️");
    return;
  }

  gross = rnd(gross);
  var disc = role === "staff" ? 0 : Math.max(0, +($("mcDisc") ? $("mcDisc").value : 0) || 0);
  if (disc > gross) disc = gross;
  var ch = rnd(gross - disc);

  var pc = +($("mcCash") ? $("mcCash").value : 0) || 0;
  var pu = +($("mcUpi") ? $("mcUpi").value : 0) || 0;
  var pd = rnd(pc + pu);
  var md = (pc > 0 && pu > 0) ? "नकद+UPI" : (pu > 0 ? "UPI" : (pc > 0 ? "नकद" : "उधार"));
  var nt = $("mcNt") ? $("mcNt").value.trim() : "";

  var iso = ($("mcDt") && $("mcDt").value) ? $("mcDt").value : offISO(0);
  var ds = dispISO(iso).s;
  var ts = Date.now();
  var mcId = "MC-" + ts;

  if (mcEdId) {
    var oi = D.machineWorks.findIndex(function (x) { return x.id === mcEdId; });
    if (oi !== -1) {
      var om = D.machineWorks[oi];
      mcId = om.id;
      ts = om.timestamp || ts;
      mcRevWork(om);
      D.machineWorks.splice(oi, 1);
    }
  }

  var c = null;
  if (mcCMode === "new") {
    var nm = $("mcNcN") ? $("mcNcN").value.trim() : "";
    if (!nm) { alertBox("नए ग्राहक का नाम लिखें।", "⚠️"); return; }
    c = {
      id: "CUST-" + Date.now(), name: nm,
      phone: ($("mcNcP") ? $("mcNcP").value.trim() : "") || "-",
      village: ($("mcNcV") ? $("mcNcV").value.trim() : "") || "-",
      paddyQty: "", paddyUnit: "कुंतल", currentBalance: 0, promiseDate: "", gps: "", dueSinceISO: ""
    };
    D.customers.push(c);
  } else {
    c = D.customers.find(function (x) { return x.id === ($("mcCust") ? $("mcCust").value : ""); }) || D.customers[0];
  }

  var drvId = $("mcDrv") ? $("mcDrv").value : "";
  var drv = D.workers.find(function (w) { return w.id === drvId; });
  var drvWage = role === "staff" ? 0 : Math.max(0, +($("mcDrvWage") ? $("mcDrvWage").value : 0) || 0);

  if (drv) {
    if (typeof ensureDailyFixedWageOnce === "function") {
      ensureDailyFixedWageOnce(drv, iso, ds);
    }
    if (drvWage > 0) {
      D.workerLedger.push({
        id: "WL-MC-" + ts, mcId: mcId, dateISO: iso, dateDisplay: ds,
        workerId: drv.id, workerName: drv.name, type: "fixed",
        quintal: 0, rate: drvWage, credit: drvWage, debit: 0,
        note: "मशीन कमीशन (" + c.name + ")"
      });
    }
    normW();
  }

  var od = +c.currentBalance || 0;
  var fb = rnd(od + ch - pd);
  c.currentBalance = fb;
  if (fb > 0 && !c.dueSinceISO) c.dueSinceISO = iso;
  if (fb <= 0) { c.promiseDate = ""; c.dueSinceISO = ""; }

  if (mcActBkId) {
    var bk = D.bookings.find(function (x) { return x.id === mcActBkId; });
    if (bk) bk.status = "DONE";
    mcClearActBk(false);
  }

  var sumParts = validItems.map(function (it) {
    return it.machine + " (" + it.qty + " " + it.unit + (it.passes > 1 ? (" × " + it.passes + " बार") : "") + ")";
  });
  var summary = sumParts.join(" + ");
  var tNm = mcTrId === 1
    ? (D.settings.t1Model + (D.settings.t1Veh ? " (" + D.settings.t1Veh + ")" : ""))
    : (D.settings.t2Model + (D.settings.t2Veh ? " (" + D.settings.t2Veh + ")" : ""));

  var mcObj = {
    id: mcId, dateISO: iso, date: ds, timestamp: ts,
    tractorId: mcTrId, tractorName: tNm,
    driverId: drv ? drv.id : "", driverName: drv ? drv.name : "-", driverWage: drvWage,
    custId: c.id, custName: c.name, custPhone: c.phone,
    items: validItems, summary: summary,
    grossCharge: gross, discount: disc, charge: ch,
    oldDue: od, paidCash: pc, paidUpi: pu, paid: pd, finalBal: fb,
    mode: md, note: nt
  };

  D.machineWorks.unshift(mcObj);
  D.machineWorks.sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
  saveLoc();

  ["mcNcN", "mcNcP", "mcNcV"].forEach(function (k) { if ($(k)) $(k).value = ""; });
  if ($("mcBxQr")) $("mcBxQr").style.display = "none";
  mcCancelEdit();
  mcSetCMode("select");
  updCustDD(); updVilFil(); renderBookings(); renderWList();
  if (typeof renderAttendance === "function") renderAttendance();
  mcRenderList(); refDash();

  // रसीद मोडल दिखाएँ
  var pb = "₹" + pd + ((pc > 0 && pu > 0) ? (" [नकद ₹" + pc + " + UPI ₹" + pu + "]") : (" (" + md + ")"));
  var discHtml = disc > 0 ? ("<br><strong>कुल बिल:</strong> ₹" + gross + " | <strong>छूट:</strong> -₹" + disc) : "";
  var discWa = disc > 0 ? ("\nकुल बिल: ₹" + gross + " | छूट: -₹" + disc) : "";

  $("bmH").innerText = "कृषि मशीन हिसाब सुरक्षित!";
  $("bmS").innerText = D.settings.shopName;
  $("bmTxt").innerHTML =
    "<strong>🚜 ट्रैक्टर:</strong> " + tNm + "<br>" +
    "<strong>ग्राहक:</strong> " + c.name + "<br>" +
    "<strong>कार्य:</strong> " + summary + discHtml +
    "<br><strong>शुद्ध शुल्क:</strong> ₹" + ch + " | <strong>जमा:</strong> " + pb + "<br>" +
    "<strong>अंतिम बाकी:</strong> <strong style='color:" + (fb > 0 ? "#dc2626" : "#16a34a") + "'>₹" + fb + "</strong>";

  var wm = "🚜 *" + D.settings.shopName + "* 🌾\nकृषि मशीन बिल\n------------\n🚜 " + tNm +
    "\n👤 " + c.name + "\n📅 " + ds + "\n⚙️ " + summary + discWa +
    "\n💰 शुद्ध शुल्क: ₹" + ch + "\nपुराना बाकी: ₹" + od + "\nजमा: " + pb +
    "\n*अंतिम बाकी: ₹" + fb + "*\nधन्यवाद! 🙏";
  var ph = (c.phone || "").replace(/\D/g, "");
  $("bmWa").href = (ph.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + ph + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(wm);
  if (ph.length >= 10) { $("bmCl").href = "tel:" + ph; $("bmCl").style.display = "flex"; } else $("bmCl").style.display = "none";
  show("billModal");

  if (navigator.onLine) syncCloud(true);
  else toast("💾 ऑफलाइन: डेटा फोन में सेव है");
}

function mcRenderList() {
  var box = $("mcWorkList");
  if (!box) return;
  var fil = $("mcFilType") ? $("mcFilType").value : "";
  var list = (D.machineWorks || []).filter(function (m) {
    if (!fil) return true;
    if (Array.isArray(m.items) && m.items.some(function (it) { return it.machine === fil; })) return true;
    return String(m.summary || "").indexOf(fil) !== -1;
  });

  box.innerHTML = !list.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:10px">अभी कोई कृषि मशीन रिकॉर्ड नहीं है</div>'
    : list.slice(0, 25).map(function (m) {
      var dTag = (+m.discount > 0) ? (" (छूट ₹" + m.discount + ")") : "";
      return '<div class="txi"><div style="min-width:0"><strong>' + m.custName + '</strong> ' +
        '<span style="font-size:9px;background:#ede9fe;color:#5b21b6;padding:1px 4px;border-radius:3px">T-' + (m.tractorId || 1) + '</span><br>' +
        '<span style="font-size:10.5px;color:#334155;font-weight:700">🚜 ' + m.summary + '</span><br>' +
        '<span style="font-size:10px;color:#64748b">' + m.date + ' | ₹' + m.charge + dTag + ' | जमा: ₹' + (+m.paid || 0) +
        (m.driverName && m.driverName !== "-" ? (" | 👷 " + m.driverName) : "") +
        (m.note ? (" | " + m.note) : "") + '</span></div>' +
        '<div style="text-align:right;flex-shrink:0"><div style="font-weight:900;margin-bottom:3px;color:' + (m.finalBal > 0 ? "#dc2626" : "#16a34a") + '">बाकी: ₹' + m.finalBal + '</div>' +
        (role === "owner"
          ? '<div style="display:flex;gap:4px;justify-content:flex-end"><button type="button" class="ib ie" onclick="mcEdit(\'' + m.id + '\')">✏️</button><button type="button" class="ib id" onclick="mcDel(\'' + m.id + '\')">🗑️</button></div>'
          : '') +
        '</div></div>';
    }).join("");
}
