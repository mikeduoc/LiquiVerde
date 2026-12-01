import { useState } from 'react';
import type { Weights } from './shopping-api';

const presets = {
  Ahorro: { economic: '80', environmental: '15', social: '5' },
  Equilibrado: { economic: '50', environmental: '35', social: '15' },
  Sostenible: { economic: '20', environmental: '60', social: '20' }
};
export const defaultPreferences = presets.Equilibrado;
export const preferenceLabels = { economic: 'Económico', environmental: 'Ambiental', social: 'Social' };
export type PreferencesValue = Record<keyof Weights, string>;

export function toWeights(value: PreferencesValue): Weights {
  return {
    economic: Number(value.economic) / 100, environmental: Number(value.environmental) / 100,
    social: Number(value.social) / 100
  };
}
export function validPreferences(value: PreferencesValue) {
  const values = Object.values(value);
  return values.every(text => /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(text) && Number(text) >= 0 && Number(text) <= 100) &&
    Math.abs(values.reduce((sum, text) => sum + Number(text), 0) - 100) <= 1e-7;
}
export function Preferences({ value, onChange }: { value: PreferencesValue; onChange: (weights: PreferencesValue) => void }) {
  const [custom, setCustom] = useState<PreferencesValue>();
  const names = Object.keys(presets) as (keyof typeof presets)[];
  const profile = custom === value ? 'Personalizado' : names.find(name =>
    (Object.keys(preferenceLabels) as (keyof Weights)[]).every(key => value[key] === presets[name][key])) ?? 'Personalizado';
  return <>
    <label>Preferencia <select value={profile} onChange={event => {
      const chosen = event.target.value as typeof profile;
      setCustom(chosen === 'Personalizado' ? value : undefined);
      if (chosen !== 'Personalizado') onChange(presets[chosen]);
    }}>
      {Object.keys(presets).map(name => <option key={name}>{name}</option>)}<option>Personalizado</option>
    </select></label>
    <div className="preference-fields">{(Object.keys(preferenceLabels) as (keyof Weights)[]).map(key =>
      <label key={key}>{preferenceLabels[key]} (%) <input type="number" required min="0" max="100" step="0.01" value={value[key]} aria-invalid={!validPreferences(value)}
        onChange={event => { const next = { ...value, [key]: event.target.value }; setCustom(next); onChange(next); }} /></label>)}</div>
  </>;
}
