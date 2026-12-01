export function addComparison(ids: string[], id: string) {
  return ids.length < 4 && !ids.includes(id) ? [...ids, id] : ids;
}

export function CompareButton({ id, name, ids, add }: { id: string; name: string; ids: string[]; add: (id: string) => void }) {
  const selected = ids.includes(id);
  return <button type="button" className="button button-secondary" onClick={() => add(id)}
    disabled={selected || ids.length >= 4} aria-label={(selected ? 'En comparación: ' : 'Comparar ') + name}>
    {selected ? 'En comparación' : ids.length === 4 ? 'Comparador lleno' : 'Comparar'}
  </button>;
}
