"use strict";

const STORAGE_KEY = "tripday_store_v1";
const CATEGORIES = {
  sight:{emoji:"📍",label:"관광",fg:"#2c6f9f",bg:"#e9f3fa"},
  food:{emoji:"🍽️",label:"식사",fg:"#d26946",bg:"#fff0e9"},
  cafe:{emoji:"☕",label:"카페",fg:"#98663e",bg:"#f8efe6"},
  hotel:{emoji:"🏨",label:"숙소",fg:"#6658a4",bg:"#efedfa"},
  move:{emoji:"🚆",label:"이동",fg:"#2d8b72",bg:"#e7f5f0"},
  shop:{emoji:"🛍️",label:"쇼핑",fg:"#c04c78",bg:"#fbeaf1"},
  flight:{emoji:"✈️",label:"항공",fg:"#3565aa",bg:"#eaf0fa"},
  etc:{emoji:"✨",label:"기타",fg:"#a57b27",bg:"#faf3df"}
};
const MOVE_PRESETS = ["🚶 도보","🚇 지하철","🚌 버스","🚕 택시","🚆 기차","✈️ 항공"];
const DOW = ["일","월","화","수","목","금","토"];

let store;
let trip;
let days = [];
let activeDay = "";
let page = "schedule";
let editingItemId = null;
let editingFlightId = null;
let editingTripId = null;
let selectedCategory = "sight";
let attachmentBuffer = [];
let currentSheet = null;
let leafletMap = null;
let travelerMarker = null;
let travelerStops = [];
let clearArmed = false;
let toastTimer;

