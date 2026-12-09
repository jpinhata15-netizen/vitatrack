import React from 'react';
import { Flame, Droplets, UtensilsCrossed, TrendingUp, TrendingDown } from 'lucide-react';

const formatNum = (n, decimals = 0) => {
  if (n === null || n === undefined || isNaN(n)) return '0';
  return Number(n).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

export function ConsistencyCard({ streaks, weekly, waterGoal, proteinGoal }) {
  if (!streaks || !weekly) return null;

  const waterCur = weekly.current?.avg_water_ml || 0;
  const waterPrev = weekly.previous?.avg_water_ml || 0;
  const waterDiff = weekly.water_diff_ml || 0;

  const protCur = weekly.current?.avg_protein_g || 0;
  const protPrev = weekly.previous?.avg_protein_g || 0;
  const protDiff = weekly.protein_diff_g || 0;

  return (
    <div className="vt-card" style={{ marginBottom: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-warning-bg)',
            color: 'var(--color-warning)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Flame size={20} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
            Sequência de Constância &amp; Resumo Semanal
          </h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
            Seus dias seguidos na meta e comparativo dos últimos 7 dias vs semana anterior
          </p>
        </div>
      </div>

      {/* Streaks */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: '#f0f7ff',
            border: '1px solid #dbeafe',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: '#1d4ed8', marginBottom: '4px' }}>
              <Droplets size={15} /> Sequência de Água
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-main)', lineHeight: 1.1 }}>
              {streaks.water?.current || 0}{' '}
              <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                {(streaks.water?.current || 0) === 1 ? 'dia seguido' : 'dias seguidos'}
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              Recorde: <strong>{streaks.water?.best || 0} dias</strong> • Meta: {formatNum(waterGoal)} ml
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-primary-soft)',
            border: '1px solid var(--color-primary-light)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-primary)', marginBottom: '4px' }}>
              <UtensilsCrossed size={15} /> Sequência de Proteína
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-text-main)', lineHeight: 1.1 }}>
              {streaks.protein?.current || 0}{' '}
              <span style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
                {(streaks.protein?.current || 0) === 1 ? 'dia seguido' : 'dias seguidos'}
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              Recorde: <strong>{streaks.protein?.best || 0} dias</strong> • Meta: {formatNum(proteinGoal)} g
            </div>
          </div>
        </div>
      </div>

      {/* Comparativo semanal */}
      <div
        style={{
          padding: '14px 16px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--color-card-muted)',
          border: '1px solid var(--color-gray-border)'
        }}
      >
        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '10px' }}>
          Resumo dos últimos 7 dias vs semana anterior
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>Média diária de água</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
              <strong style={{ fontSize: '1.05rem', color: 'var(--color-text-main)' }}>
                {formatNum(waterCur)} ml
              </strong>
              {waterPrev > 0 && waterDiff !== 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: waterDiff > 0 ? 'var(--color-primary)' : 'var(--color-warning)'
                  }}
                >
                  {waterDiff > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  {waterDiff > 0 ? '+' : ''}
                  {formatNum(waterDiff)} ml
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              {weekly.current?.water_days_met || 0}/7 dias na meta (semana ant.: {weekly.previous?.water_days_met || 0}/7)
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>Média diária de proteína</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
              <strong style={{ fontSize: '1.05rem', color: 'var(--color-text-main)' }}>
                {formatNum(protCur, 1)} g
              </strong>
              {protPrev > 0 && protDiff !== 0 && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: protDiff > 0 ? 'var(--color-primary)' : 'var(--color-warning)'
                  }}
                >
                  {protDiff > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                  {protDiff > 0 ? '+' : ''}
                  {formatNum(protDiff, 1)} g
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              {weekly.current?.protein_days_met || 0}/7 dias na meta (semana ant.: {weekly.previous?.protein_days_met || 0}/7)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
