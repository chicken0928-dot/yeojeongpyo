"use strict";

/* TripDay v1.6 — transport budgets and simplified public business trip form. */
function transportBudgetNameV16(transport) {
  const mode = TRANSPORT_MODES_V11[transport.mode] || TRANSPORT_MODES_V11.air;
  const route = [transport.fromCity || transport.fromCode, transport.toCity || transport.toCode]
    .filter(Boolean).join(" → ");
  return [mode.label, transport.number, route].filter(Boolean).join(" ") || "교통편";
}

renderFlights = function () {
  const box = document.getElementById("flightList");
  const list = trip.transports || [];
  if (!list.length) {
    box.innerHTML = '<div class="empty-card"><span>🚉</span>등록한 교통편이 없어요<button type="button" onclick="newTransport()">교통편 추가</button></div>';
    return;
  }
  box.innerHTML = list.map((item) => {
    const mode = TRANSPORT_MODES_V11[item.mode] || TRANSPORT_MODES_V11.air;
    const budget = Number(item.budget) > 0
      ? `<div class="flight-budget">💰 ${escapeHtml(formatBudgetV15(item.budget))}</div>` : "";
    return `<article class="flight-card" data-transport="${escapeHtml(item.id)}">
      <div class="flight-top"><span class="flight-number">${escapeHtml(item.number || `${mode.label} 정보`)}</span><span class="flight-tag">${mode.emoji} ${mode.label}${item.tag ? ` · ${escapeHtml(item.tag)}` : ""}</span></div>
      <div class="flight-route"><div><div class="airport-code">${escapeHtml(item.fromCode || "—")}</div><div class="airport-city">${escapeHtml(item.fromCity || "출발")}</div><div class="airport-time">${escapeHtml(item.departure || "—")}</div></div><div class="flight-path"><span class="transport-symbol">${mode.emoji}</span></div><div><div class="airport-code">${escapeHtml(item.toCode || "—")}</div><div class="airport-city">${escapeHtml(item.toCity || "도착")}</div><div class="airport-time">${escapeHtml(item.arrival || "—")}</div></div></div>
      ${budget}${item.memo ? `<div class="flight-memo">${escapeHtml(item.memo)}</div>` : ""}<button class="card-edit" type="button" aria-label="교통편 편집"></button>
    </article>`;
  }).join("");
  box.querySelectorAll(".flight-card").forEach((card) => {
    card.querySelector(".card-edit").onclick = () => openTransportEditor(card.dataset.transport);
  });
};

openTransportEditor = function (transportId) {
  editingFlightId = transportId || null;
  const item = transportId ? (trip.transports || []).find((entry) => entry.id === transportId) : null;
  selectedTransportModeV11 = item ? item.mode : "air";
  document.getElementById("flightSheetTitle").textContent = item ? "교통편 편집" : "교통편 추가";
  [["flightTag", "tag"], ["flightNumber", "number"], ["flightFromCode", "fromCode"], ["flightToCode", "toCode"], ["flightFromCity", "fromCity"], ["flightToCity", "toCity"], ["flightDeparture", "departure"], ["flightArrival", "arrival"], ["flightMemo", "memo"]].forEach(([element, key]) => {
    document.getElementById(element).value = item ? item[key] || "" : "";
  });
  document.getElementById("flightBudget").value = item && Number(item.budget) > 0 ? String(item.budget) : "";
  document.getElementById("deleteFlightButton").style.display = item ? "block" : "none";
  renderTransportModePickerV11();
  showSheet("flightSheet");
};

saveTransport = function () {
  const old = editingFlightId ? (trip.transports || []).find((entry) => entry.id === editingFlightId) : null;
  const parsedBudget = Number(String(value("flightBudget")).replace(/,/g, ""));
  const item = {
    id: old ? old.id : makeId("transport-"),
    mode: selectedTransportModeV11,
    tag: value("flightTag"),
    number: value("flightNumber").toUpperCase(),
    fromCode: value("flightFromCode"),
    toCode: value("flightToCode"),
    fromCity: value("flightFromCity"),
    toCity: value("flightToCity"),
    departure: value("flightDeparture"),
    arrival: value("flightArrival"),
    memo: value("flightMemo"),
    budget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? Math.round(parsedBudget) : 0,
  };
  if (old) trip.transports[trip.transports.findIndex((entry) => entry.id === old.id)] = item;
  else trip.transports.push(item);
  save();
  closeSheet();
  renderFlights();
  toast("교통편을 저장했어요");
};

totalScheduleBudgetV15 = function () {
  const scheduleBudget = (trip.items || []).reduce((total, item) => total + (Number(item.budget) || 0), 0);
  const transportBudget = (trip.transports || []).reduce((total, item) => total + (Number(item.budget) || 0), 0);
  return scheduleBudget + transportBudget;
};

businessBudgetRowsV15 = function () {
  const scheduleRows = (trip.items || []).filter((item) => Number(item.budget) > 0).map((item) => ({
    label: budgetClassV15(item),
    basis: item.name || "일정",
    amount: Number(item.budget),
  }));
  const transportRows = (trip.transports || []).filter((item) => Number(item.budget) > 0).map((item) => ({
    label: "교통비",
    basis: transportBudgetNameV16(item),
    amount: Number(item.budget),
  }));
  return [...transportRows, ...scheduleRows];
};

transportRowsV15 = function () {
  const labels = { air: "항공", flight: "항공", train: "기차", ship: "선박" };
  return (trip.transports || []).map((transport) => ({
    date: "",
    time: [transport.departure, transport.arrival].filter(Boolean).join(" ~ "),
    place: [transport.fromCity || transport.fromCode, transport.toCity || transport.toCode].filter(Boolean).join(" → "),
    content: [labels[transport.mode] || "교통편", transport.number].filter(Boolean).join(" "),
    note: [transport.memo, Number(transport.budget) > 0 ? formatBudgetV15(transport.budget) : ""].filter(Boolean).join(" · "),
  }));
};

function businessTripInstitutionsV16() {
  const destinations = [...new Set((trip.cities || []).map((city) => String(city).trim()).filter(Boolean))];
  return destinations.join(", ") || businessTripLocationsV15();
}

const businessTripHtmlV15OriginalForV16 = businessTripHtmlV15;
businessTripHtmlV15 = function (traveler, documentNumber, exportedAt) {
  let html = businessTripHtmlV15OriginalForV16(traveler, documentNumber, exportedAt);
  html = html.replace("□ 공개　□ 부분공개　□ 비공개", "☑ 공개　□ 부분공개　□ 비공개");
  html = html.replace(
    /(<tr><th>출장지<\/th><td colspan="3">.*?<\/td><\/tr>)/,
    `$1<tr><th>방문기관</th><td colspan="3">${escapeHtml(businessTripInstitutionsV16())}</td></tr>`
  );
  html = html.replace('<tr><td>기대 효과</td><td class="left effects"></td></tr>', "");
  html = html.replace("산출 근거(일정 이름 및 예산)", "항목");
  html = html.replace("앱에 입력된 일정 예산 합계", "앱에 입력된 일정·교통편 예산 합계");
  html = html.replace('<p class="small">※ 일비, 예산과목, 재원 및 세부 산출근거는 앱에 별도 입력되지 않아 포함되지 않았습니다.</p>', "");
  return html;
};

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