function dateKey(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function pad(n){return String(n).padStart(2,"0")}
function parseDate(value){const p=String(value||"").split("-").map(Number);return new Date(p[0],(p[1]||1)-1,p[2]||1)}
function addDays(date,count){return new Date(date.getFullYear(),date.getMonth(),date.getDate()+count)}
function makeId(prefix){return prefix+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function escapeHtml(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function defaultStore(){
  const start = addDays(new Date(),30), end = addDays(start,2);
  const s = dateKey(start), d2 = dateKey(addDays(start,1)), e = dateKey(end);
  const sample = {
    id:"welcome-trip", title:"후쿠오카 가을 여행", start:s, end:e, note:"3일간의 맛있는 휴식",
    cities:["후쿠오카","후쿠오카","다자이후"], headerPhoto:null,
    flights:[{id:"sample-flight",tag:"출국",number:"KE787",fromCode:"ICN",toCode:"FUK",fromCity:"인천",toCity:"후쿠오카",departure:"09:10",arrival:"10:35",memo:"출발 2시간 전 공항 도착"}],
    items:[
      {id:"sample-1",day:s,time:"12:00",cat:"food",name:"하카타 라멘으로 여행 시작",place:"Hakata Station, Fukuoka",mapUrl:"",move:"🚇 지하철",alarm:"",memo:"도착 후 가볍게 점심",lat:33.5902,lng:130.4207,attachments:[]},
      {id:"sample-2",day:s,time:"15:00",cat:"hotel",name:"호텔 체크인",place:"Tenjin, Fukuoka",mapUrl:"",move:"🚶 도보",alarm:"",memo:"짐을 맡기고 주변 산책",lat:33.5900,lng:130.3987,attachments:[]},
      {id:"sample-3",day:s,time:"18:30",cat:"sight",name:"나카스 강변 산책",place:"Nakasu, Fukuoka",mapUrl:"",move:"🚶 도보 15분",alarm:"",memo:"야타이 거리 구경",lat:33.5932,lng:130.4067,attachments:[]},
      {id:"sample-4",day:d2,time:"10:00",cat:"shop",name:"오호리 공원과 상점 구경",place:"Ohori Park, Fukuoka",mapUrl:"",move:"🚇 지하철",alarm:"",memo:"호수 한 바퀴 산책",lat:33.5860,lng:130.3764,attachments:[]},
      {id:"sample-5",day:e,time:"09:30",cat:"sight",name:"다자이후 텐만구",place:"Dazaifu Tenmangu, Fukuoka",mapUrl:"",move:"🚆 기차",alarm:"",memo:"매화떡 간식",lat:33.5214,lng:130.5348,attachments:[]}
    ]
  };
  return {version:1,activeId:sample.id,trips:[sample]};
}

function normalizeTrip(t){
  t.id=t.id||makeId("trip-"); t.title=t.title||"새 여행"; t.start=t.start||dateKey(new Date()); t.end=t.end||t.start;
  t.note=t.note||""; t.cities=Array.isArray(t.cities)?t.cities:[]; t.headerPhoto=t.headerPhoto||null;
  t.flights=Array.isArray(t.flights)?t.flights:[]; t.items=Array.isArray(t.items)?t.items:[];
  t.items.forEach(it=>{it.attachments=Array.isArray(it.attachments)?it.attachments:[];it.alarm=it.alarm||"";it.cat=it.cat||"etc"});
  return t;
}

function load(){
  try{store=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null")}catch(e){store=null}
  if(!store||!Array.isArray(store.trips)||!store.trips.length) store=defaultStore();
  store.trips.forEach(normalizeTrip);
  selectTrip(store.activeId,true);
  save();
}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(store))}
function selectTrip(id,silent){
  trip=store.trips.find(t=>t.id===id)||store.trips[0];store.activeId=trip.id;days=buildDays(trip);
  if(!days.some(d=>d.key===activeDay))activeDay=days[0].key;
  if(!silent)save();
}
function buildDays(t){
  const result=[];const start=parseDate(t.start),end=parseDate(t.end);let count=Math.round((end-start)/86400000)+1;
  if(!Number.isFinite(count)||count<1)count=1;if(count>60)count=60;
  for(let i=0;i<count;i++){
    const d=addDays(start,i);let city="";
    if(t.cities.length===1)city=t.cities[0];else if(t.cities.length)city=t.cities[Math.min(i,t.cities.length-1)]||"";
    result.push({key:dateKey(d),month:d.getMonth()+1,date:d.getDate(),dow:DOW[d.getDay()],city});
  }
  return result;
}

function renderAll(){renderHeader();renderFlights();renderDocuments();renderDayStrips();renderDay();if(page==="overview")renderMap()}
function renderHeader(){
  document.getElementById("tripSwitchName").textContent=trip.title;document.getElementById("heroTitle").textContent=trip.title;
  const first=days[0],last=days[days.length-1];
  document.getElementById("heroEyebrow").textContent=(first.city||"MY NEXT JOURNEY").toUpperCase();
  document.getElementById("heroSub").textContent=`${first.month}.${pad(first.date)} – ${last.month}.${pad(last.date)}${trip.note?" · "+trip.note:""}`;
  const today=new Date();today.setHours(0,0,0,0);const start=parseDate(trip.start),end=parseDate(trip.end);const diff=Math.round((start-today)/86400000);
  let text;if(diff>0)text=`여행까지 D-${diff} · ${days.length-1}박 ${days.length}일`;else if(end<today)text=`다녀온 여행 · ${days.length-1}박 ${days.length}일`;else text=`여행 중 · DAY ${Math.min(days.length,Math.max(1,Math.round((today-start)/86400000)+1))}`;
  document.getElementById("countdownText").textContent=text;
  const art=document.getElementById("heroArt");
  if(trip.headerPhoto){art.style.backgroundImage=`url(${trip.headerPhoto})`;art.classList.add("custom")}else{art.style.backgroundImage="";art.classList.remove("custom")}
}

function renderFlights(){
  const box=document.getElementById("flightList");
  if(!trip.flights.length){box.innerHTML='<div class="empty-card"><span>✈️</span>등록한 항공편이 없어요<button type="button" onclick="newFlight()">항공편 추가</button></div>';return}
  box.innerHTML=trip.flights.map(f=>`<article class="flight-card" data-flight="${escapeHtml(f.id)}">
    <div class="flight-top"><span class="flight-number">${escapeHtml(f.number||"편명 미정")}</span><span class="flight-tag">${escapeHtml(f.tag||"항공편")}</span></div>
    <div class="flight-route"><div><div class="airport-code">${escapeHtml(f.fromCode||"—")}</div><div class="airport-city">${escapeHtml(f.fromCity||"출발")}</div><div class="airport-time">${escapeHtml(f.departure||"—")}</div></div><div class="flight-path">✈</div><div><div class="airport-code">${escapeHtml(f.toCode||"—")}</div><div class="airport-city">${escapeHtml(f.toCity||"도착")}</div><div class="airport-time">${escapeHtml(f.arrival||"—")}</div></div></div>
    ${f.memo?`<div class="flight-memo">${escapeHtml(f.memo)}</div>`:""}<button class="card-edit" type="button" aria-label="항공편 편집"></button></article>`).join("");
  box.querySelectorAll(".flight-card").forEach(el=>el.querySelector("button").onclick=()=>openFlightEditor(el.dataset.flight));
}

function allAttachments(){
  const result=[];trip.items.forEach(it=>(it.attachments||[]).forEach(a=>result.push({item:it,file:a})));return result;
}
function renderDocuments(){
  const list=allAttachments(),box=document.getElementById("documentList");document.getElementById("documentCount").textContent=list.length?`${list.length}개`:"";
  document.getElementById("documentSection").style.display=list.length?"block":"none";
  box.innerHTML=list.map((x,i)=>`<div class="document-card" data-doc="${i}"><span class="document-icon">${x.file.type&&x.file.type.includes("pdf")?"📄":"🖼️"}</span><div class="document-info"><b>${escapeHtml(x.file.name)}</b><small>${escapeHtml(x.item.name)} · ${escapeHtml(x.item.day)}</small></div><button class="document-open" type="button">열기</button></div>`).join("");
  box.querySelectorAll(".document-card").forEach(el=>el.querySelector("button").onclick=()=>openAttachment(list[+el.dataset.doc].file));
}

function dayChipHtml(d){return `<button type="button" class="day-chip${d.key===activeDay?" active":""}" data-day="${d.key}"><span>${d.month}월 · ${d.dow}</span><b>${d.date}</b><small>${escapeHtml(d.city||"여행")}</small></button>`}
function renderDayStrips(){
  ["dayStrip","mapDayStrip"].forEach(id=>{const box=document.getElementById(id);box.innerHTML=days.map(dayChipHtml).join("");box.querySelectorAll(".day-chip").forEach(btn=>btn.onclick=()=>chooseDay(btn.dataset.day));requestAnimationFrame(()=>{const a=box.querySelector(".active");if(a)a.scrollIntoView({inline:"center",block:"nearest"})})});
}
function chooseDay(key){activeDay=key;renderDayStrips();if(page==="overview")renderMap();else renderDay()}
function dayItems(){return trip.items.filter(it=>it.day===activeDay).sort((a,b)=>(a.time||"99:99").localeCompare(b.time||"99:99"))}

function renderDay(){
  const day=days.find(d=>d.key===activeDay)||days[0],items=dayItems(),box=document.getElementById("dayContent");
  let html=`<div class="day-title">📍 ${day.month}월 ${day.date}일 (${day.dow})${day.city?" · "+escapeHtml(day.city):""}</div>`;
  if(!items.length)html+='<div class="empty-card" style="margin:6px 15px 10px"><span>🧳</span>이 날은 아직 비어 있어요</div>';
  else html+=`<div class="timeline">${items.map(itemCardHtml).join("")}</div>`;
  html+='<button class="add-day-button" type="button">＋ 이 날짜에 일정 추가</button>';box.innerHTML=html;
  box.querySelector(".add-day-button").onclick=()=>openItemEditor(null,activeDay);
  box.querySelectorAll(".schedule-card").forEach(el=>{
    const id=el.dataset.item, it=trip.items.find(x=>x.id===id);
    const edit=el.querySelector(".edit-action");if(edit)edit.onclick=()=>openItemEditor(id);
    const maps=el.querySelector(".maps-action");if(maps)maps.onclick=()=>openMaps(it);
    const cal=el.querySelector(".calendar-action");if(cal)cal.onclick=()=>addToCalendar(it);
    const files=el.querySelector(".file-action");if(files)files.onclick=()=>openAttachment(it.attachments[0]);
  });
}
function itemCardHtml(it){
  const c=CATEGORIES[it.cat]||CATEGORIES.etc,attachments=it.attachments||[];
  return `<article class="schedule-card" data-item="${escapeHtml(it.id)}"><div class="category-icon" style="background:${c.bg};color:${c.fg}">${c.emoji}</div><div class="schedule-body"><div class="schedule-top"><span class="schedule-time">${escapeHtml(it.time||"시간 미정")}</span><span class="schedule-name">${escapeHtml(it.name)}</span></div><div class="schedule-meta">${it.move?`<span class="badge">${escapeHtml(it.move)}</span>`:""}${it.alarm?`<span class="badge alarm">🔔 ${escapeHtml(it.alarm)}</span>`:""}</div>${it.memo?`<div class="schedule-memo">${escapeHtml(it.memo)}</div>`:""}<div class="card-actions">${it.place||it.mapUrl?'<button class="maps-action" type="button">🧭 길찾기</button>':""}<button class="calendar-action" type="button">📅 캘린더</button>${attachments.length?`<button class="file-action" type="button">📎 ${attachments.length}</button>`:""}<button class="edit-action" type="button">편집</button></div></div></article>`;
}

function setPage(next){
  page=next;document.querySelectorAll(".page-tabs button").forEach(b=>b.classList.toggle("active",b.dataset.page===next));
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));document.getElementById(next+"Page").classList.add("active");
  if(next==="overview")setTimeout(renderMap,50);else renderDay();
}

