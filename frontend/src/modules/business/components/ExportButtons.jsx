import { useState } from 'react';
import { Download } from 'lucide-react';
import { downloadFile } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { Button } from '../../../components/Button.jsx';

/** path: (format) => '/business/reports/sales/export?...&format=csv' */
export function ExportButtons({ path, disabled }) {
  const { error } = useFeedback();
  const [busy, setBusy] = useState('');
  const save = async (format) => {
    setBusy(format);
    try { await downloadFile(path(format)); } catch (problem) { error(problem); }
    setBusy('');
  };
  return ['csv', 'pdf'].map((format) => (
    <Button key={format} variant="secondary" icon={Download} busy={busy === format} disabled={disabled || Boolean(busy)} onClick={() => save(format)}>{format.toUpperCase()}</Button>
  ));
}
