import {
  apiRequest,
  clearSession,
  getLoggedInUser,
  getUnreadConversationCount,
  getUnreadNotificationCount
} from "./store.js";

function applyRequesterAvatar(element, photo, name) {
  if (!element) return;
  const initials = String(name || "Requester").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  element.textContent = initials;
  element.style.backgroundImage = "";
  if (!photo) return;
  const image = new Image();
  image.onload = () => { element.textContent = ""; element.style.backgroundImage = `url("${photo}")`; element.style.backgroundSize = "cover"; element.style.backgroundPosition = "center"; };
  image.onerror = () => { element.textContent = initials; element.style.backgroundImage = ""; };
  image.src = photo;
}

async function loadNotificationBadge() {
  try {
    const result = await apiRequest("/api/notifications/unread-count");
    const count = Math.max(0, Number(result.unread_count) || 0);
    document.querySelectorAll("[data-notification-nav] .nav-badge, .bell-button b").forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  } catch {
    document.querySelectorAll("[data-notification-nav] .nav-badge, .bell-button b").forEach((badge) => {
      badge.hidden = true;
    });
  }
}

loadNotificationBadge();

const Leaflet = window.L;

const escapeHtml = (value) => {
  const span = document.createElement("span");
  span.textContent = value == null ? "" : String(value);
  return span.innerHTML;
};

const haversine = (lat1, lng1, lat2, lng2) => {
  const toRad = (value) => value * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const cacheKey = (place, radius) => `bloodlink_hospitals_${place}_${radius}`;

const readCache = (key) => {
  try {
    const saved = sessionStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error("Could not read the hospital cache.", error);
    return null;
  }
};

const writeCache = (key, value) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error("Could not cache hospital results.", error);
  }
};

// Sample data is included so the page remains useful and verifiable if live services fail.
const sampleHospitals = [
  {
    id: "sample-calmette",
    name: "Calmette Hospital",
    lat: 11.5764,
    lng: 104.9196,
    address: "Monivong Boulevard, Phnom Penh",
    phone: "",
    type: "hospital"
  },
  {
    id: "sample-kossamak",
    name: "Preah Kossamak Hospital",
    lat: 11.5770,
    lng: 104.9219,
    address: "Toul Kork, Phnom Penh",
    phone: "",
    type: "hospital"
  },
  {
    id: "sample-blood",
    name: "National Blood Transfusion Center",
    lat: 11.5567,
    lng: 104.9262,
    address: "Phnom Penh",
    phone: "",
    type: "clinic"
  },
  {
    id: "sample-royal",
    name: "Royal Phnom Penh Hospital",
    lat: 11.5627,
    lng: 104.9133,
    address: "Norodom Boulevard, Phnom Penh",
    phone: "",
    type: "hospital"
  },
  {
    id: "sample-sensok",
    name: "Sen Sok International University Hospital",
    lat: 11.6090,
    lng: 104.8890,
    address: "Sen Sok, Phnom Penh",
    phone: "",
    type: "hospital"
  }
];

let center = { lat: 11.5564, lng: 104.9282 };
let radiusKm = 5;
let hospitals = [];
let markers = [];
let userMarker = null;
let radiusCircle = null;
let searchTimer = null;
let map = null;
let statusLine = null;
let list = null;

function formatAddress(tags) {
  return [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:subdistrict"],
    tags["addr:city"],
    tags["addr:province"]
  ].filter(Boolean).join(", ");
}

function setStatus(message) {
  if (statusLine) statusLine.textContent = message;
}

function renderLoading() {
  if (!list) return;
  list.innerHTML = Array.from({ length: 5 }, () =>
    '<article class="hospital-skeleton" aria-hidden="true"><div></div><div></div><div></div></article>'
  ).join("");
  setStatus("Loading nearby hospitals...");
}

function clearMarkers() {
  markers.forEach((entry) => map?.removeLayer(entry.marker));
  markers = [];
}

