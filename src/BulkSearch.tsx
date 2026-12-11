
import { useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'
import './BulkSearch.css'

type BulkRecord = {
  id: number
  district: string
  taluk: string
  village: string
  surveyNumber: string
  subdivision: string
}

type FieldKey = keyof Omit<BulkRecord, 'id'>
type ColumnMapping = Record<FieldKey, string>

const fieldLabels: Record<FieldKey, string> = {
  district: 'District',
  taluk: 'Taluk',
  village: 'Village',
  surveyNumber: 'Survey Number',
  subdivision: 'Subdivision',
}

const aliases: Record<FieldKey, string[]> = {
  district: ['district', 'district name', 'dist'],
  taluk: ['taluk', 'taluk name', 'mandal', 'tehsil'],
  village: ['village', 'village name', 'gram', 'revenue village'],
  surveyNumber: [
    'survey number',
    'survey no',
    'survey no.',
    'surveynumber',
    'survey_number',
    'sf number',
    'sf no',
    'sf no.',
    's f number',
    's f no',
    's f no.',
    's f no number',
    'survey field number',
    'survey field no',
    'field survey number',
  ],
  subdivision: [
    'subdivision',
    'sub division',
    'sub division number',
    'subdivision number',
    'sub no',
    'sub no.',
  ],
}

const emptyMapping: ColumnMapping = {
  district: '',
  taluk: '',
  village: '',
  surveyNumber: '',
  subdivision: '',
}

let nextRecordId = 1

const createRecordId = () => nextRecordId++

const createEmptyRecord = (): BulkRecord => ({
  id: createRecordId(),
  district: '',
  taluk: '',
  village: '',
  surveyNumber: '',
  subdivision: '',
})

const normalizeHeader = (value: string) =>
  value.toLowerCase().trim().replace(/[^a-z0-9]/g, '')

const splitSurveyNumbers = (value: string): string[] => {
  const cleaned = value.trim()

  if (!cleaned || cleaned.toLowerCase() === 'nil') {
    return []
  }

  let values: string[]

  if (/[,;\n|]/.test(cleaned)) {
    values = cleaned.split(/[,;\n|]+/)
  } else if (/^\d+(?:\s+\d+)+$/.test(cleaned)) {
    values = cleaned.split(/\s+/)
  } else {
    values = [cleaned]
  }

  return values
    .map((item) => item.trim())
    .filter(
      (item) => item !== '' && item.toLowerCase() !== 'nil'
    )
}

const expandSurveyRecords = (items: BulkRecord[]): BulkRecord[] =>
  items.flatMap((record) => {
    const surveyNumbers = splitSurveyNumbers(record.surveyNumber)

    if (surveyNumbers.length <= 1) {
      return [record]
    }

    return surveyNumbers.map((surveyNumber) => ({
      ...record,
      id: createRecordId(),
      surveyNumber,
    }))
  })

const detectMapping = (headers: string[]): ColumnMapping => {
  const result = { ...emptyMapping }
  const usedColumns = new Set<string>()

  const fields: FieldKey[] = [
    'district',
    'taluk',
    'village',
    'surveyNumber',
    'subdivision',
  ]

  fields.forEach((field) => {
    const accepted = aliases[field].map(normalizeHeader)

    const foundIndex = headers.findIndex((header, index) => {
      const columnIndex = String(index)
      const normalized = normalizeHeader(header)

      const isSurveyColumn =
        field === 'surveyNumber' &&
        /^surveynumber\d*$/.test(normalized)

      return (
        !usedColumns.has(columnIndex) &&
        (accepted.includes(normalized) || isSurveyColumn)
      )
    })

    if (foundIndex !== -1) {
      result[field] = String(foundIndex)
      usedColumns.add(String(foundIndex))
    }
  })

  return result
}

const getRecordKey = (record: BulkRecord) =>
  JSON.stringify([
    record.district.trim().toLowerCase(),
    record.taluk.trim().toLowerCase(),
    record.village.trim().toLowerCase(),
    record.surveyNumber.trim().toLowerCase(),
    record.subdivision.trim().toLowerCase(),
  ])

function BulkSearch() {
  const [records, setRecords] = useState<BulkRecord[]>([
    createEmptyRecord(),
  ])

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error'>(
    'success'
  )
  const [processed, setProcessed] = useState(false)
  const [duplicateIds, setDuplicateIds] = useState<number[]>([])

  const [pendingHeaders, setPendingHeaders] = useState<string[]>([])
  const [pendingRows, setPendingRows] = useState<string[][]>([])
  const [mapping, setMapping] = useState<ColumnMapping>(emptyMapping)
  const [sourceFile, setSourceFile] = useState('')
  const [resultsSearch, setResultsSearch] = useState('')

  const clearValidation = () => {
    setProcessed(false)
    setDuplicateIds([])
    setMessage('')
    setResultsSearch('')
  }

  const updateRecord = (
    id: number,
    field: FieldKey,
    value: string
  ) => {
    setRecords((current) =>
      current.map((record) =>
        record.id === id
          ? { ...record, [field]: value }
          : record
      )
    )

    clearValidation()
  }

  const addRecord = () => {
    if (records.length >= 500) {
      setMessage('Maximum 500 records are allowed in one batch.')
      setMessageType('error')
      return
    }

    setRecords((current) => [...current, createEmptyRecord()])
    clearValidation()
  }

  const removeRecord = (id: number) => {
    setRecords((current) =>
      current.filter((record) => record.id !== id)
    )

    setDuplicateIds((current) =>
      current.filter((duplicateId) => duplicateId !== id)
    )

    setProcessed(false)
    setMessage('')
  }

  const removeDuplicateRecord = (id: number) => {
    setRecords((current) =>
      current.filter((record) => record.id !== id)
    )

    setDuplicateIds((current) =>
      current.filter((duplicateId) => duplicateId !== id)
    )

    setProcessed(false)
    setMessage(
      'Duplicate record removed. Please validate your records again.'
    )
    setMessageType('success')
  }

  const removeAllDuplicates = () => {
    const idsToRemove = new Set(duplicateIds)

    const remainingRecords = records.filter(
      (record) => !idsToRemove.has(record.id)
    )

    const removedCount = records.length - remainingRecords.length

    console.log('Before removal:', records.length)
    console.log('Duplicate IDs:', duplicateIds.length)
    console.log('Actually removed:', removedCount)
    console.log('After removal:', remainingRecords.length)

    setRecords(remainingRecords)
    setDuplicateIds([])
    setProcessed(false)

    setMessage(
      `${remainingRecords.length} records retained. ${removedCount} duplicate records removed. Please validate again.`
    )

    setMessageType('success')
  }

  const prepareImport = (
    headers: string[],
    rows: string[][],
    fileName: string
  ) => {
    const cleanedRows = rows.filter((row) =>
      row.some(
        (value) => String(value ?? '').trim() !== ''
      )
    )

    if (headers.length === 0 || cleanedRows.length === 0) {
      setMessage(
        'The uploaded file does not contain column headings or data rows.'
      )
      setMessageType('error')
      return
    }

    if (cleanedRows.length > 500) {
      setMessage(
        'Your file contains more than 500 rows. Please split it into smaller files.'
      )
      setMessageType('error')
      return
    }

    setPendingHeaders(headers)
    setPendingRows(cleanedRows)
    setMapping(detectMapping(headers))
    setSourceFile(fileName)

    clearValidation()

    setMessage(
      'File read successfully. Please check the column mapping below.'
    )
    setMessageType('success')
  }

  const handleFileUpload = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.currentTarget.files?.[0]
    const input = event.currentTarget

    if (!file) return

    const fileName = file.name.toLowerCase()

    setMessage('')
    setPendingHeaders([])
    setPendingRows([])

    try {
      if (fileName.endsWith('.csv')) {
        Papa.parse<string[]>(file, {
          header: false,
          skipEmptyLines: true,

          complete: (result) => {
            if (result.errors.length > 0) {
              setMessage(
                'Some rows could not be read. Please check your CSV file.'
              )
              setMessageType('error')
              return
            }

            const data = result.data

            if (data.length < 2) {
              setMessage(
                'Please include a heading row and at least one data row.'
              )
              setMessageType('error')
              return
            }

            const headers = data[0].map((value) =>
              String(value ?? '').trim()
            )

            const rows = data.slice(1).map((row) =>
              row.map((value) =>
                String(value ?? '').trim()
              )
            )

            prepareImport(headers, rows, file.name)
          },

          error: () => {
            setMessage('Unable to read this CSV file.')
            setMessageType('error')
          },
        })
      } else if (
        fileName.endsWith('.xlsx') ||
        fileName.endsWith('.xls')
      ) {
        const buffer = await file.arrayBuffer()

        const workbook = XLSX.read(buffer, {
          type: 'array',
        })

        const sheetName = workbook.SheetNames[0]

        if (!sheetName) {
          setMessage('No worksheet found in this Excel file.')
          setMessageType('error')
          return
        }

        const worksheet = workbook.Sheets[sheetName]

        const data = XLSX.utils.sheet_to_json<unknown[]>(
          worksheet,
          {
            header: 1,
            defval: '',
            raw: false,
          }
        )

        if (data.length < 2) {
          setMessage(
            'Please include a heading row and at least one data row.'
          )
          setMessageType('error')
          return
        }

        const headers = data[0].map((value) =>
          String(value ?? '').trim()
        )

        const rows = data.slice(1).map((row) =>
          row.map((value) =>
            String(value ?? '').trim()
          )
        )

        prepareImport(headers, rows, file.name)
      } else {
        setMessage(
          'Please upload CSV (.csv), Excel (.xlsx), or Excel (.xls).'
        )
        setMessageType('error')
      }
    } catch {
      setMessage(
        'Unable to read this file. Please check its format.'
      )
      setMessageType('error')
    } finally {
      input.value = ''
    }
  }

  const updateMapping = (
    field: FieldKey,
    value: string
  ) => {
    setMapping((current) => ({
      ...current,
      [field]: value,
    }))
  }

  // Import all columns named Survey Number, Survey Number 1, Survey Number 2, etc.
  const confirmImport = () => {
    const requiredFields: FieldKey[] = [
      'district',
      'taluk',
      'village',
      'surveyNumber',
    ]

    const missingFields = requiredFields.filter(
      (field) => mapping[field] === ''
    )

    if (missingFields.length > 0) {
      setMessage(
        `Please select a column for: ${missingFields
          .map((field) => fieldLabels[field])
          .join(', ')}.`
      )
      setMessageType('error')
      return
    }

    const selectedColumns = Object.values(mapping).filter(
      (value) => value !== ''
    )

    if (new Set(selectedColumns).size !== selectedColumns.length) {
      setMessage(
        'The same Excel column is assigned to multiple fields. Please correct the mapping.'
      )
      setMessageType('error')
      return
    }

    const surveyColumnIndexes = pendingHeaders
      .map((header, index) => ({
        header: normalizeHeader(header),
        index,
      }))
      .filter(
        (column) =>
          /^surveynumber\d*$/.test(column.header) ||
          (
            column.index === Number(mapping.surveyNumber) &&
            mapping.surveyNumber !== ''
          )
      )
      .map((column) => column.index)

    const importedRows: BulkRecord[] = pendingRows
      .flatMap((row) => {
        const district = String(
          row[Number(mapping.district)] ?? ''
        ).trim()

        const taluk = String(
          row[Number(mapping.taluk)] ?? ''
        ).trim()

        const village = String(
          row[Number(mapping.village)] ?? ''
        ).trim()

        const subdivision =
          mapping.subdivision !== ''
            ? String(row[Number(mapping.subdivision)] ?? '').trim()
            : ''

        const surveyValues = surveyColumnIndexes.flatMap(
          (columnIndex) =>
            splitSurveyNumbers(
              String(row[columnIndex] ?? '')
            )
        )

        return surveyValues.map((surveyNumber) => ({
          id: createRecordId(),
          district,
          taluk,
          village,
          surveyNumber,
          subdivision,
        }))
      })
      .filter(
        (record) =>
          record.district ||
          record.taluk ||
          record.village ||
          record.surveyNumber
      )

    if (importedRows.length === 0) {
      setMessage('No usable survey records found in this file.')
      setMessageType('error')
      return
    }

    if (importedRows.length > 500) {
      setMessage(
        `This file contains ${importedRows.length} survey records. Maximum allowed is 500. Please split the file.`
      )
      setMessageType('error')
      return
    }

    setRecords(importedRows)
    setDuplicateIds([])
    setPendingHeaders([])
    setPendingRows([])
    setProcessed(false)

    setMessage(
      `${importedRows.length} survey records imported successfully from ${sourceFile}. Please review and validate them.`
    )

    setMessageType('success')
  }

  const cancelImport = () => {
    setPendingHeaders([])
    setPendingRows([])
    setMapping(emptyMapping)

    setMessage('File import cancelled.')
    setMessageType('error')
  }

  const processRecords = () => {
    const usableRecords = records.filter(
      (record) =>
        record.district.trim() ||
        record.taluk.trim() ||
        record.village.trim() ||
        record.surveyNumber.trim() ||
        record.subdivision.trim()
    )

    if (usableRecords.length === 0) {
      setMessage('Please enter at least one land record.')
      setMessageType('error')
      setProcessed(false)
      setDuplicateIds([])
      return
    }

    const expandedRecords = expandSurveyRecords(usableRecords)

    if (expandedRecords.length > 500) {
      setMessage(
        `Your entries expand to ${expandedRecords.length} survey records. Maximum allowed is 500.`
      )

      setMessageType('error')
      setProcessed(false)
      setDuplicateIds([])
      return
    }

    const incomplete = expandedRecords.filter(
      (record) =>
        !record.district.trim() ||
        !record.taluk.trim() ||
        !record.village.trim() ||
        !record.surveyNumber.trim()
    )

    if (incomplete.length > 0) {
      setMessage(
        `${incomplete.length} record(s) have missing required fields. Please complete them.`
      )

      setMessageType('error')
      setProcessed(false)
      setDuplicateIds([])
      return
    }

    const seen = new Set<string>()
    const foundDuplicateIds: number[] = []

    expandedRecords.forEach((record) => {
      const key = getRecordKey(record)

      if (seen.has(key)) {
        foundDuplicateIds.push(record.id)
      } else {
        seen.add(key)
      }
    })

    setRecords(expandedRecords)
    setDuplicateIds(foundDuplicateIds)

    console.log('Original records:', expandedRecords.length)
    console.log('Duplicate records:', foundDuplicateIds.length)
    console.log(
      'Unique records:',
      expandedRecords.length - foundDuplicateIds.length
    )

    if (foundDuplicateIds.length > 0) {
      setMessage(
        `${foundDuplicateIds.length} duplicate record(s) found. Review them below. The first occurrence of each record is kept.`
      )

      setMessageType('error')
      setProcessed(false)
      return
    }

    setProcessed(true)

    setMessage(
      `${expandedRecords.length} records passed input validation. Government land records have not been retrieved.`
    )

    setMessageType('success')
  }

  const downloadCSVTemplate = () => {
    const csv = [
      'District,Taluk,Village,Survey Number,Subdivision',
      'Chengalpattu,Tiruporur,Muthukadu,"10, 11, 12",',
      'Coimbatore,Sulur,Example Village,25/2,',
    ].join('\n')

    const blob = new Blob(
      [csv],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'land-intelligence-bulk-template.csv'
    link.click()

    URL.revokeObjectURL(url)
  }

  const downloadExcelTemplate = () => {
    const rows = [
      [
        'District',
        'Taluk',
        'Village',
        'Survey Number',
        'Subdivision',
      ],
      [
        'Chengalpattu',
        'Tiruporur',
        'Muthukadu',
        '10, 11, 12',
        '',
      ],
      [
        'Coimbatore',
        'Sulur',
        'Example Village',
        '25/2',
        '',
      ],
    ]

    const worksheet = XLSX.utils.aoa_to_sheet(rows)
    const workbook = XLSX.utils.book_new()

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      'Land Records'
    )

    XLSX.writeFile(
      workbook,
      'land-intelligence-bulk-template.xlsx'
    )
  }

  const duplicateRecords = records.filter((record) =>
    duplicateIds.includes(record.id)
  )

  const filteredResults = useMemo(() => {
    const query = resultsSearch.trim().toLowerCase()

    if (!query) return records

    return records.filter((record) =>
      [
        record.district,
        record.taluk,
        record.village,
        record.surveyNumber,
        record.subdivision,
      ].some((value) =>
        value.toLowerCase().includes(query)
      )
    )
  }, [records, resultsSearch])

  return (
    <section className="bulk-page">
      <div className="bulk-heading">
        <div>
          <p className="eyebrow">PROPERTY RESEARCH</p>
          <h1>Bulk Land Search</h1>
          <p className="bulk-subtitle">
            Enter multiple survey records manually or upload CSV and Excel files.
          </p>
        </div>

        <div className="bulk-limit">
          <strong>{records.length} / 500</strong>
          <span>Records added</span>
        </div>
      </div>

      <div className="bulk-tools">
        <div className="bulk-tool-card">
          <div className="bulk-tool-icon">＋</div>
          <div>
            <h3>Manual Entry</h3>
            <p>Add survey details one row at a time.</p>
            <button
              className="bulk-secondary-button"
              onClick={addRecord}
            >
              + Add Row
            </button>
          </div>
        </div>

        <div className="bulk-tool-card">
          <div className="bulk-tool-icon">↑</div>
          <div>
            <h3>CSV / Excel Upload</h3>
            <p>Import up to 500 survey records.</p>
            <label className="bulk-secondary-button upload-label">
              Choose File
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileUpload}
              />
            </label>
          </div>
        </div>

        <div className="bulk-tool-card">
          <div className="bulk-tool-icon">↓</div>
          <div>
            <h3>CSV Template</h3>
            <p>Download the CSV format.</p>
            <button
              className="bulk-secondary-button"
              onClick={downloadCSVTemplate}
            >
              Download CSV
            </button>
          </div>
        </div>

        <div className="bulk-tool-card">
          <div className="bulk-tool-icon">↓</div>
          <div>
            <h3>Excel Template</h3>
            <p>Download the Excel format.</p>
            <button
              className="bulk-secondary-button"
              onClick={downloadExcelTemplate}
            >
              Download Excel
            </button>
          </div>
        </div>
      </div>

      {pendingHeaders.length > 0 && (
        <div className="bulk-table-card mapping-card">
          <div className="bulk-table-heading">
            <div>
              <h2>Smart Column Mapping</h2>
              <p>
                File: {sourceFile}. Check the detected columns before importing.
              </p>
            </div>

            <span className="bulk-count">
              {pendingRows.length} rows found
            </span>
          </div>

          <div className="mapping-fields">
            {(Object.keys(fieldLabels) as FieldKey[]).map(
              (field) => (
                <div className="mapping-field" key={field}>
                  <label htmlFor={`mapping-${field}`}>
                    {fieldLabels[field]}
                    {field !== 'subdivision' && <span> *</span>}
                  </label>

                  <select
                    id={`mapping-${field}`}
                    value={mapping[field]}
                    onChange={(event) =>
                      updateMapping(field, event.target.value)
                    }
                  >
                    <option value="">
                      -- Select Excel column --
                    </option>

                    {pendingHeaders.map((header, index) => (
                      <option
                        key={`${header}-${index}`}
                        value={String(index)}
                      >
                        {header || `Column ${index + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )
            )}
          </div>

          <p className="mapping-note">
            * Required fields. Multiple survey numbers in one cell can be separated
            using commas, semicolons or line breaks. Slash-based identifiers such
            as 1/1A are kept unchanged.
          </p>

          <h3>Data Preview</h3>

          <div className="bulk-table-scroll">
            <table className="bulk-table">
              <thead>
                <tr>
                  {pendingHeaders.map((header, index) => (
                    <th key={`${header}-${index}`}>
                      {header || `Column ${index + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {pendingRows.slice(0, 5).map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {pendingHeaders.map((_, columnIndex) => (
                      <td key={columnIndex}>
                        {row[columnIndex] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mapping-note">
            Showing up to 5 preview rows.
          </p>

          <div className="bulk-bottom-actions">
            <button
              className="bulk-secondary-button"
              onClick={cancelImport}
            >
              Cancel
            </button>

            <button
              className="search-button"
              onClick={confirmImport}
            >
              Confirm Mapping &amp; Import →
            </button>
          </div>
        </div>
      )}

      <div className="bulk-table-card">
        <div className="bulk-table-heading">
          <div>
            <h2>Survey Records</h2>
            <p>
              District, Taluk, Village and Survey Number are required.
            </p>
          </div>

          <span className="bulk-count">
            {records.length} entries
          </span>
        </div>

        <div className="bulk-table-scroll">
          <table className="bulk-table">
            <thead>
              <tr>
                <th>#</th>
                <th>District</th>
                <th>Taluk</th>
                <th>Village</th>
                <th>Survey Number</th>
                <th>Subdivision</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {records.map((record, index) => (
                <tr key={record.id}>
                  <td>{index + 1}</td>

                  <td>
                    <input
                      value={record.district}
                      placeholder="District"
                      onChange={(event) =>
                        updateRecord(
                          record.id,
                          'district',
                          event.target.value
                        )
                      }
                    />
                  </td>

                  <td>
                    <input
                      value={record.taluk}
                      placeholder="Taluk"
                      onChange={(event) =>
                        updateRecord(
                          record.id,
                          'taluk',
                          event.target.value
                        )
                      }
                    />
                  </td>

                  <td>
                    <input
                      value={record.village}
                      placeholder="Village"
                      onChange={(event) =>
                        updateRecord(
                          record.id,
                          'village',
                          event.target.value
                        )
                      }
                    />
                  </td>

                  <td>
                    <input
                      value={record.surveyNumber}
                      placeholder="Example: 1, 2, 3"
                      onChange={(event) =>
                        updateRecord(
                          record.id,
                          'surveyNumber',
                          event.target.value
                        )
                      }
                    />
                  </td>

                  <td>
                    <input
                      value={record.subdivision}
                      placeholder="Optional"
                      onChange={(event) =>
                        updateRecord(
                          record.id,
                          'subdivision',
                          event.target.value
                        )
                      }
                    />
                  </td>

                  <td>
                    <button
                      className="bulk-delete-button"
                      onClick={() => removeRecord(record.id)}
                      title="Remove row"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bulk-bottom-actions">
          <button
            className="bulk-secondary-button"
            onClick={addRecord}
            disabled={records.length >= 500}
          >
            + Add Another Record
          </button>

          <button
            className="search-button"
            onClick={processRecords}
          >
            Validate Records →
          </button>
        </div>

        {duplicateIds.length > 0 && (
          <div className="duplicate-review">
            <div className="bulk-table-heading">
              <div>
                <h2>Duplicate Review</h2>
                <p>
                  These rows match an earlier record. The first occurrence is kept.
                </p>
              </div>

              <span className="bulk-count">
                {duplicateIds.length} duplicates
              </span>
            </div>

            <div className="bulk-table-scroll">
              <table className="bulk-table">
                <thead>
                  <tr>
                    <th>District</th>
                    <th>Taluk</th>
                    <th>Village</th>
                    <th>Survey Number</th>
                    <th>Subdivision</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {duplicateRecords.map((record) => (
                    <tr key={record.id}>
                      <td>{record.district}</td>
                      <td>{record.taluk}</td>
                      <td>{record.village}</td>
                      <td>{record.surveyNumber}</td>
                      <td>{record.subdivision || '—'}</td>

                      <td>
                        <button
                          className="bulk-delete-button"
                          onClick={() =>
                            removeDuplicateRecord(record.id)
                          }
                          title="Remove this duplicate"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bulk-bottom-actions">
              <button
                className="bulk-secondary-button"
                onClick={removeAllDuplicates}
              >
                Remove All Marked Duplicates
              </button>
            </div>
          </div>
        )}

        {message && (
          <div className={`bulk-message ${messageType}`}>
            {message}
          </div>
        )}

        {processed && (
          <>
            <div className="bulk-validation-result">
              <h3>Input Validation Complete</h3>

              <p>
                {records.length} records are ready for the next integration step.
              </p>

              <p className="bulk-disclaimer">
                This confirms only that the entered fields are complete and unique.
                It does not retrieve or verify government land records or ownership.
              </p>
            </div>

            <div className="land-results-dashboard">
              <div className="land-results-heading">
                <div>
                  <p className="eyebrow">LAND INTELLIGENCE</p>
                  <h2>Land Record Results Dashboard</h2>
                  <p>
                    Your validated survey entries and their current data availability.
                  </p>
                </div>

                <span className="pending-status">
                  Government Integration Pending
                </span>
              </div>

              <div className="land-results-stats">
                <div className="land-result-stat">
                  <span>Validated Records</span>
                  <strong>{records.length}</strong>
                </div>

                <div className="land-result-stat">
                  <span>Government Records Retrieved</span>
                  <strong>0</strong>
                </div>

                <div className="land-result-stat">
                  <span>Awaiting Integration</span>
                  <strong>{records.length}</strong>
                </div>
              </div>

              <div className="land-results-notice">
                <strong>Important:</strong> These are input records, not verified
                government records. Pattadhar, Patta/Chitta, extent and land
                classification will remain pending until an authorized government
                data source is connected.
              </div>

              <div className="land-results-table-heading">
                <div>
                  <h3>Survey-wise Results</h3>
                  <p>Search your validated records below.</p>
                </div>

                <input
                  className="land-results-search"
                  value={resultsSearch}
                  onChange={(event) =>
                    setResultsSearch(event.target.value)
                  }
                  placeholder="Search district, village, survey no..."
                />
              </div>

              <div className="bulk-table-scroll">
                <table className="bulk-table land-results-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>District</th>
                      <th>Taluk</th>
                      <th>Village</th>
                      <th>Survey No.</th>
                      <th>Subdivision</th>
                      <th>Recorded Pattadhar</th>
                      <th>Patta / Chitta</th>
                      <th>Land Extent</th>
                      <th>Classification</th>
                      <th>Verification</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredResults.map((record, index) => (
                      <tr key={record.id}>
                        <td>{index + 1}</td>
                        <td>{record.district}</td>
                        <td>{record.taluk}</td>
                        <td>{record.village}</td>
                        <td>{record.surveyNumber}</td>
                        <td>{record.subdivision || '—'}</td>
                        <td>
                          <span className="data-pending">Pending</span>
                        </td>
                        <td>
                          <span className="data-pending">Pending</span>
                        </td>
                        <td>
                          <span className="data-pending">Pending</span>
                        </td>
                        <td>
                          <span className="data-pending">Pending</span>
                        </td>
                        <td>
                          <span className="not-verified">
                            Not Verified
                          </span>
                        </td>
                      </tr>
                    ))}

                    {filteredResults.length === 0 && (
                      <tr>
                        <td
                          colSpan={11}
                          className="land-results-empty"
                        >
                          No matching survey records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <p className="land-results-footnote">
                Showing {filteredResults.length} of {records.length} validated
                records. “Pending” means no government data has been retrieved.
                Recorded Pattadhar information, when available through an
                authorized source, is not by itself proof of legal ownership.
              </p>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export default BulkSearch
