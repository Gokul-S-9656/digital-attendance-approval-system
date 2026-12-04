import { Router } from 'express';
import { lists } from './routes_lists.js';
import { apps } from './routes_apps.js';
import { forms } from './routes_forms.js';
import { edits } from './routes_edit.js';

// Mounted at /api behind requireAuth. Each route enforces its own role/ownership checks.
export const api = Router();
api.use(lists);
api.use(forms);
api.use(edits);
api.use(apps);
