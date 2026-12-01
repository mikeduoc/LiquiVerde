import { useEffect, useRef, useState, type FormEvent } from 'react';
import { analyze, dimensions, type Product } from './api';
import { Substitution } from './substitution';
import { chooseSubstitute, groupKey, type Draft } from './shopping-draft';
import { AddButton, ProductTile } from './catalog-view';
import { Icon, Notice, Tag, ViewTitle, money, number, percent } from './ui';
import { CompareButton } from './comparison-selection';
import { CameraScanner } from './camera-scanner';

type Analysis = Awaited<ReturnType<typeof analyze>>;
type ProductProps = { drafts: Draft[]; setDrafts: (value: Draft[]) => void; add: (product: Product) => void; categoryName: (id: string | null) => string;
  comparison: string[]; compare: (id: string) => void };
type Target = { kind: 'id' | 'barcode'; value: string };
type Result = { state: 'loading' } | { state: 'error'; message: string } | { state: 'success'; value: Analysis };

function useAnalysis(target?: Target) {
  const [result, setResult] = useState<{ request: Target; value: Result }>();
  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    analyze(target.kind, target.value, controller.signal).then(value => {
      if (!controller.signal.aborted) setResult({ request: target, value: { state: 'success', value } });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ request: target, value: { state: 'error',
        message: error instanceof Error ? error.message : 'No se pudo consultar el producto.' } });
    });
    return () => controller.abort();
  }, [target]);
  return result?.request === target ? result?.value : { state: 'loading' } as const;
}

function Sustainability({ value }: { value: Analysis['analysis'] }) {
  const titles = { complete: 'Puntuación global', partial: 'Puntuación parcial', unavailable: 'Puntuación no disponible' };
  const labels = { economic: 'Económica', environmental: 'Ambiental', social: 'Social' };
  return <section className="surface analysis-panel" aria-labelledby="sustainability-title">
    <div className="section-heading"><h2 id="sustainability-title">Análisis de sostenibilidad</h2></div>
    <div className="analysis-summary">
      <div><span>{titles[value.status]}</span><strong>{value.score === null ? 'Desconocida' : number.format(value.score) + ' / 100'}</strong></div>
      <div className="coverage"><span>Cobertura de evidencia</span><strong>{percent.format(value.coverage)}</strong>
        <progress aria-label="Cobertura de evidencia" value={value.coverage} max={1} /></div>
    </div>
    <div className="dimension-grid">{dimensions.map((key, index) => {
      const item = value.dimensions[key];
      return <article key={key} className="dimension-card"><span className="icon-tile"><Icon name={(['wallet','leaf','chart'] as const)[index]} size={20} /></span>
        <h3>{labels[key]}</h3><strong>{item.value === null ? 'Desconocida' : number.format(item.value) + ' / 100'}</strong>
        <p>{item.explanation}</p><small>Peso {percent.format(value.weights[key])}{item.source && ' · ' + item.source}</small>
      </article>;
    })}</div>
    <details className="limitations"><summary>Cómo interpretar los indicadores</summary><ul>{value.limitations.map(item => <li key={item}>{item}</li>)}</ul></details>
  </section>;
}

