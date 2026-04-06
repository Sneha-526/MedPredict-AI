from fastapi import APIRouter
import httpx

router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.get("/nearby")
async def find_nearby_doctors(lat: float, lng: float, radius: int = 5000):
    """
    Find nearby doctors/clinics using OpenStreetMap Overpass API.
    radius is in meters (default 5km).
    """
    overpass_url = "https://overpass-api.de/api/interpreter"

    # Overpass QL query for healthcare facilities
    query = f"""
    [out:json][timeout:15];
    (
      node["amenity"="hospital"](around:{radius},{lat},{lng});
      node["amenity"="clinic"](around:{radius},{lat},{lng});
      node["amenity"="doctors"](around:{radius},{lat},{lng});
      node["healthcare"="doctor"](around:{radius},{lat},{lng});
      node["healthcare"="clinic"](around:{radius},{lat},{lng});
      way["amenity"="hospital"](around:{radius},{lat},{lng});
      way["amenity"="clinic"](around:{radius},{lat},{lng});
    );
    out center body;
    """

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(overpass_url, data={"data": query})
            response.raise_for_status()
            data = response.json()

        facilities = []
        for element in data.get("elements", []):
            tags = element.get("tags", {})
            name = tags.get("name", "Healthcare Facility")

            # Get coordinates (center for ways)
            elat = element.get("lat") or element.get("center", {}).get("lat")
            elng = element.get("lon") or element.get("center", {}).get("lon")

            if not elat or not elng:
                continue

            facility = {
                "id": element.get("id"),
                "name": name,
                "type": tags.get("amenity") or tags.get("healthcare", "clinic"),
                "lat": elat,
                "lng": elng,
                "phone": tags.get("phone", ""),
                "website": tags.get("website", ""),
                "address": tags.get("addr:full") or tags.get("addr:street", ""),
                "opening_hours": tags.get("opening_hours", ""),
                "wheelchair": tags.get("wheelchair", ""),
                "emergency": tags.get("emergency", ""),
            }
            facilities.append(facility)

        return {
            "facilities": facilities[:30],  # Limit to 30 results
            "total": len(facilities),
            "center": {"lat": lat, "lng": lng},
            "radius": radius,
        }

    except httpx.TimeoutException:
        return {"facilities": [], "total": 0, "error": "Search timed out. Try a smaller radius."}
    except Exception as e:
        return {"facilities": [], "total": 0, "error": str(e)}
