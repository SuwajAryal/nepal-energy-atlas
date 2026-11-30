(() => {
  "use strict";

  // These records deliberately remain separate from the operating/licensed map data.
  // Field-level provenance and source discrepancies: docs/proposed-project-sources.md.
  const bg = "https://bgjcl.com/pages/salient-features";
  const ua = "https://uahel.com.np/post/upper-arun-hydro-electric-project";
  const ik = "https://uahel.com.np/post/ikhuwa-khola-hydropower-project";
  const aiib = "https://www.aiib.org/en/projects/details/2026/proposed/nepal-dudhkoshi-storage-hydroelectric-project.html";
  const adb = "https://asiacleanenergyforum.adb.org/wp-content/uploads/2024/06/Jiwan-Acharya.pptx.pdf#page=11";
  const solar = "https://doed.gov.np/pages/appslsolar/";
  const projects = [
    {
      id: "proposed-budhigandaki", name: "Budhigandaki", tech: "hydro",
      location: "Gorkha & Dhading", mw: 1200, annualGWh: 3383,
      capacitySource: [bg, "BGJCL · generating equipment"], energySource: [bg, "BGJCL · Scenario 1"],
      stage: "Proposed · study & development", stageSource: ["https://bgjcl.com/", "BGJCL · project overview"],
      basis: "Scenario 1 design estimate; the same table gives 1,408 GWh dry-season and 1,975 GWh wet-season energy.",
      note: "Source discrepancy: BGJCL’s home page shows 3,338 GWh. This card uses the explicitly labelled Scenario 1 value of 3,383 GWh in its technical table.",
      sourceDate: "Developer pages undated; checked 30 Nov 2026."
    },
    {
      id: "proposed-upper-arun", name: "Upper Arun", tech: "hydro",
      location: "Sankhuwasabha", mw: 1063.36, annualGWh: 4531,
      capacitySource: [ua, "UAHEL · project introduction"], energySource: [ua, "UAHEL · total annual energy"],
      stage: "Preparatory works · access road under construction", stageSource: [ua, "UAHEL · ongoing activities"],
      basis: "Developer’s introductory total includes the eco-flow plant. It describes 2.36 MW of eco-flow capacity and 18 GWh of eco-flow energy.",
      note: "Source discrepancy: the older May 2021 feature list on the same page gives 4,518 GWh excluding eco-flow. The card retains the introductory total without reconciling the conflicting figures.",
      sourceDate: "Developer page undated; includes a May 2021 feature list. Checked 30 Nov 2026."
    },
    {
      id: "proposed-dudhkoshi", name: "Dudhkoshi Storage", tech: "hydro",
      location: "Khotang, Okhaldhunga & Solukhumbu", mw: 670, annualGWh: 3442,
      capacitySource: [adb, "ADB · June 2024, slide 11"], energySource: [adb, "ADB · June 2024, slide 11"],
      stage: "Proposed financing · AIIB project record", stageSource: [aiib, "AIIB · project status"],
      basis: "Historical June 2024 design estimate, attributed by ADB to DKJVCL. It gives 1,358 GWh dry-season and 2,084 GWh wet-season energy.",
      note: "This is the cited 2024 estimate, not a confirmed final design or output forecast for today. AIIB’s record lists financing as proposed and describes 600 MW main and 70 MW dam-toe powerhouses.",
      sourceDate: "Energy: June 2024. AIIB concept review: 11 Feb 2026. Checked 30 Nov 2026."
    },
    {
      id: "proposed-ikhuwa", name: "Ikhuwa Khola", tech: "hydro",
      location: "Sankhuwasabha", mw: 40, annualGWh: 230.67,
      capacitySource: [ik, "UAHEL · DPR 2024"], energySource: [ik, "UAHEL · DPR 2024 energy"],
      stage: "Preparation · generation licence application reported", stageSource: [ik, "UAHEL · ongoing activities"],
      basis: "DPR 2024 design estimate: 69.48 GWh dry-season and 161.19 GWh wet-season energy.",
      note: "The developer reports access-road preparation, additional investigations and land-acquisition steps. The page does not establish completion or commercial operation.",
      sourceDate: "DPR: 2024. Activity text undated; checked 30 Nov 2026."
    },
    {
      id: "proposed-baika", name: "Baika Grid Connected Solar Project", tech: "solar",
      location: "Dailekh", mw: 5, annualGWh: null,
      capacitySource: [solar, "DoED · application row 4"], energySource: [solar, "DoED · published register fields"],
      stage: "Listed as a survey licence application", stageSource: [solar, "DoED · application row 4"],
      basis: "The register publishes proposed capacity and application details, but no annual generation estimate.",
      note: "Promoter: Vidhyut Utpadan Company Limited. Application no. 1017. The application entry does not establish approval, financing or construction.",
      sourceDate: "Register updated 15 Oct 2026; checked 30 Nov 2026."
    },
    {
      id: "proposed-markhu", name: "Markhu Solar PV Plant", tech: "solar",
      location: "Chitlang / Markhu, Makawanpur", mw: 3.84, annualGWh: null,
      capacitySource: [solar, "DoED · application row 5"], energySource: [solar, "DoED · published register fields"],
      stage: "Listed as a survey licence application", stageSource: [solar, "DoED · application row 5"],
      basis: "The register publishes proposed capacity and application details, but no annual generation estimate.",
      note: "Promoter: Nepal Electricity Authority. Application no. 3092. No capacity-factor assumption has been used to invent annual output.",
      sourceDate: "Register updated 15 Oct 2026; checked 30 Nov 2026."
    }
  ];

  const list = document.getElementById("proposed-list");
  const buttons = [...document.querySelectorAll("[data-proposed-source]")];
  const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function citation([url, label]) {
    const a = el("a", "citation", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }
  function metric(label, value, source) {
    const block = el("div", "proposal-metric");
    const result = el("dd", value === null ? "unpublished" : "");
    result.append(el("span", "", value ?? "Not published in this source"), citation(source));
    block.append(el("dt", "", label), result);
    return block;
  }
  function render(source = "all") {
    const matches = projects.filter(project => source === "all" || project.tech === source);
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.proposedSource === source));
    document.getElementById("proposed-count").textContent = matches.length + " selected projects";
    list.replaceChildren(...matches.map(project => {
      const card = el("article", "proposal-card");
      card.id = project.id;
      const title = el("h3", "", project.name);
      title.id = project.id + "-title";
      card.setAttribute("aria-labelledby", title.id);
      const heading = el("header", "proposal-heading");
      heading.append(el("span", "proposal-tech tech-" + project.tech, project.tech === "hydro" ? "Hydropower" : "Solar"), title,
        el("p", "proposal-location", project.location));
      const values = el("dl", "proposal-values");
      values.append(metric("Planned capacity", number.format(project.mw) + " MW", project.capacitySource),
        metric("Expected annual generation", project.annualGWh === null ? null : number.format(project.annualGWh) + " GWh/year", project.energySource));
      const stage = el("div", "proposal-stage");
      stage.append(el("strong", "", "Source-reported stage"), el("p", "", project.stage), citation(project.stageSource));
      const evidence = el("details", "proposal-evidence");
      evidence.append(el("summary", "", "Estimate basis & source notes"), el("p", "", project.basis), el("p", "", project.note));
      card.append(heading, values, stage, evidence, el("p", "proposal-date", project.sourceDate));
      return card;
    }));
  }
  for (const button of buttons) button.addEventListener("click", () => render(button.dataset.proposedSource));
  render();
})();
