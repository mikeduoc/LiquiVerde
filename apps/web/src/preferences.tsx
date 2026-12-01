import { useState } from 'react';
import type { Weights } from './shopping-api';

const presets = {
  Ahorro: { economic: '80', environmental: '15', social: '5' },
  Equilibrado: { economic: '50', environmental: '35', social: '15' },
  Sostenible: { economic: '20', environmental: '60', social: '20' }
};
export const defaultPreferences = presets.Equilibrado;
export const preferenceLabels = { economic: 'Económico', environmental: 'Ambiental', social: 'Social' };
type PreferencesValue = Record<keyof Weights, string>;

export function toWeights(value: PreferencesValue): Weights {
  return {
    economic: Number(value.economic) / 100, environmental: Number(value.environmental) / 100,
    social: Number(value.social) / 100
  };
}
export function Preferences({ value, onChange }: { value: PreferencesValue; onChange: (weights: PreferencesValue) => void }) {
  const [profile, setProfile] = useState<keyof typeof presets | 'Personalizado'>('Equilibrado');
  return <>
    <label>Preferencia <select value={profile} onChange={event => {
      const chosen = event.target.value as typeof profile;
      setProfile(chosen);
      if (chosen !== 'Personalizado') onChange(presets[chosen]);
    }}>
      {Object.keys(presets).map(name => <option key={name}>{name}</option>)}<option>Personalizado</option>
    </select></label>
    <div className="preference-fields">{(Object.keys(preferenceLabels) as (keyof Weights)[]).map(key =>
      <label key={key}>{preferenceLabels[key]} (%) <input type="number" required min="0" max="100" step="0.01" value={value[key]}
        onChange={event => { setProfile('Personalizado'); onChange({ ...value, [key]: event.target.value }); }} /></label>)}</div>
  </>;
}
