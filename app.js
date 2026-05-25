/* ==========================================================================
   MYANMAR SEISMOTECTONIC PORTAL - INTERACTIVE MAP CONTROLLER
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    // ---------------------------------------------------------
    // 1. Initial State & Configuration
    // ---------------------------------------------------------
    const state = {
        earthquakes: [],
        tectonics: null,
        activeFilter: "all", // "all", "minor", "moderate", "major"
        activeLayers: {
            earthquakes: true,
            faults: true
        },
        selectedEventId: null,
        pulsingRing: null // Leaflet layer for high-impact highlighted event ring
    };

    // Geographic Center of Myanmar
    const MYANMAR_CENTER = [20.0, 96.2];
    const DEFAULT_ZOOM = 5.8;

    // ---------------------------------------------------------
    // 2. Initialize Leaflet Map
    // ---------------------------------------------------------
    const map = L.map("map", {
        zoomControl: false, // We'll add our custom-styled zoom control later
        attributionControl: false
    }).setView(MYANMAR_CENTER, DEFAULT_ZOOM);

    // Standard attribution
    L.control.attribution({
        position: 'bottomleft'
    }).addTo(map);

    // Custom Zoom Controls Placement (Bottom-left to keep top-left clean for mobile menu)
    L.control.zoom({
        position: 'bottomleft'
    }).addTo(map);

    // ---------------------------------------------------------
    // 3. Basemaps Definition (Multiple Layer Options)
    // ---------------------------------------------------------
    const basemaps = {
        dark: L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 20
        }),
        osm: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        }),
        satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
            attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
            maxZoom: 18
        })
    };

    // Default to CartoDB Dark Matter for the premium dark aesthetics
    basemaps.dark.addTo(map);

    // Create a Leaflet layer group for earthquakes and faults
    const earthquakeLayerGroup = L.layerGroup().addTo(map);
    const faultLayerGroup = L.layerGroup().addTo(map);

    // ---------------------------------------------------------
    // 4. Seismotectonic Rendering Utilities
    // ---------------------------------------------------------

    // Get circle radius based on magnitude (using an exponential scale for visual impact)
    function getCircleRadius(magnitude) {
        return Math.pow(2.2, magnitude) * 1.5;
    }

    // Get circle fill color based on focal depth (km)
    function getDepthColor(depth) {
        if (depth <= 5) {
            return "#ff3c00"; // Ultra-shallow (neon crimson orange)
        } else {
            return "#ffe600"; // Moderate depth (neon yellow-gold)
        }
    }

    // Tectonic Fault Line Styling - unified prominent high-contrast line styling optimized for dark basemap
    function getFaultStyle(feature) {
        return {
            color: "#00f0ff", // Prominent high-contrast neon cyan fault line
            weight: 2.2,
            opacity: 0.8,
            dashArray: null
        };
    }

    // ---------------------------------------------------------
    // 5. Build Custom Premium Popups
    // ---------------------------------------------------------
    function createPopupContent(properties) {
        const mag = properties.magnitude;
        let magClass = "mag-minor";
        if (mag >= 3.0 && mag <= 4.5) magClass = "mag-moderate";
        if (mag > 4.5) magClass = "mag-strong";

        return `
            <div class="popup-container">
                <div class="popup-header">
                    <span class="popup-loc">${properties.region_en}</span>
                    <span class="popup-mag-badge ${magClass}">M ${mag.toFixed(1)}</span>
                </div>
                <div class="popup-body">
                    <div class="popup-info-grid">
                        <div class="popup-info-item">
                            <span class="popup-info-label"><i class="fa-regular fa-clock"></i> Origin Time</span>
                            <span class="popup-info-value">${properties.local_time.split(' ')[1]}</span>
                        </div>
                        <div class="popup-info-item">
                            <span class="popup-info-label"><i class="fa-solid fa-calendar-day"></i> Date</span>
                            <span class="popup-info-value">${properties.local_time.split(' ')[0]}</span>
                        </div>
                        <div class="popup-info-item">
                            <span class="popup-info-label"><i class="fa-solid fa-arrows-up-down"></i> Focal Depth</span>
                            <span class="popup-info-value">${properties.depth_km} km</span>
                        </div>
                        <div class="popup-info-item">
                            <span class="popup-info-label"><i class="fa-solid fa-tower-broadcast"></i> Stations</span>
                            <span class="popup-info-value">${properties.phase_count} phases</span>
                        </div>
                        <div class="popup-info-item" style="grid-column: span 2;">
                            <span class="popup-info-label"><i class="fa-solid fa-location-crosshairs"></i> Epicenter Coordinates</span>
                            <span class="popup-info-value">${properties.latitude_val || ''}°N, ${properties.longitude_val || ''}°E</span>
                        </div>
                    </div>
                    
                    <div class="popup-divider"></div>
                    
                    <div class="popup-region">
                        <span class="popup-info-label">Regional Details</span>
                        <span class="popup-region-th">${properties.region_th}</span>
                    </div>
                </div>
                <div class="popup-footer">
                    <a href="${properties.detail_url}" target="_blank" class="popup-link">
                        View Official TMD Details <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
            </div>
        `;
    }

    // ---------------------------------------------------------
    // 6. Tectonic Highlight Pulse Overlay Ring
    // ---------------------------------------------------------
    function addPulsingRing(latlng) {
        if (state.pulsingRing) {
            map.removeLayer(state.pulsingRing);
        }
        
        // Define a custom pulsating element inside Leaflet using DivIcon
        const pulseIcon = L.divIcon({
            className: 'pulsating-marker-icon',
            html: '<div class="pulsating-marker-ring"></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });
        
        state.pulsingRing = L.marker(latlng, { icon: pulseIcon }).addTo(map);
    }

    // ---------------------------------------------------------
    // 7. Render Map Features & Interactive Event Bindings
    // ---------------------------------------------------------
    function renderMap() {
        // Clear existing earthquake markers
        earthquakeLayerGroup.clearLayers();

        if (!state.activeLayers.earthquakes) return;

        state.earthquakes.forEach(eq => {
            const mag = eq.properties.magnitude;
            const depth = eq.properties.depth_km;
            const latlng = [eq.geometry.coordinates[1], eq.geometry.coordinates[0]];

            // Apply Magnitude Filters
            if (state.activeFilter === "minor" && mag >= 3.0) return;
            if (state.activeFilter === "moderate" && (mag < 3.0 || mag > 4.5)) return;
            if (state.activeFilter === "major" && mag <= 4.5) return;

            // Save raw coordinate values in properties for popup clean rendering
            eq.properties.latitude_val = latlng[0].toFixed(3);
            eq.properties.longitude_val = latlng[1].toFixed(3);

            // Create proportional vector circle marker
            const marker = L.circleMarker(latlng, {
                radius: getCircleRadius(mag),
                fillColor: getDepthColor(depth),
                color: "#ffffff",
                weight: 1.2,
                opacity: 0.85,
                fillOpacity: 0.75,
                className: `eq-marker-id-${eq.properties.event_id}`
            });

            // Bind the customized premium popup layout
            marker.bindPopup(createPopupContent(eq.properties), {
                closeButton: false,
                offset: [0, -2]
            });

            // Interactivity: hover scaling & active style changes
            marker.on("mouseover", function (e) {
                this.setStyle({
                    weight: 2.5,
                    color: "#ffaa00", // Turns gold on hover
                    fillOpacity: 0.95
                });
            });

            marker.on("mouseout", function (e) {
                this.setStyle({
                    weight: 1.2,
                    color: "#ffffff",
                    fillOpacity: 0.75
                });
            });

            marker.on("click", function (e) {
                state.selectedEventId = eq.properties.event_id;
                addPulsingRing(latlng);
                highlightEventInSidebar(eq.properties.event_id);
            });

            earthquakeLayerGroup.addLayer(marker);
        });
    }

    // ---------------------------------------------------------
    // 8. Populate Sidebar Statistics Dashboard
    // ---------------------------------------------------------
    function calculateStatistics() {
        const filtered = state.earthquakes.filter(eq => {
            const mag = eq.properties.magnitude;
            if (state.activeFilter === "minor" && mag >= 3.0) return false;
            if (state.activeFilter === "moderate" && (mag < 3.0 || mag > 4.5)) return false;
            if (state.activeFilter === "major" && mag <= 4.5) return false;
            return true;
        });

        const count = filtered.length;
        
        let maxMag = 0.0;
        let sumDepth = 0.0;
        
        filtered.forEach(eq => {
            if (eq.properties.magnitude > maxMag) {
                maxMag = eq.properties.magnitude;
            }
            sumDepth += eq.properties.depth_km;
        });
        
        const avgDepth = count > 0 ? (sumDepth / count).toFixed(1) : "0.0";

        // Update DOM elements cleanly with dynamic HSL glows
        const countCard = document.querySelector("#stat-count .stat-value");
        const maxMagCard = document.querySelector("#stat-max-mag .stat-value");
        const avgDepthCard = document.querySelector("#stat-avg-depth .stat-value");

        if (countCard) countCard.textContent = count;
        
        if (maxMagCard) {
            maxMagCard.textContent = maxMag > 0 ? maxMag.toFixed(1) : "—";
            // Dynamically change maximum magnitude severity coloring
            maxMagCard.className = "stat-value";
            if (maxMag > 4.5) {
                maxMagCard.classList.add("glowing-crimson");
            } else if (maxMag >= 3.0) {
                maxMagCard.style.color = "var(--seismic-moderate)";
                maxMagCard.style.textShadow = "0 0 10px rgba(255, 183, 0, 0.3)";
            } else {
                maxMagCard.style.color = "var(--seismic-minor)";
                maxMagCard.style.textShadow = "0 0 10px rgba(0, 255, 136, 0.3)";
            }
        }
        
        if (avgDepthCard) {
            avgDepthCard.innerHTML = count > 0 ? `${avgDepth} <span class="stat-unit">km</span>` : "—";
        }
    }

    // ---------------------------------------------------------
    // 9. Generate Sidebar Scrollable Event List
    // ---------------------------------------------------------
    function highlightEventInSidebar(eventId) {
        // Remove active class from all items
        document.querySelectorAll(".event-item").forEach(item => {
            item.classList.remove("active");
        });
        
        const targetCard = document.getElementById(`event-card-${eventId}`);
        if (targetCard) {
            targetCard.classList.add("active");
            // Smoothly scroll the card into center view of list container
            targetCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }

    function renderEventList() {
        const listContainer = document.getElementById("event-list");
        if (!listContainer) return;

        listContainer.innerHTML = "";

        const filtered = state.earthquakes.filter(eq => {
            const mag = eq.properties.magnitude;
            if (state.activeFilter === "minor" && mag >= 3.0) return false;
            if (state.activeFilter === "moderate" && (mag < 3.0 || mag > 4.5)) return false;
            if (state.activeFilter === "major" && mag <= 4.5) return false;
            return true;
        });

        if (filtered.length === 0) {
            listContainer.innerHTML = `
                <div class="loading-placeholder">
                    <i class="fa-solid fa-circle-exclamation"></i> No events match this filter.
                </div>
            `;
            return;
        }

        // Sort events chronologically (newest first)
        filtered.sort((a, b) => new Date(b.properties.local_time) - new Date(a.properties.local_time));

        filtered.forEach(eq => {
            const props = eq.properties;
            const mag = props.magnitude;
            const latlng = [eq.geometry.coordinates[1], eq.geometry.coordinates[0]];
            
            let magClass = "mag-minor";
            if (mag >= 3.0 && mag <= 4.5) magClass = "mag-moderate";
            if (mag > 4.5) magClass = "mag-strong";

            // Extract short date & time for clean card look
            const shortTime = props.local_time.split(" ")[1];
            const shortDate = props.local_time.split(" ")[0].slice(5); // Format: MM-DD

            const card = document.createElement("div");
            card.className = "event-item";
            card.id = `event-card-${props.event_id}`;
            if (state.selectedEventId === props.event_id) {
                card.classList.add("active");
            }

            card.innerHTML = `
                <div class="event-item-left">
                    <span class="event-item-loc">${props.region_en}</span>
                    <span class="event-item-details">
                        <i class="fa-regular fa-clock"></i> ${shortTime} | <i class="fa-solid fa-arrows-up-down"></i> ${props.depth_km} km | <i class="fa-solid fa-calendar-day"></i> ${shortDate}
                    </span>
                </div>
                <div class="event-item-right">
                    <span class="event-item-mag ${magClass}">${mag.toFixed(1)}</span>
                </div>
            `;

            // Fly-to and open popup on map upon click
            card.addEventListener("click", () => {
                state.selectedEventId = props.event_id;
                highlightEventInSidebar(props.event_id);
                
                // Add pulsing ring marker on map
                addPulsingRing(latlng);
                
                // Fly to epicenter
                map.flyTo(latlng, 7.8, {
                    animate: true,
                    duration: 1.5
                });

                // Find matching circle marker on the map and open its popup
                earthquakeLayerGroup.eachLayer(layer => {
                    if (layer.getLatLng && layer.getLatLng().lat === latlng[0] && layer.getLatLng().lng === latlng[1]) {
                        // Small timeout to allow map flight to complete before popup renders
                        setTimeout(() => {
                            layer.openPopup();
                        }, 500);
                    }
                });
                
                // Close sidebar automatically on mobile after selecting event
                if (window.innerWidth <= 768) {
                    document.getElementById("sidebar").classList.remove("open");
                }
            });

            listContainer.appendChild(card);
        });
    }

    // ---------------------------------------------------------
    // 10. Load Datasets (Fault Lines and Scraped Catalog)
    // ---------------------------------------------------------
    async function loadData() {
        try {
            // Load scraped Myanmar earthquakes GeoJSON file
            const eqResponse = await fetch("myanmar_earthquakes_may2026.geojson");
            if (!eqResponse.ok) throw new Error("Failed to load earthquake data.");
            const eqData = await eqResponse.json();
            state.earthquakes = eqData.features;

            // Load Tectonic faults GeoJSON file
            const faultResponse = await fetch("Myanmar_Tectonic_Map_2011.geojson");
            if (!faultResponse.ok) throw new Error("Failed to load tectonic fault map.");
            state.tectonics = await faultResponse.json();

            // Populate fault lines layer on Leaflet
            L.geoJSON(state.tectonics, {
                style: getFaultStyle,
                onEachFeature: (feature, layer) => {
                    const name = feature.properties.NAME || "Tectonic Fault Line";
                    const segment = feature.properties.SEGMENT || "Unspecified Segment";
                    const type = feature.properties.TYPE_DESCR || "Geological Fault Lineament";
                    
                    // Styled custom interactive fault line tooltip
                    layer.bindTooltip(`
                        <div style="background: var(--bg-surface-solid); border: 1px solid var(--border-light); padding: 8px; border-radius: 6px; color: #fff; font-family: var(--font-body); font-size: 11px;">
                            <strong style="color: var(--primary); font-family: var(--font-title); font-size: 12px; display: block; margin-bottom: 2px;">${name}</strong>
                            <span style="display: block; opacity: 0.85;">Segment: ${segment}</span>
                            <span style="color: var(--text-muted); font-size: 9.5px; text-transform: uppercase; font-weight: 600; display: block; margin-top: 4px;">${type}</span>
                        </div>
                    `, {
                        sticky: true,
                        className: "custom-fault-tooltip",
                        opacity: 0.95
                    });

                    // Highlight line style on mouse hover
                    layer.on("mouseover", function (e) {
                        this.setStyle({
                            weight: getFaultStyle(feature).weight + 1.5,
                            color: "#ffaa00", // Hover turns gold
                            opacity: 1.0
                        });
                    });

                    layer.on("mouseout", function (e) {
                        this.setStyle(getFaultStyle(feature));
                    });
                }
            }).addTo(faultLayerGroup);

            // Populate everything on screen
            renderMap();
            calculateStatistics();
            renderEventList();

        } catch (error) {
            console.error("Error loading seismotectonic datasets:", error);
            const listContainer = document.getElementById("event-list");
            if (listContainer) {
                listContainer.innerHTML = `
                    <div class="loading-placeholder" style="color: var(--seismic-strong);">
                        <i class="fa-solid fa-triangle-exclamation"></i> Error loading seismic records. Check console log details.
                    </div>
                `;
            }
        }
    }

    // ---------------------------------------------------------
    // 11. Bind UI Interactions & Filter Event Listeners
    // ---------------------------------------------------------

    // Magnitude range button selector
    const filterButtons = document.querySelectorAll(".mag-btn");
    filterButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            // Remove active style from siblings
            filterButtons.forEach(b => b.classList.remove("active"));
            
            // Activate current
            btn.classList.add("active");
            state.activeFilter = btn.dataset.mag;

            // Re-render components with filters applied
            renderMap();
            calculateStatistics();
            renderEventList();
        });
    });

    // Custom Layer Switches
    const eqToggle = document.getElementById("toggle-earthquakes");
    if (eqToggle) {
        eqToggle.addEventListener("change", (e) => {
            state.activeLayers.earthquakes = e.target.checked;
            if (state.activeLayers.earthquakes) {
                map.addLayer(earthquakeLayerGroup);
            } else {
                map.removeLayer(earthquakeLayerGroup);
                if (state.pulsingRing) map.removeLayer(state.pulsingRing);
            }
        });
    }

    const faultToggle = document.getElementById("toggle-faults");
    if (faultToggle) {
        faultToggle.addEventListener("change", (e) => {
            state.activeLayers.faults = e.target.checked;
            if (state.activeLayers.faults) {
                map.addLayer(faultLayerGroup);
            } else {
                map.removeLayer(faultLayerGroup);
            }
        });
    }

    // Highlight / Focus Featured Event Button
    const focusFeaturedBtn = document.getElementById("btn-focus-featured");
    if (focusFeaturedBtn) {
        focusFeaturedBtn.addEventListener("click", () => {
            const M53_COORDINATES = [16.351, 96.286]; // Event 16621 epicenter
            const eventId = "16621";

            state.selectedEventId = eventId;
            highlightEventInSidebar(eventId);
            addPulsingRing(M53_COORDINATES);

            map.flyTo(M53_COORDINATES, 8.2, {
                animate: true,
                duration: 1.8
            });

            // Re-activate layer switches if disabled
            if (eqToggle && !eqToggle.checked) {
                eqToggle.checked = true;
                state.activeLayers.earthquakes = true;
                map.addLayer(earthquakeLayerGroup);
            }

            // Open Popup
            earthquakeLayerGroup.eachLayer(layer => {
                if (layer.getLatLng && layer.getLatLng().lat === M53_COORDINATES[0] && layer.getLatLng().lng === M53_COORDINATES[1]) {
                    setTimeout(() => {
                        layer.openPopup();
                    }, 800);
                }
            });

            // Close sidebar automatically on mobile
            if (window.innerWidth <= 768) {
                document.getElementById("sidebar").classList.remove("open");
            }
        });
    }

    // Mobile Panel Toggle Button
    const mobileToggleBtn = document.getElementById("mobile-toggle");
    const sidebar = document.getElementById("sidebar");
    if (mobileToggleBtn && sidebar) {
        mobileToggleBtn.addEventListener("click", () => {
            sidebar.classList.toggle("open");
            
            // Change toggle icon
            const icon = mobileToggleBtn.querySelector("i");
            if (sidebar.classList.contains("open")) {
                icon.className = "fa-solid fa-xmark";
            } else {
                icon.className = "fa-solid fa-bars";
            }
        });
    }

    // ---------------------------------------------------------
    // 12. Run Initialization Logic
    // ---------------------------------------------------------
    loadData();
});
