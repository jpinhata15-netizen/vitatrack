function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(d) {
  if (!d) return '--';
  const parts = String(d).split('-');
  if (parts.length !== 3) return d;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function fmtNum(n, dec = 1) {
  if (n === null || n === undefined || isNaN(n)) return '--';
  return Number(n).toLocaleString('pt-BR', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec
  });
}

function buildWeightSvgChart(weights, targetWeight) {
  if (!weights || weights.length < 2) {
    return `<div style="padding:24px;text-align:center;color:#687260;font-size:13px;border:1px dashed #d5dcd8;border-radius:12px;">Registre pelo menos 2 pesagens para exibir o gráfico de evolução.</div>`;
  }

  const width = 720;
  const height = 220;
  const pad = { top: 22, right: 24, bottom: 34, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = weights.map((w) => Number(w.weight));
  let minVal = Math.min(...vals);
  let maxVal = Math.max(...vals);
  if (targetWeight && targetWeight > 0) {
    minVal = Math.min(minVal, targetWeight);
    maxVal = Math.max(maxVal, targetWeight);
  }
  const margin = Math.max(1.5, (maxVal - minVal) * 0.14);
  minVal = Math.floor(minVal - margin);
  maxVal = Math.ceil(maxVal + margin);
  const range = Math.max(1, maxVal - minVal);

  const xOf = (idx) => pad.left + (idx / (weights.length - 1)) * plotW;
  const yOf = (val) => pad.top + ((maxVal - val) / range) * plotH;

  const points = weights.map((w, i) => ({
    x: xOf(i),
    y: yOf(Number(w.weight)),
    label: fmtDate(w.date),
    weight: Number(w.weight)
  }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  // Horizontal grid lines (4 ticks)
  const gridLines = [];
  for (let i = 0; i <= 3; i++) {
    const val = minVal + (range * i) / 3;
    const y = yOf(val);
    gridLines.push(`
      <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="#E8EBE9" stroke-width="1" />
      <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#687260">${val.toFixed(0)} kg</text>
    `);
  }

  // Target line
  let targetLine = '';
  if (targetWeight && targetWeight > 0) {
    const ty = yOf(targetWeight);
    targetLine = `
      <line x1="${pad.left}" y1="${ty.toFixed(1)}" x2="${width - pad.right}" y2="${ty.toFixed(1)}" stroke="#267058" stroke-width="1.5" stroke-dasharray="5 4" />
      <text x="${width - pad.right}" y="${(ty - 5).toFixed(1)}" text-anchor="end" font-size="10.5" font-weight="600" fill="#267058">Meta: ${fmtNum(targetWeight)} kg</text>
    `;
  }

  // X labels (max 6)
  const step = Math.max(1, Math.ceil(points.length / 6));
  const xLabels = points
    .filter((_, i) => i === 0 || i === points.length - 1 || i % step === 0)
    .map(
      (p) =>
        `<text x="${p.x.toFixed(1)}" y="${height - 10}" text-anchor="middle" font-size="10" fill="#687260">${p.label.slice(0, 5)}</text>`
    )
    .join('');

  const dots = points
    .map(
      (p) =>
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="#267058" stroke="#ffffff" stroke-width="1.5" />`
    )
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" style="display:block;max-height:230px;">
      <defs>
        <linearGradient id="vtArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#267058" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#267058" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${gridLines.join('')}
      ${targetLine}
      <path d="${areaPath}" fill="url(#vtArea)" />
      <path d="${linePath}" fill="none" stroke="#267058" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
      ${xLabels}
    </svg>
  `;
}

export function openVisualReportWindow(report) {
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Pop-up bloqueado pelo navegador. Permita pop-ups para abrir o relatório PDF.');
  }

  const emittedAt = new Date(report.generated_at).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const g = report.goal || {};
  const n = report.nutrition || {};
  const chartSvg = buildWeightSvgChart(report.weights, g.target_weight);

  const measRows = (report.measurements || [])
    .map(
      (m) => `
      <tr>
        <td><strong>${esc(m.label)}</strong></td>
        <td>${fmtNum(m.initial)} cm</td>
        <td><strong>${fmtNum(m.current)} cm</strong></td>
        <td style="color:${m.diff < 0 ? '#267058' : m.diff > 0 ? '#D97706' : '#687260'};font-weight:700;">
          ${m.diff > 0 ? '+' : ''}${fmtNum(m.diff)} cm (${m.percent > 0 ? '+' : ''}${fmtNum(m.percent)}%)
        </td>
      </tr>
    `
    )
    .join('');

  const weightRows = [...(report.weights || [])]
    .reverse()
    .slice(0, 15)
    .map(
      (w) => `
      <tr>
        <td>${fmtDate(w.date)}</td>
        <td><strong>${fmtNum(w.weight)} kg</strong></td>
        <td style="color:#687260;">${esc(w.notes || '—')}</td>
      </tr>
    `
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Relatório VitaTrack — ${esc(report.patient?.name)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #26332F;
      background: #F5F1E7;
      padding: 24px;
      line-height: 1.45;
    }
    .toolbar {
      max-width: 820px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      padding: 10px 18px;
      border-radius: 10px;
      border: 1px solid #d5dcd8;
      background: #fff;
      color: #26332F;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
    }
    .btn-primary {
      background: #267058;
      color: #fff;
      border-color: #267058;
    }
    .sheet {
      max-width: 820px;
      margin: 0 auto;
      background: #FFFFFF;
      border-radius: 16px;
      padding: 32px;
      box-shadow: 0 8px 30px rgba(38, 51, 47, 0.08);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #267058;
      padding-bottom: 16px;
      margin-bottom: 22px;
      gap: 16px;
    }
    .brand {
      font-size: 24px;
      font-weight: 800;
      color: #267058;
      letter-spacing: -0.03em;
    }
    .slogan { font-size: 12px; color: #687260; }
    .meta { text-align: right; font-size: 12.5px; color: #687260; }
    .meta strong { color: #26332F; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 22px;
    }
    .kpi {
      background: #FAF7F0;
      border: 1px solid #E8EBE9;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .kpi-label { font-size: 11px; color: #687260; font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em; }
    .kpi-val { font-size: 20px; font-weight: 700; color: #26332F; margin-top: 4px; }
    .kpi-sub { font-size: 11.5px; color: #267058; margin-top: 2px; font-weight: 600; }
    .section { margin-bottom: 22px; break-inside: avoid; }
    .section h2 {
      font-size: 14.5px;
      font-weight: 700;
      color: #267058;
      margin-bottom: 10px;
      padding-bottom: 4px;
      border-bottom: 1px solid #E8EBE9;
    }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th {
      text-align: left;
      padding: 8px 10px;
      background: #F2F8F5;
      color: #687260;
      font-size: 11px;
      text-transform: uppercase;
      border-bottom: 1px solid #E8EBE9;
    }
    td { padding: 8px 10px; border-bottom: 1px solid #F0F2F1; }
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #E8EBE9;
      font-size: 11px;
      color: #8E9A88;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; padding: 0; border-radius: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn" onclick="window.close()">Fechar</button>
    <button class="btn btn-primary" onclick="window.print()">Salvar em PDF / Imprimir</button>
  </div>

  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">VitaTrack</div>
        <div class="slogan">Relatório de Acompanhamento — Nutricionista / Médico</div>
      </div>
      <div class="meta">
        <div>Paciente: <strong>${esc(report.patient?.name)}</strong></div>
        <div>Período: <strong>${esc(report.period_label)}</strong></div>
        <div>Emitido em: ${esc(emittedAt)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Peso Atual</div>
        <div class="kpi-val">${fmtNum(g.current_weight)} kg</div>
        <div class="kpi-sub">Inicial: ${fmtNum(g.initial_weight)} kg</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Evolução Total</div>
        <div class="kpi-val">${g.lost_kg > 0 ? '-' : ''}${fmtNum(Math.abs(g.lost_kg || 0))} kg</div>
        <div class="kpi-sub">${g.weekly_rate_kg !== null ? `${g.weekly_rate_kg > 0 ? '+' : ''}${fmtNum(g.weekly_rate_kg, 2)} kg/sem` : 'Ritmo em cálculo'}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Média Proteína</div>
        <div class="kpi-val">${fmtNum(n.avg_protein_g)} g/dia</div>
        <div class="kpi-sub">Meta: ${fmtNum(n.protein_goal, 0)} g (${n.protein_days_met}/${n.protein_active_days}d)</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Média Água</div>
        <div class="kpi-val">${fmtNum(n.avg_water_ml, 0)} ml</div>
        <div class="kpi-sub">Meta: ${fmtNum(n.water_goal, 0)} ml (${n.water_days_met}/${n.water_active_days}d)</div>
      </div>
    </div>

    <div class="section">
      <h2>Curva de Evolução de Peso</h2>
      ${chartSvg}
    </div>

    ${
      measRows
        ? `<div class="section">
            <h2>Evolução das Medidas Corporais</h2>
            <table>
              <thead><tr><th>Região</th><th>Inicial</th><th>Atual</th><th>Variação</th></tr></thead>
              <tbody>${measRows}</tbody>
            </table>
          </div>`
        : ''
    }

    ${
      weightRows
        ? `<div class="section">
            <h2>Pesagens Recentes do Período</h2>
            <table>
              <thead><tr><th>Data</th><th>Peso</th><th>Observações</th></tr></thead>
              <tbody>${weightRows}</tbody>
            </table>
          </div>`
        : ''
    }

    <div class="footer">
      <span>VitaTrack — Sua evolução, todos os dias.</span>
      <span>Relatório informativo de acompanhamento pessoal</span>
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
