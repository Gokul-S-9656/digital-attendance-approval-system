import { letterPart } from './smoke_letter.js';
import { bluePart } from './smoke_blue.js';
import { yellowPart } from './smoke_yellow.js';

// ctx carries clients + helpers; `st` carries state (letter/form codes) between parts.
export async function run(ctx) {
  const st = {};
  await letterPart(ctx, st);
  await bluePart(ctx, st);
  await yellowPart(ctx, st);
}
