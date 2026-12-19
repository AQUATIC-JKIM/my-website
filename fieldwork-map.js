// 공개 관찰 좌표만 사용합니다. 배경 지도와 별개로 핀을 그려 확대해도 선명하게 유지합니다.
(() => {
  const observer = 'jimenn_kim';
  const api = 'https://api.inaturalist.org';
  const markerIcon = L.divIcon({
    className: 'observation-pin',
    iconSize: [24, 30],
    iconAnchor: [12, 29],
    html: `<svg viewBox="0 0 24 30" aria-hidden="true">
      <path d="M12 28C10 26 1.5 18 1.5 12a10.5 10.5 0 0 1 21 0C22.5 18 14 26 12 28Z"
        fill="currentColor" stroke="white" stroke-width="2"/>
      <circle cx="12" cy="12" r="4" fill="white"/>
    </svg>`
  });

  function clusterIcon(group) {
    const count = group.getChildCount();
    const size = count < 10 ? 28 : count < 100 ? 32 : 36;
    return L.divIcon({
      className: 'observation-cluster',
      iconSize: [size, size],
      html: `<span aria-label="${count} observations">${count}</span>`
    });
  }

  async function loadMarkers(signal) {
    const markers = new Map();
    const url = new URL('/v2/observations', api);
    url.search = new URLSearchParams({user_id: observer, geo: true, fields: 'id,geojson', per_page: 200});
    for (let page = 1; ; page++) {
      url.searchParams.set('page', page);
      const response = await fetch(url, {signal});
      if (!response.ok) throw new Error('iNaturalist: ' + response.status);
      const {results, total_results, per_page} = await response.json();
      for (const observation of results) {
        const {id, geojson} = observation;
        if (!Number.isInteger(id) || geojson?.type !== 'Point') continue;
        const [lng, lat] = geojson.coordinates;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const marker = L.marker([lat, lng], {
          icon: markerIcon, riseOnHover: true, title: 'iNaturalist #' + id
        });
        marker.on('click', () => window.open('https://www.inaturalist.org/observations/' + id, '_blank', 'noopener'));
        markers.set(id, marker);
      }
      if (page * per_page >= total_results || !results.length) break;
    }
    return [...markers.values()];
  }

  async function showObservations() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const group = L.markerClusterGroup({
        maxClusterRadius: zoom => zoom <= 4 ? 55 : 38,
        showCoverageOnHover: false,
        iconCreateFunction: clusterIcon,
        animate: !matchMedia('(prefers-reduced-motion: reduce)').matches
      });
      group.addLayers(await loadMarkers(controller.signal));
      group.addTo(map);
    } catch (error) {
      // 좌표 또는 클러스터 모듈을 불러오지 못하면 기존 iNaturalist 타일로 대체합니다.
      console.warn('Using iNaturalist map tiles', error);
      L.tileLayer(api + '/v1/points/{z}/{x}/{y}.png?user_id=' + observer, {
        className: 'map-observations', maxZoom: map.getMaxZoom()
      }).addTo(map);
    } finally {
      clearTimeout(timeout);
    }
  }

  showObservations();
})();
