import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import "./WeatherApp.css";

/* -------------------- Day 12: useContext (Unit Toggle) -------------------- */
const UnitContext = createContext(null);

function UnitProvider({ children }) {
  const [unit, setUnit] = useState("C"); // "C" | "F"
  const toggleUnit = () => setUnit((u) => (u === "C" ? "F" : "C"));

  const value = useMemo(() => ({ unit, toggleUnit }), [unit]);
  return <UnitContext.Provider value={value}>{children}</UnitContext.Provider>;
}

function useUnit() {
  const ctx = useContext(UnitContext);
  if (!ctx) throw new Error("useUnit must be used inside UnitProvider");
  return ctx;
}

/* ------------------------------ Helpers ------------------------------ */
function cToF(c) {
  return (c * 9) / 5 + 32;
}

function formatTemp(tempC, unit) {
  if (tempC == null || Number.isNaN(tempC)) return "--";
  const v = unit === "F" ? cToF(tempC) : tempC;
  return `${Math.round(v)}°${unit}`;
}

// Basic mapping for Open-Meteo weather codes
function weatherLabel(code) {
  const map = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
  };
  return map[code] || "Unknown";
}

/* ------------------------------ App ------------------------------ */
function WeatherAppInner() {
  // Day 6: State Management
  const [cityInput, setCityInput] = useState("");
  const [place, setPlace] = useState(null); // { name, country, latitude, longitude }
  const [weather, setWeather] = useState(null); // { tempC, humidity, code, wind }
  const [error, setError] = useState("");

  // Day 11: Loading state + spinner
  const [loading, setLoading] = useState(false);

  const { unit, toggleUnit } = useUnit();

  // Day 10: useEffect with API fetching (fetch weather when place changes)
  useEffect(() => {
    if (!place) return;

    const controller = new AbortController();

    async function fetchWeather() {
      setLoading(true);
      setError("");

      try {
        // Open-Meteo Forecast API (no key required)
        const url =
          `https://api.open-meteo.com/v1/forecast` +
          `?latitude=${place.latitude}&longitude=${place.longitude}` +
          `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m` +
          `&timezone=auto`;

        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error("Failed to fetch weather data.");
        const data = await res.json();

        const current = data.current;
        if (!current) throw new Error("Weather data not available for this location.");

        setWeather({
          tempC: current.temperature_2m,
          humidity: current.relative_humidity_2m,
          code: current.weather_code,
          wind: current.wind_speed_10m,
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          setWeather(null);
          setError(err.message || "Something went wrong.");
        }
      } finally {
        setLoading(false);
      }
    }

    fetchWeather();
    return () => controller.abort();
  }, [place]);

  // Bonus: Geolocation API (auto-detect user's location)
  useEffect(() => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;

        // Reverse geocode to a readable place name (Open-Meteo Geocoding)
        try {
          setLoading(true);
          setError("");

          const url =
            `https://geocoding-api.open-meteo.com/v1/reverse` +
            `?latitude=${latitude}&longitude=${longitude}&language=en&count=1`;

          const res = await fetch(url);
          const data = await res.json();

          const r = data?.results?.[0];
          if (r) {
            setPlace({
              name: r.name,
              country: r.country,
              latitude: r.latitude,
              longitude: r.longitude,
            });
          } else {
            // If reverse fails, still fetch weather using coords
            setPlace({
              name: "Your Location",
              country: "",
              latitude,
              longitude,
            });
          }
        } catch {
          setPlace({
            name: "Your Location",
            country: "",
            latitude,
            longitude,
          });
        } finally {
          setLoading(false);
        }
      },
      () => {
        // user denied / error
        setError("Location permission denied. You can still search for a city.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    );
  }, []);

  // Search city -> geocode -> setPlace (triggers weather fetch via useEffect)
  const searchCity = async (e) => {
    e.preventDefault();
    const q = cityInput.trim();
    if (!q) {
      setError("Please enter a city name.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const url =
        `https://geocoding-api.open-meteo.com/v1/search` +
        `?name=${encodeURIComponent(q)}&count=1&language=en&format=json`;

      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to search city.");
      const data = await res.json();

      const r = data?.results?.[0];
      if (!r) throw new Error("City not found. Try another name.");

      setPlace({
        name: r.name,
        country: r.country,
        latitude: r.latitude,
        longitude: r.longitude,
      });
      setCityInput("");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const locationLabel = place
    ? `${place.name}${place.country ? ", " + place.country : ""}`
    : "—";

  return (
    <div className="weatherPage">
      <div className="weatherCard">
        <header className="topbar">
          <div>
            <h2 className="title">Weather App</h2>
            <p className="subtitle">Search a city or use your current location.</p>
          </div>

          <button className="btn btnSecondary" type="button" onClick={toggleUnit}>
            Unit: °{unit} (Toggle)
          </button>
        </header>

        <form className="form" onSubmit={searchCity}>
          <input
            className="input"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
            placeholder="Search city (e.g., Kuala Lumpur)"
          />
          <button className="btn" type="submit" disabled={loading}>
            Search
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        <div className="panel">
          <div className="row">
            <span className="label">Location</span>
            <span className="value">{locationLabel}</span>
          </div>

          {loading ? (
            <div className="loadingBox">
              <div className="spinner" />
              <p className="loadingText">Fetching weather...</p>
            </div>
          ) : weather ? (
            <>
              <div className="grid">
                <div className="stat">
                  <div className="statLabel">Temperature</div>
                  <div className="statValue">{formatTemp(weather.tempC, unit)}</div>
                </div>

                <div className="stat">
                  <div className="statLabel">Humidity</div>
                  <div className="statValue">
                    {weather.humidity != null ? `${Math.round(weather.humidity)}%` : "--"}
                  </div>
                </div>

                <div className="stat">
                  <div className="statLabel">Condition</div>
                  <div className="statValue">{weatherLabel(weather.code)}</div>
                </div>

                <div className="stat">
                  <div className="statLabel">Wind</div>
                  <div className="statValue">
                    {weather.wind != null ? `${Math.round(weather.wind)} km/h` : "--"}
                  </div>
                </div>
              </div>

              <p className="hint">
                * Data source: Open-Meteo (no API key required).
              </p>
            </>
          ) : (
            <p className="empty">
              No weather data yet. Search a city or allow location access.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function WeatherApp() {
  return (
    <UnitProvider>
      <WeatherAppInner />
    </UnitProvider>
  );
}