function directionsUrl(place) {
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=;${encodeURIComponent(place.lat)},${encodeURIComponent(place.lng)}#map=14/${encodeURIComponent(place.lat)}/${encodeURIComponent(place.lng)}`;
}

function requestUrl(place) {
  return `create-request.html?hospital=${encodeURIComponent(place.name)}`;
}

function popupHtml(place) {
  return `<div class="hospital-popup"><strong>${escapeHtml(place.name)}</strong><span>${place.distance.toFixed(1)} km away</span><a href="${requestUrl(place)}" class="popup-request">Request here</a></div>`;
}

function selectHospital(id, fly = true) {
  document.querySelectorAll(".hospital-card").forEach((card) =>
    card.classList.toggle("selected", card.dataset.id === id)
  );
  const place = hospitals.find((item) => item.id === id);
  const entry = markers.find((item) => item.id === id);
  if (!place || !entry) return;
  if (fly) map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  entry.marker.openPopup();
  const card = document.querySelector(`.hospital-card[data-id="${CSS.escape(id)}"]`);
  card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderError() {
  clearMarkers();
  if (list) {
    list.innerHTML = '<div class="hospital-state error-state"><strong>Hospitals could not be loaded. Check your internet connection and try again.</strong><button id="retry-hospitals" type="button">Retry</button></div>';
    document.querySelector("#retry-hospitals")?.addEventListener("click", () => loadHospitals());
  }
  setStatus("Hospitals could not be loaded. Check your internet connection and try again.");
}

function renderEmpty() {
  clearMarkers();
  if (list) {
    list.innerHTML = '<div class="hospital-state"><strong>No hospitals found nearby. Try a bigger radius.</strong></div>';
  }
  setStatus("No hospitals found nearby. Try a bigger radius.");
}

function renderHospitals(fallbackNote = "") {
  clearMarkers();
  if (!hospitals.length) {
    renderEmpty();
    return;
  }

  if (fallbackNote) {
    setStatus(fallbackNote);
  } else {
    setStatus(`${hospitals.length} hospitals and clinics within ${radiusKm} km`);
  }

  list.innerHTML = '<div class="hospital-list-header"><strong>Hospitals near you</strong><span>' + hospitals.length + ' found</span></div>'
    + hospitals.map((place) => {
      const phone = place.phone
        ? `<a class="hospital-action call-action" href="tel:${escapeHtml(place.phone)}" aria-label="Call ${escapeHtml(place.name)}">Call</a>`
        : "";
      return `<article class="hospital-card" data-id="${escapeHtml(place.id)}" tabindex="0" role="button" aria-label="Select ${escapeHtml(place.name)}">
        <div class="hospital-card-head">
          <span class="hospital-card-icon"><svg viewBox="0 0 24 24"><path d="M3 21V5l9-3 9 3v16M9 21v-6h6v6M12 7v5M9.5 9.5h5"/></svg></span>
          <div><h2>${escapeHtml(place.name)}</h2><p>${place.distance.toFixed(1)} km away</p></div>
          <span class="hospital-kind">${place.type === "clinic" ? "Clinic" : "Hospital"}</span>
        </div>
        ${place.address ? `<p class="hospital-address">${escapeHtml(place.address)}</p>` : ""}
        <div class="hospital-card-actions">
          <a class="hospital-action" href="${directionsUrl(place)}" target="_blank" rel="noopener noreferrer">Directions</a>
          ${phone}
          <a class="hospital-action request-action" href="${requestUrl(place)}">Request here</a>
        </div>
      </article>`;
    }).join("");

  hospitals.forEach((place) => {
    if (!Leaflet || !map) return;
    const marker = Leaflet.circleMarker([place.lat, place.lng], {
      radius: 8,
      color: "#FFFFFF",
      weight: 2,
      fillColor: "#DC2626",
      fillOpacity: 1
    }).addTo(map).bindPopup(popupHtml(place), { closeButton: true });
    marker.on("click", () => selectHospital(place.id, false));
    markers.push({ id: place.id, marker });
  });

  list.querySelectorAll(".hospital-card").forEach((card) => {
    const select = () => selectHospital(card.dataset.id);
    card.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      select();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
  });
  map.invalidateSize();
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOverpass() {
  const radiusMeters = radiusKm * 1000;
  const query = `[out:json][timeout:20];nwr["amenity"~"^(hospital|clinic)$"](around:${radiusMeters},${center.lat},${center.lng});out center 40;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];
  let lastError = null;

  for (const endpoint of endpoints) {
    try {
      const response = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: "data=" + encodeURIComponent(query)
      });
      if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      console.error(`Overpass request failed at ${endpoint}:`, error);
    }
  }
  throw lastError || new Error("Overpass request failed");
}

async function loadHospitals() {
  renderLoading();
  const key = cacheKey(`${center.lat.toFixed(4)},${center.lng.toFixed(4)}`, radiusKm);

  try {
    const cached = readCache(key);
    if (cached && Array.isArray(cached)) {
      hospitals = cached;
      renderHospitals();
      return;
    }

    let data;
    try {
      data = await fetchOverpass();
    } catch (error) {
      console.error("Live hospital lookup failed; using saved sample data.", error);
      hospitals = sampleHospitals
        .map((place) => ({ ...place, distance: haversine(center.lat, center.lng, place.lat, place.lng) }))
        .sort((a, b) => a.distance - b.distance);
      renderHospitals("Showing saved hospitals because live results are unavailable.");
      return;
    }

    hospitals = (data.elements || [])
      .filter((item) => item.tags?.name)
      .map((item) => {
        const lat = item.lat ?? item.center?.lat;
        const lng = item.lon ?? item.center?.lon;
        return {
          id: String(item.id),
          name: item.tags.name,
          lat,
          lng,
          type: item.tags.amenity,
          phone: item.tags.phone || item.tags["contact:phone"] || "",
          address: formatAddress(item.tags),
          distance: haversine(center.lat, center.lng, lat, lng)
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng) && item.distance <= radiusKm)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 40);

    writeCache(key, hospitals);
    if (hospitals.length) {
      renderHospitals();
    } else {
      renderEmpty();
    }
  } catch (error) {
    console.error("Unexpected hospital loading error:", error);
    hospitals = [];
    renderError();
  } finally {
    map?.invalidateSize();
  }
}

async function searchArea() {
  const input = document.querySelector("#area-search-input");
  const query = input?.value.trim();
  if (!query) return;
  setStatus("Searching area...");

  try {
    const response = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=kh&limit=1&q=${encodeURIComponent(query)}`,
      { headers: { "Accept": "application/json" } }
    );
    if (!response.ok) throw new Error(`Nominatim returned HTTP ${response.status}`);
    const results = await response.json();
    if (!results.length) {
      setStatus("Area not found in Cambodia. Try another name.");
      return;
    }
    center = { lat: Number(results[0].lat), lng: Number(results[0].lon) };
    map.flyTo([center.lat, center.lng], 13, { duration: 0.7 });
    removeLocationLayers();
    await loadHospitals();
  } catch (error) {
    console.error("Nominatim area search failed:", error);
    setStatus("Area could not be searched. Check your internet connection.");
  } finally {
    map?.invalidateSize();
  }
}

