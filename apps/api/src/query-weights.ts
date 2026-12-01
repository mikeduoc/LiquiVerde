import { BadRequestException } from '@nestjs/common';
import { defaults, dimensions, validWeights, type Weights } from './scoring';

export function weightsFrom(query: Record<string, unknown>): Weights {
  if (Object.keys(query).length === 0) return { ...defaults };
  const valid = Object.keys(query).length === 3 && dimensions.every(key => {
    const value = query[key];
    return typeof value === 'string' && /^(?:0(?:\.\d{1,16})?|1(?:\.0{1,16})?)$/.test(value);
  });
  if (!valid) throw new BadRequestException('Indique economic, environmental y social con decimales entre 0 y 1.');
  const weights = { economic: Number(query.economic), environmental: Number(query.environmental), social: Number(query.social) };
  if (!validWeights(weights)) throw new BadRequestException('La suma de pesos debe ser 1.');
  return weights;
}
