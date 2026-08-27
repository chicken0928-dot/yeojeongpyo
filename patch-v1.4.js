"use strict";

/* TripDay v1.4 — render every visit as a centered, circular order marker. */
renderMap = async function renderMapV14(){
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
  travelerStops.forEach((it,index)=>{
    const c=CATEGORIES[it.cat]||CATEGORIES.etc;
    const icon=L.divIcon({className:"",iconSize:[38,38],iconAnchor:[19,38],html:`<div class="map-pin map-pin-numbered" style="--pin:${c.fg}"><span>${index+1}</span></div>`});
    L.marker(points[index],{icon,title:`${index+1}. ${it.name}`}).addTo(leafletMap).bindPopup(`<b>${escapeHtml(it.time||"")} ${escapeHtml(it.name)}</b><small>${escapeHtml(it.place||"")}</small>`);
  });
  const line=L.polyline(points,{color:"#28689a",weight:5,opacity:.82,dashArray:"3 8",lineCap:"round"}).addTo(leafletMap);
  const travelerIcon=L.divIcon({className:"",iconSize:[36,36],iconAnchor:[18,28],html:'<div class="traveler-marker">🚶</div>'});travelerMarker=L.marker(points[0],{icon:travelerIcon,zIndexOffset:900}).addTo(leafletMap);
  if(points.length===1)leafletMap.setView(points[0],15);else leafletMap.fitBounds(line.getBounds(),{padding:[35,35]});
  setTimeout(()=>leafletMap&&leafletMap.invalidateSize(),150);status.textContent=`${travelerStops.length}개 장소`;summary.innerHTML=routeSummaryHtml(travelerStops);wireRouteSummary(summary);
  fetchRoadRoute(points,line);
};
