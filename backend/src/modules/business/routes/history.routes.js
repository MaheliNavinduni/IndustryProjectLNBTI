import { Router } from 'express';
import { receiveFile } from '../../../core/uploads.js';
import { uploadLimit } from '../../../middleware/rateLimit.js';
import { idParam, validate } from '../../../middleware/validate.js';
import { requirePermission } from '../../admin/middleware/auth.js';
import * as history from '../controllers/history.controller.js';
import { exportSchema, importListSchema, rowParams, rowSchema, trainSchema, uploadSchema } from '../validation/business.validation.js';

export const historyRoutes = Router();

const importer = requirePermission('history.import');
const predictor = requirePermission('predictions.manage');

historyRoutes.get('/imports', importer, validate({ query: importListSchema }), history.listImports);
historyRoutes.post('/imports', importer, uploadLimit, receiveFile('file', 10), validate({ body: uploadSchema }), history.upload);
historyRoutes.get('/imports/:id', importer, validate({ params: idParam }), history.getImport);
historyRoutes.get('/imports/:id/file', importer, validate({ params: idParam }), history.viewFile);
historyRoutes.put('/imports/:id/rows/:rowId', importer, validate({ params: rowParams, body: rowSchema }), history.updateRow);
historyRoutes.post('/imports/:id/commit', importer, validate({ params: idParam }), history.commit);
historyRoutes.delete('/imports/:id', importer, validate({ params: idParam }), history.remove);

historyRoutes.get('/predictions', predictor, history.predictionPage);
historyRoutes.post('/predictions', predictor, validate({ body: trainSchema }), history.train);
historyRoutes.get('/predictions/export', predictor, validate({ query: exportSchema }), history.exportLatest);