async function renderMap(){
  const day=days.find(d=>d.key===activeDay)||days[0],items=dayItems();
  document.getElementById("mapDayTitle").textContent=`${day.month}월 ${day.date}일${day.city?" · "+day.city:""}`;
  const mount=document.getElementById("routeMap"),status=document.getElementById("mapStatus"),summary=document.getElementById("routeSummary");
  if(leafletMap){leafletMap.remove();leafletMap=null;travelerMarker=null}
  if(!items.length){mount.innerHTML='<div class="map-placeholder"><span>🧳</span><b>표시할 일정이 없어요</b><small>일정을 추가하면 동선이 나타나요</small></div>';status.textContent="일정 없음";summary.innerHTML="";return}
  const missing=items.filter(it=>it.lat==null&&it.place&&!it.geoTried);
  if(missing.length){status.textContent="장소 검색 중";await Promise.all(missing.map(it=>geocodeItem(it,false)))}
  travelerStops=items.filter(it=>Number.isFinite(+it.lat)&&Number.isFinite(+it.lng));
  if(typeof L==="undefined"){mount.innerHTML='<div class="map-placeholder"><span>📡</span><b>지도를 불러오지 못했어요</b><small>인터넷 연결 후 다시 열어 주세요</small></div>';status.textContent="오프라인";summary.innerHTML=routeSummaryHtml(items);wireRouteSummary(summary);return}
  if(!travelerStops.length){mount.innerHTML='<div class="map-placeholder"><span>📍</span><b>검색된 장소가 없어요</b><small>일정 편집에서 정확한 장소나 주소를 입력하세요</small></div>';status.textContent="장소 없음";summary.innerHTML=routeSummaryHtml(items);wireRouteSummary(summary);return}
  mount.innerHTML="";leafletMap=L.map(mount,{zoomControl:true,scrollWheelZoom:false,attributionControl:true});
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(leafletMap);
  const points=travelerStops.map(it=>[+it.lat,+it.lng]);
  travelerStops.forEach((it,index)=>{const c=CATEGORIES[it.cat]||CATEGORIES.etc;const icon=L.divIcon({className:"",iconSize:[34,42],iconAnchor:[17,39],html:`<div class="map-pin" style="--pin:${c.fg}"><span>${c.emoji}</span></div>`});L.marker(points[index],{icon}).addTo(leafletMap).bindPopup(`<b>${escapeHtml(it.time||"")} ${escapeHtml(it.name)}</b><small>${escapeHtml(it.place||"")}</small>`)});
  const line=L.polyline(points,{color:"#28689a",weight:5,opacity:.82,dashArray:"3 8",lineCap:"round"}).addTo(leafletMap);
  const travelerIcon=L.divIcon({className:"",iconSize:[36,36],iconAnchor:[18,28],html:'<div class="traveler-marker">🚶</div>'});travelerMarker=L.marker(points[0],{icon:travelerIcon,zIndexOffset:900}).addTo(leafletMap);
  if(points.length===1)leafletMap.setView(points[0],15);else leafletMap.fitBounds(line.getBounds(),{padding:[35,35]});
  setTimeout(()=>leafletMap&&leafletMap.invalidateSize(),150);status.textContent=`${travelerStops.length}개 장소`;summary.innerHTML=routeSummaryHtml(travelerStops);wireRouteSummary(summary);
  fetchRoadRoute(points,line);
}
function routeSummaryHtml(items){return items.map((it,i)=>`<button type="button" class="route-stop" data-route="${i}"><i>${i+1}</i>${escapeHtml(it.time?it.time+" ":"")}${escapeHtml(it.name)}</button>`).join("")}
function wireRouteSummary(box){box.querySelectorAll(".route-stop").forEach(btn=>btn.onclick=()=>moveTraveler(+btn.dataset.route))}
function moveTraveler(index){
  const it=travelerStops[index];if(!it||!travelerMarker||!leafletMap)return;travelerMarker.setLatLng([+it.lat,+it.lng]);leafletMap.panTo([+it.lat,+it.lng],{animate:true,duration:.7});
}
function fetchRoadRoute(points,line){
  if(points.length<2||points.length>20)return;const coords=points.map(p=>p[1]+","+p[0]).join(";");
  fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`).then(r=>r.json()).then(json=>{if(!leafletMap||!json.routes||!json.routes[0])return;const road=json.routes[0].geometry.coordinates.map(p=>[p[1],p[0]]);line.setLatLngs(road)}).catch(()=>{});
}
async function geocodeItem(it,rerender=true){
  const query=(it.place||it.name||"").trim();if(!query)return;it.geoTried=true;
  try{const response=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ko&q="+encodeURIComponent(query),{headers:{"Accept":"application/json"}});const result=await response.json();if(result&&result[0]){it.lat=+result[0].lat;it.lng=+result[0].lon;save();if(rerender&&page==="overview")renderMap()}}catch(e){}
}

function openMaps(it){
  const query=encodeURIComponent((it.place||it.name||"").trim());const url=it.mapUrl&&/^https?:\/\//i.test(it.mapUrl)?it.mapUrl:`https://www.google.com/maps/dir/?api=1&destination=${query}`;
  if(window.TripDayNative)TripDayNative.openUrl(url);else window.open(url,"_blank");
}
function addToCalendar(it){
  if(window.TripDayNative)TripDayNative.addCalendar(it.name,it.day,it.time||it.alarm||"09:00",it.place||"",it.memo||"");else toast("안드로이드 앱에서 캘린더를 열 수 있어요");
}

