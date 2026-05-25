# Myanmar Seismotectonic Portal (May 18–23, 2026)

An interactive, high-fidelity seismotectonic web portal visualizing recent earthquake events occurring within Myanmar between **May 18, 2026, and May 23, 2026**. The seismic data is automatically extracted from the official **Thai Meteorological Department (TMD)** database and visualized in correlation with Myanmar's major tectonic fault lineaments (`Myanmar_Tectonic_Map_2011.geojson`).

---

## 🌟 Key Features

1. **Clean Automated Scraper (`download_data.py`)**:
   - Zero-dependency Python script using built-in libraries (`urllib` and `re`) to safely bypass TMD API token barriers.
   - Automatically scrapes chronological local listings from `https://earthquake.tmd.go.th/inside.html`.
   - Strips nested HTML comments and cleans localized region texts.
   - Extracts complete attributes: magnitude, depth, coordinates, phase count, date, local time, UTC time, and official details URL.
   - Filters events inside Myanmar occurring between May 18, 2026, and May 23, 2026, generating a compliant, standard WGS84 GeoJSON collection (`myanmar_earthquakes_may2026.geojson`).

2. **Premium Interactive Map Interface**:
   - Built using **Leaflet.js** overlaying a highly readable, customized dark basemap (CartoDB Dark Matter).
   - Proportional marker circles colored by focal depth (Shallow vs. Intermediate) and sized dynamically by Richter scale magnitude.
   - Features custom-styled, interactive hover tooltips and premium glassmorphic Leaflet popups with bilingual attributes (Thai & English) and direct links to the official TMD reporting page.
   - **Tectonic Lineament Styling**: Fault segments from `Myanmar_Tectonic_Map_2011.geojson` are styled by structural type:
     - **Active Sinistral Faults** (e.g., Sagaing Fault, Momeik Fault): styled as dashed, thick neon purple lines with high visibility.
     - **Named Faults** (e.g., Shweli Fault, Nam Ma Fault): styled as solid, glowing neon cyan lines.
     - **Inferred Fault Lineaments**: styled as thin, semi-transparent slate gray lines.
   - Interactivity allows hovering over any fault line to display a custom-styled tooltip containing its structural name, segment, and classification.

3. **Premium Floating Dashboard**:
   - Sleek, semi-transparent floating glassmorphic sidebar panel (`backdrop-filter: blur(16px)`) with responsive, state-of-the-art styling.
   - **Seismic Analytics**: Real-time statistical cards calculating total event count, maximum magnitude, and average focal depth.
   - **Category Filters**: Filter map epicenters and side panel cards instantly using quick selectors (All, Minor <3.0, Moderate 3.0-4.5, Significant >4.5).
   - **Featured Focus Panel**: A highlighted focus area detailing the notable **M 5.3 earthquake of May 18, 2026**, which struck off the southern coast of Myanmar and caused high-rise buildings to sway in Bangkok, Thailand. Clicking the focus button automatically zooms, pans, opens the custom popup, and adds an animated pulsating radar ring to highlight its exact epicenter on the map.
   - **Catalog List**: A scrollable list of chronologically sorted events. Clicking an event flies the map to the epicenter, centers the camera, opens its popup, and highlights it with the pulsing radar ring.

---

## 🛠️ Project Structure

```bash
demo/
│
├── Myanmar_Tectonic_Map_2011.geojson    # Background tectonic lineaments dataset (provided)
├── myanmar_earthquakes_may2026.geojson # Processed and filtered seismic dataset (generated)
│
├── download_data.py                     # Python Web scraping and data formatting script
│
├── index.html                           # Main web page hosting the portal UI
├── index.css                            # Sleek styling, custom scrollbars & glassmorphism
├── app.js                               # Core Leaflet map logic, custom renders, & filters
└── README.md                            # Documentation and project manual (this file)
```

---

## 🚀 How to Run Locally

Since this portal is built with clean HTML5, CSS3, and standard vanilla JavaScript (ES6+), it requires no building steps or heavy dependency trees. To avoid CORS blockages when loading local GeoJSON files from a direct file double-click, you should host it via any lightweight web server.

### Option 1: Python Dev Server (Quickest)
If you have Python installed, open your terminal/command prompt in the project directory and run:
```bash
python -m http.server 8000
```
Then, open your web browser and navigate to:
```
http://localhost:8000
```

### Option 2: Live Server (VS Code Extension)
If you use Visual Studio Code, you can right-click `index.html` and select **"Open with Live Server"**.

---

## 📈 Tectonic Analysis Summary (May 18–23, 2026)

During this 6-day period, **12 seismic events** occurred in the Myanmar region, showcasing intense fault interactions:
- **Offshore Southern Myanmar (Gulf of Martaban / Sagaing Fault Extension)**: The region experienced a massive sequence of events, including the widely felt **M 5.3 earthquake on May 18, 2026 (09:05:23 Local)**, and multiple subsequent moderate aftershocks (e.g., M 4.2 on May 22, M 3.2 on May 18). These occurred near the transition zone where the massive strike-slip **Sagaing Fault** extends southward into the Andaman Sea basin.
- **Central and Northern Myanmar**: Multiple shallow events occurred in proximity to major fault zones, such as a **M 3.6 event on May 22** near the **Momeik Fault** system and a **M 3.1 event on May 19** near Mandalay. These represent ongoing crustal deformation driven by the northward collision of the Indian Plate into the Eurasian Plate.
