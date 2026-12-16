import { created, ok, sendFile } from '../../../core/http.js';
import { notFound } from '../../../core/errors.js';
import { sendPrivateFile } from '../../../core/uploads.js';
import * as imports from '../services/import/import.service.js';
import * as predictions from '../services/prediction.service.js';
import { exportPrediction } from '../services/export.service.js';

// Historical data import
export async function listImports(req, res) {
  const result = await imports.listImports(req.valid.query);
  ok(res, result.files, result.meta);
}
export const upload = async (req, res) => created(res, await imports.startImport(req, req.file, req.valid.body.isSample));
export const getImport = async (req, res) => ok(res, await imports.getImport(req.valid.params.id));
export const updateRow = async (req, res) =>
  ok(res, await imports.updateRow(req.valid.params.id, req.valid.params.rowId, req.valid.body));
export const commit = async (req, res) => ok(res, await imports.commitImport(req, req.valid.params.id));
export async function remove(req, res) {
  await imports.removeImport(req, req.valid.params.id);
  ok(res);
}
export const viewFile = async (req, res, next) =>
  sendPrivateFile(res, next, 'imports', await imports.importFileOf(req.valid.params.id));

// Predictions
export async function predictionPage(req, res) {
  const [prediction, readiness, models] = await Promise.all([
    predictions.latestPrediction(), predictions.dataReadiness(), predictions.listModels(),
  ]);
  ok(res, { prediction, readiness, models });
}
export const train = async (req, res) => created(res, await predictions.trainModel(req, req.valid.body));
export async function exportLatest(req, res) {
  const prediction = await predictions.latestPrediction();
  if (!prediction) throw notFound('Prediction');
  sendFile(res, await exportPrediction(prediction, req.valid.query.format));
}