function renderCategoryPicker(){
  const box=document.getElementById("categoryPicker");box.innerHTML=Object.entries(CATEGORIES).map(([k,c])=>`<button type="button" class="category-option${k===selectedCategory?" selected":""}" data-cat="${k}">${c.emoji} ${c.label}</button>`).join("");
  box.querySelectorAll("button").forEach(b=>b.onclick=()=>{selectedCategory=b.dataset.cat;renderCategoryPicker()});
}
function renderMovePicker(){const box=document.getElementById("movePicker");box.innerHTML=MOVE_PRESETS.map(x=>`<button type="button" class="quick-option">${x}</button>`).join("");box.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>document.getElementById("itemMove").value=MOVE_PRESETS[i])}
function fillDaySelect(selected){const select=document.getElementById("itemDay");select.innerHTML=days.map(d=>`<option value="${d.key}">${d.month}/${d.date} (${d.dow})${d.city?" · "+escapeHtml(d.city):""}</option>`).join("");select.value=selected||activeDay}
function openItemEditor(id,day){
  editingItemId=id||null;const it=id?trip.items.find(x=>x.id===id):null;selectedCategory=it?it.cat:"sight";attachmentBuffer=it?(it.attachments||[]).map(a=>({...a})):[];
  document.getElementById("itemSheetTitle").textContent=it?"일정 편집":"일정 추가";fillDaySelect(it?it.day:(day||activeDay));
  document.getElementById("itemTime").value=it?it.time||"":"";document.getElementById("itemName").value=it?it.name||"":"";document.getElementById("itemPlace").value=it?it.place||"":"";document.getElementById("itemMapUrl").value=it?it.mapUrl||"":"";document.getElementById("itemMove").value=it?it.move||"":"";document.getElementById("itemAlarm").value=it?it.alarm||"":"";document.getElementById("itemMemo").value=it?it.memo||"":"";
  document.getElementById("deleteItemButton").style.display=it?"block":"none";renderCategoryPicker();renderMovePicker();renderAttachmentEditor();showSheet("itemSheet");
}
function copyScheduleTime(){document.getElementById("itemAlarm").value=document.getElementById("itemTime").value}
function attachFile(event){
  const file=event.target.files&&event.target.files[0];if(!file)return;if(file.size>7*1024*1024){toast("파일은 7MB 이하로 첨부해주세요");event.target.value="";return}
  const reader=new FileReader();reader.onload=()=>{attachmentBuffer.push({id:makeId("file-"),name:file.name,type:file.type||"application/octet-stream",data:reader.result});renderAttachmentEditor()};reader.readAsDataURL(file);event.target.value="";
}
function renderAttachmentEditor(){const box=document.getElementById("attachmentList");box.innerHTML=attachmentBuffer.map((a,i)=>`<div class="attachment-edit"><span>📎 ${escapeHtml(a.name)}</span><button type="button" data-remove="${i}">×</button></div>`).join("");box.querySelectorAll("button").forEach(b=>b.onclick=()=>{attachmentBuffer.splice(+b.dataset.remove,1);renderAttachmentEditor()})}
function saveItem(){
  const name=document.getElementById("itemName").value.trim();if(!name){toast("일정 이름을 입력해주세요");return}
  const old=editingItemId?trip.items.find(x=>x.id===editingItemId):null;const id=old?old.id:makeId("item-");
  const item={id,day:value("itemDay"),time:value("itemTime"),name,cat:selectedCategory,place:value("itemPlace"),mapUrl:value("itemMapUrl"),move:value("itemMove"),alarm:value("itemAlarm"),memo:value("itemMemo"),attachments:attachmentBuffer.map(a=>({...a}))};
  const oldPlace=old?(old.place||old.name):"";if(old&&oldPlace===(item.place||item.name)&&old.lat!=null){item.lat=old.lat;item.lng=old.lng;item.geoTried=old.geoTried}
  if(old)trip.items[trip.items.findIndex(x=>x.id===id)]=item;else trip.items.push(item);save();activeDay=item.day;
  if(window.TripDayNative){TripDayNative.cancelAlarm(id);if(item.alarm)TripDayNative.scheduleAlarm(id,item.name,item.day,item.alarm,item.memo||"일정 시간이 되었어요")}
  closeSheet();renderAll();toast(old?"일정을 수정했어요":"일정을 추가했어요 ✓");if(item.lat==null&&(item.place||item.name))geocodeItem(item);
}
function deleteItem(){
  if(!editingItemId)return;trip.items=trip.items.filter(x=>x.id!==editingItemId);if(window.TripDayNative)TripDayNative.cancelAlarm(editingItemId);save();closeSheet();renderAll();toast("일정을 삭제했어요")
}

