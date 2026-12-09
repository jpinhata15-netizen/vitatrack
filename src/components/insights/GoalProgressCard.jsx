import React, { useState } from 'react';
import { Target, Award, Calendar, TrendingDown, Edit2, Check, X, Flag } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const formatDate = (d) => {
  if (!d) return '--';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
};

const formatNum = (n, decimals = 1) => {
  if (n === null || n === undefined || isNaN(n)) return '--';
  return Number(n).toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

export function GoalProgressCard({ goal, badges = [], onGoalUpdated }) {
  const { token, updateSettings } = useAuth();
  const { showToast } = useToast();

  const [editing, setEditing] = useState(false);
  const [targetInput, setTargetInput] = useState(goal?.target_weight ? String(goal.target_weight) : '');
  const [saving, setSaving] = useState(false);

  if (!goal) return null;

  const handleSaveTarget = async (e) => {
    e.preventDefault();
    const val = parseFloat(targetInput);
    if (!val || isNaN(val) || val < 25 || val > 400) {
      return showToast('Informe um peso-alvo válido (entre 25 e 400 kg).', 'error');
    }

    setSaving(true);
    try {
      const res = await fetch('/api/insights/target-weight', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ target_weight: val })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      updateSettings({ target_weight: data.target_weight });
      showToast('Meta de peso salva com sucesso!');
      setEditing(false);
      if (onGoalUpdated) onGoalUpdated();
    } catch (err) {
      showToast(err.message || 'Erro ao salvar meta de peso.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const hasTarget = goal.target_weight !== null && goal.target_weight > 0;
  const reachedTarget = hasTarget && goal.remaining_kg !== null && goal.remaining_kg <= 0;
  const unlockedBadges = badges.filter((b) => b.unlocked);

  return (
    <div className="vt-card" style={{ marginBottom: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-primary-tint)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Target size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
              Meta de Peso, Marcos &amp; Previsão
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
              Acompanhe seu progresso rumo ao peso-alvo e conquistas intermediárias
            </p>
          </div>
        </div>

        {hasTarget && !editing && (
          <button
            type="button"
            className="vt-btn vt-btn-ghost vt-btn-sm"
            onClick={() => {
              setTargetInput(String(goal.target_weight));
              setEditing(true);
            }}
          >
            <Edit2 size={14} /> Editar meta
          </button>
        )}
      </div>

      {/* Formulário inline quando ainda não há meta ou em edição */}
      {(!hasTarget || editing) && (
        <form
          onSubmit={handleSaveTarget}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '10px',
            flexWrap: 'wrap',
            padding: '14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-primary-soft)',
            border: '1px solid var(--color-primary-light)',
            marginBottom: '16px'
          }}
        >
          <div style={{ flex: 1, minWidth: '180px' }}>
            <label className="vt-label" style={{ display: 'block', marginBottom: '6px' }}>
              Qual é o seu peso-alvo (kg)?
            </label>
            <input
              type="number"
              step="0.1"
              min="25"
              max="400"
              className="vt-input"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder={goal.current_weight ? `Ex: ${Math.max(40, Math.round(goal.current_weight - 15))}` : 'Ex: 95.0'}
              required
            />
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="submit" className="vt-btn vt-btn-primary vt-btn-sm" disabled={saving}>
              <Check size={15} /> {saving ? 'Salvando...' : 'Salvar meta'}
            </button>
            {editing && (
              <button
                type="button"
                className="vt-btn vt-btn-ghost vt-btn-sm"
                onClick={() => setEditing(false)}
              >
                <X size={15} /> Cancelar
              </button>
            )}
          </div>
        </form>
      )}

      {/* Barra de progresso rumo à meta */}
      {hasTarget && (
        <div style={{ marginBottom: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary)' }}>
              Inicial: <strong style={{ color: 'var(--color-text-main)' }}>{formatNum(goal.initial_weight)} kg</strong>
              {' → '}
              Atual: <strong style={{ color: 'var(--color-primary)' }}>{formatNum(goal.current_weight)} kg</strong>
              {' → '}
              Meta: <strong style={{ color: 'var(--color-text-main)' }}>{formatNum(goal.target_weight)} kg</strong>
            </div>
            <span className="vt-badge vt-badge-success">
              {reachedTarget ? 'Meta atingida! 🎉' : `${formatNum(goal.progress_percent, 0)}% concluído`}
            </span>
          </div>

          <div
            style={{
              height: '10px',
              backgroundColor: 'var(--color-primary-tint)',
              borderRadius: 'var(--radius-full)',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, Math.max(0, goal.progress_percent || 0))}%`,
                background: 'linear-gradient(90deg, #267058 0%, #3a8a6e 100%)',
                borderRadius: 'var(--radius-full)',
                transition: 'width 0.7s ease'
              }}
            />
          </div>

          {!reachedTarget && goal.remaining_kg !== null && (
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
              Você já eliminou <strong>{formatNum(Math.max(0, goal.lost_kg))} kg</strong>. Faltam{' '}
              <strong>{formatNum(goal.remaining_kg)} kg</strong> para chegar à sua meta.
            </p>
          )}
        </div>
      )}

      {/* Mini cards: Ritmo semanal, Previsão e Próximo Marco */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-card-muted)', border: '1px solid var(--color-gray-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
            <TrendingDown size={14} color="var(--color-primary)" /> Ritmo médio semanal
          </div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: goal.weekly_rate_kg !== null && goal.weekly_rate_kg < 0 ? 'var(--color-primary)' : 'var(--color-text-main)' }}>
            {goal.weekly_rate_kg !== null
              ? `${goal.weekly_rate_kg > 0 ? '+' : ''}${formatNum(goal.weekly_rate_kg, 2)} kg/sem`
              : 'Em cálculo'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Baseado no seu histórico
          </div>
        </div>

        <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-card-muted)', border: '1px solid var(--color-gray-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
            <Calendar size={14} color="var(--color-primary)" /> Previsão da meta
          </div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
            {reachedTarget
              ? 'Alcançada!'
              : goal.estimated_date
                ? formatDate(goal.estimated_date)
                : hasTarget
                  ? 'Continue registrando'
                  : 'Defina sua meta'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            {goal.estimated_date ? 'Mantendo o ritmo atual' : 'Estimativa dinâmica'}
          </div>
        </div>

        <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-card-muted)', border: '1px solid var(--color-gray-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
            <Flag size={14} color="var(--color-primary)" /> Próximo marco ({goal.next_milestone_label})
          </div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
            {goal.next_milestone_kg ? `${formatNum(goal.next_milestone_kg)} kg` : '--'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            {goal.next_milestone_remaining != null
              ? `Faltam ${formatNum(goal.next_milestone_remaining)} kg`
              : 'Marcos de 5 em 5 kg'}
          </div>
        </div>
      </div>

      {/* Selos de conquistas */}
      {badges.length > 0 && (
        <div style={{ paddingTop: '12px', borderTop: '1px solid var(--color-gray-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Award size={15} color="var(--color-primary)" /> Conquistas ({unlockedBadges.length}/{badges.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {badges.map((b) => (
              <span
                key={b.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 11px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  backgroundColor: b.unlocked ? 'var(--color-primary-tint)' : 'var(--color-gray-lighter)',
                  color: b.unlocked ? 'var(--color-primary)' : 'var(--color-text-muted)',
                  border: b.unlocked ? '1px solid var(--color-primary-light)' : '1px solid transparent',
                  opacity: b.unlocked ? 1 : 0.65
                }}
              >
                {b.unlocked ? '✓' : '○'} {b.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
