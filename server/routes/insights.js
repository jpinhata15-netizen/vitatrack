import express from 'express';
import { db } from '../db.js';
import { authenticateToken } from '../auth.js';

const router = express.Router();

function formatDateISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().split('T')[0];
}

function daysBetween(startStr, endStr) {
  const s = new Date(`${startStr}T00:00:00Z`).getTime();
  const e = new Date(`${endStr}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((e - s) / 86400000));
}

function computeStreaks(dailyMap, goal, todayStr) {
  if (!goal || goal <= 0) {
    return { current: 0, best: 0 };
  }

  // Current streak: starts from today if reached, otherwise from yesterday
  let current = 0;
  let cursor = (dailyMap[todayStr] || 0) >= goal ? todayStr : addDays(todayStr, -1);

  for (let i = 0; i < 90; i++) {
    if ((dailyMap[cursor] || 0) >= goal) {
      current++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // Best streak in the last 60 days
  let best = current;
  let running = 0;
  for (let i = 59; i >= 0; i--) {
    const dStr = addDays(todayStr, -i);
    if ((dailyMap[dStr] || 0) >= goal) {
      running++;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }

  return { current, best };
}

function computeGoalStats(weights, settings) {
  const targetWeight = settings?.target_weight != null ? Number(settings.target_weight) : null;

  if (!weights || weights.length === 0) {
    const initW = settings?.initial_weight != null ? Number(settings.initial_weight) : null;
    return {
      initial_weight: initW,
      current_weight: initW,
      target_weight: targetWeight,
      first_date: settings?.tracking_start_date || null,
      last_date: null,
      lost_kg: 0,
      remaining_kg: initW && targetWeight ? Number(Math.max(0, initW - targetWeight).toFixed(1)) : null,
      progress_percent: 0,
      weekly_rate_kg: null,
      estimated_date: null,
      next_milestone_kg: initW ? Number((initW - 5).toFixed(1)) : null,
      next_milestone_label: '-5 kg',
      next_milestone_remaining: 5,
      milestones_reached: 0
    };
  }

  const first = weights[0];
  const last = weights[weights.length - 1];
  const initialWeight = Number(first.weight);
  const currentWeight = Number(last.weight);
  const lostKg = Number((initialWeight - currentWeight).toFixed(1)); // positive = weight lost

  const totalDays = daysBetween(first.date, last.date);
  let weeklyRateKg = null;
  if (totalDays >= 3 && weights.length >= 2) {
    // Negative means losing weight per week (e.g., -1.2 kg/sem)
    weeklyRateKg = Number((((currentWeight - initialWeight) / totalDays) * 7).toFixed(2));
  }

  let remainingKg = null;
  let progressPercent = 0;
  let estimatedDate = null;

  if (targetWeight && targetWeight > 0) {
    const totalToLose = initialWeight - targetWeight;
    remainingKg = Number(Math.max(0, currentWeight - targetWeight).toFixed(1));

    if (totalToLose > 0) {
      progressPercent = Number(
        Math.min(100, Math.max(0, ((initialWeight - currentWeight) / totalToLose) * 100)).toFixed(1)
      );
    } else if (currentWeight <= targetWeight) {
      progressPercent = 100;
    }

    if (remainingKg > 0 && weeklyRateKg !== null && weeklyRateKg < -0.05) {
      const weeksNeeded = remainingKg / Math.abs(weeklyRateKg);
      const daysNeeded = Math.round(weeksNeeded * 7);
      if (daysNeeded > 0 && daysNeeded <= 1825) {
        estimatedDate = addDays(last.date, daysNeeded);
      }
    }
  }

  // Milestones every 5 kg lost from initial weight
  const milestonesReached = lostKg > 0 ? Math.floor(lostKg / 5) : 0;
  const nextStep = (milestonesReached + 1) * 5;
  const nextMilestoneWeight = Number((initialWeight - nextStep).toFixed(1));
  const nextMilestoneRemaining = Number(Math.max(0, currentWeight - nextMilestoneWeight).toFixed(1));

  return {
    initial_weight: Number(initialWeight.toFixed(1)),
    current_weight: Number(currentWeight.toFixed(1)),
    target_weight: targetWeight ? Number(targetWeight.toFixed(1)) : null,
    first_date: first.date,
    last_date: last.date,
    lost_kg: lostKg,
    remaining_kg: remainingKg,
    progress_percent: progressPercent,
    weekly_rate_kg: weeklyRateKg,
    estimated_date: estimatedDate,
    next_milestone_kg: nextMilestoneWeight,
    next_milestone_label: `-${nextStep} kg`,
    next_milestone_remaining: nextMilestoneRemaining,
    milestones_reached: milestonesReached
  };
}

// PUT /api/insights/target-weight — quick update for target weight
router.put('/target-weight', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const { target_weight } = req.body;

  const parsed = target_weight !== null && target_weight !== '' ? parseFloat(target_weight) : null;
  if (parsed !== null && (isNaN(parsed) || parsed < 25 || parsed > 400)) {
    return res.status(400).json({ error: 'Informe um peso-alvo válido (entre 25 e 400 kg).' });
  }

  const clean = parsed ? Number(parsed.toFixed(1)) : null;

  try {
    await db.execute({
      sql: 'UPDATE user_settings SET target_weight = ? WHERE user_id = ?',
      args: [clean, userId]
    });
    return res.json({ message: 'Meta de peso atualizada com sucesso!', target_weight: clean });
  } catch (err) {
    console.error('Erro ao salvar meta de peso:', err);
    return res.status(500).json({ error: 'Erro ao salvar meta de peso.' });
  }
});

// GET /api/insights/summary — Goal + Milestones + Forecast + Streaks + Weekly Summary
router.get('/summary', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const todayStr = req.query.date && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : formatDateISO(new Date());
  const cutoff60 = addDays(todayStr, -60);

  try {
    const [settingsRes, weightsRes, waterDailyRes, proteinDailyRes] = await Promise.all([
      db.execute({ sql: 'SELECT * FROM user_settings WHERE user_id = ?', args: [userId] }),
      db.execute({
        sql: 'SELECT date, weight FROM weight_entries WHERE user_id = ? ORDER BY date ASC, time ASC, created_at ASC',
        args: [userId]
      }),
      db.execute({
        sql: `SELECT date, SUM(amount_ml) as total
              FROM water_entries
              WHERE user_id = ? AND date >= ?
              GROUP BY date`,
        args: [userId, cutoff60]
      }),
      db.execute({
        sql: `SELECT date, ROUND(SUM(calculated_protein), 1) as total
              FROM protein_entries
              WHERE user_id = ? AND date >= ?
              GROUP BY date`,
        args: [userId, cutoff60]
      })
    ]);

    const settings = settingsRes.rows[0] || {};
    const weights = weightsRes.rows;
    const goalStats = computeGoalStats(weights, settings);

    const currentWeight = goalStats.current_weight;
    const waterGoal =
      currentWeight && currentWeight > 0
        ? Math.round(currentWeight * 35)
        : Number(settings.water_goal) || 2500;
    const proteinGoal = Number(settings.protein_goal) || 150;

    const waterMap = {};
    for (const r of waterDailyRes.rows) waterMap[r.date] = Number(r.total || 0);

    const proteinMap = {};
    for (const r of proteinDailyRes.rows) proteinMap[r.date] = Number(r.total || 0);

    const waterStreak = computeStreaks(waterMap, waterGoal, todayStr);
    const proteinStreak = computeStreaks(proteinMap, proteinGoal, todayStr);

    // Weekly summary: current 7 days (today-6..today) vs previous 7 days (today-13..today-7)
    const calcWeekMetrics = (startOffset, endOffset) => {
      let waterSum = 0;
      let waterDays = 0;
      let waterMet = 0;
      let protSum = 0;
      let protDays = 0;
      let protMet = 0;

      for (let i = startOffset; i >= endOffset; i--) {
        const dStr = addDays(todayStr, -i);
        const wVal = waterMap[dStr] || 0;
        const pVal = proteinMap[dStr] || 0;
        if (wVal > 0) {
          waterSum += wVal;
          waterDays++;
        }
        if (wVal >= waterGoal) waterMet++;
        if (pVal > 0) {
          protSum += pVal;
          protDays++;
        }
        if (pVal >= proteinGoal) protMet++;
      }

      return {
        avg_water_ml: waterDays > 0 ? Math.round(waterSum / waterDays) : 0,
        water_days_met: waterMet,
        water_active_days: waterDays,
        avg_protein_g: protDays > 0 ? Number((protSum / protDays).toFixed(1)) : 0,
        protein_days_met: protMet,
        protein_active_days: protDays
      };
    };

    const currentWeek = calcWeekMetrics(6, 0);
    const previousWeek = calcWeekMetrics(13, 7);

    // Badges / achievements
    const badges = [
      { id: 'loss-5', label: '-5 kg', unlocked: goalStats.lost_kg >= 5 },
      { id: 'loss-10', label: '-10 kg', unlocked: goalStats.lost_kg >= 10 },
      { id: 'loss-15', label: '-15 kg', unlocked: goalStats.lost_kg >= 15 },
      { id: 'loss-20', label: '-20 kg', unlocked: goalStats.lost_kg >= 20 },
      { id: 'water-3', label: '3d água', unlocked: waterStreak.best >= 3 },
      { id: 'water-7', label: '7d água', unlocked: waterStreak.best >= 7 },
      { id: 'prot-3', label: '3d proteína', unlocked: proteinStreak.best >= 3 },
      { id: 'prot-7', label: '7d proteína', unlocked: proteinStreak.best >= 7 }
    ];

    return res.json({
      date: todayStr,
      water_goal: waterGoal,
      protein_goal: proteinGoal,
      goal: goalStats,
      streaks: {
        water: waterStreak,
        protein: proteinStreak
      },
      weekly: {
        current: currentWeek,
        previous: previousWeek,
        water_diff_ml: currentWeek.avg_water_ml - previousWeek.avg_water_ml,
        protein_diff_g: Number((currentWeek.avg_protein_g - previousWeek.avg_protein_g).toFixed(1))
      },
      badges
    });
  } catch (err) {
    console.error('Erro ao gerar resumo de insights:', err);
    return res.status(500).json({ error: 'Erro ao carregar resumo de evolução e constância.' });
  }
});

// GET /api/insights/report?days=30|90|all — Data bundle for Visual PDF Report
router.get('/report', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const daysParam = req.query.days || '30';
  const todayStr = req.query.date && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
    ? req.query.date
    : formatDateISO(new Date());

  const daysNum = daysParam === 'all' ? null : Math.max(7, Math.min(365, parseInt(daysParam, 10) || 30));
  const startDateStr = daysNum ? addDays(todayStr, -(daysNum - 1)) : null;

  try {
    const [userRes, settingsRes, weightsRes, measRes, waterRes, proteinRes] = await Promise.all([
      db.execute({ sql: 'SELECT name, email FROM users WHERE id = ?', args: [userId] }),
      db.execute({ sql: 'SELECT * FROM user_settings WHERE user_id = ?', args: [userId] }),
      db.execute({
        sql: 'SELECT date, weight, notes FROM weight_entries WHERE user_id = ? ORDER BY date ASC, time ASC, created_at ASC',
        args: [userId]
      }),
      db.execute({
        sql: 'SELECT date, abdomen, waist, arm, thigh, hip, notes FROM body_measurements WHERE user_id = ? ORDER BY date ASC, created_at ASC',
        args: [userId]
      }),
      startDateStr
        ? db.execute({
            sql: 'SELECT date, SUM(amount_ml) as total FROM water_entries WHERE user_id = ? AND date >= ? GROUP BY date ORDER BY date ASC',
            args: [userId, startDateStr]
          })
        : db.execute({
            sql: 'SELECT date, SUM(amount_ml) as total FROM water_entries WHERE user_id = ? GROUP BY date ORDER BY date ASC',
            args: [userId]
          }),
      startDateStr
        ? db.execute({
            sql: 'SELECT date, ROUND(SUM(calculated_protein), 1) as total FROM protein_entries WHERE user_id = ? AND date >= ? GROUP BY date ORDER BY date ASC',
            args: [userId, startDateStr]
          })
        : db.execute({
            sql: 'SELECT date, ROUND(SUM(calculated_protein), 1) as total FROM protein_entries WHERE user_id = ? GROUP BY date ORDER BY date ASC',
            args: [userId]
          })
    ]);

    const user = userRes.rows[0] || {};
    const settings = settingsRes.rows[0] || {};
    const allWeights = weightsRes.rows;
    const periodWeights = startDateStr ? allWeights.filter((w) => w.date >= startDateStr) : allWeights;
    const chartWeights = periodWeights.length >= 2 ? periodWeights : allWeights;

    const goalStats = computeGoalStats(allWeights, settings);
    const currentWeight = goalStats.current_weight;
    const waterGoal =
      currentWeight && currentWeight > 0
        ? Math.round(currentWeight * 35)
        : Number(settings.water_goal) || 2500;
    const proteinGoal = Number(settings.protein_goal) || 150;

    // Measurements diff (first vs latest overall or in period)
    const allMeas = measRes.rows;
    const parts = [
      { key: 'abdomen', label: 'Abdômen' },
      { key: 'waist', label: 'Cintura' },
      { key: 'arm', label: 'Braço' },
      { key: 'thigh', label: 'Coxa' },
      { key: 'hip', label: 'Quadril' }
    ];
    const measurementsSummary = parts
      .map(({ key, label }) => {
        const vals = allMeas.filter((m) => m[key] != null && Number(m[key]) > 0);
        if (vals.length === 0) return null;
        const firstVal = Number(vals[0][key]);
        const lastVal = Number(vals[vals.length - 1][key]);
        const diff = Number((lastVal - firstVal).toFixed(1));
        const pct = firstVal > 0 ? Number(((diff / firstVal) * 100).toFixed(1)) : 0;
        return {
          label,
          initial: firstVal,
          current: lastVal,
          diff,
          percent: pct,
          first_date: vals[0].date,
          last_date: vals[vals.length - 1].date
        };
      })
      .filter(Boolean);

    const waterTotals = waterRes.rows.map((r) => Number(r.total || 0));
    const avgWater = waterTotals.length > 0
      ? Math.round(waterTotals.reduce((a, b) => a + b, 0) / waterTotals.length)
      : 0;
    const waterDaysMet = waterTotals.filter((v) => v >= waterGoal).length;

    const proteinTotals = proteinRes.rows.map((r) => Number(r.total || 0));
    const avgProtein = proteinTotals.length > 0
      ? Number((proteinTotals.reduce((a, b) => a + b, 0) / proteinTotals.length).toFixed(1))
      : 0;
    const proteinDaysMet = proteinTotals.filter((v) => v >= proteinGoal).length;

    const periodStartWeight = chartWeights.length > 0 ? Number(chartWeights[0].weight) : null;
    const periodEndWeight = chartWeights.length > 0 ? Number(chartWeights[chartWeights.length - 1].weight) : null;
    const periodVariation =
      periodStartWeight !== null && periodEndWeight !== null
        ? Number((periodEndWeight - periodStartWeight).toFixed(1))
        : null;

    return res.json({
      generated_at: new Date().toISOString(),
      period_label: daysNum ? `Últimos ${daysNum} dias` : 'Todo o período',
      period_start: startDateStr || goalStats.first_date,
      period_end: todayStr,
      patient: {
        name: user.name || 'Usuário VitaTrack',
        email: user.email || '',
        personal_goal: settings.personal_goal || ''
      },
      goal: goalStats,
      period_weight_variation: periodVariation,
      weights: chartWeights,
      measurements: measurementsSummary,
      nutrition: {
        protein_goal: proteinGoal,
        avg_protein_g: avgProtein,
        protein_active_days: proteinTotals.length,
        protein_days_met: proteinDaysMet,
        water_goal: waterGoal,
        avg_water_ml: avgWater,
        water_active_days: waterTotals.length,
        water_days_met: waterDaysMet
      }
    });
  } catch (err) {
    console.error('Erro ao gerar dados do relatório:', err);
    return res.status(500).json({ error: 'Erro ao gerar relatório visual.' });
  }
});

export default router;