function newFlight(){editingFlightId=null;openFlightEditor(null)}
function openFlightEditor(id){
  editingFlightId=id;const f=id?trip.flights.find(x=>x.id===id):null;document.getElementById("flightSheetTitle").textContent=f?"항공편 편집":"항공편 추가";
  [["flightTag","tag"],["flightNumber","number"],["flightFromCode","fromCode"],["flightToCode","toCode"],["flightFromCity","fromCity"],["flightToCity","toCity"],["flightDeparture","departure"],["flightArrival","arrival"],["flightMemo","memo"]].forEach(([el,key])=>document.getElementById(el).value=f?f[key]||"":"");
  document.getElementById("deleteFlightButton").style.display=f?"block":"none";showSheet("flightSheet");
}
function saveFlight(){
  const old=editingFlightId?trip.flights.find(x=>x.id===editingFlightId):null;const f={id:old?old.id:makeId("flight-"),tag:value("flightTag"),number:value("flightNumber").toUpperCase(),fromCode:value("flightFromCode").toUpperCase(),toCode:value("flightToCode").toUpperCase(),fromCity:value("flightFromCity"),toCity:value("flightToCity"),departure:value("flightDeparture"),arrival:value("flightArrival"),memo:value("flightMemo")};
  if(old)trip.flights[trip.flights.findIndex(x=>x.id===old.id)]=f;else trip.flights.push(f);save();closeSheet();renderFlights();toast("항공편을 저장했어요")
}
function deleteFlight(){if(!editingFlightId)return;trip.flights=trip.flights.filter(x=>x.id!==editingFlightId);save();closeSheet();renderFlights();toast("항공편을 삭제했어요")}

