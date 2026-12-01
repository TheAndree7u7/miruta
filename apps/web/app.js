const SAMPLE_KEY =
  "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ";

const els = {
  routesList: document.getElementById("routes-list"),
  routeSelect: document.getElementById("route-select"),
  busId: document.getElementById("bus-id"),
  commuterKey: document.getElementById("commuter-key"),
  fillSampleBtn: document.getElementById("fill-sample-btn"),
  quoteBtn: document.getElementById("quote-btn"),
  fareForm: document.getElementById("fare-form"),
  statusBanner: document.getElementById("status-banner"),
  quoteBox: document.getElementById("quote-box"),
  quoteMemo: document.getElementById("quote-memo"),
  quoteFare: document.getElementById("quote-fare"),
  quoteSplit: document.getElementById("quote-split"),
  quoteUri: document.getElementById("quote-uri"),
  receiptsBody: document.getElementById("receipts-body"),
  statRides: document.getElementById("stat-rides"),
  statXlm: document.getElementById("stat-xlm"),
  statOperator: document.getElementById("stat-operator"),
  statTreasury: document.getElementById("stat-treasury"),
  statCommuters: document.getElementById("stat-commuters"),
};

let routes = [];
let selectedRouteCode = null;

function showStatus(message, ok = true) {
  els.statusBanner.textContent = message;
  els.statusBanner.className = `status-banner ${ok ? "ok" : "err"}`;
}

function renderRoutes() {
  els.routesList.innerHTML = "";
  els.routeSelect.innerHTML = "";

  for (const route of routes) {
    const option = document.createElement("option");
    option.value = route.code;
    option.textContent = `${route.code} · S/ ${route.farePen.toFixed(2)} (${Number(route.fareXlm).toFixed(2)} XLM)`;
    els.routeSelect.appendChild(option);

    const card = document.createElement("div");
    card.className = `route-card ${route.code === selectedRouteCode ? "selected" : ""}`;
    card.innerHTML = `
      <div class="route-top">
        <span class="route-code">${route.code}</span>
        <span class="route-fare">S/ ${route.farePen.toFixed(2)} · ${Number(route.fareXlm).toFixed(2)} XLM</span>
      </div>
      <div class="route-name">${route.name}</div>
      <div class="route-stops">${route.stops.join(" -> ")}</div>
      <div class="route-stops" style="margin-top:0.35rem;">
        Viajes hoy: <strong>${route.totalRides}</strong> · Recaudado: <strong>${route.totalCollectedXlm} XLM</strong>
      </div>
    `;
    card.addEventListener("click", () => {
      selectedRouteCode = route.code;
      els.routeSelect.value = route.code;
      renderRoutes();
    });
    els.routesList.appendChild(card);
  }

  if (selectedRouteCode) {
    els.routeSelect.value = selectedRouteCode;
  }
}

function renderReceipts(receipts) {
  if (!receipts.length) {
    els.receiptsBody.innerHTML = `
      <tr>
        <td colspan="7" class="muted center">Aun no hay pasajes liquidados en esta sesion.</td>
      </tr>
    `;
    return;
  }

  els.receiptsBody.innerHTML = receipts
    .map((r) => {
      const time = new Date(r.settledAt).toLocaleTimeString();
      const shortHash = `${r.txHash.slice(0, 8)}...${r.txHash.slice(-6)}`;
      const explorerUrl = `https://stellar.expert/explorer/testnet/tx/${r.txHash}`;
      return `
        <tr>
          <td>${time}</td>
          <td><code>${r.routeCode}</code></td>
          <td>${r.busId}</td>
          <td><code>${r.memo}</code></td>
          <td>${r.fareXlm}</td>
          <td>${r.operatorXlm} / ${r.treasuryXlm}</td>
          <td><a href="${explorerUrl}" target="_blank" rel="noreferrer">${shortHash}</a></td>
        </tr>
      `;
    })
    .join("");
}

function renderStats(stats) {
  els.statRides.textContent = String(stats.totalRides);
  els.statXlm.textContent = `${stats.totalCollectedXlm} XLM`;
  els.statOperator.textContent = `${stats.totalOperatorXlm} XLM`;
  els.statTreasury.textContent = `${stats.totalTreasuryXlm} XLM`;
  els.statCommuters.textContent = String(stats.uniqueCommuters);
}

async function refreshDashboard() {
  const [routesRes, statsRes, receiptsRes] = await Promise.all([
    fetch("/api/routes"),
    fetch("/api/stats"),
    fetch("/api/receipts"),
  ]);

  const routesData = await routesRes.json();
  const statsData = await statsRes.json();
  const receiptsData = await receiptsRes.json();

  routes = routesData.routes || [];
  if (!selectedRouteCode && routes.length) {
    selectedRouteCode = routes[0].code;
  }

  renderRoutes();
  renderStats(statsData.stats);
  renderReceipts(receiptsData.receipts || []);
}

async function requestQuote() {
  const payload = {
    routeCode: els.routeSelect.value,
    busId: els.busId.value.trim(),
    commuterPublicKey: els.commuterKey.value.trim() || undefined,
  };

  const res = await fetch("/api/fares/quote", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    showStatus(`Error al cotizar: ${data.error}`, false);
    return;
  }

  const { quote } = data;
  els.quoteMemo.textContent = quote.memo;
  els.quoteFare.textContent = `S/ ${quote.farePen.toFixed(2)} (${quote.split.fareXlm} XLM)`;
  els.quoteSplit.textContent = `${quote.split.operatorXlm} XLM / ${quote.split.treasuryXlm} XLM`;
  els.quoteUri.textContent = quote.paymentUri;
  els.quoteBox.classList.remove("hidden");
  showStatus(`Cotizacion SEP-0007 lista para ${quote.routeCode}`, true);
}

els.fillSampleBtn.addEventListener("click", () => {
  els.commuterKey.value = SAMPLE_KEY;
});

els.routeSelect.addEventListener("change", () => {
  selectedRouteCode = els.routeSelect.value;
  renderRoutes();
});

els.quoteBtn.addEventListener("click", requestQuote);

els.fareForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    routeCode: els.routeSelect.value,
    busId: els.busId.value.trim(),
    commuterPublicKey: els.commuterKey.value.trim(),
  };

  const res = await fetch("/api/fares/settle", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    showStatus(`Error al liquidar pasaje: ${data.error}`, false);
    return;
  }

  const { receipt } = data;
  showStatus(
    `Pasaje liquidado (${receipt.memo}) · Puntos acumulados: ${receipt.commuterLoyaltyPoints}`,
    true,
  );
  await requestQuote();
  await refreshDashboard();
});

els.commuterKey.value = SAMPLE_KEY;
refreshDashboard().catch((err) => {
  showStatus(`No se pudo conectar con MiRuta API: ${err.message}`, false);
});
