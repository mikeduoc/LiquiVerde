import { expect, it } from 'vitest';
import { routeFrom } from './routes';
import { defaultPreferences, toWeights, validPreferences } from './preferences';

it.each([['', 'home'], ['#/', 'home'], ['#/catalogo', 'catalog'], ['#/codigo', 'code'], ['#/lista', 'shopping']])
('resuelve la navegación %s', (hash, view) => expect(routeFrom(hash)).toEqual({ view }));
it('permite recargar una ficha por identificador y descarta rutas ajenas', () => {
  expect(routeFrom('#/producto/demo-01')).toEqual({view:'product',id:'demo-01'});
  expect(routeFrom('#/producto/../../otro')).toEqual({view:'home'});
  expect(routeFrom('#/dashboard/ajeno')).toEqual({view:'home'});
  expect(routeFrom('#/comparador')).toEqual({view:'comparison'});
  expect(routeFrom('#/dashboard')).toEqual({view:'dashboard'});
});
it('valida pesos en porcentaje antes de conservar sus fracciones', () => {
  expect(validPreferences(defaultPreferences)).toBe(true);
  expect(validPreferences({economic:'49.99',environmental:'35.01',social:'15'})).toBe(true);
  expect(validPreferences({economic:'101',environmental:'0',social:'-1'})).toBe(false);
  expect(validPreferences({economic:'',environmental:'100',social:'0'})).toBe(false);
  expect(validPreferences({economic:'20',environmental:'60',social:'15'})).toBe(false);
  expect(toWeights(defaultPreferences)).toEqual({economic:0.5,environmental:0.35,social:0.15});
});
