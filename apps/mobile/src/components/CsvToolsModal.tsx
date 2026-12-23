import React, { useMemo, useState } from 'react';
import {
  Alert,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius } from '@holstein/design-tokens';
import {
  AppCard,
  ErrorBanner,
  FormModal,
  LabeledInput,
  OutlineButton,
  PickerField,
} from './AppUI';
import { generateCsv, mapCsvToObjects, parseCsvText } from '../lib/csv';

export interface CsvColumnSpec {
  key: string;
  label: string;
  required?: boolean;
}

export async function shareCsvExport(
  title: string,
  columns: { key: string; label: string }[],
  rows: Record<string, unknown>[],
) {
  if (rows.length === 0) {
    Alert.alert('Nothing to export', 'No matching rows found for the current filters.');
    return;
  }
  const csv = generateCsv(columns, rows);
  await Share.share({
    title,
    message: csv,
  });
}

export function CsvImportModal({
  visible,
  title,
  columns,
  duplicateCheckKey,
  existingKeys,
  onClose,
  onImportRows,
}: {
  visible: boolean;
  title: string;
  columns: CsvColumnSpec[];
  duplicateCheckKey?: string;
  existingKeys?: Set<string>;
  onClose: () => void;
  onImportRows: (rows: Record<string, string>[]) => Promise<{
    importedCount?: number;
    skippedCount?: number;
    errors?: Array<{ row: number; message: string }>;
  }>;
}) {
  const [rawCsv, setRawCsv] = useState('');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [summaryMsg, setSummaryMsg] = useState('');

  const parsed = useMemo(() => parseCsvText(rawCsv), [rawCsv]);

  const effectiveMapping = useMemo(() => {
    const next: Record<string, string> = {};
    columns.forEach((col) => {
      if (mapping[col.key] !== undefined) {
        next[col.key] = mapping[col.key];
      } else {
        const auto = parsed.headers.find(
          (h) =>
            h.toLowerCase() === col.label.toLowerCase() ||
            h.toLowerCase() === col.key.toLowerCase(),
        );
        if (auto) next[col.key] = auto;
      }
    });
    return next;
  }, [columns, mapping, parsed.headers]);

  const validation = useMemo(() => {
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      return { validRows: [], errors: [] };
    }
    return mapCsvToObjects(
      parsed,
      effectiveMapping,
      columns.filter((c) => c.required).map((c) => c.key),
      duplicateCheckKey,
      existingKeys,
    );
  }, [parsed, effectiveMapping, columns, duplicateCheckKey, existingKeys]);

  const headerOptions = useMemo(
    () => [
      { label: '-- Ignore --', value: '' },
      ...parsed.headers.map((h) => ({ label: h, value: h })),
    ],
    [parsed.headers],
  );

  const sampleTemplate = useMemo(
    () => columns.map((c) => c.label).join(','),
    [columns],
  );

  const handleLoadTemplate = () => {
    setRawCsv(`${sampleTemplate}\n`);
    setServerErrors([]);
    setSummaryMsg('');
  };

  const handleImport = async () => {
    if (validation.validRows.length === 0) {
      Alert.alert('No valid rows', 'Paste CSV data and check column mappings first.');
      return;
    }
    setSubmitting(true);
    setServerErrors([]);
    setSummaryMsg('');
    try {
      const res = await onImportRows(validation.validRows);
      const count = res.importedCount ?? validation.validRows.length;
      const errList = res.errors ?? [];
      setServerErrors(errList);
      setSummaryMsg(
        `Imported ${count} record(s).${errList.length > 0 ? ` ${errList.length} row(s) reported errors.` : ''}`,
      );
      if (errList.length === 0 && validation.errors.length === 0) {
        setRawCsv('');
        Alert.alert('Import Complete', `${count} record(s) imported successfully.`);
        onClose();
      }
    } catch (err) {
      Alert.alert(
        'Import Failed',
        err instanceof Error ? err.message : 'Unable to import CSV rows.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const allErrors = [...validation.errors, ...serverErrors];

  return (
    <FormModal
      visible={visible}
      title={title}
      onClose={onClose}
      onSubmit={handleImport}
      submitLabel={`Import ${validation.validRows.length} Row(s)`}
      submitting={submitting}
    >
      <Text style={styles.helper}>
        Paste CSV text with header row below. Required fields:{' '}
        {columns
          .filter((c) => c.required)
          .map((c) => c.label)
          .join(', ')}
        .
      </Text>
      <OutlineButton
        label="Insert Sample Header Template"
        onPress={handleLoadTemplate}
        style={{ marginBottom: 10 }}
      />
      <LabeledInput
        label="CSV Content"
        required
        multiline
        value={rawCsv}
        onChangeText={(txt) => {
          setRawCsv(txt);
          setServerErrors([]);
          setSummaryMsg('');
        }}
        placeholder={`${sampleTemplate}\n...`}
      />

      {parsed.headers.length > 0 ? (
        <AppCard style={{ marginBottom: 12 }}>
          <Text style={styles.subHeading}>Column Mapping ({parsed.rows.length} rows detected)</Text>
          {columns.map((col) => (
            <PickerField
              key={col.key}
              label={`${col.label}${col.required ? ' (Required)' : ''}`}
              value={effectiveMapping[col.key] || ''}
              options={headerOptions}
              onSelect={(v) => setMapping((prev) => ({ ...prev, [col.key]: v }))}
            />
          ))}
        </AppCard>
      ) : null}

      {parsed.rows.length > 0 ? (
        <View style={styles.previewBox}>
          <Text style={styles.previewTitle}>
            Validation Summary: {validation.validRows.length} ready, {allErrors.length} error(s)
          </Text>
          {summaryMsg ? <Text style={styles.successMsg}>{summaryMsg}</Text> : null}
          {allErrors.slice(0, 8).map((e, i) => (
            <Text key={`${e.row}-${i}`} style={styles.errRow}>
              Row {e.row}: {e.message}
            </Text>
          ))}
        </View>
      ) : null}

      {allErrors.length > 8 ? (
        <ErrorBanner message={`Showing 8 of ${allErrors.length} row errors.`} />
      ) : null}
    </FormModal>
  );
}

const styles = StyleSheet.create({
  helper: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 10,
    lineHeight: 18,
  },
  subHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 10,
  },
  previewBox: {
    backgroundColor: '#FBF5E6',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 10,
    marginBottom: 10,
    gap: 4,
  },
  previewTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  successMsg: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success,
  },
  errRow: {
    fontSize: 12,
    color: colors.error,
  },
});
