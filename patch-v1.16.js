"use strict";

/* Yeojeongpyo v1.16 — address-first navigation, verified coordinates,
   draggable location correction, and rate-limited overview geocoding. */

let verifiedLocationV116 = null;
let verifiedAddressV116 = "";
let locationPickerMapV116 = null;
let locationPickerMarkerV116 = null;
let geocodeQueueV116 = Promise.resolve();
let lastGeocodeRequestAtV116 = 0;

const normalizeTripBeforeV116 = normalizeTrip;
normalizeTrip = function (target) {
  const normalized = normalizeTripBeforeV116(target);
  (normalized.items || []).forEach((item) => {
    const hadAddress = Object.prototype.hasOwnProperty.call(item, "address");
    const legacyPlace = String(item.place || "").trim();
    item.address = String(hadAddress ? item.address || "" : legacyPlace).trim();
    item.placeName = String(item.placeName || (hadAddress && legacyPlace !== item.address ? legacyPlace : "")).trim();
  });
  return normalized;
};

function currentItemAddressV116() {
  const element = document.getElementById("itemAddress");
  return element ? element.value.trim() : "";
}

function currentItemPlaceNameV116() {
  const element = document.getElementById("itemPlaceName");
  return element ? element.value.trim() : "";
}

function itemAddressV116(item) {
  if (!item) return "";
  if (Object.prototype.hasOwnProperty.call(item, "address")) return String(item.address || "").trim();
  return String(item.place || "").trim();
}

function setLocationStatusV116(message, kind) {
  const status = document.getElementById("locationCheckV116");
  if (!status) return;
  status.textContent = message || "";
  status.className = `location-check-v116${message ? " show " + (kind || "searching") : ""}`;
}

function destroyLocationPickerV116() {
  if (locationPickerMapV116) {
    locationPickerMapV116.remove();
    locationPickerMapV116 = null;
    locationPickerMarkerV116 = null;
  }
  const picker = document.getElementById("locationPickerV116");
  if (picker) {
    picker.classList.remove("show");
    picker.innerHTML = "";
  }
}

function resetLocationVerificationV116() {
  const address = currentItemAddressV116();
  if (address === verifiedAddressV116) return;
  verifiedLocationV116 = null;
  verifiedAddressV116 = "";
  destroyLocationPickerV116();
  setLocationStatusV116(address ? "주소 확인을 눌러 오버뷰 위치를 확인하세요." : "", "searching");
}

