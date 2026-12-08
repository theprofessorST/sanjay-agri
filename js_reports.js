/* =========================================================
 * js_reports.js — डैशबोर्ड, पार्ट्स, बुकिंग एडिट शॉर्टकट व मुनाफा ग्राफ़
 * ========================================================= */

function refDash() {
  chkSrv();
  var td = offISO(0), s = D.settings;

  if (role === 'owner' && D.bookingRequests.length) {
    $('qrReqBan').style.display = 'block';
    $('qrReqTxt').innerText = "📲 " + D.bookingRequests.length + " नई QR बुकिंग रिक्वेस्ट आई है!";
  } else {
    $('qrReqBan').style.display = 'none';
  }

  var dueProm = D.customers.filter(function(c) {
    return (+c.currentBalance > 0) && c.promiseDate && c.promiseDate <= td;
  }).sort(function(a, b) { return a.promiseDate.localeCompare(b.promiseDate); });

  if (dueProm.length) {
    $('promBox').style.display = 'block';
    $('promList').innerHTML = dueProm.map(function(c) {
      var ph = (c.phone || "").replace(/\D/g, ""), hp = ph.length >= 10;
      var dtTag = c.promiseDate === td ? "आज" : dispISO(c.promiseDate).s;
      var wa = hp ? "https://api.whatsapp.com/send?phone=91" + ph + "&text=" + encodeURIComponent("🌾 *" + s.shopName + "*\nनमस्ते " + c.name + " जी, आज बकाया ₹" + c.currentBalance + " जमा करने की वादा तारीख है। कृपया हिसाब चुकता करें। धन्यवाद! 🙏") : "#";
      return '<div class="frow"><div style="min-width:0"><strong>' + c.name + '</strong>' +
        (c.village && c.village !== '-' ? ' (' + c.village + ')' : '') +
        '<br><span style="font-size:10px;color:#c2410c">वादा: ' + dtTag + ' | बाकी: <strong>₹' + c.currentBalance + '</strong></span></div>' +
        '<div style="display:flex;gap:4px;align-items:center">' +
        (hp ? '<a href="tel:' + ph + '" class="ib ic">📞</a><a href="' + wa + '" target="_blank" class="ib iw">💬</a>' : '') +
        '<button type="button" class="bsm" style="background:#16a34a" onclick="openCPay(\'' + c.id + '\')">₹ जमा</button></div></div>';
    }).join("");
  } else {
    $('promBox').style.display = 'none';
  }

  var tb = sortBk(td).filter(function(b) { return b.status !== "DONE" && b.status !== "CANCELLED"; });
  if (tb.length) {
    var ti = dispISO(td);
    $('dBkCard').style.display = 'block';
    $('dBkTitle').innerHTML = "📅 आज की बुकिंग: " + ti.s + " (" + ti.day + ") — " + tb.length + " ग्राहक";
    $('dBkList').innerHTML = tb.map(function(b, i) {
      var wt = b.workType || "धान कुटाई", isKutai = wt === "धान कुटाई";
      var gpsBtn = (typeof gpsBtnHtml === 'function' && typeof getBkGps === 'function') ? gpsBtnHtml(getBkGps(b)) : '';
      var edBtn = (role === 'owner' && typeof editBk === 'function')
        ? '<button type="button" class="ib ie" onclick="editBk(\'' + b.id + '\')" title="समय/ट्रैक्टर बदलें">✏️</button>' : '';
      return '<div class="fl" style="background:#fff;padding:5px 7px;border-radius:6px;margin-bottom:4px;font-size:12px">' +
        '<span><span class="prbdg">#' + (b.order || i + 1) + '</span><strong>' + b.custName + '</strong> ' +
        bkWorkBadge(wt) + ' ' + (b.timeDisplay ? '<span class="tbdg">⏰ ' + b.timeDisplay + '</span>' : '') + '</span>' +
        '<div style="display:flex;gap:4px;align-items:center">' + edBtn + gpsBtn +
        '<button type="button" class="bsm" style="background:' + (isKutai ? '#16a34a' : '#7c3aed') + '" onclick="startBk(\'' + b.id + '\')">' + (isKutai ? '▶ कुटाई' : '▶ मशीन') + '</button></div></div>';
    }).join("");
  } else {
    $('dBkCard').style.display = 'none';
  }

  var ci = 0, ui = 0, co = 0;
  var t1 = { t: 0, q: 0, e: 0, dl: 0, da: 0, o: 0 };
  var t2 = { t: 0, q: 0, e: 0, dl: 0, da: 0, o: 0 };

  D.transactions.forEach(function(x) {
    if (recISO(x) !== td) return;
    ci += x.paidCash !== undefined ? +x.paidCash : (x.mode === "नकद" ? +x.paid : 0);
    ui += x.paidUpi !== undefined ? +x.paidUpi : (x.mode === "UPI" ? +x.paid : 0);
    var ob = +x.tractorId === 2 ? t2 : t1;
    ob.t += +x.teena || 0; ob.q += +x.quintal || 0; ob.e += +x.charge || 0;
  });

  (D.machineWorks || []).forEach(function(m) {
    if (recISO(m) !== td) return;
    ci += +m.paidCash || 0;
    ui += +m.paidUpi || 0;
    var ob = +m.tractorId === 2 ? t2 : t1;
    ob.e += +m.charge || 0;
  });

  D.customerPayments.forEach(function(p) {
    if (recISO(p) !== td) return;
    ci += p.paidCash !== undefined ? +p.paidCash : (p.mode === "नकद" ? +p.amount : 0);
    ui += p.paidUpi !== undefined ? +p.paidUpi : (p.mode === "UPI" ? +p.amount : 0);
  });

  D.otherIncomes.forEach(function(i) {
    if (recISO(i) !== td) return;
    if ((i.payMode || "नकद") === "नकद") ci += +i.amt || 0;
    else ui += +i.amt || 0;
  });

  D.expenses.forEach(function(e) {
    if (recISO(e) !== td) return;
    if ((e.payMode || "नकद") === "नकद") co += +e.amt || 0;
    var ob = +e.tractorId === 2 ? t2 : (+e.tractorId === 1 ? t1 : null);
    if (ob) {
      if (e.cat === "डीजल") { ob.da += +e.amt || 0; ob.dl += +e.litre || 0; }
      else ob.o += +e.amt || 0;
    }
  });

  D.pumpLedger.forEach(function(pl) {
    if (recISO(pl) === td && pl.payMode === "नकद" && (+pl.debit || 0) > 0) {
      co += +pl.debit || 0;
    }
  });

  $('dCashIn').innerText = "₹" + Math.round(ci);
  $('dUpiIn').innerText = "₹" + Math.round(ui);
  $('dCashOut').innerText = "-₹" + Math.round(co);
  $('dNetCash').innerText = "₹" + Math.round(ci - co);

  $('d1M').innerText = s.t1Model; $('d1V').innerText = s.t1Veh;
  $('d2M').innerText = s.t2Model; $('d2V').innerText = s.t2Veh;

  [['1', t1], ['2', t2]].forEach(function(p) {
    var k = p[0], o = p[1];
    $('d' + k + 'T').innerText = o.t.toFixed(1) + " टीना";
    $('d' + k + 'Q').innerText = o.q.toFixed(2) + " Qtl";
    $('d' + k + 'E').innerText = "₹" + Math.round(o.e);
    $('d' + k + 'D').innerText = o.dl.toFixed(1) + " L (₹" + Math.round(o.da) + ")";
    $('d' + k + 'A').innerText = (o.q > 0 && o.dl > 0) ? (o.dl / o.q).toFixed(2) + " L/Qtl" : "0 L/Qtl";
    $('d' + k + 'N').innerText = "₹" + Math.round(o.e - o.da - o.o);
  });

  var ld = 0;
  D.workers.forEach(function(w) { var b = w.totalEarned - w.totalPaid; if (b > 0) ld += b; });
  $('dLabDue').innerText = "₹" + rnd(ld);

  var pmpBal = getPumpSummary().bal;
  $('dPmpDue').innerText = "₹" + pmpBal;
  $('dPmpDue').style.color = pmpBal > 0 ? "#dc2626" : "#16a34a";

  if ($('dPtLow')) {
    var lowPt = 0, totPt = (D.parts || []).length;
    (D.parts || []).forEach(function(p) {
      if ((+p.minQty || 0) > 0 && (+p.qty || 0) <= (+p.minQty || 0)) lowPt++;
    });
    $('dPtLow').innerText = lowPt > 0 ? ("⚠️ " + lowPt + " पार्ट्स कम स्टॉक (" + totPt + " कुल)") : ("✅ सभी " + totPt + " पार्ट्स ठीक");
    $('dPtLow').style.color = lowPt > 0 ? "#dc2626" : "#15803d";
  }

  var cd = 0;
  D.customers.forEach(function(c) { if (+c.currentBalance > 0) cd += +c.currentBalance; });
  $('dTotDue').innerText = "₹" + rnd(cd);

  $('recentTx').innerHTML = !D.transactions.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:8px">अभी कोई एंट्री नहीं</div>'
    : D.transactions.slice(0, 10).map(function(x) {
      var dTag = (+x.discount > 0) ? ' (छूट ₹' + x.discount + ')' : '';
      return '<div class="txi"><div style="min-width:0"><strong>' + x.custName + '</strong> ' +
        '<span style="font-size:9px;background:#e2e8f0;padding:1px 4px;border-radius:3px">T-' + (x.tractorId || 1) + '</span><br>' +
        '<span style="font-size:10px;color:#64748b">' + x.date + ' | ' + x.teena + ' टीना (' + (+x.quintal).toFixed(2) + ' Qtl) | ₹' + x.charge + dTag +
        (x.workerName && x.workerName !== '-' ? '<br>👷 ' + x.workerName : '') + '</span></div>' +
        '<div style="text-align:right;flex-shrink:0"><div style="font-weight:900;margin-bottom:3px;color:' + (x.finalBal > 0 ? '#dc2626' : '#16a34a') + '">बाकी: ₹' + x.finalBal + '</div>' +
        (role === 'owner' ? '<div style="display:flex;gap:4px;justify-content:flex-end"><button type="button" class="ib ie" onclick="editTx(\'' + x.id + '\')">✏️</button><button type="button" class="ib id" onclick="delTx(\'' + x.id + '\')">🗑️</button></div>' : '') +
        '</div></div>';
    }).join("");
}