function removeLocationLayers() {
  if (userMarker) {
    map.removeLayer(userMarker);
    userMarker = null;
  }
  if (radiusCircle) {
    map.removeLayer(radiusCircle);
    radiusCircle = null;
  }
}

function initializeHospitalPage() {
  statusLine = document.querySelector("#hospital-status");
  list = document.querySelector("#hospital-list");

  if (!Leaflet) {
    console.error("Leaflet failed to load. Check the pinned CDN script.");
    setStatus("Map library could not be loaded. Showing saved hospital details.");
  }

  const user = getLoggedInUser();
  const profileName = document.querySelector("#profile-name");
  const topAvatar = document.querySelector("#top-avatar");
  if (user && profileName) {
    profileName.textContent = user.fullName || "Sokha Rith";
  }
  if (user && topAvatar) applyRequesterAvatar(topAvatar, user.photo || user.profile_photo_url, user.fullName);

  if (Leaflet) {
    map = Leaflet.map("hospital-map", {
      zoomControl: true,
      minZoom: 6,
      maxZoom: 18,
      maxBounds: [[9.3, 102.0], [14.7, 108.2]],
      maxBoundsViscosity: 0.8
    }).setView([11.5564, 104.9282], 13);

    Leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(map);

    map.invalidateSize();
    window.addEventListener("load", () => map.invalidateSize());
    window.addEventListener("resize", () => map.invalidateSize());
    setTimeout(() => map.invalidateSize(), 100);
  }

  document.querySelector("#area-search-input")?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(searchArea, 500);
  });
  document.querySelector("#area-search-input")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      clearTimeout(searchTimer);
      searchArea();
    }
  });

  document.querySelector("#use-location")?.addEventListener("click", () => {
    if (!navigator.geolocation) {
      center = { lat: 11.5564, lng: 104.9282 };
      map.flyTo([center.lat, center.lng], 13);
      removeLocationLayers();
      setStatus("Location is off. Showing Phnom Penh.");
      loadHospitals();
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      center = { lat: position.coords.latitude, lng: position.coords.longitude };
      map.flyTo([center.lat, center.lng], 13);
      removeLocationLayers();
      userMarker = Leaflet.circleMarker([center.lat, center.lng], {
        radius: 7,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#2563EB",
        fillOpacity: 1
      }).addTo(map).bindPopup("Your location");
      radiusCircle = Leaflet.circle([center.lat, center.lng], {
        radius: radiusKm * 1000,
        color: "#2563EB",
        weight: 2,
        fillColor: "#2563EB",
        fillOpacity: 0.08
      }).addTo(map);
      setStatus("Showing hospitals near your location.");
      loadHospitals();
    }, (error) => {
      console.error("Browser geolocation failed:", error);
      center = { lat: 11.5564, lng: 104.9282 };
      map.flyTo([center.lat, center.lng], 13);
      removeLocationLayers();
      setStatus("Location is off. Showing Phnom Penh.");
      loadHospitals();
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 });
  });

  document.querySelectorAll("[data-radius]").forEach((button) => {
    button.addEventListener("click", () => {
      radiusKm = Number(button.dataset.radius);
      document.querySelectorAll("[data-radius]").forEach((item) =>
        item.classList.toggle("active", item === button)
      );
      if (radiusCircle) radiusCircle.setRadius(radiusKm * 1000);
      loadHospitals();
    });
  });

  document.querySelector("#logout-button")?.addEventListener("click", () => {
    clearSession();
    window.location.assign("login.html");
  });
  document.querySelector(".menu-button")?.addEventListener("click", () =>
    document.querySelector(".sidebar")?.classList.toggle("open")
  );

  const unreadMessages = getUnreadConversationCount();
  const messageBadge = document.querySelector("[data-message-nav] .nav-badge");
  if (messageBadge) {
    messageBadge.textContent = String(unreadMessages);
    messageBadge.hidden = unreadMessages === 0;
  }
  const unreadNotifications = getUnreadNotificationCount();
  const notificationBadge = document.querySelector("[data-notification-nav] .nav-badge");
  const bellBadge = document.querySelector(".bell-button b");
  if (notificationBadge) {
    notificationBadge.textContent = String(unreadNotifications);
    notificationBadge.hidden = unreadNotifications === 0;
  }
  if (bellBadge) {
    bellBadge.textContent = String(unreadNotifications);
    bellBadge.hidden = unreadNotifications === 0;
  }

  loadHospitals();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeHospitalPage, { once: true });
} else {
  initializeHospitalPage();
}