function openTripList(){
  const box=document.getElementById("tripList");box.innerHTML=store.trips.map(t=>{const ds=buildDays(t);return `<div class="trip-row${t.id===trip.id?" active":""}" data-trip="${escapeHtml(t.id)}"><button type="button" class="trip-row-main"><b>${escapeHtml(t.title)}</b><small>${ds[0].month}/${ds[0].date} – ${ds[ds.length-1].month}/${ds[ds.length-1].date} · ${t.items.length}개 일정</small></button><button type="button" class="trip-edit">✏️</button></div>`}).join("");
  box.querySelectorAll(".trip-row").forEach(row=>{row.querySelector(".trip-row-main").onclick=()=>switchTrip(row.dataset.trip);row.querySelector(".trip-edit").onclick=()=>openTripEditorFromList(row.dataset.trip)});showSheet("tripListSheet");
}
function switchTrip(id){selectTrip(id);activeDay=days[0].key;closeSheet();renderAll();toast("여행을 전환했어요")}
function openTripEditor(id){
  editingTripId=id||null;const t=id?store.trips.find(x=>x.id===id):null;const start=new Date(),end=addDays(start,3);
  document.getElementById("tripSheetTitle").textContent=t?"여행 편집":"새 여행 만들기";document.getElementById("tripTitle").value=t?t.title:"";document.getElementById("tripStart").value=t?t.start:dateKey(start);document.getElementById("tripEnd").value=t?t.end:dateKey(end);document.getElementById("tripNote").value=t?t.note:"";document.getElementById("tripCities").value=t?(t.cities||[]).join(", "):"";document.getElementById("deleteTripButton").style.display=t&&store.trips.length>1?"block":"none";showSheet("tripSheet");
}
function openTripEditorFromList(id){closeSheet();setTimeout(()=>openTripEditor(id),220)}
function saveTrip(){
  const title=value("tripTitle"),start=value("tripStart"),end=value("tripEnd");if(!title){toast("여행 제목을 입력해주세요");return}if(!start||!end){toast("여행 날짜를 선택해주세요");return}if(parseDate(end)<parseDate(start)){toast("종료일을 다시 확인해주세요");return}
  const cities=value("tripCities").split(",").map(x=>x.trim()).filter(Boolean),note=value("tripNote");
  if(editingTripId){const t=store.trips.find(x=>x.id===editingTripId);t.title=title;t.start=start;t.end=end;t.note=note;t.cities=cities;if(t.id===trip.id)selectTrip(t.id,true)}
  else{const t=normalizeTrip({id:makeId("trip-"),title,start,end,note,cities,headerPhoto:null,flights:[],items:[]});store.trips.push(t);selectTrip(t.id,true);activeDay=days[0].key}
  save();closeSheet();renderAll();toast(editingTripId?"여행 정보를 수정했어요":"새 여행을 만들었어요 ✈️")
}
function deleteTrip(){
  if(!editingTripId||store.trips.length<2)return;const removed=store.trips.find(x=>x.id===editingTripId);(removed.items||[]).forEach(it=>{if(window.TripDayNative)TripDayNative.cancelAlarm(it.id)});store.trips=store.trips.filter(x=>x.id!==editingTripId);if(store.activeId===editingTripId)selectTrip(store.trips[0].id,true);save();closeSheet();renderAll();toast("여행을 삭제했어요")
}

