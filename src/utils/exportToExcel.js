import ExcelJS from 'exceljs';

/**
 * Export an array of objects to an Excel (.xlsx) file.
 *
 * @param {Object[]} data        — Array of row objects
 * @param {Object[]} columns     — [{ field, label }] to pick & rename columns
 * @param {string}   sheetName   — Excel sheet tab name  (default: "Sheet1")
 * @param {string}   fileName    — Download file name     (default: "export.xlsx")
 */
export const exportToExcel = async (
  data,
  columns,
  sheetName = 'Sheet1',
  fileName = 'export.xlsx',
) => {
  const EXCEL_DATE_FMT = 'dd-mmm-yy';
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  // Define headers & auto-sized column widths
  worksheet.columns = columns.map((col) => {
    const maxDataLen = data.reduce((max, item) => {
      const val = item[col.field];
      const len = val instanceof Date ? 11 : String(val ?? '').length;
      return Math.max(max, len);
    }, 0);

    return {
      header: col.label,
      key: col.field,
      width: Math.max(col.label.length, maxDataLen, 10),
    };
  });

  // Add rows, normalizing Date values to UTC midnight (avoids timezone offset)
  data.forEach((item) => {
    const rowValues = {};
    columns.forEach((col) => {
      const val = item[col.field] ?? '';
      rowValues[col.field] =
        val instanceof Date
          ? new Date(Date.UTC(val.getFullYear(), val.getMonth(), val.getDate()))
          : val;
    });

    const row = worksheet.addRow(rowValues);
    columns.forEach((col, colIdx) => {
      if (item[col.field] instanceof Date) {
        row.getCell(colIdx + 1).numFmt = EXCEL_DATE_FMT;
      }
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

