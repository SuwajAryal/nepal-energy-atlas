(() => {
  "use strict";

  const get = (id) => document.getElementById(id);
  const geo = window.ATLAS_GEOGRAPHY;
  const data = window.ATLAS_PROJECTS;
  const projects = [...(data?.projects ?? []), ...(window.ATLAS_OTHER_PROJECTS ?? [])];
  const map = get("map");
  const googleMaps = document.querySelector(".google-link");
  const googleView = new URL(googleMaps.href);
  const surface = get("map-surface");
  const markers = get("markers");
  const list = get("project-list");
  const detail = get("project-detail");
  const search = get("project-search");
  const fitResults = get("fit-results");
  const clearFilters = get("clear-filters");
  const statusButtons = [...document.querySelectorAll("[data-filter]")];
  const sourceButtons = [...document.querySelectorAll("[data-map-source]")];
  const maxZoom = 16;
  const svgNS = "http://www.w3.org/2000/svg";
  const number = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });
  const statusLabels = { operating: "Operating", development: "In development", other: "Other status" };
  const technologies = {
    hydro: ["Hydropower", "hydro"], solar: ["Solar", "sun"], bioenergy: ["Bioenergy", "leaf"],
    wind: ["Wind + solar", "wind"], thermal: ["Thermal", "bolt"]
  };
  const solarSources = {
    operating: "https://doed.gov.np/pages/powerplantssolar/",
    development: "https://doed.gov.np/pages/clsolar/"
  };
  const sources = {
    operating: "https://doed.gov.np/pages/powerplantsmorethan1/",
    development: "https://doed.gov.np/pages/clhydromorethan1/",
    construction: "https://giwmscdnone.gov.np/media/pdf_upload/%E0%A4%AA%E0%A4%B0%E0%A4%BF%E0%A4%AF%E0%A5%8B%E0%A4%9C%E0%A4%A8%E0%A4%BE%E0%A4%B9%E0%A4%B0%E0%A5%81%E0%A4%95%E0%A5%8B%20%E0%A4%B5%E0%A4%BF%E0%A4%B5%E0%A4%B0%E0%A4%A3%20pdf_24mtewu.pdf"
  };

  let filter = "all";
  const technology = get("technology");
  const sort = get("project-sort");
  const mappedOnly = get("mapped-only");
  const inViewOnly = get("in-view-only");
  let matches = projects;
  let selection = null;
  let selectionTrigger = null;
  let terrain = true;
  let frame = 0;
  let drag = null;
  let width = 0;
  let height = 0;
  let scaleX = 1;
  let scaleY = 1;
  let zoom = 1;
  let center = geo ? [geo.width / 2, geo.height / 2] : [0, 0];
  let viewportProjects = [];
  let focusedProjects = null;
  const groupHistory = [];
  let previousView = null;
  let revealed = new Set();
  let revealUntil = 0;
  let revealTimer;
  let directoryKey = null;
  const zoomHelp = "Select a numbered group to zoom in and see only its projects.";

  function node(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  }

  function svg(tag, attrs = {}) {
    const element = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    return element;
  }

  function icon(name) {
    const element = svg("svg", { "aria-hidden": "true" });
    element.append(svg("use", { href: "#" + name }));
    return element;
  }

  function capacity(project) {
    return project.capacityLabel || number.format(project.mw) + " MW";
  }

  function districts(project) {
    const values = Array.from(project.area.matchAll(/\(([^()]+)\)/g), ([, name]) => name.trim());
    return [...new Set(values)].join(" · ") || project.area || project.river || "Nepal";
  }

  function searchKey(value) {
    return value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }

  function summary() {
    const mapped = projects.filter((project) => project.point).length;
    const counts = [[mapped, "Mapped projects"], [projects.length - mapped, "Directory only"]];
    get("overview").replaceChildren(...counts.map(([count, label]) => {
      const metric = node("div", "metric");
      metric.append(node("strong", "", data ? number.format(count) : "—"), node("small", "", label));
      return metric;
    }));
    if (data) {
      const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(data.date + "T00:00:00Z"));
      get("snapshot").textContent = "DoED registers accessed " + date + ". Hydropower coverage is for projects over 1 MW. Solar and cogeneration use their own registers. Wind–solar and thermal coverage is limited to the cited records.";
    }
  }

  function renderList() {
    const directoryProjects = inViewOnly.checked ? matches.filter(project => viewportProjects.includes(project)) : matches;
    get("result-count").textContent = data ? number.format(directoryProjects.length)
      + (directoryProjects.length === 1 ? " project" : " projects") + (inViewOnly.checked ? " in view" : focusedProjects ? " in group" : "") : "";
    fitResults.disabled = !matches.some((project) => project.point);
    const mapped = matches.filter((project) => project.point).length;
    const sourceLabel = technology.value === "all" ? "All sources" : technologies[technology.value][0];
    const directoryOnly = matches.length - mapped;
    const scope = focusedProjects ? " in selected group" : " nationwide";
    get("map-results").textContent = sourceLabel + " · " + mapped + " mapped" + scope
      + (directoryOnly ? " · " + directoryOnly + " directory only" : "");
    list.replaceChildren();
    if (!directoryProjects.length) {
      let message = "No projects match these filters. Choose Clear filters to see the directory.";
      if (mapped) message = "The matching locations are outside this view. Choose Fit results on map to see them.";
      else if (directoryOnly) message = "These projects have no mapped location. Turn off ‘List only this map area’ to read their records.";
      else if (focusedProjects) message = "No projects in this group match your filters. Choose Back to Nepal to search nationwide.";
      list.append(node("p", "empty", data ? message : "Project records could not be loaded."));
      return;
    }
    const rows = document.createDocumentFragment();
    for (const project of directoryProjects) {
      const row = node("button", "project-row");
      row.type = "button";
      row.dataset.projectId = project.id;
      if (selection === project) row.setAttribute("aria-current", "true");
      row.setAttribute("aria-label", [project.name, project.stage || statusLabels[project.status], capacity(project)].join(", "));
      const text = node("span");
      const [label, glyph] = technologies[project.tech];
      const symbol = node("span", "row-glyph tech-" + project.tech + " " + project.status);
      symbol.append(icon(glyph));
      const location = districts(project);
      const subtitle = [label, location === "Nepal" ? "" : location, project.stage || statusLabels[project.status],
        project.point ? "" : "Directory only"].filter(Boolean).join(" · ");
      text.append(node("strong", "", project.name), node("small", "", subtitle));
      row.append(symbol, text, node("strong", "capacity", capacity(project)));
      if (project.capacityLabel) row.classList.add("hybrid-row");
      row.addEventListener("click", () => chooseProject(project, row, true));
      rows.append(row);
    }
    list.append(rows);
  }

  function updateFilters() {
    for (const button of sourceButtons) button.setAttribute("aria-pressed", String(button.dataset.mapSource === technology.value));
    const query = searchKey(search.value);
    const words = query ? query.split(" ") : [];
    matches = projects.filter((project) => (!focusedProjects || focusedProjects.has(project))
      && (filter === "all" || project.status === filter)
      && (technology.value === "all" || project.tech === technology.value)
      && (!mappedOnly.checked || project.point)
      && words.every((word) => project.searchText.includes(word)));
    matches.sort((a, b) => {
      const byName = a.name.localeCompare(b.name);
      if (sort.value === "name") return byName;
      return (sort.value === "capacity-asc" ? a.mw - b.mw : b.mw - a.mw) || byName;
    });
    if (!detail.hidden && (!selection || !matches.includes(selection))) closeDetail(false);
    clearFilters.hidden = !search.value && filter === "all" && technology.value === "all" && !mappedOnly.checked && !inViewOnly.checked;
    previousView = null;
    revealed.clear();
    get("view-change").textContent = focusedProjects ? "The map and directory show projects from the selected group." : zoomHelp;
    directoryKey = null;
    renderList();
    list.scrollTop = 0;
    redraw();
  }

  function setStatus(value) {
    filter = value;
    for (const button of statusButtons) button.setAttribute("aria-pressed", button.dataset.filter === value);
    updateFilters();
  }

  function closeDetail(restoreFocus) {
    const priorProject = selection;
    selection = null;
    detail.hidden = true;
    list.querySelector("[aria-current]")?.removeAttribute("aria-current");
    if (restoreFocus) {
      if (selectionTrigger?.isConnected) selectionTrigger.focus();
      else {
        const pin = [...markers.children].find((marker) => marker.dataset.marker === priorProject?.id);
        (pin ?? map).focus({ preventScroll: true });
      }
    }
    selectionTrigger = null;
    redraw();
  }

  function chooseProject(project, trigger, focusMap) {
    selection = project;
    selectionTrigger = trigger;
    detail.replaceChildren();
    const close = node("button", "icon-button");
    close.type = "button";
    close.setAttribute("aria-label", "Close project");
    close.append(icon("close"));
    close.addEventListener("click", () => closeDetail(true));
    const status = node("span", "status-pill");
    status.append(icon(technologies[project.tech][1]), document.createTextNode(project.stage || statusLabels[project.status]));
    const title = node("h2", "", project.name);
    const facts = node("dl", "facts");
    const values = [
      ["Rated capacity", capacity(project)], ["Energy source", technologies[project.tech][0]], ["River", project.river],
      ["DoED licence", /^\d/.test(project.license) && !project.license.includes("_") ? project.license : ""],
      project.status === "operating" ? ["Commercial operation (BS)", project.cod] : ["Licence issued (BS)", project.date],
      project.point
        ? ["Approximate project area", project.lat.toFixed(3) + "° N, " + project.lon.toFixed(3)
          + "° E (midpoint of the published coordinate range)"]
        : ["Map location", "No map coordinates in this snapshot"]
    ];
    for (const [label, value] of values) {
      if (!value || value === "0000-00-00") continue;
      const fact = node("div");
      fact.append(node("dt", "", label), node("dd", "", value));
      facts.append(fact);
    }
    const official = project.source || (project.tech === "solar" ? solarSources[project.status] : sources[project.status]);
    const isRegister = official.includes("doed.gov.np/");
    const source = node("a", "source-project", "Original project source");
    source.href = official;
    if (isRegister) {
      const register = project.status === "operating" ? "power plant register" : "construction licence register";
      source.textContent = "DoED " + register + (/^\d+$/.test(project.license) ? " · licence " + project.license : "");
      // A text fragment for a shared name can land on a different plant's data.
      const ambiguousName = projects.some(other => other !== project && other.tech === project.tech
        && other.status === project.status && other.searchName.includes(project.searchName));
      if (!ambiguousName) source.href += "#:~:text=" + encodeURIComponent(project.name).replaceAll("-", "%2D");
    }
    source.target = "_blank";
    source.rel = "noopener";
    source.append(icon("external"));
    const links = node("div", "project-links");
    links.append(source);
    if (project.point) {
      const google = node("a", "source-project", "Open area in Google Maps");
      google.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(project.lat + "," + project.lon);
      google.target = "_blank";
      google.rel = "noopener";
      google.append(icon("external"));
      links.append(google);
    }
    const permalink = new URL(window.location.href);
    permalink.searchParams.set("project", project.id);
    permalink.hash = "project-map";
    const share = node("a", "source-project", "Project permalink");
    share.href = permalink.href;
    links.append(share);
    detail.append(close, status, title, node("p", "", districts(project)), facts, links);
    if (project.ibnConstruction) {
      const confirmation = node("a", "source-project", "Investment Board Nepal report");
      confirmation.href = sources.construction;
      confirmation.target = "_blank";
      confirmation.rel = "noopener";
      confirmation.append(icon("external"));
      detail.append(node("p", "", "Listed as under construction by Investment Board Nepal."), confirmation);
    } else if (project.status === "development") detail.append(node("p", "", "Construction licence listed by DoED."));
    detail.hidden = false;
    list.querySelector("[aria-current]")?.removeAttribute("aria-current");
    list.querySelector('[data-project-id="' + project.id + '"]')?.setAttribute("aria-current", "true");
    if (focusMap && project.point) {
      zoom = Math.max(zoom, 1.8);
      center = [...project.point];
      if (width > 740) center[0] += 160 / (scaleX * zoom);
    }
    redraw();
    focusDetail();
  }

  function focusDetail() {
    detail.scrollTop = 0;
    detail.focus({ preventScroll: true });
    if (window.matchMedia("(max-width: 740px)").matches) detail.scrollIntoView({ block: "nearest" });
  }

  function showGroup(group, trigger) {
    selection = null;
    selectionTrigger = trigger;
    list.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const close = node("button", "icon-button");
    close.type = "button";
    close.setAttribute("aria-label", "Close project group");
    close.append(icon("close"));
    close.addEventListener("click", () => closeDetail(true));
    const heading = node("h2", "", number.format(group.length) + " projects");
    const operating = group.filter(({ project }) => project.status === "operating").length;
    const caption = node("p", "", operating + " operating · " + (group.length - operating)
      + " other / in development. These are grouped by proximity, not a single power plant. Choose a project for its source.");
    const members = node("div", "group-projects");
    for (const { project } of group) {
      const button = node("button", "group-project");
      button.type = "button";
      const symbol = node("span", "row-glyph tech-" + project.tech + " " + project.status);
      symbol.append(icon(technologies[project.tech][1]));
      const name = node("span");
      name.append(node("strong", "", project.name), node("small", "", project.stage || statusLabels[project.status]));
      button.append(symbol, name, node("span", "group-capacity", capacity(project)));
      button.addEventListener("click", () => chooseProject(project, trigger, true));
      members.append(button);
    }
    detail.replaceChildren(close, heading, caption, members);
    detail.hidden = false;
    redraw();
    focusDetail();
  }

  function mercatorY(lat) {
    return (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
  }

  function projectPoint(lon, lat) {
    const [west, south, east, north] = geo.bounds;
    const top = mercatorY(north);
    return [(lon - west) / (east - west) * geo.width, (mercatorY(lat) - top) / (mercatorY(south) - top) * geo.height];
  }

  function syncGoogleMapsView(horizontalScale) {
    const [west, south, east, north] = geo.bounds;
    const lon = west + center[0] / geo.width * (east - west);
    const top = mercatorY(north);
    const worldY = top + center[1] / geo.height * (mercatorY(south) - top);
    const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * worldY))) * 180 / Math.PI;
    // Google Maps' world is 256 CSS pixels wide at zoom zero.
    const worldPixels = 360 * geo.width * horizontalScale / (east - west);
    googleView.searchParams.set("center", lat.toFixed(5) + "," + lon.toFixed(5));
    googleView.searchParams.set("zoom", Math.max(0, Math.min(21, Math.round(Math.log2(worldPixels / 256)))));
    googleMaps.href = googleView.href;
  }

  function drawBasemap() {
    surface.style.width = geo.width + "px";
    surface.style.height = geo.height + "px";
    const basemap = get("basemap");
    basemap.setAttribute("viewBox", "0 0 " + geo.width + " " + geo.height);
    const path = geo.rings.map((ring) => "M" + ring.map((point) => point.join(",")).join("L") + "Z").join("");
    const relief = svg("image", { class: "relief", href: "relief.webp", width: geo.width, height: geo.height });
    relief.addEventListener("error", () => {
      terrain = false;
      get("terrain-toggle").disabled = true;
      setTerrain();
    });
    basemap.append(
      svg("rect", { fill: "#d5cdb2", width: geo.width, height: geo.height }),
      svg("path", { d: path, class: "flat-country", fill: "#b3b68d", "fill-rule": "evenodd" }),
      relief
    );
    const grid = svg("g", { class: "map-grid" });
    for (let lon = 80; lon <= 88; lon++) {
      const [x] = projectPoint(lon, 28);
      grid.append(svg("line", { x1: x, x2: x, y1: 0, y2: geo.height }));
    }
    for (let lat = 26; lat <= 30; lat++) {
      const [, y] = projectPoint(84, lat);
      grid.append(svg("line", { x1: 0, x2: geo.width, y1: y, y2: y }));
    }
    basemap.append(grid, svg("path", { class: "country-boundary", d: path }));
    const locator = get("locator-map");
    locator.setAttribute("viewBox", "0 0 " + geo.width + " " + geo.height);
    locator.append(svg("path", { d: path, class: "locator-country", "fill-rule": "evenodd" }),
      svg("rect", { id: "locator-frame", class: "locator-frame", rx: 4 }));
    for (const [label, lon, lat] of [["CHINA", 86.20, 29.93], ["INDIA", 82.14, 26.94], ["NEPAL", 83.68, 28.85]]) {
      const [x, y] = projectPoint(lon, lat);
      const word = svg("text", { x, y, class: "map-word" + (label === "NEPAL" ? " country-label" : "") });
      word.textContent = label;
      basemap.append(word);
    }
  }

  function resize() {
    width = map.clientWidth;
    height = map.clientHeight;
    scaleX = Math.min(width / geo.width, height / geo.height);
    scaleY = scaleX;
    redraw();
  }

  function fit() {
    groupHistory.length = 0;
    focusedProjects = null;
    zoom = 1;
    center = [geo.width / 2, geo.height / 2];
    closeDetail(false);
    updateFilters();
    map.focus({ preventScroll: true });
  }

  function projectFrame(points, zoomLimit) {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const west = Math.min(...xs);
    const east = Math.max(...xs);
    const north = Math.min(...ys);
    const south = Math.max(...ys);
    return {
      center: [(west + east) / 2, (north + south) / 2],
      zoom: Math.max(1, Math.min(zoomLimit, width * .78 / ((east - west) * scaleX),
        height * .68 / ((south - north) * scaleY)))
    };
  }

  function fitMatchingProjects() {
    const points = matches.flatMap((project) => project.point ? [project.point] : []);
    if (!points.length || !width || !height) return;
    const next = projectFrame(points, focusedProjects ? maxZoom : 6);
    center = next.center;
    zoom = next.zoom;
    redraw();
  }

  function focusGroup(group) {
    if (focusedProjects && group.length < focusedProjects.size) {
      groupHistory.push({ projects: focusedProjects, center: [...center], zoom });
    }
    focusedProjects = new Set(group.map(entry => entry.project));
    closeDetail(false);
    updateFilters();
    fitMatchingProjects();
    map.focus({ preventScroll: true });
  }

  function previousGroup() {
    const previous = groupHistory.pop();
    if (!previous) return;
    focusedProjects = previous.projects;
    center = previous.center;
    zoom = previous.zoom;
    closeDetail(false);
    updateFilters();
    map.focus({ preventScroll: true });
  }

  function setZoom(next, x = width / 2, y = height / 2) {
    const target = Math.max(1, Math.min(maxZoom, next));
    if (target === zoom) return;
    center[0] += (x - width / 2) / scaleX * (1 / zoom - 1 / target);
    center[1] += (y - height / 2) / scaleY * (1 / zoom - 1 / target);
    zoom = target;
    redraw();
  }

  function redraw() {
    if (!geo || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (width && height) renderMap();
    });
  }

  function updateViewContext(groups, tx, ty, sx, sy) {
    viewportProjects = groups.flatMap(group => group.map(entry => entry.project));
    const singles = groups.filter(group => group.length === 1).map(group => group[0].project);
    const clusterCount = groups.length - singles.length;
    const counts = viewportProjects.reduce((result, project) => {
      result[project.status] = (result[project.status] || 0) + 1;
      return result;
    }, {});
    const overview = !focusedProjects && zoom === 1;
    get("previous-group").hidden = groupHistory.length === 0;
    get("back-to-nepal").hidden = overview;
    get("nepal-label").hidden = !overview;
    get("view-title").textContent = focusedProjects ? "Selected group · " + focusedProjects.size + " projects"
      : overview ? "Nepal overview" : "Current map area";
    get("view-zoom").textContent = number.format(Math.round(zoom * 10) / 10) + "× zoom";
    get("view-counts").textContent = viewportProjects.length + (viewportProjects.length === 1 ? " project" : " projects")
      + " in frame · " + singles.length + (singles.length === 1 ? " individual pin" : " individual pins")
      + " · " + clusterCount + (clusterCount === 1 ? " group" : " groups");
    const placeCounts = new Map();
    for (const project of viewportProjects) {
      const places = [...project.area.matchAll(/\(([^()]+)\)/g)].map(match => match[1].trim());
      for (const place of new Set(places)) placeCounts.set(place, (placeCounts.get(place) || 0) + 1);
    }
    const places = [...placeCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([place]) => place);
    get("view-locations").textContent = (counts.operating || 0) + " operating · " + (counts.development || 0)
      + " in development" + (counts.other ? " · " + counts.other + " other status" : "")
      + (places.length && zoom >= 1.8 ? ". Locations include " + places.join(", ") + "." : "");

    if (previousView && zoom > previousView.zoom + .001) {
      revealed = new Set(singles.filter(project => previousView.grouped.has(project.id)).map(project => project.id));
      revealUntil = Date.now() + 3200;
      clearTimeout(revealTimer);
      revealTimer = setTimeout(() => {
        revealed.clear();
        markers.querySelectorAll(".newly-revealed").forEach(marker => marker.classList.remove("newly-revealed"));
      }, 3200);
      get("view-change").textContent = revealed.size
        ? "Last zoom: " + revealed.size + (revealed.size === 1 ? " project separated" : " projects separated")
          + " from groups into individual pins, outlined in amber. These are existing records."
        : "Zoomed in: groups separate as space opens up. Project names appear where there is room.";
    } else if (previousView && zoom < previousView.zoom - .001) {
      revealed.clear();
      get("view-change").textContent = "Nearby projects share a numbered marker. " + zoomHelp;
    }
    previousView = { zoom, grouped: new Set(groups.filter(group => group.length > 1).flatMap(group => group.map(entry => entry.project.id))) };
    const frame = get("locator-frame");
    const left = Math.max(0, -tx / sx), top = Math.max(0, -ty / sy);
    frame.setAttribute("x", left);
    frame.setAttribute("y", top);
    frame.setAttribute("width", Math.max(0, Math.min(geo.width, (width - tx) / sx) - left));
    frame.setAttribute("height", Math.max(0, Math.min(geo.height, (height - ty) / sy) - top));
    const key = viewportProjects.map(project => project.id).sort().join(",");
    if (inViewOnly.checked && key !== directoryKey) {
      directoryKey = key;
      renderList();
    }
  }

  function renderMap() {
    const sx = scaleX * zoom;
    const sy = scaleY * zoom;
    const insetX = Math.min(geo.width / 2, width / (2 * sx));
    const insetY = Math.min(geo.height / 2, height / (2 * sy));
    center[0] = Math.min(geo.width - insetX, Math.max(insetX, center[0]));
    center[1] = Math.min(geo.height - insetY, Math.max(insetY, center[1]));
    syncGoogleMapsView(sx);
    const tx = width / 2 - center[0] * sx;
    const ty = height / 2 - center[1] * sy;
    surface.style.transform = "matrix(" + [sx, 0, 0, sy, tx, ty].join(",") + ")";
    surface.classList.toggle("local-view", zoom >= 2);
    get("zoom-in").disabled = zoom >= maxZoom;
    get("zoom-out").disabled = zoom <= 1;

    const overviewRadius = Math.max(78, Math.min(width * .15, height * .32));
    const radius = focusedProjects ? 54 : Math.max(54, overviewRadius / zoom);
    const groups = [];
    const matched = new Set(matches);
    // Keep group membership independent of the directory's chosen sort order.
    for (const project of projects) {
      if (!matched.has(project)) continue;
      if (!project.point) continue;
      const x = project.point[0] * sx + tx;
      const y = project.point[1] * sy + ty;
      if (x < 0 || x > width || y < 0 || y > height) continue;
      const group = project === selection ? undefined : groups.find(entries =>
        entries[0].project !== selection && Math.hypot(entries[0].x - x, entries[0].y - y) < radius);
      if (group) group.push({ project, x, y });
      else groups.push([{ project, x, y }]);
    }

    // Averaging a group's pins can bring its center close to another group.
    // Merge those groups as well, so the larger count badges do not overlap.
    const groupCenter = group => [group.reduce((sum, entry) => sum + entry.x, 0) / group.length,
      group.reduce((sum, entry) => sum + entry.y, 0) / group.length];
    let merged = true;
    while (merged) {
      merged = false;
      for (let i = 0; i < groups.length && !merged; i++) {
        if (groups[i].some(entry => entry.project === selection)) continue;
        const [x, y] = groupCenter(groups[i]);
        for (let j = i + 1; j < groups.length; j++) {
          if (groups[j].some(entry => entry.project === selection)) continue;
          const [otherX, otherY] = groupCenter(groups[j]);
          if (Math.hypot(x - otherX, y - otherY) >= radius) continue;
          groups[i].push(...groups[j]);
          groups.splice(j, 1);
          merged = true;
          break;
        }
      }
    }

    updateViewContext(groups, tx, ty, sx, sy);
    const previous = document.activeElement?.dataset.marker;
    const mapRect = map.getBoundingClientRect();
    const occupied = [...document.querySelectorAll(".map-top > *, .zoom-controls, .project-detail:not([hidden])")]
      .filter(element => element.getClientRects().length).map(element => {
        const rect = element.getBoundingClientRect();
        return { x: rect.left - mapRect.left - 5, y: rect.top - mapRect.top - 5, w: rect.width + 10, h: rect.height + 10 };
      });
    const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const pinBoxes = groups.map(group => {
      const w = group.length > 1 ? 50 : 34, h = group.length > 1 ? 46 : 34;
      return { x: group.reduce((s, e) => s + e.x, 0) / group.length - w / 2,
        y: group.reduce((s, e) => s + e.y, 0) / group.length - h / 2, w, h };
    });
    const pins = document.createDocumentFragment();
    for (const group of groups) {
      const { project } = group[0];
      const count = group.length;
      const cluster = count > 1;
      const mixedTech = group.some(({ project: entry }) => entry.tech !== project.tech);
      const mixedStatus = group.some(({ project: entry }) => entry.status !== project.status);
      const marker = node("button", "marker " + (mixedTech ? "tech-mixed" : "tech-" + project.tech)
        + " " + (mixedStatus ? "status-mixed" : project.status)
        + (cluster ? " cluster" : " glyph") + (project === selection ? " selected" : "")
        + (!cluster && revealed.has(project.id) && Date.now() < revealUntil ? " newly-revealed" : ""));
      if (cluster) marker.append(node("strong", "cluster-count", count), node("small", "cluster-unit", "projects"));
      if (!cluster) marker.append(icon(technologies[project.tech][1]));
      marker.type = "button";
      marker.dataset.marker = cluster ? "group-" + project.id : project.id;
      const x = group.reduce((sum, entry) => sum + entry.x, 0) / count;
      const y = group.reduce((sum, entry) => sum + entry.y, 0) / count;
      marker.style.left = x + "px";
      marker.style.top = y + "px";
      if (!cluster && (zoom >= 2.2 || project === selection)) {
        const labelWidth = Math.min(170, Math.max(110, project.name.length * 6.5));
        for (const [side, shift] of [["right", 0], ["left", 0], ["right", -35], ["left", -35], ["right", 35], ["left", 35]]) {
          const box = { x: side === "right" ? x + 19 : x - 19 - labelWidth, y: y + shift - 13, w: labelWidth, h: 26 };
          if (box.x < 8 || box.y < 8 || box.x + box.w > width - 8 || box.y + box.h > height - 8
            || occupied.some(rect => overlaps(box, rect)) || pinBoxes.some(rect => overlaps(box, rect))) continue;
          const label = node("span", "pin-label " + side);
          label.style.width = labelWidth + "px";
          label.style.setProperty("--label-shift", shift + "px");
          if (shift) {
            const dx = side === "right" ? 19 : -19;
            const distance = Math.hypot(dx, shift);
            const leader = node("span", "label-leader");
            leader.style.left = "calc(50% + " + dx / distance * 12 + "px)";
            leader.style.top = "calc(50% + " + shift / distance * 12 + "px)";
            leader.style.width = distance - 12 + "px";
            leader.style.transform = "rotate(" + Math.atan2(shift, dx) + "rad)";
            marker.append(leader);
          }
          label.append(node("strong", "", project.name), node("small", "", capacity(project) + " · " + statusLabels[project.status]));
          marker.append(label);
          occupied.push(box);
          break;
        }
      }
      if (!cluster && !marker.querySelector(".pin-label")) {
        const label = node("span", "pin-label on-demand " + (x > width / 2 ? "left" : "right"));
        label.style.width = Math.min(210, width - 50) + "px";
        label.append(node("strong", "", project.name), node("small", "", capacity(project) + " · " + statusLabels[project.status]));
        marker.append(label);
      }
      const listMembers = cluster && count === focusedProjects?.size
        && projectFrame(group.map(entry => entry.project.point), maxZoom).zoom <= zoom + .001;
      marker.title = cluster ? (listMembers ? "List " : "Zoom into ") + count + " projects"
        : [project.name, statusLabels[project.status], capacity(project)].join(" · ");
      marker.setAttribute("aria-label", marker.title);
      marker.addEventListener("click", () => {
        if (listMembers) showGroup(group, marker);
        else if (cluster) focusGroup(group);
        else chooseProject(project, marker, false);
      });
      pins.append(marker);
    }
    markers.replaceChildren(pins);
    if (previous) {
      const active = [...markers.children].find((marker) => marker.dataset.marker === previous);
      (active ?? map).focus({ preventScroll: true });
    }
  }

  function setTerrain() {
    surface.classList.toggle("flat", !terrain);
    get("terrain-toggle").setAttribute("aria-pressed", terrain);
    get("map-mode").textContent = terrain ? "SHADED RELIEF" : "BOUNDARY MAP";
  }

  function mapInput() {
    get("zoom-in").addEventListener("click", () => setZoom(zoom * 1.55));
    get("zoom-out").addEventListener("click", () => setZoom(zoom / 1.55));
    get("reset-map").addEventListener("click", fit);
    get("back-to-nepal").addEventListener("click", fit);
    get("previous-group").addEventListener("click", previousGroup);
    get("terrain-toggle").addEventListener("click", () => { terrain = !terrain; setTerrain(); });
    map.addEventListener("dblclick", (event) => {
      if (event.target.closest("button")) return;
      const rect = map.getBoundingClientRect();
      setZoom(zoom * 2, event.clientX - rect.left, event.clientY - rect.top);
    });
    map.addEventListener("wheel", (event) => {
      if (event.ctrlKey || event.metaKey || !map.matches(":focus-within")) return;
      event.preventDefault();
      const rect = map.getBoundingClientRect();
      setZoom(zoom * Math.exp(Math.max(-160, Math.min(160, -event.deltaY)) * .004), event.clientX - rect.left, event.clientY - rect.top);
    }, { passive: false });
    map.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("button") || drag) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (event.pointerType !== "touch") map.focus({ preventScroll: true });
      map.setPointerCapture(event.pointerId);
      map.classList.add("dragging");
    });
    map.addEventListener("pointermove", (event) => {
      if (drag?.id !== event.pointerId) return;
      center[0] -= (event.clientX - drag.x) / (scaleX * zoom);
      center[1] -= (event.clientY - drag.y) / (scaleY * zoom);
      drag.x = event.clientX;
      drag.y = event.clientY;
      redraw();
    });
    map.addEventListener("lostpointercapture", () => {
      drag = null;
      map.classList.remove("dragging");
    });
    map.addEventListener("keydown", (event) => {
      const steps = { ArrowLeft: [-55, 0], ArrowRight: [55, 0], ArrowUp: [0, -55], ArrowDown: [0, 55] };
      if (event.key === "+" || event.key === "=") setZoom(zoom * 1.55);
      else if (event.key === "-") setZoom(zoom / 1.55);
      else if (event.key === "Home") fit();
      else if (steps[event.key]) {
        center[0] += steps[event.key][0] / (scaleX * zoom);
        center[1] += steps[event.key][1] / (scaleY * zoom);
        redraw();
      } else return;
      event.preventDefault();
    });
  }

  const sourcesDialog = get("sources-dialog");
  get("open-sources").addEventListener("click", () => sourcesDialog.showModal());
  get("directory-sources").addEventListener("click", () => sourcesDialog.showModal());
  get("sources-proposed-link").addEventListener("click", () => sourcesDialog.close());
  detail.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeDetail(true);
  });
  for (const project of projects) {
    project.tech ??= "hydro";
    project.searchName = searchKey(project.name);
    project.searchText = searchKey([project.name, project.river, project.area, technologies[project.tech][0], project.license].join(" "));
    if (geo && Number.isFinite(project.lon) && Number.isFinite(project.lat)) project.point = projectPoint(project.lon, project.lat);
  }
  projects.sort((a, b) => b.mw - a.mw || a.name.localeCompare(b.name));
  summary();
  renderList();
  search.addEventListener("input", updateFilters);
  technology.addEventListener("change", updateFilters);
  for (const button of sourceButtons) button.addEventListener("click", () => {
    technology.value = button.dataset.mapSource;
    updateFilters();
    fitMatchingProjects();
  });
  sort.addEventListener("change", updateFilters);
  mappedOnly.addEventListener("change", updateFilters);
  inViewOnly.addEventListener("change", () => {
    directoryKey = null;
    renderList();
    clearFilters.hidden = !search.value && filter === "all" && technology.value === "all" && !mappedOnly.checked && !inViewOnly.checked;
  });
  for (const button of statusButtons) button.addEventListener("click", () => setStatus(button.dataset.filter));
  clearFilters.addEventListener("click", () => {
    search.value = "";
    technology.value = "all";
    mappedOnly.checked = false;
    inViewOnly.checked = false;
    setStatus("all");
    search.focus();
  });
  fitResults.addEventListener("click", () => {
    fitMatchingProjects();
    if (window.matchMedia("(max-width: 740px)").matches) map.scrollIntoView({ block: "start" });
    map.focus({ preventScroll: true });
  });
  if (geo) {
    drawBasemap();
    mapInput();
    new ResizeObserver(resize).observe(map);
  } else {
    get("map-error").hidden = false;
    document.querySelectorAll(".zoom-controls button, #terrain-toggle").forEach((button) => { button.disabled = true; });
  }
  const linkedId = new URLSearchParams(window.location.search).get("project");
  const linkedProject = linkedId && projects.find((project) => project.id === linkedId);
  if (linkedProject) chooseProject(linkedProject, null, true);
})();