function changeHeaderPhoto(event){
  const file=event.target.files&&event.target.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const max=1280,scale=Math.min(1,max/img.width),canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);trip.headerPhoto=canvas.toDataURL("image/jpeg",.82);save();renderHeader();toast("헤더 사진을 바꿨어요")};img.src=reader.result};reader.readAsDataURL(file);event.target.value="";
}
function resetHeaderPhoto(){trip.headerPhoto=null;save();closeSheet();renderHeader();toast("기본 그림으로 바꿨어요")}

function openSettings(){showSheet("settingsSheet")}
function openGuide(){showSheet("guideSheet")}
function openNotificationSettings(){if(window.TripDayNative)TripDayNative.openNotificationSettings();else toast("안드로이드 앱 설정에서 확인해주세요")}
function exportBackup(){const filename="tripday-backup-"+dateKey(new Date())+".json";if(window.TripDayNative)TripDayNative.exportJson(JSON.stringify(store,null,2),filename);else{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(store,null,2)],{type:"application/json"}));a.download=filename;a.click()}}
function importBackup(){if(window.TripDayNative)TripDayNative.importJson();else{const input=document.createElement("input");input.type="file";input.accept="application/json";input.onchange=e=>{const r=new FileReader();r.onload=()=>applyImportedText(r.result);r.readAsText(e.target.files[0])};input.click()}}
window.importFromNative=function(encoded){try{const binary=atob(encoded),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));applyImportedText(new TextDecoder().decode(bytes))}catch(e){toast("백업 파일을 읽지 못했어요")}};
function applyImportedText(text){
  try{const incoming=JSON.parse(text);if(!incoming||!Array.isArray(incoming.trips)||!incoming.trips.length)throw new Error("format");incoming.trips.forEach(normalizeTrip);store=incoming;selectTrip(store.activeId,true);activeDay=days[0].key;save();closeSheet();renderAll();rescheduleAlarms();toast("백업을 복원했어요 ✓")}catch(e){toast("올바른 여정표 백업 파일이 아니에요")}
}
function clearCurrentTrip(){
  if(!clearArmed){clearArmed=true;toast("한 번 더 누르면 현재 여행을 비워요");setTimeout(()=>clearArmed=false,3000);return}clearArmed=false;trip.items.forEach(it=>{if(window.TripDayNative)TripDayNative.cancelAlarm(it.id)});trip.items=[];trip.flights=[];save();closeSheet();renderAll();toast("현재 여행을 비웠어요")
}
function rescheduleAlarms(){if(!window.TripDayNative)return;store.trips.forEach(t=>t.items.forEach(it=>{if(it.alarm)TripDayNative.scheduleAlarm(it.id,it.name,it.day,it.alarm,it.memo||"일정 시간이 되었어요")}))}

