import * as XLSX from 'xlsx';

/**
 * Export an array of objects to an Excel (.xlsx) file.
 *
 * @param {Object[]} data        — Array of row objects
 * @param {Object[]} columns     — [{ field, label }] to pick & rename columns
 * @param {string}   sheetName   — Excel sheet tab name  (default: "Sheet1")
 * @param {string}   fileName    — Download file name     (default: "export.xlsx")
 */
export const exportToExcel = (data, columns, sheetName = 'Sheet1', fileName = 'export.xlsx') => {
  // Build rows using only the requested columns
  const rows = data.map((item) =>
    columns.reduce((row, col) => {
      row[col.label] = item[col.field] ?? '';
      return row;
    }, {}),
  );

  const EXCEL_DATE_FMT = 'dd-mmm-yy';
  const worksheet = XLSX.utils.json_to_sheet(rows, { dateNF: EXCEL_DATE_FMT });

  // Store Date values as exact whole-day Excel serials (avoids timezone offset)
  rows.forEach((row, rowIdx) => {
    columns.forEach((col, colIdx) => {
      const val = row[col.label];
      if (val instanceof Date) {
        const cellRef = XLSX.utils.encode_cell({ r: rowIdx + 1, c: colIdx });
        const serial =
          (Date.UTC(val.getFullYear(), val.getMonth(), val.getDate()) - Date.UTC(1899, 11, 30)) /
          86400000;
        worksheet[cellRef] = { t: 'n', v: serial, z: EXCEL_DATE_FMT };
      }
    });
  });

  // Auto-size column widths based on header + data
  worksheet['!cols'] = columns.map((col) => ({
    wch: Math.max(
      col.label.length,
      ...rows.map((r) => {
        const val = r[col.label];
        if (val instanceof Date) return 11; // e.g. "19-Dec-26"
        return String(val || '').length;
      }),
      10,
    ),
  }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
};
