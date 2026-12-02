// 순수 Node.js OOXML(.xlsx) 읽기·쓰기 유틸리티 (외부 패키지 의존 없음)
import fs from "fs";
import zlib from "zlib";
import { XMLParser } from "fast-xml-parser";

const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function sanitizeXmlText(value) {
    return String(value ?? "").replace(INVALID_XML_CHARS, "");
}

function escapeXml(value) {
    return sanitizeXmlText(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

/** 0-based 열 인덱스 -> Excel 열 문자 (0 -> A, 25 -> Z, 26 -> AA) */
export function colIndexToLetter(index) {
    let n = index + 1;
    let out = "";
    while (n > 0) {
        const rem = (n - 1) % 26;
        out = String.fromCharCode(65 + rem) + out;
        n = Math.floor((n - 1) / 26);
    }
    return out;
}

/** Excel 셀 좌표("AA12") -> 0-based 열 인덱스 */
export function cellRefToColIndex(ref) {
    const match = /^([A-Z]+)/i.exec(String(ref || ""));
    if (!match) return -1;
    const letters = match[1].toUpperCase();
    let col = 0;
    for (let i = 0; i < letters.length; i++) {
        col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return col - 1;
}

// ---------------------------------------------------------------------------
// 최소 ZIP 읽기/쓰기 (Node zlib 내장 deflateRaw / crc32 사용)
// ---------------------------------------------------------------------------
function buildZip(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const { name, data } of entries) {
        const nameBuf = Buffer.from(name, "utf-8");
        const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, "utf-8");
        const crc = zlib.crc32(raw) >>> 0;
        const compressed = zlib.deflateRawSync(raw);

        const local = Buffer.alloc(30 + nameBuf.length);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4); // version needed
        local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
        local.writeUInt16LE(8, 8); // deflate
        local.writeUInt16LE(0, 10);
        local.writeUInt16LE(0x5421, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(raw.length, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        local.writeUInt16LE(0, 28);
        nameBuf.copy(local, 30);

        localParts.push(local, compressed);

        const central = Buffer.alloc(46 + nameBuf.length);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(0, 12);
        central.writeUInt16LE(0x5421, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(compressed.length, 20);
        central.writeUInt32LE(raw.length, 24);
        central.writeUInt16LE(nameBuf.length, 28);
        central.writeUInt16LE(0, 30);
        central.writeUInt16LE(0, 32);
        central.writeUInt16LE(0, 34);
        central.writeUInt16LE(0, 36);
        central.writeUInt32LE(0, 38);
        central.writeUInt32LE(offset, 42);
        nameBuf.copy(central, 46);
        centralParts.push(central);

        offset += local.length + compressed.length;
    }

    const centralBuf = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralBuf, eocd]);
}

function readZip(buffer) {
    let eocdOffset = -1;
    const minOffset = Math.max(0, buffer.length - 65557);
    for (let i = buffer.length - 22; i >= minOffset; i--) {
        if (buffer.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset < 0) throw new Error("유효한 ZIP/XLSX 파일이 아닙니다 (EOCD 없음)");

    const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
    let cdOffset = buffer.readUInt32LE(eocdOffset + 16);
    const files = new Map();

    for (let i = 0; i < totalEntries; i++) {
        if (buffer.readUInt32LE(cdOffset) !== 0x02014b50) {
            throw new Error("유효한 ZIP 중앙 디렉터리가 아닙니다");
        }
        const method = buffer.readUInt16LE(cdOffset + 10);
        const compressedSize = buffer.readUInt32LE(cdOffset + 20);
        const nameLen = buffer.readUInt16LE(cdOffset + 28);
        const extraLen = buffer.readUInt16LE(cdOffset + 30);
        const commentLen = buffer.readUInt16LE(cdOffset + 32);
        const localOffset = buffer.readUInt32LE(cdOffset + 42);
        const name = buffer.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString("utf-8");

        const localNameLen = buffer.readUInt16LE(localOffset + 26);
        const localExtraLen = buffer.readUInt16LE(localOffset + 28);
        const dataStart = localOffset + 30 + localNameLen + localExtraLen;
        const payload = buffer.subarray(dataStart, dataStart + compressedSize);

        if (method === 0) files.set(name, payload);
        else if (method === 8) files.set(name, zlib.inflateRawSync(payload));
        else throw new Error(`지원하지 않는 ZIP 압축 방식: ${method}`);

        cdOffset += 46 + nameLen + extraLen + commentLen;
    }
    return files;
}

// ---------------------------------------------------------------------------
// XLSX 생성
// ---------------------------------------------------------------------------
function buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3">
    <font><sz val="10"/><color rgb="FF111827"/><name val="Malgun Gothic"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Malgun Gothic"/></font>
    <font><b/><sz val="10"/><color rgb="FF2E5A44"/><name val="Malgun Gothic"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2E5A44"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF0FDF4"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE5E7EB"/></left>
      <right style="thin"><color rgb="FFE5E7EB"/></right>
      <top style="thin"><color rgb="FFE5E7EB"/></top>
      <bottom style="thin"><color rgb="FFE5E7EB"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1" applyBorder="1" applyFont="1">
      <alignment vertical="top" wrapText="1"/>
    </xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1" applyBorder="1" applyFill="1" applyFont="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyAlignment="1" applyBorder="1" applyFill="1" applyFont="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

/**
 * 시트 배열을 받아 .xlsx Buffer 를 생성한다.
 * @param {Array<{name: string, headers: string[], rows: any[][], colWidths?: number[], freezeHeader?: boolean, autoFilter?: boolean}>} sheets
 */
export function buildXlsx(sheets) {
    if (!Array.isArray(sheets) || sheets.length === 0) {
        throw new Error("최소 1개 이상의 시트가 필요합니다");
    }

    const sharedStrings = [];
    const sharedIndex = new Map();
    let totalStringRefs = 0;

    function internString(str) {
        const clean = sanitizeXmlText(str);
        totalStringRefs++;
        if (sharedIndex.has(clean)) return sharedIndex.get(clean);
        const idx = sharedStrings.length;
        sharedStrings.push(clean);
        sharedIndex.set(clean, idx);
        return idx;
    }

    function encodeCell(colIdx, rowNum, value, styleIdx) {
        const ref = `${colIndexToLetter(colIdx)}${rowNum}`;
        if (value === null || value === undefined || value === "") {
            return `<c r="${ref}" s="${styleIdx}"/>`;
        }
        if (typeof value === "boolean") {
            return `<c r="${ref}" t="b" s="${styleIdx}"><v>${value ? 1 : 0}</v></c>`;
        }
        if (typeof value === "number" && Number.isFinite(value)) {
            return `<c r="${ref}" s="${styleIdx}"><v>${value}</v></c>`;
        }
        const sIdx = internString(value);
        return `<c r="${ref}" t="s" s="${styleIdx}"><v>${sIdx}</v></c>`;
    }

    const sheetEntries = [];
    const workbookSheetsXml = [];
    const workbookRelsXml = [];
    const contentTypeOverrides = [];

    sheets.forEach((sheet, idx) => {
        const sheetNum = idx + 1;
        const headers = sheet.headers || [];
        const rows = sheet.rows || [];
        const freezeHeader = sheet.freezeHeader !== false;
        const autoFilter = sheet.autoFilter !== false && headers.length > 0;
        const safeName = sanitizeXmlText(sheet.name || `Sheet${sheetNum}`).slice(0, 31);

        const colsXml = (sheet.colWidths || headers.map(() => 20))
            .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
            .join("");

        const rowXmlParts = [];
        if (headers.length > 0) {
            const cells = headers.map((h, cIdx) => encodeCell(cIdx, 1, String(h), 1)).join("");
            rowXmlParts.push(`<row r="1" ht="26" customHeight="1">${cells}</row>`);
        }

        rows.forEach((row, rIdx) => {
            const rowNum = (headers.length > 0 ? 2 : 1) + rIdx;
            const colCount = Math.max(headers.length, row.length);
            const cells = [];
            for (let cIdx = 0; cIdx < colCount; cIdx++) {
                cells.push(encodeCell(cIdx, rowNum, row[cIdx], 0));
            }
            rowXmlParts.push(`<row r="${rowNum}">${cells.join("")}</row>`);
        });

        const totalRows = (headers.length > 0 ? 1 : 0) + rows.length;
        const lastCol = colIndexToLetter(Math.max(0, headers.length - 1));
        const viewXml = freezeHeader
            ? `<sheetViews><sheetView${idx === 0 ? ' tabSelected="1"' : ""} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
            : `<sheetViews><sheetView${idx === 0 ? ' tabSelected="1"' : ""} workbookViewId="0"/></sheetViews>`;

        const filterXml = autoFilter
            ? `<autoFilter ref="A1:${lastCol}${Math.max(1, totalRows)}"/>`
            : "";

        const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${viewXml}
  <sheetFormatPr defaultRowHeight="18"/>
  ${colsXml ? `<cols>${colsXml}</cols>` : ""}
  <sheetData>${rowXmlParts.join("")}</sheetData>
  ${filterXml}
</worksheet>`;

        sheetEntries.push({ name: `xl/worksheets/sheet${sheetNum}.xml`, data: worksheetXml });
        workbookSheetsXml.push(`<sheet name="${escapeXml(safeName)}" sheetId="${sheetNum}" r:id="rId${sheetNum}"/>`);
        workbookRelsXml.push(
            `<Relationship Id="rId${sheetNum}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetNum}.xml"/>`
        );
        contentTypeOverrides.push(
            `<Override PartName="/xl/worksheets/sheet${sheetNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
        );
    });

    const stylesRid = `rId${sheets.length + 1}`;
    const stringsRid = `rId${sheets.length + 2}`;

    const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalStringRefs}" uniqueCount="${sharedStrings.length}">
  ${sharedStrings.map((s) => `<si><t xml:space="preserve">${escapeXml(s)}</t></si>`).join("")}
</sst>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheetsXml.join("")}</sheets>
</workbook>`;

    const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRelsXml.join("\n  ")}
  <Relationship Id="${stylesRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="${stringsRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  ${contentTypeOverrides.join("\n  ")}
</Types>`;

    return buildZip([
        { name: "[Content_Types].xml", data: contentTypes },
        { name: "_rels/.rels", data: rootRels },
        { name: "xl/workbook.xml", data: workbookXml },
        { name: "xl/_rels/workbook.xml.rels", data: workbookRels },
        { name: "xl/styles.xml", data: buildStylesXml() },
        { name: "xl/sharedStrings.xml", data: sharedStringsXml },
        ...sheetEntries,
    ]);
}

export function writeXlsxFile(filePath, sheets) {
    fs.writeFileSync(filePath, buildXlsx(sheets));
}

// ---------------------------------------------------------------------------
// XLSX 파싱
// ---------------------------------------------------------------------------
const xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    trimValues: false,
    parseTagValue: false,
    isArray: (name) => ["sheet", "Relationship", "si", "r", "row", "c"].includes(name),
});

function extractTextNode(node) {
    if (node === null || node === undefined) return "";
    if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") {
        return String(node);
    }
    if (typeof node === "object" && "#text" in node) {
        return String(node["#text"] ?? "");
    }
    return "";
}

function parseSharedStrings(xmlText) {
    if (!xmlText) return [];
    const doc = xmlParser.parse(xmlText);
    const items = doc?.sst?.si || [];
    return items.map((si) => {
        if ("t" in si) return extractTextNode(si.t);
        if (Array.isArray(si.r)) return si.r.map((run) => extractTextNode(run.t)).join("");
        return "";
    });
}

function parseCellValue(cell, sharedStrings) {
    const type = cell["@_t"] || "";
    if (type === "s") {
        const idx = Number(extractTextNode(cell.v));
        return Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : "";
    }
    if (type === "inlineStr") {
        const isNode = cell.is;
        if (!isNode) return "";
        if ("t" in isNode) return extractTextNode(isNode.t);
        if (Array.isArray(isNode.r)) return isNode.r.map((run) => extractTextNode(run.t)).join("");
        return "";
    }
    if (type === "b") {
        const raw = extractTextNode(cell.v).trim();
        return raw === "1" || raw.toLowerCase() === "true" ? "TRUE" : "FALSE";
    }
    if ("v" in cell) return extractTextNode(cell.v);
    return "";
}

/**
 * .xlsx Buffer 를 파싱해 시트별 헤더/행 배열을 반환한다.
 * @returns {Array<{name: string, headers: string[], rows: string[][], objects: Record<string, string>[]}>}
 */
export function parseXlsx(buffer) {
    const files = readZip(buffer);
    const workbookBuf = files.get("xl/workbook.xml");
    const relsBuf = files.get("xl/_rels/workbook.xml.rels");
    if (!workbookBuf || !relsBuf) {
        throw new Error("XLSX 내부 workbook.xml 또는 workbook.xml.rels 를 찾을 수 없습니다");
    }

    const wbDoc = xmlParser.parse(workbookBuf.toString("utf-8"));
    const relsDoc = xmlParser.parse(relsBuf.toString("utf-8"));
    const sharedStringsBuf = files.get("xl/sharedStrings.xml");
    const sharedStrings = sharedStringsBuf ? parseSharedStrings(sharedStringsBuf.toString("utf-8")) : [];

    const targetByRid = new Map();
    for (const rel of relsDoc?.Relationships?.Relationship || []) {
        const target = String(rel["@_Target"] || "").replace(/^\/?/, "");
        targetByRid.set(rel["@_Id"], target.startsWith("xl/") ? target : `xl/${target}`);
    }

    const results = [];
    for (const sheetMeta of wbDoc?.workbook?.sheets?.sheet || []) {
        const name = String(sheetMeta["@_name"] || "");
        const rid = sheetMeta["@_r:id"];
        const targetPath = targetByRid.get(rid);
        const sheetBuf = targetPath ? files.get(targetPath) : null;
        if (!sheetBuf) continue;

        const sheetDoc = xmlParser.parse(sheetBuf.toString("utf-8"));
        const rawRows = sheetDoc?.worksheet?.sheetData?.row || [];
        const matrix = [];

        for (const r of rawRows) {
            const cells = r.c || [];
            if (cells.length === 0) continue;
            const rowArr = [];
            let nextFallbackCol = 0;
            for (const c of cells) {
                const colIdx = c["@_r"] ? cellRefToColIndex(c["@_r"]) : nextFallbackCol;
                const safeCol = colIdx >= 0 ? colIdx : nextFallbackCol;
                while (rowArr.length <= safeCol) rowArr.push("");
                rowArr[safeCol] = parseCellValue(c, sharedStrings);
                nextFallbackCol = safeCol + 1;
            }
            if (rowArr.some((v) => String(v).trim() !== "")) {
                matrix.push(rowArr);
            }
        }

        const headers = (matrix[0] || []).map((h) => String(h).trim());
        const rows = matrix.slice(1).map((r) => headers.map((_, i) => (r[i] !== undefined ? String(r[i]) : "")));
        const objects = rows.map((r, rowIdx) => {
            const obj = { _rowNumber: rowIdx + 2 };
            headers.forEach((h, i) => {
                if (h) obj[h] = r[i] ?? "";
            });
            return obj;
        });

        results.push({ name, headers, rows, objects });
    }
    return results;
}

export function readXlsxFile(filePath) {
    return parseXlsx(fs.readFileSync(filePath));
}