function openAttachment(file){
  if(!file)return;document.getElementById("attachmentTitle").textContent=file.name||"첨부 파일";const preview=document.getElementById("attachmentPreview");
  if((file.type||"").startsWith("image/"))preview.innerHTML=`<img src="${file.data}" alt="첨부 이미지">`;else preview.innerHTML=`<div class="pdf-preview"><span>📄</span><b>${escapeHtml(file.name)}</b><small>아래 버튼을 눌러 PDF 앱으로 여세요.</small></div>`;
  document.getElementById("attachmentOpenButton").onclick=()=>{if(window.TripDayNative)TripDayNative.openAttachment(file.data,file.name,file.type||"application/octet-stream");else toast("안드로이드 앱에서 열 수 있어요")};showSheet("attachmentSheet");
}

function value(id){return document.getElementById(id).value.trim()}
function showSheet(id){
  document.querySelectorAll(".sheet").forEach(s=>s.classList.remove("show"));currentSheet=id;document.getElementById("backdrop").classList.add("show");document.getElementById(id).classList.add("show");document.body.style.overflow="hidden";
}
function closeSheet(){document.querySelectorAll(".sheet").forEach(s=>s.classList.remove("show"));document.getElementById("backdrop").classList.remove("show");document.body.style.overflow="";currentSheet=null}
window.handleAndroidBack=function(){if(currentSheet){closeSheet();return true}if(page!=="schedule"){setPage("schedule");return true}return false};
function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2000)}

load();activeDay=days[0].key;renderAll();
