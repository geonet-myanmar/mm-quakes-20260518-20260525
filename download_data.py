import urllib.request
import re
import json
from datetime import datetime

def clean_html(text):
    """Remove HTML tags and clean up whitespace."""
    if not text:
        return ""
    # Replace HTML tags
    cleaned = re.sub(r'<[^>]+>', ' ', text)
    # Replace multiple spaces/newlines
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    return cleaned

def parse_coordinate(coord_str):
    """Parse coordinate string (e.g., '24.344°N' or '94.863°E') into a float."""
    coord_str = coord_str.strip()
    match = re.match(r'([0-9.-]+)\s*°?\s*([NSEW])', coord_str, re.IGNORECASE)
    if match:
        val = float(match.group(1))
        direction = match.group(2).upper()
        if direction in ['S', 'W']:
            val = -val
        return val
    try:
        return float(re.sub(r'[^\d.-]', '', coord_str))
    except ValueError:
        return 0.0

def scrape_tmd_earthquakes():
    print("Starting TMD Earthquake Data Scraper...")
    
    # We will fetch page 1 and page 2 to cover all events in May 2026.
    urls = [
        "https://earthquake.tmd.go.th/inside.html",
        "https://earthquake.tmd.go.th/inside.html?pageNum_thaievent=1"
    ]
    
    events = []
    
    for page_idx, url in enumerate(urls, 1):
        print(f"Fetching page {page_idx}: {url}")
        try:
            req = urllib.request.Request(
                url, 
                headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
            )
            with urllib.request.urlopen(req) as response:
                html_content = response.read().decode('utf-8', errors='ignore')
                # Strip HTML comments to avoid parsing commented-out td cells
                html_content = re.sub(r'<!--.*?-->', '', html_content, flags=re.DOTALL)
        except Exception as e:
            print(f"Error fetching URL: {e}")
            continue
            
        # Parse table rows. The table has ID "table_inside" or classes "tbis_leq1" and "tbis_leq2"
        # Let's extract the rows with class "tbis_leq1" or "tbis_leq2" using regex, which is very fast and reliable.
        row_pattern = re.compile(
            r'<tr\s+class=["\'](tbis_leq1|tbis_leq2)["\'](.*?)</tr>', 
            re.DOTALL | re.IGNORECASE
        )
        
        rows = row_pattern.findall(html_content)
        print(f"Found {len(rows)} earthquake rows on page {page_idx}.")
        
        for tr_class, tr_content in rows:
            # Extract onclick event ID if available
            # e.g., onclick="window.open('inside-info.html?earthquake=16641')"
            id_match = re.search(r'earthquake=(\d+)', tr_content)
            event_id = id_match.group(1) if id_match else ""
            detail_url = f"https://earthquake.tmd.go.th/inside-info.html?earthquake={event_id}" if event_id else ""
            
            # Extract all standard td columns
            td_pattern = re.compile(r'<td\s*.*?>(.*?)</td>', re.DOTALL | re.IGNORECASE)
            tds = td_pattern.findall(tr_content)
            
            if len(tds) < 7:
                continue
                
            # Column 1: Date-Time (Local & UTC)
            # e.g., 2026-05-25 04:37:46<br /><p style="font-size:10px">2026-05-24 21:37:46 UTC</p>
            time_td = tds[0]
            local_time_match = re.match(r'^\s*([0-9-:\s]+)', time_td)
            local_time_str = local_time_match.group(1).strip() if local_time_match else ""
            
            utc_time_match = re.search(r'([0-9-:\s]+)\s*UTC', time_td)
            utc_time_str = utc_time_match.group(1).strip() if utc_time_match else ""
            
            # Column 2: Magnitude
            mag_str = clean_html(tds[1])
            
            # Column 3: Latitude
            lat_str = clean_html(tds[2])
            
            # Column 4: Longitude
            lon_str = clean_html(tds[3])
            
            # Column 5: Depth
            depth_str = clean_html(tds[4])
            
            # Column 6: Phases
            phases_str = clean_html(tds[5])
            
            # Column 7: Region (contains Thai and English name)
            region_td = tds[6]
            # Region contains <span class="style10">ประเทศเมียนมา<br />Myanmar
            # Let's split on <br /> to get both languages
            region_parts = [clean_html(p) for p in re.split(r'<br\s*/?>', region_td, flags=re.IGNORECASE)]
            region_th = region_parts[0] if len(region_parts) > 0 else ""
            region_en = region_parts[1] if len(region_parts) > 1 else ""
            
            if not region_en and region_th:
                # If there's only one part, use it for both or clean up
                region_en = region_th
                
            event = {
                "event_id": event_id,
                "detail_url": detail_url,
                "local_time": local_time_str,
                "utc_time": utc_time_str,
                "magnitude": float(mag_str) if mag_str else 0.0,
                "latitude_raw": lat_str,
                "longitude_raw": lon_str,
                "latitude": parse_coordinate(lat_str),
                "longitude": parse_coordinate(lon_str),
                "depth": int(depth_str) if depth_str else 0,
                "phases": int(phases_str) if phases_str else 0,
                "region_th": region_th,
                "region_en": region_en
            }
            events.append(event)
            
    print(f"Scraped a total of {len(events)} events from both pages.")
    
    # Filter: Myanmar events between 2026-05-18 and 2026-05-23 inclusive.
    filtered_events = []
    
    for e in events:
        # Check region
        is_myanmar = False
        r_en = e["region_en"].lower()
        r_th = e["region_th"].lower()
        
        if "myanmar" in r_en or "เมียนมา" in r_th or "near south of coast of myanmar" in r_en or "near south coast of myanmar" in r_en:
            is_myanmar = True
            
        if not is_myanmar:
            continue
            
        # Check date range (Local Time)
        # e["local_time"] format is like "2026-05-25 04:37:46"
        if not e["local_time"]:
            continue
            
        try:
            date_part = e["local_time"].split()[0] # "2026-05-25"
            event_date = datetime.strptime(date_part, "%Y-%m-%d")
            
            start_date = datetime(2026, 5, 18)
            end_date = datetime(2026, 5, 23)
            
            if start_date <= event_date <= end_date:
                filtered_events.append(e)
        except Exception as ex:
            print(f"Error parsing date for event {e['event_id']}: {ex}")
            
    print(f"Filtered down to {len(filtered_events)} events matching Myanmar from May 18, 2026 to May 23, 2026.")
    
    # Create GeoJSON
    geojson_features = []
    
    for e in filtered_events:
        feature = {
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [e["longitude"], e["latitude"]]
            },
            "properties": {
                "event_id": e["event_id"],
                "local_time": e["local_time"],
                "utc_time": e["utc_time"],
                "magnitude": e["magnitude"],
                "depth_km": e["depth"],
                "phase_count": e["phases"],
                "region_th": e["region_th"],
                "region_en": e["region_en"],
                "detail_url": e["detail_url"]
            }
        }
        geojson_features.append(feature)
        
    geojson_data = {
        "type": "FeatureCollection",
        "name": "myanmar_earthquakes_may2026",
        "crs": {
            "type": "name",
            "properties": {
                "name": "urn:ogc:def:crs:OGC:1.3:CRS84"
            }
        },
        "features": geojson_features
    }
    
    # Save file
    output_path = r"C:\Users\Tin Ko Oo\Desktop\demo\myanmar_earthquakes_may2026.geojson"
    try:
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(geojson_data, f, ensure_ascii=False, indent=2)
        print(f"Successfully saved {len(filtered_events)} events to {output_path}!")
    except Exception as ex:
        print(f"Error saving GeoJSON: {ex}")
        
    # Print the events for easy verification
    for i, e in enumerate(filtered_events, 1):
        print(f"{i}. ID: {e['event_id']} | Date: {e['local_time']} | Mag: {e['magnitude']} | Depth: {e['depth']} km | Location: {e['region_en']} ({e['latitude']:.3f}, {e['longitude']:.3f})")

if __name__ == "__main__":
    scrape_tmd_earthquakes()