function sendEveningWaReport() {
  var td = offISO(0), di = dispISO(td), s = D.settings;
  var tn = 0, qt = 0, ch = 0, mcCh = 0, mcCnt = 0, ci = 0, ui = 0, co = 0, dl = 0, da = 0, oi = 0;
  var t1q = 0, t1e = 0, t2q = 0, t2e = 0;

  D.transactions.forEach(function(x) {
    if (recISO(x) !== td) return;
    tn += +x.teena || 0; qt += +x.quintal || 0; ch += +x.charge || 0;
    ci += x.paidCash !== undefined ? +x.paidCash : (x.mode === "नकद" ? +x.paid : 0);
    ui += x.paidUpi !== undefined ? +x.paidUpi : (x.mode === "UPI" ? +x.paid : 0);
    if (+x.tractorId === 2) { t2q += +x.quintal || 0; t2e += +x.charge || 0; }
    else { t1q += +x.quintal || 0; t1e += +x.charge || 0; }
  });
  (D.machineWorks || []).forEach(function(m) {
    if (recISO(m) !== td) return;
    mcCnt++; mcCh += +m.charge || 0;
    ci += +m.paidCash || 0; ui += +m.paidUpi || 0;
    if (+m.tractorId === 2) t2e += +m.charge || 0; else t1e += +m.charge || 0;
  });
  D.customerPayments.forEach(function(p) {
    if (recISO(p) !== td) return;
    ci += p.paidCash !== undefined ? +p.paidCash : (p.mode === "नकद" ? +p.amount : 0);
    ui += p.paidUpi !== undefined ? +p.paidUpi : (p.mode === "UPI" ? +p.amount : 0);
  });
  D.otherIncomes.forEach(function(i) {
    if (recISO(i) !== td) return;
    oi += +i.amt || 0;
    if ((i.payMode || "नकद") === "नकद") ci += +i.amt || 0; else ui += +i.amt || 0;
  });
  D.expenses.forEach(function(e) {
    if (recISO(e) !== td) return;
    if ((e.payMode || "नकद") === "नकद") co += +e.amt || 0;
    if (e.cat === "डीजल") { dl += +e.litre || 0; da += +e.amt || 0; }
  });
  D.pumpLedger.forEach(function(pl) {
    if (recISO(pl) === td && pl.payMode === "नकद" && (+pl.debit || 0) > 0) co += +pl.debit || 0;
  });

  var drumLine = (typeof getDrumStock === 'function') ? ("\n🛢️ बचा ड्रम डीजल: " + getDrumStock().rem + " L") : "";
  var msg = "📊 *" + s.shopName + " — दैनिक शाम रिपोर्ट*\n" +
    "📅 दिनांक: " + di.s + " (" + di.day + ")\n" +
    "--------------------\n" +
    "🌾 धान कुटाई: *" + tn.toFixed(1) + " टीना (" + qt.toFixed(2) + " Qtl) — ₹" + Math.round(ch) + "*\n" +
    (mcCnt > 0 ? "🚜 कृषि मशीन काम: *" + mcCnt + " एंट्री — ₹" + Math.round(mcCh) + "*\n" : "") +
    "🚜 " + s.t1Model + ": कुल ₹" + Math.round(t1e) + " (" + t1q.toFixed(2) + " Qtl)\n" +
    "🚜 " + s.t2Model + ": कुल ₹" + Math.round(t2e) + " (" + t2q.toFixed(2) + " Qtl)\n" +
    (oi > 0 ? "💰 अन्य कमाई: ₹" + Math.round(oi) + "\n" : "") +
    "⛽ आज डीजल: " + dl.toFixed(1) + " L (₹" + Math.round(da) + ")" + drumLine + "\n" +
    "--------------------\n" +
    "💵 आज नकद प्राप्त: ₹" + Math.round(ci) + "\n" +
    "📱 आज UPI प्राप्त: ₹" + Math.round(ui) + "\n" +
    "💸 आज नकद खर्च: -₹" + Math.round(co) + "\n" +
    "✅ *शाम को लेने वाला शुद्ध कैश: ₹" + Math.round(ci - co) + "*";

  var ownerPh = (D.teamContacts[0] && D.teamContacts[0].phone) ? D.teamContacts[0].phone.replace(/\D/g, "") : "";
  var url = (ownerPh.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + ownerPh + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(msg);
  window.open(url, "_blank");
}

function setExpM(m) {
  expM = m;
  $('bExpM').className = m === 'exp' ? 'tbtn act' : 'tbtn';
  $('bPmpM').className = m === 'pump' ? 'tbtn act' : 'tbtn';
  if ($('bPrtM')) $('bPrtM').className = m === 'parts' ? 'tbtn act' : 'tbtn';
  $('bIncM').className = m === 'inc' ? 'tbtn act' : 'tbtn';

  $('pExp').style.display = m === 'exp' ? 'block' : 'none';
  $('pPump').style.display = m === 'pump' ? 'block' : 'none';
  if ($('pParts')) $('pParts').style.display = m === 'parts' ? 'block' : 'none';
  $('pInc').style.display = m === 'inc' ? 'block' : 'none';

  $('eListT').innerText = m === 'exp' ? 'हालिया खर्च व डीजल'
    : (m === 'pump' ? 'पेट्रोल पंप उधार व भुगतान लेजर'
    : (m === 'parts' ? 'पार्ट्स खरीद व मशीन फिटिंग इतिहास' : 'हालिया अन्य कमाई (भूसी आदि)'));

  if (m === 'pump') {
    if (!$('pmpDt').value) $('pmpDt').value = offISO(0);
    if (!$('pmpNm').value) $('pmpNm').value = D.settings.defaultPumpName || "पेट्रोल पंप";
  }
  renderExp();
}

function togLtr() { $('bxLtr').style.display = $('eCat').value === "डीजल" ? 'block' : 'none'; }

function saveExp() {
  var tr = +$('eTr').value || 0, pm = $('ePm').value, ct = $('eCat').value;
  var am = +$('eAmt').value || 0, lt = +$('eLtr').value || 0, nt = $('eNt').value.trim();

  if (pm === "ड्रम स्टॉक" && ct === "डीजल" && lt > 0 && am <= 0 && typeof getDrumStock === 'function') {
    am = Math.round(lt * getDrumStock().avgRate);
  }
  if (am <= 0) { alertBox("खर्च राशि भरें।", "⚠️"); return; }

  var iso = offISO(0), ds = dispISO(iso).s, ts = Date.now();
  var trNm = tr === 1 ? D.settings.t1Model : (tr === 2 ? D.settings.t2Model : "सामान्य");
  D.expenses.unshift({ id: "EXP-" + ts, dateISO: iso, date: ds, timestamp: ts, tractorId: tr, tractorName: trNm, cat: ct, payMode: pm, amt: am, litre: lt, note: nt });

  if (pm === "पंप उधार") {
    var rateL = lt > 0 ? rnd(am / lt) : 0;
    D.pumpLedger.unshift({
      id: "PMP-EXP-" + ts, dateISO: iso, dateDisplay: ds, timestamp: ts,
      pumpName: D.settings.defaultPumpName || "पेट्रोल पंप",
      type: "buy", litre: lt, ratePerLitre: rateL, credit: am, debit: 0,
      payMode: "उधार", note: trNm + " (" + ct + (nt ? " - " + nt : "") + ")"
    });
  }

  saveLoc();
  ['eAmt', 'eLtr', 'eNt'].forEach(function(k) { $(k).value = ""; });
  renderExp();
  if (typeof renderDrumStock === 'function') renderDrumStock();
  refDash();
  toast(pm === "ड्रम स्टॉक" ? "✅ ड्रम स्टॉक से डीजल घट गया!" : (pm === "पंप उधार" ? "✅ खर्च व पंप उधार दोनों में सेव!" : "✅ खर्च सेव!"));
  if (navigator.onLine) syncCloud(true);
}

function onPmpTpChg() {
  var isBuy = $('pmpTp').value === 'buy';
  $('bxPmpBuy').style.display = isBuy ? 'grid' : 'none';
  $('pmpMd').value = isBuy ? 'उधार' : 'नकद';
}

function calcPmpAmt() {
  var l = +$('pmpLtr').value || 0, r = +$('pmpRt').value || 0;
  if (l > 0 && r > 0) $('pmpAmt').value = Math.round(l * r);
}

function getPumpSummary() {
  var totL = 0, totB = 0, totP = 0;
  D.pumpLedger.forEach(function(x) {
    totL += +x.litre || 0; totB += +x.credit || 0; totP += +x.debit || 0;
  });
  return { totL: rnd(totL), totB: rnd(totB), totP: rnd(totP), bal: rnd(totB - totP) };
}

function savePumpEntry() {
  var tp = $('pmpTp').value, iso = $('pmpDt').value || offISO(0), ds = dispISO(iso).s;
  var nm = $('pmpNm').value.trim() || D.settings.defaultPumpName || "पेट्रोल पंप";
  var lt = tp === 'buy' ? (+$('pmpLtr').value || 0) : 0;
  var rt = tp === 'buy' ? (+$('pmpRt').value || 0) : 0;
  var amt = +$('pmpAmt').value || 0;
  var md = $('pmpMd').value || (tp === 'buy' ? 'उधार' : 'नकद');
  var nt = $('pmpNt').value.trim();

  if (amt <= 0) { alertBox("कृपया सही राशि (₹) भरें।", "⚠️"); return; }

  var credit = tp === 'buy' ? amt : 0;
  var debit = tp === 'pay' ? amt : ((md === 'नकद' || md === 'UPI') ? amt : 0);

  D.pumpLedger.unshift({
    id: "PMP-" + Date.now(), dateISO: iso, dateDisplay: ds, timestamp: Date.now(),
    pumpName: nm, type: tp, litre: lt, ratePerLitre: rt,
    credit: credit, debit: debit, payMode: md, note: nt
  });

  saveLoc();
  ['pmpLtr', 'pmpRt', 'pmpAmt', 'pmpNt'].forEach(function(k) { $(k).value = ""; });
  renderExp();
  if (typeof renderDrumStock === 'function') renderDrumStock();
  refDash();
  toast(tp === 'buy' ? "✅ पंप डीजल व ड्रम स्टॉक में जुड़ा!" : "✅ पंप भुगतान दर्ज!");
  if (navigator.onLine) syncCloud(true);
}

function saveInc() {
  var tr = +$('inTr').value || 0, pm = $('inPm').value, ct = $('inCat').value, am = +$('inAmt').value, nt = $('inNt').value.trim();
  if (am <= 0) { alertBox("प्राप्त राशि भरें।", "⚠️"); return; }
  var iso = offISO(0);
  D.otherIncomes.unshift({
    id: "INC-" + Date.now(), dateISO: iso, date: dispISO(iso).s, timestamp: Date.now(),
    tractorId: tr, tractorName: tr === 1 ? D.settings.t1Model : (tr === 2 ? D.settings.t2Model : "सामान्य"),
    cat: ct, payMode: pm, amt: am, note: nt
  });
  saveLoc(); $('inAmt').value = ""; $('inNt').value = "";
  renderExp(); refDash(); toast("✅ अन्य कमाई सेव!");
  if (navigator.onLine) syncCloud(true);
}

function delEI(id, mode) {
  confirmBox("क्या यह रिकॉर्ड हटाना है?", function() {
    if (mode === 'inc') D.otherIncomes = D.otherIncomes.filter(function(x) { return x.id !== id; });
    else if (mode === 'pump') D.pumpLedger = D.pumpLedger.filter(function(x) { return x.id !== id; });
    else D.expenses = D.expenses.filter(function(x) { return x.id !== id; });
    saveLoc(); renderExp();
    if (typeof renderDrumStock === 'function') renderDrumStock();
    refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function renderExp() {
  if (typeof renderDrumStock === 'function') renderDrumStock();

  if (expM === 'parts') {
    if (typeof renderParts === 'function') renderParts();
    return;
  }

  if (expM === 'pump') {
    var ps = getPumpSummary();
    $('pmpTotL').innerText = ps.totL + " L";
    $('pmpTotB').innerText = "₹" + ps.totB;
    $('pmpTotP').innerText = "₹" + ps.totP;
    $('pmpBal').innerText = "₹" + ps.bal;

    $('eList').innerHTML = !D.pumpLedger.length
      ? '<div style="text-align:center;color:#94a3b8;font-size:12px">अभी पंप खाते में कोई एंट्री नहीं है</div>'
      : D.pumpLedger.map(function(x) {
        var isPay = x.type === 'pay';
        return '<div class="txi"><div><strong>' + (isPay ? '💸 पंप भुगतान' : '🛢️ डीजल खरीद') + '</strong> ' +
          '<span style="font-size:9.5px;background:#fef08a;color:#854d0e;padding:1px 4px;border-radius:3px">' + (x.payMode || 'उधार') + '</span><br>' +
          '<span style="font-size:10px;color:#64748b">' + (x.dateDisplay || x.dateISO) + ' | ' + x.pumpName +
          (x.litre > 0 ? ' | ' + x.litre + ' L' : '') + (x.note ? ' | ' + x.note : '') + '</span></div>' +
          '<div style="display:flex;align-items:center;gap:5px"><strong style="color:' + (isPay ? '#16a34a' : '#dc2626') + '">' +
          (isPay ? '-₹' + x.debit : '+₹' + x.credit) + '</strong>' +
          '<button type="button" class="ib id" onclick="delEI(\'' + x.id + '\',\'pump\')">🗑️</button></div></div>';
      }).join("");
    return;
  }

  var l = expM === 'inc' ? D.otherIncomes : D.expenses, isI = expM === 'inc';
  $('eList').innerHTML = !l.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px">कोई रिकॉर्ड नहीं</div>'
    : l.map(function(x) {
      return '<div class="txi"><div><strong>' + x.cat + '</strong> ' +
        '<span style="font-size:9.5px;background:#e2e8f0;padding:1px 4px;border-radius:3px">' + (x.payMode || 'नकद') + '</span><br>' +
        '<span style="font-size:10px;color:#64748b">' + x.date + ' | ' + x.tractorName +
        (x.litre > 0 ? ' | ' + x.litre + ' L' : '') + (x.note ? ' | ' + x.note : '') + '</span></div>' +
        '<div style="display:flex;align-items:center;gap:5px"><strong style="color:' + (isI ? '#16a34a' : '#dc2626') + '">' +
        (isI ? '+' : '-') + '₹' + x.amt + '</strong>' +
        '<button type="button" class="ib id" onclick="delEI(\'' + x.id + '\',\'' + (isI ? 'inc' : 'exp') + '\')">🗑️</button></div></div>';
    }).join("");
}

function setRepP(p) {
  repP = p;
  ['Today', 'Week', 'Month', 'Season'].forEach(function(k) {
    $('rp' + k).className = (k.toLowerCase() === p) ? 'chip act' : 'chip';
  });
  renderRep();
}

function inPer(iso) {
  if (repP === 'season') return true;
  var td = offISO(0);
  if (repP === 'today') return iso === td;
  if (repP === 'week') return iso >= offISO(-6) && iso <= td;
  return iso.slice(0, 7) === td.slice(0, 7);
}

function renderRep() {
  var tn = 0, qt = 0, ch = 0, pd = 0, mcCh = 0, mcPd = 0, oi = 0, cr = 0, da = 0, dl = 0, oe = 0;
  var t1 = { q: 0, e: 0, dl: 0, da: 0, o: 0 }, t2 = { q: 0, e: 0, dl: 0, da: 0, o: 0 };

  D.transactions.forEach(function(x) {
    if (!inPer(recISO(x))) return;
    tn += +x.teena || 0; qt += +x.quintal || 0; ch += +x.charge || 0; pd += +x.paid || 0;
    var o = +x.tractorId === 2 ? t2 : t1;
    o.q += +x.quintal || 0; o.e += +x.charge || 0;
  });

  (D.machineWorks || []).forEach(function(m) {
    if (!inPer(recISO(m))) return;
    mcCh += +m.charge || 0; mcPd += +m.paid || 0;
    var o = +m.tractorId === 2 ? t2 : t1;
    o.e += +m.charge || 0;
  });

  D.expenses.forEach(function(x) {
    if (!inPer(recISO(x))) return;
    var d = x.cat === "डीजल", a = +x.amt || 0, l = +x.litre || 0;
    if (d) { da += a; dl += l; } else oe += a;
    var o = +x.tractorId === 2 ? t2 : (+x.tractorId === 1 ? t1 : null);
    if (o) { if (d) { o.da += a; o.dl += l; } else o.o += a; }
  });

  D.otherIncomes.forEach(function(i) {
    if (!inPer(recISO(i))) return;
    var a = +i.amt || 0; oi += a;
    if (+i.tractorId === 1) t1.e += a;
    if (+i.tractorId === 2) t2.e += a;
  });

  D.customerPayments.forEach(function(p) {
    if (inPer(recISO(p))) cr += +p.amount || 0;
  });

  var totWorkInc = rnd(ch + mcCh);
  var te = rnd(da + oe);

  $('rTn').innerText = tn.toFixed(1) + " टीना";
  $('rQt').innerText = qt.toFixed(2) + " कुंतल";
  $('rCh').innerText = "₹" + Math.round(totWorkInc);
  $('rPd').innerText = mcCh > 0 ? ("कुटाई ₹" + Math.round(ch) + " | मशीन ₹" + Math.round(mcCh)) : ("जमा: ₹" + Math.round(pd));
  $('rInc').innerText = "₹" + Math.round(oi);
  $('rRec').innerText = "वसूली: ₹" + Math.round(cr);
  $('rExp').innerText = "₹" + Math.round(te);
  $('rDsl').innerText = "डीजल: " + dl.toFixed(1) + " L (₹" + Math.round(da) + ")";
  $('rProf').innerText = "₹" + Math.round(totWorkInc + oi - te);

  [['1', t1, D.settings.t1Model], ['2', t2, D.settings.t2Model]].forEach(function(p) {
    var k = p[0], o = p[1];
    $('rT' + k + 'N').innerText = p[2];
    $('rT' + k + 'Q').innerText = o.q.toFixed(2) + " Qtl";
    $('rT' + k + 'E').innerText = "₹" + Math.round(o.e);
    $('rT' + k + 'D').innerText = o.dl.toFixed(1) + " L (₹" + Math.round(o.da) + ")";
    $('rT' + k + 'A').innerText = (o.q > 0 && o.dl > 0) ? (o.dl / o.q).toFixed(2) + " L/Qtl" : "0 L/Qtl";
    $('rT' + k + 'Net').innerText = "₹" + Math.round(o.e - o.da - o.o);
  });

  if (typeof renderMachineProfitChart === 'function') renderMachineProfitChart();
}
