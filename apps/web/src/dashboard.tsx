import { type HistoryEntry } from './local-storage';
import { Result } from './shopping';
import type { ShoppingResult } from './shopping-api';
import { Notice, Tag, ViewTitle, money, number, percent } from './ui';

type Feasible = Extract<ShoppingResult, { status: 'feasible' }>;
const methodology = 'liquiverde-mckp-v1';
const signedMoney = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', signDisplay: 'exceptZero' });
const signedPoints = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const date = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

export function summarizeHistory(history: HistoryEntry[]) {
  const feasible = history.flatMap(({ result }) => result.status === 'feasible' ? [result] : []);
  const current = feasible.filter(result => result.methodology === methodology && result.classification === 'simulado');
  const comparable = current.filter(result => result.comparableOriginalCost !== null && result.saving !== null);
  const original = comparable.reduce((sum, result) => sum + result.comparableOriginalCost!, 0);
  const optimized = comparable.reduce((sum, result) => sum + result.optimizedCost, 0);
  const savings = comparable.reduce((sum, result) => sum + result.saving!, 0);
  const omitted = current.filter(result => result.omittedOriginalCost !== null);
  function mean(key: keyof Feasible['impact']) {
    const known = current.map(result => result.impact[key]).filter(item => item.differencePoints !== null && item.pairedCoverage > 0);
    return { count: known.length,
      points: known.length ? known.reduce((sum, item) => sum + item.differencePoints!, 0) / known.length : null,
      coverage: known.length ? known.reduce((sum, item) => sum + item.pairedCoverage, 0) / known.length : null };
  }
  return { feasible: feasible.length, comparable: comparable.length, excluded: history.length - comparable.length,
    original, optimized, savings, rate: original > 0 ? savings / original : null,
    increased: comparable.filter(result => result.saving! < 0).length,
    avoided: omitted.length ? omitted.reduce((sum, result) => sum + result.omittedOriginalCost!, 0) : null,
    environmental: mean('environmental'), social: mean('social') };
}

export function Dashboard({ entries, remove, clear, recover }: {
  entries: HistoryEntry[]; remove: (id: string) => void; clear: () => void; recover: (entry: HistoryEntry) => void;
}) {
  const summary = summarizeHistory(entries);
  const scale = Math.max(summary.original, summary.optimized, 1);
  return <>
    <ViewTitle title="Dashboard" description="Consulta el ahorro estimado y la evidencia de tus optimizaciones guardadas." icon="chart">
      <a href="#/lista" className="button button-secondary">Ir a mi lista</a>
    </ViewTitle>
    <p className="muted">Simulaciones de planificación con datos del catálogo. Los valores no representan compras realizadas.</p>
    {!entries.length ? <Notice>Tu historial está vacío. Optimiza una lista y elige Guardar optimización para empezar.</Notice> : <>
      <dl className="dashboard-metrics">
        <div className="surface"><dt>Optimizaciones guardadas</dt><dd>{entries.length}</dd><small>{summary.feasible} factibles</small></div>
        <div className="surface"><dt>Ahorro neto estimado</dt><dd>{summary.comparable ? signedMoney.format(summary.savings) : 'Desconocido'}</dd>
          <small>{summary.rate === null ? 'Porcentaje no disponible' : percent.format(summary.rate)} · {summary.increased} con aumento de costo</small></div>
        <div className="surface"><dt>Gasto evitado por omisión</dt><dd>{summary.avoided === null ? 'Desconocido' : money.format(summary.avoided)}</dd>
          <small>Registrado por separado</small></div>
      </dl>
      <section className="surface dashboard-section" aria-labelledby="cost-chart">
        <h2 id="cost-chart">Costos comparables acumulados</h2>
        <p>{summary.comparable} registros incluidos · {summary.excluded} excluidos por inviabilidad o falta de comparabilidad.</p>
        {summary.comparable > 0 && <dl className="cost-chart">
          {([['Costo original', summary.original], ['Costo optimizado', summary.optimized]] as const).map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd>{money.format(value)} <span className="cost-track" aria-hidden="true">
              <span style={{ width: (100 * value / scale) + '%' }} /></span></dd></div>)}
        </dl>}
      </section>
      <div className="impact-grid">{(['environmental','social'] as const).map(key => {
        const impact = summary[key];
        return <section className="dimension-card" key={key}><h2>{key === 'environmental' ? 'Ambiental' : 'Social'}</h2>
          <strong>{impact.points === null ? 'Diferencia desconocida' : signedPoints.format(impact.points) + ' puntos'}</strong>
          <p>Media de {impact.count} optimizaciones con pares comparables.</p>
          <p>{impact.coverage === null ? 'Cobertura desconocida' : 'Cobertura comparable media · ' + percent.format(impact.coverage)}</p>
        </section>;
      })}</div>
      <section className="surface dashboard-section" aria-labelledby="history-title">
        <div className="section-heading"><h2 id="history-title">Historial de optimizaciones</h2>
          <button className="button button-secondary" type="button" onClick={clear}>Limpiar historial</button></div>
        <ol className="history-list">
          {entries.map(entry => <li key={entry.id}>
            <div className="section-heading"><strong><time dateTime={entry.calculatedAt}>{date.format(new Date(entry.calculatedAt))}</time></strong>
              <Tag tone={entry.result.status === 'feasible' ? 'green' : 'amber'}>{entry.result.status === 'feasible' ? 'Factible' : 'Inviable'}</Tag></div>
            <p>{entry.request.needs.length} {entry.request.needs.length === 1 ? 'necesidad' : 'necesidades'} · Presupuesto {money.format(entry.request.budget)}
              {entry.result.status === 'feasible' && entry.result.saving !== null && ' · Ahorro estimado ' + signedMoney.format(entry.result.saving)}</p>
            <details><summary>Ver resultado guardado</summary>
              <p>Preferencias · {number.format(entry.request.weights.economic * 100)} % económico · {number.format(entry.request.weights.environmental * 100)} % ambiental
                {' · '}{number.format(entry.request.weights.social * 100)} % social</p>
              <Result result={entry.result} />
            </details>
            <div className="actions history-actions">
              <button className="button button-secondary" type="button" onClick={() => recover(entry)}>Recuperar lista</button>
              <button className="button button-quiet" type="button" onClick={() => remove(entry.id)}>Eliminar registro</button>
            </div>
          </li>)}
        </ol>
      </section>
    </>}
  </>;
}