function Card({ analysis, nested, ...props }: ProductProps & { analysis: Analysis; nested: boolean }) {
  const Heading = nested ? 'h2' : 'h1';
  if (analysis.origin === 'open-food-facts') {
    const product = analysis.product;
    return <>
      <article className="surface external-card">
        <Tag tone="blue">Reportado por Open Food Facts</Tag>
        <Heading>{product.attributes.name ?? 'Nombre desconocido'}</Heading>
        <dl className="product-facts">
          <div><dt>Código</dt><dd>{product.code}</dd></div><div><dt>Marca</dt><dd>{product.attributes.brand ?? 'Desconocida'}</dd></div>
          <div><dt>Envase</dt><dd>{product.attributes.quantity ?? 'Desconocido'}</dd></div><div><dt>Precio en Chile</dt><dd>Desconocido</dd></div>
        </dl>
        <p><a href={product.attributionUrl} rel="noreferrer">Ver en Open Food Facts</a> · ODbL</p>
        <p>Consultado el {new Date(product.provenance.queriedAt).toLocaleString('es-CL')}</p>
        <p>{product.provenance.limitations}</p>
        {product.attributes.ingredients && <p>Ingredientes reportados · {product.attributes.ingredients}</p>}
        {product.attributes.labelTags && <p>Etiquetas reportadas · {product.attributes.labelTags.join(', ')}</p>}
        {product.attributes.countryTags && <p>Países reportados · {product.attributes.countryTags.join(', ')}</p>}
        {Object.values(product.attributes).some(value => value === null) && <Notice>Información externa incompleta.</Notice>}
      </article>
      <Sustainability value={analysis.analysis} />
    </>;
  }
  const product = analysis.product;
  const price = product.prices[0];
  return <>
    <article className="surface product-detail">
      <ProductTile category={product.category} large />
      <div className="product-detail-copy">
        <div className="actions"><Tag>{props.categoryName(product.category)}</Tag><Tag tone="amber">{product.classification === 'simulado' ? 'Datos simulados' : product.classification}</Tag></div>
        <Heading>{product.name}</Heading>
        <p>{product.description ?? 'Descripción desconocida'}</p>
        <dl className="product-facts">
          <div><dt>Marca</dt><dd>{product.brand ?? 'Desconocida'}</dd></div>
          <div><dt>Contenido por envase</dt><dd>{number.format(product.quantity)} {product.unit}</dd></div>
          <div><dt>Precio por envase</dt><dd>{price ? money.format(price.clp) : 'Desconocido'}</dd></div>
          <div><dt>Precio comparable</dt><dd>{price?.comparable ? money.format(price.comparable.clp) + '/' + price.comparable.unit : 'Desconocido'}</dd></div>
        </dl>
        <div className="actions"><AddButton product={product} drafts={props.drafts} add={props.add} />
          <CompareButton id={product.id} name={product.name} ids={props.comparison} add={props.compare} /></div>
        <details className="limitations"><summary>Procedencia y evidencia</summary>
          <p>Producto · {product.source}</p>
          {price && <p>Precio · {price.source} · {price.observedOn ?? 'Fecha desconocida'} · {price.classification}</p>}
          <ul>{product.evidence.map(e => <li key={e.dimension}>{e.dimension === 'environment' ? 'Ambiental' : e.dimension === 'social' ? 'Social' : e.dimension}
            {' · '}{e.value ?? 'Desconocida'} · {e.classification} · {e.source}</li>)}</ul>
        </details>
      </div>
    </article>
    <Sustainability value={analysis.analysis} />
    <Substitution key={product.id} product={product} draft={props.drafts.find(row => row.productId === product.id)}
      comparison={props.comparison} compare={props.compare}
      onChoose={(result, row) => props.setDrafts(chooseSubstitute(props.drafts, result.product.id, {
        productId: row.candidate.productId, name: row.candidate.name, quantity: String(result.requested.quantity),
        unit: result.requested.unit, groupKey: groupKey(result.product.category, result.product.group, row.candidate.unit)
      }))} />
  </>;
}

function Readout({ result, nested, ...props }: ProductProps & { result?: Result; nested: boolean }) {
  if (!result || result.state === 'loading') return <Notice mode="loading">Consultando producto…</Notice>;
  if (result.state === 'error') return <Notice mode="error">{/^(?:Error HTTP|Failed to fetch|Formato)/.test(result.message)
    ? 'No se pudo completar la consulta. Intenta nuevamente.' : result.message}</Notice>;
  return <Card analysis={result.value} nested={nested} {...props} />;
}

export function ProductView({ id, ...props }: ProductProps & { id: string }) {
  const [target] = useState<Target>({ kind: 'id', value: id });
  const result = useAnalysis(target);
  return <>
    <nav aria-label="Ubicación actual" className="breadcrumb"><a href="#/catalogo">Catálogo</a><span aria-hidden="true">/</span> Producto</nav>
    {result?.state !== 'success' && <ViewTitle title="Ficha del producto" />}
    <Readout result={result} nested={false} {...props} />
  </>;
}

export function CodeView(props: ProductProps) {
  const [code, setCode] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<Target>();
  const result = useAnalysis(target);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (code.trim()) setTarget({ kind: 'barcode', value: code.trim() });
  }
  return <>
    <ViewTitle title="Consultar por código" description="Busca un alimento por el código de barras de su envase." icon="code" />
    <section className="surface code-panel">
      <span className="code-illustration" aria-hidden="true"><Icon name="code" size={64} /></span>
      <form onSubmit={submit}>
        <label>Código manual<input ref={input} required maxLength={14} value={code} placeholder="Ej. TEST-001"
          aria-describedby="code-help" onChange={event => setCode(event.target.value)} /></label>
        <p id="code-help">Conserva los ceros iniciales. Prueba con TEST-001 para consultar un producto simulado.</p>
        <button className="button button-primary" disabled={!code.trim() || (target !== undefined && result?.state === 'loading')}>
          <Icon name="search" size={18} />Consultar código
        </button>
      </form>
    </section>
    <CameraScanner onRead={value => { setCode(value); input.current?.focus(); }} />
    {target && <div className="code-result"><Readout result={result} nested {...props} /></div>}
  </>;
}
