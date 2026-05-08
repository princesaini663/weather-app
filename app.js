const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const statusEl = document.querySelector("#status");
const weatherLayout = document.querySelector("#weather-layout");
const quickCityButtons = document.querySelectorAll("[data-city]");

const weatherCodeMap = {
  0: ["Clear sky", "\u2600\uFE0F"],
  1: ["Mainly clear", "\uD83C\uDF24\uFE0F"],
  2: ["Partly cloudy", "\u26C5"],
  3: ["Overcast", "\u2601\uFE0F"],
  45: ["Fog", "\uD83C\uDF2B\uFE0F"],
  48: ["Rime fog", "\uD83C\uDF2B\uFE0F"],
  51: ["Light drizzle", "\uD83C\uDF26\uFE0F"],
  53: ["Drizzle", "\uD83C\uDF26\uFE0F"],
  55: ["Heavy drizzle", "\uD83C\uDF27\uFE0F"],
  61: ["Light rain", "\uD83C\uDF26\uFE0F"],
  63: ["Rain", "\uD83C\uDF27\uFE0F"],
  65: ["Heavy rain", "\uD83C\uDF27\uFE0F"],
  71: ["Light snow", "\uD83C\uDF28\uFE0F"],
  73: ["Snow", "\uD83C\uDF28\uFE0F"],
  75: ["Heavy snow", "\u2744\uFE0F"],
  80: ["Rain showers", "\uD83C\uDF26\uFE0F"],
  81: ["Showers", "\uD83C\uDF27\uFE0F"],
  82: ["Heavy showers", "\u26C8\uFE0F"],
  95: ["Thunderstorm", "\u26C8\uFE0F"],
  96: ["Thunderstorm with hail", "\u26C8\uFE0F"],
  99: ["Thunderstorm with hail", "\u26C8\uFE0F"],
};

const setStatus = (message, isError = false) => {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
};

const getWeatherMeta = (code) => weatherCodeMap[code] || ["Cloudy", "\uD83C\uDF21\uFE0F"];

const formatTime = (dateText, options = {}) =>
  new Intl.DateTimeFormat("en", options).format(new Date(dateText));

const round = (value) => Math.round(Number(value));

async function getCoordinates(city) {
  const params = new URLSearchParams({
    name: city,
    count: "1",
    language: "en",
    format: "json",
  });

  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!response.ok) {
    throw new Error("City search failed. Please try again.");
  }

  const data = await response.json();
  if (!data.results?.length) {
    throw new Error("City not found. Try another spelling.");
  }

  return data.results[0];
}

async function getForecast(place) {
  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
    hourly: "temperature_2m,weather_code,precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: "7",
    timezone: "auto",
  });

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) {
    throw new Error("Weather data failed to load. Please try again.");
  }

  return response.json();
}

function renderCurrent(place, forecast) {
  const current = forecast.current;
  const [condition, icon] = getWeatherMeta(current.weather_code);
  const rainChance = forecast.hourly.precipitation_probability?.[0] ?? 0;
  const region = [place.admin1, place.country].filter(Boolean).join(", ");

  document.querySelector("#location").textContent = `${place.name}${region ? `, ${region}` : ""}`;
  document.querySelector("#condition").textContent = condition;
  document.querySelector("#weather-icon").textContent = icon;
  document.querySelector("#temperature").textContent = round(current.temperature_2m);
  document.querySelector("#feels-like").textContent = `${round(current.apparent_temperature)}\u00B0C`;
  document.querySelector("#wind").textContent = `${round(current.wind_speed_10m)} km/h`;
  document.querySelector("#humidity").textContent = `${round(current.relative_humidity_2m)}%`;
  document.querySelector("#rain-chance").textContent = `${round(rainChance)}%`;
  document.querySelector("#updated-at").textContent = `Updated ${formatTime(current.time, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

function renderHourly(forecast) {
  const hourlyList = document.querySelector("#hourly-list");
  const now = new Date(forecast.current.time);
  const rows = forecast.hourly.time
    .map((time, index) => ({
      time,
      temp: forecast.hourly.temperature_2m[index],
      code: forecast.hourly.weather_code[index],
      rain: forecast.hourly.precipitation_probability[index],
    }))
    .filter((item) => new Date(item.time) >= now)
    .slice(0, 6);

  hourlyList.innerHTML = rows
    .map((item) => {
      const [condition, icon] = getWeatherMeta(item.code);
      return `
        <div class="hour-card">
          <span class="time">${formatTime(item.time, { hour: "numeric" })}</span>
          <span class="small-icon" aria-hidden="true">${icon}</span>
          <span class="mini-condition">${condition}</span>
          <span class="temp-range">${round(item.temp)}\u00B0C | ${round(item.rain)}%</span>
        </div>
      `;
    })
    .join("");
}

function renderDaily(forecast) {
  const dailyList = document.querySelector("#daily-list");

  dailyList.innerHTML = forecast.daily.time
    .map((day, index) => {
      const [condition, icon] = getWeatherMeta(forecast.daily.weather_code[index]);
      const min = round(forecast.daily.temperature_2m_min[index]);
      const max = round(forecast.daily.temperature_2m_max[index]);
      return `
        <div class="day-card">
          <span class="day-name">${formatTime(day, { weekday: "short" })}</span>
          <span class="small-icon" aria-hidden="true">${icon}</span>
          <span class="mini-condition">${condition}</span>
          <span class="temp-range">${max}\u00B0 / ${min}\u00B0</span>
        </div>
      `;
    })
    .join("");
}

async function loadWeather(city) {
  try {
    setStatus("Loading weather...");
    weatherLayout.hidden = true;

    const place = await getCoordinates(city);
    const forecast = await getForecast(place);

    renderCurrent(place, forecast);
    renderHourly(forecast);
    renderDaily(forecast);

    weatherLayout.hidden = false;
    setStatus("");
  } catch (error) {
    weatherLayout.hidden = true;
    setStatus(error.message, true);
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = new FormData(searchForm).get("city").trim();
  if (city) {
    loadWeather(city);
  }
});

quickCityButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const city = button.dataset.city;
    cityInput.value = city;
    loadWeather(city);
  });
});

cityInput.value = "Mumbai";
loadWeather("Mumbai");