function updateVerifiedCoordinatesV116(lat, lng, label) {
  verifiedLocationV116 = { lat: Number(lat), lng: Number(lng), label: String(label || "") };
  const shown = label ? `검색된 위치: ${label}` : `선택한 위치: ${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
  setLocationStatusV116(`✓ ${shown}`, "success");
}

function showLocationPickerV116(lat, lng, label) {
  const picker = document.getElementById("locationPickerV116");
  if (!picker) return;
  destroyLocationPickerV116();
  picker.classList.add("show");
  picker.innerHTML = '<div id="locationMapCanvasV116" class="location-map-canvas-v116"></div><small class="location-picker-help-v116">표시된 위치가 다르면 핀을 끌거나 지도를 눌러 정확한 위치로 옮기세요.</small>';
  updateVerifiedCoordinatesV116(lat, lng, label);
  if (typeof L === "undefined") {
    picker.innerHTML = '<small class="location-picker-help-v116">주소는 확인됐지만 지도를 불러오지 못했어요. 인터넷 연결 후 다시 확인해 주세요.</small>';
    return;
  }
  locationPickerMapV116 = L.map("locationMapCanvasV116", { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([lat, lng], 16);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(locationPickerMapV116);
  const icon = L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 30], html: '<div class="location-picker-pin-v116"><span>●</span></div>' });
  locationPickerMarkerV116 = L.marker([lat, lng], { icon, draggable: true }).addTo(locationPickerMapV116);
  const applyPoint = (point) => {
    locationPickerMarkerV116.setLatLng(point);
    updateVerifiedCoordinatesV116(point.lat, point.lng, "");
  };
  locationPickerMarkerV116.on("dragend", () => applyPoint(locationPickerMarkerV116.getLatLng()));
  locationPickerMapV116.on("click", (event) => applyPoint(event.latlng));
  setTimeout(() => locationPickerMapV116 && locationPickerMapV116.invalidateSize(), 120);
}

function waitV116(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function rateLimitedNominatimSearchV116(query) {
  const run = async () => {
    const remaining = 1100 - (Date.now() - lastGeocodeRequestAtV116);
    if (remaining > 0) await waitV116(remaining);
    lastGeocodeRequestAtV116 = Date.now();
    const endpoint = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&addressdetails=1&accept-language=ko&q=" + encodeURIComponent(query);
    const response = await fetch(endpoint, { headers: { "Accept": "application/json" } });
    if (!response.ok) throw new Error("search");
    const result = await response.json();
    return Array.isArray(result) ? result : [];
  };
  const request = geocodeQueueV116.then(run, run);
  geocodeQueueV116 = request.catch(() => []);
  return request;
}

async function lookupAddressV116(address, placeName) {
  const candidates = [];
  const add = (value) => {
    const candidate = String(value || "").trim();
    if (candidate && !candidates.includes(candidate)) candidates.push(candidate);
  };
  add(address);
  if (placeName) add(`${placeName}, ${address}`);
  for (const query of candidates) {
    try {
      const results = await rateLimitedNominatimSearchV116(query);
      if (results[0]) return results[0];
    } catch (error) {
    }
  }
  return null;
}

async function verifyItemAddressV116() {
  const address = currentItemAddressV116();
  const placeName = currentItemPlaceNameV116();
  if (!address) return toast("정확한 주소를 입력해주세요");
  const button = document.getElementById("verifyAddressButtonV116");
  if (button) button.disabled = true;
  destroyLocationPickerV116();
  setLocationStatusV116("주소를 검색하고 있어요…", "searching");
  const result = await lookupAddressV116(address, placeName);
  if (button) button.disabled = false;
  if (!result) {
    verifiedLocationV116 = null;
    verifiedAddressV116 = "";
    setLocationStatusV116("주소를 찾지 못했어요. 건물명보다 국가·도시가 포함된 도로명 주소로 다시 입력해 주세요.", "error");
    return;
  }
  verifiedAddressV116 = address;
  showLocationPickerV116(Number(result.lat), Number(result.lon), result.display_name || address);
}

const coordinatesFromMapUrlBeforeV116 = coordinatesFromMapUrlV113;
coordinatesFromMapUrlV113 = function (rawUrl) {
  const value = decodedMapValueV113(rawUrl);
  if (!value) return null;
  let match = value.match(/!3d(-?\d{1,2}(?:\.\d+)?).*?!4d(-?\d{1,3}(?:\.\d+)?)/);
  if (match && validCoordinatesV113(Number(match[1]), Number(match[2]))) {
    return { lat: Number(match[1]), lng: Number(match[2]) };
  }
  try {
    const url = new URL(String(rawUrl || ""));
    for (const key of ["query", "q", "destination", "daddr", "center"]) {
      const pair = coordinatePairV113(url.searchParams.get(key));
      if (pair) return pair;
    }
  } catch (error) {
  }
  match = value.match(/@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:,|\/|$)/);
  if (match && validCoordinatesV113(Number(match[1]), Number(match[2]))) {
    return { lat: Number(match[1]), lng: Number(match[2]) };
  }
  return coordinatesFromMapUrlBeforeV116(rawUrl);
};

geocodeItem = async function (item, rerender = true) {
  const address = itemAddressV116(item);
  if (address) {
    item.geoTried = true;
    const result = await lookupAddressV116(address, item.placeName || "");
    if (result) {
      item.lat = Number(result.lat);
      item.lng = Number(result.lon);
      item.locationLabelV116 = result.display_name || address;
      save();
      if (rerender && page === "overview") renderMap();
    } else {
      save();
    }
    return;
  }
  const sourceUrl = item.resolvedMapUrl || item.mapUrl || "";
  const coordinates = coordinatesFromMapUrlV113(sourceUrl);
  if (coordinates) {
    item.lat = coordinates.lat;
    item.lng = coordinates.lng;
    item.geoTried = true;
    save();
    if (rerender && page === "overview") renderMap();
    return;
  }
  item.geoTried = true;
  save();
};

const openItemEditorBeforeV116 = openItemEditor;
openItemEditor = function (itemId, day) {
  destroyLocationPickerV116();
  verifiedLocationV116 = null;
  verifiedAddressV116 = "";
  const result = openItemEditorBeforeV116(itemId, day);
  const item = itemId ? trip.items.find((entry) => entry.id === itemId) : null;
  const placeName = item ? String(item.placeName || "") : "";
  const address = item ? itemAddressV116(item) : "";
  document.getElementById("itemPlaceName").value = placeName;
  document.getElementById("itemAddress").value = address;
  document.getElementById("itemPlace").value = item ? String(item.place || "") : "";
  document.getElementById("itemMapUrl").value = item ? String(item.mapUrl || "") : "";
  if (item && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng))) {
    verifiedAddressV116 = address;
    setTimeout(() => showLocationPickerV116(Number(item.lat), Number(item.lng), item.locationLabelV116 || address), 180);
  } else {
    setLocationStatusV116(address ? "주소 확인을 눌러 오버뷰 위치를 확인하세요." : "", "searching");
  }
  return result;
};

saveItem = function () {
  const name = value("itemName");
  if (!name) return toast("일정 이름을 입력해주세요");
  if ((attachmentBuffer || []).some((file) => !String(file.displayName || "").trim())) return toast("첨부한 서류의 이름을 입력해주세요");
  const budgets = validatedItemBudgetsV18();
  if (!budgets) return toast("각 예산의 분류, 이름, 금액을 모두 입력해주세요");
  const old = editingItemId ? trip.items.find((entry) => entry.id === editingItemId) : null;
  const itemId = old ? old.id : makeId("item-");
  const startTime = value("itemTime"), endTime = value("itemEndTime");
  if (endTime && !startTime) return toast("종료 시간을 입력하려면 시작 시간을 먼저 입력해주세요");
  const placeName = currentItemPlaceNameV116();
  const address = currentItemAddressV116();
  const item = {
    id: itemId, day: value("itemDay"), time: startTime, endTime, name,
    cat: selectedCategory, place: placeName || address, placeName, address,
    mapUrl: "", move: value("itemMove"), budgets,
    alarm: value("itemAlarm"), memo: value("itemMemo"),
    attachments: attachmentBuffer.map((attachment) => normalizeAttachmentV115({ ...attachment })),
  };
  syncLegacyBudgetV18(item);
  if (verifiedLocationV116 && verifiedAddressV116 === address) {
    item.lat = verifiedLocationV116.lat;
    item.lng = verifiedLocationV116.lng;
    item.locationLabelV116 = verifiedLocationV116.label || address;
    item.geoTried = true;
  } else {
    const oldAddress = old ? itemAddressV116(old) : "";
    if (old && oldAddress === address && old.lat != null && old.lng != null) {
      item.lat = old.lat;
      item.lng = old.lng;
      item.locationLabelV116 = old.locationLabelV116 || "";
      item.geoTried = true;
    } else item.geoTried = false;
  }
  if (old) trip.items[trip.items.findIndex((entry) => entry.id === itemId)] = item;
  else trip.items.push(item);
  save();
  activeDay = item.day;
  if (window.TripDayNative) {
    TripDayNative.cancelAlarm(itemId);
    if (item.alarm) TripDayNative.scheduleAlarm(itemId, item.name, item.day, item.alarm, item.memo || "일정 시간이 되었어요");
  }
  closeSheet();
  renderAll();
  toast(old ? "일정을 수정했어요" : "일정을 추가했어요 ✓");
  if (item.lat == null && address) geocodeItem(item);
};

openMaps = function (item) {
  const hasCoordinates = Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng));
  const destination = hasCoordinates
    ? `${Number(item.lat)},${Number(item.lng)}`
    : itemAddressV116(item) || String(item.placeName || item.place || item.name || "").trim();
  if (!destination) return toast("길찾기에 사용할 주소를 입력해주세요");
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  if (window.TripDayNative) TripDayNative.openUrl(url);
  else window.open(url, "_blank", "noopener");
};

addToCalendar = function (item) {
  const location = [item.placeName, itemAddressV116(item)].filter(Boolean).join(", ");
  if (window.TripDayNative) TripDayNative.addCalendar(item.name, item.day, item.time || item.alarm || "09:00", location, item.memo || "");
  else toast("안드로이드 앱에서 캘린더를 열 수 있어요");
};

const renderMapBeforeV116 = renderMap;
renderMap = async function renderMapV116() {
  await renderMapBeforeV116();
  const help = document.querySelector("#routeMap .map-placeholder small");
  if (help && help.textContent.includes("Google 지도 공유 링크")) {
    help.textContent = "일정 편집에서 도시·국가가 포함된 정확한 도로명 주소를 입력해 주세요";
  }
};

const closeSheetBeforeV116 = closeSheet;
closeSheet = function () {
  destroyLocationPickerV116();
  return closeSheetBeforeV116();
};

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
