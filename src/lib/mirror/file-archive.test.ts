import assert from "node:assert/strict";
import { describe, it } from "node:test";
import JSZip from "jszip";
import { fileExtension, translateDocument, translatedName } from "./translate-file.ts";

const signal = () => new AbortController().signal;
const translate = async (phrases: string[]) => phrases.map((phrase) => `[RU] ${phrase}`);

async function zippedFile(name: string, entries: Record<string, string | Uint8Array>): Promise<File> {
  const zip = new JSZip();
  for (const [path, value] of Object.entries(entries)) zip.file(path, value);
  const bytes = await zip.generateAsync({ type: "uint8array" });
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([buffer], name, { type: "application/zip" });
}

async function openZip(blob: Blob): Promise<JSZip> {
  return JSZip.loadAsync(new Uint8Array(await blob.arrayBuffer()));
}

describe("document format routing", () => {
  it("recognizes FB2.ZIP and rejects unrelated ZIP archives", () => {
    assert.equal(fileExtension("novel.FB2.ZIP"), "fb2zip");
    assert.equal(fileExtension("photos.zip"), null);
    assert.equal(fileExtension("notes.rtf"), "rtf");
  });

  it("keeps the original extension in translated filenames", () => {
    assert.equal(translatedName("book.fb2.zip", "ru"), "book.ru.fb2.zip");
    assert.equal(translatedName("report.docx", "ru"), "report.ru.docx");
  });
});

describe("format-preserving archive translation", () => {
  it("translates DOCX text while preserving styles, relationships and image bytes", async () => {
    const image = new Uint8Array([0, 1, 2, 3, 254, 255]);
    const file = await zippedFile("sample.docx", {
      "[Content_Types].xml": "<Types/>",
      "_rels/.rels": "<Relationships><Relationship Id=\"rId1\" Target=\"word/document.xml\"/></Relationships>",
      "word/document.xml": "<w:document xmlns:w=\"urn:w\"><w:body><w:p><w:pPr><w:jc w:val=\"center\"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Hello document</w:t></w:r></w:p></w:body></w:document>",
      "word/styles.xml": "<w:styles><w:style w:styleId=\"Heading1\"/></w:styles>",
      "word/media/image1.png": image,
    });

    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const archive = await openZip(result.blob);
    const document = await archive.file("word/document.xml")!.async("string");

    assert.equal(result.filename, "sample.ru.docx");
    assert.equal(result.blob.type, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    assert.match(document, /\[RU\] Hello document/);
    assert.match(document, /w:val="center"/);
    assert.match(document, /<w:b\/>/);
    assert.equal(await archive.file("word/styles.xml")!.async("string"), "<w:styles><w:style w:styleId=\"Heading1\"/></w:styles>");
    assert.deepEqual(new Uint8Array(await archive.file("word/media/image1.png")!.async("uint8array")), image);
  });

  it("translates XLSX shared strings but leaves formulas, values and workbook assets intact", async () => {
    const chart = new Uint8Array([9, 8, 7, 6]);
    const file = await zippedFile("budget.xlsx", {
      "[Content_Types].xml": "<Types/>",
      "xl/workbook.xml": "<workbook><sheets><sheet name=\"Budget\" sheetId=\"1\"/></sheets></workbook>",
      "xl/sharedStrings.xml": "<sst><si><t>Revenue</t></si></sst>",
      "xl/worksheets/sheet1.xml": "<worksheet><sheetData><row r=\"1\"><c r=\"A1\" t=\"s\"><v>0</v></c><c r=\"B1\"><f>SUM(B2:B4)</f><v>42</v></c></row></sheetData></worksheet>",
      "xl/styles.xml": "<styleSheet><numFmts count=\"0\"/></styleSheet>",
      "xl/media/chart1.png": chart,
    });

    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const archive = await openZip(result.blob);
    const strings = await archive.file("xl/sharedStrings.xml")!.async("string");
    const sheet = await archive.file("xl/worksheets/sheet1.xml")!.async("string");

    assert.equal(result.filename, "budget.ru.xlsx");
    assert.match(strings, /\[RU\] Revenue/);
    assert.match(sheet, /SUM\(B2:B4\)/);
    assert.match(sheet, /<v>42<\/v>/);
    assert.equal(await archive.file("xl/styles.xml")!.async("string"), "<styleSheet><numFmts count=\"0\"/></styleSheet>");
    assert.deepEqual(new Uint8Array(await archive.file("xl/media/chart1.png")!.async("uint8array")), chart);
  });

  it("translates EPUB metadata and chapter text while preserving the cover image", async () => {
    const cover = new Uint8Array([255, 216, 1, 2, 3, 255]);
    const file = await zippedFile("novel.epub", {
      mimetype: "application/epub+zip",
      "META-INF/container.xml": "<container/>",
      "OEBPS/content.opf": "<package xmlns:dc=\"urn:dc\"><metadata><dc:title>Novel title</dc:title></metadata></package>",
      "OEBPS/chapter1.xhtml": "<html><body><h1>Chapter one</h1><p>Opening paragraph.</p></body></html>",
      "OEBPS/images/cover.jpg": cover,
    });

    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const archive = await openZip(result.blob);
    const metadata = await archive.file("OEBPS/content.opf")!.async("string");
    const chapter = await archive.file("OEBPS/chapter1.xhtml")!.async("string");

    assert.equal(result.filename, "novel.ru.epub");
    assert.match(metadata, /\[RU\] Novel title/);
    assert.match(chapter, /\[RU\] Chapter one/);
    assert.match(chapter, /\[RU\] Opening paragraph\./);
    assert.deepEqual(new Uint8Array(await archive.file("OEBPS/images/cover.jpg")!.async("uint8array")), cover);
    assert.equal(await archive.file("mimetype")!.async("string"), "application/epub+zip");
  });

  it("translates FB2 inside FB2.ZIP and preserves the embedded illustration", async () => {
    const illustration = new Uint8Array([4, 3, 2, 1]);
    const file = await zippedFile("story.fb2.zip", {
      "story.fb2": "<FictionBook><body><section><title><p>Story title</p></title><p>Once upon a time.</p></section></body></FictionBook>",
      "images/picture.png": illustration,
    });

    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const archive = await openZip(result.blob);
    const fb2 = await archive.file("story.fb2")!.async("string");

    assert.equal(result.filename, "story.ru.fb2.zip");
    assert.match(fb2, /\[RU\] Story title/);
    assert.match(fb2, /\[RU\] Once upon a time\./);
    assert.deepEqual(new Uint8Array(await archive.file("images/picture.png")!.async("uint8array")), illustration);
  });

  it("translates PPTX slide and notes while preserving charts, relationships and media", async () => {
    const chart = new Uint8Array([11, 22, 33, 44, 55]);
    const file = await zippedFile("presentation.pptx", {
      "[Content_Types].xml": "<Types/>",
      "_rels/.rels": "<Relationships/>",
      "ppt/presentation.xml": "<p:presentation><p:sldIdLst/></p:presentation>",
      "ppt/slides/slide1.xml": "<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Quarterly results</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>",
      "ppt/notesSlides/notesSlide1.xml": "<p:notes><a:p><a:r><a:t>Speaker notes</a:t></a:r></a:p></p:notes>",
      "ppt/charts/chart1.xml": "<c:chartSpace><c:title><c:tx><c:rich><a:p><a:r><a:t>Sales chart</a:t></a:r></a:p></c:rich></c:tx></c:title></c:chartSpace>",
      "ppt/media/chart.png": chart,
      "ppt/slideLayouts/slideLayout1.xml": "<p:sldLayout type=\"title\"/>",
    });

    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const archive = await openZip(result.blob);
    const slide = await archive.file("ppt/slides/slide1.xml")!.async("string");
    const notes = await archive.file("ppt/notesSlides/notesSlide1.xml")!.async("string");
    const chartXml = await archive.file("ppt/charts/chart1.xml")!.async("string");

    assert.equal(result.filename, "presentation.ru.pptx");
    assert.match(slide, /\[RU\] Quarterly results/);
    assert.match(notes, /\[RU\] Speaker notes/);
    assert.match(chartXml, /\[RU\] Sales chart/);
    assert.equal(await archive.file("ppt/slideLayouts/slideLayout1.xml")!.async("string"), "<p:sldLayout type=\"title\"/>");
    assert.deepEqual(new Uint8Array(await archive.file("ppt/media/chart.png")!.async("uint8array")), chart);
  });

  it("translates ODT, ODS and ODP content while preserving mimetype, styles and embedded assets", async () => {
    const image = new Uint8Array([90, 80, 70, 60, 50]);
    const cases = [
      {
        name: "notes.odt",
        mime: "application/vnd.oasis.opendocument.text",
        content: "<office:document-content><office:body><office:text><text:p>Meeting notes</text:p></office:text></office:body></office:document-content>",
      },
      {
        name: "ledger.ods",
        mime: "application/vnd.oasis.opendocument.spreadsheet",
        content: "<office:document-content><office:body><office:spreadsheet><table:table><table:table-row><table:table-cell><text:p>Net revenue</text:p></table:table-cell></table:table-row></table:table></office:spreadsheet></office:body></office:document-content>",
      },
      {
        name: "slides.odp",
        mime: "application/vnd.oasis.opendocument.presentation",
        content: "<office:document-content><office:body><office:presentation><draw:page><draw:frame><draw:text-box><text:p>Opening slide</text:p></draw:text-box></draw:frame></draw:page></office:presentation></office:body></office:document-content>",
      },
    ];

    for (const item of cases) {
      const file = await zippedFile(item.name, {
        mimetype: item.mime,
        "content.xml": item.content,
        "styles.xml": "<office:document-styles><style:style style:name=\"Title\"/></office:document-styles>",
        "meta.xml": "<office:document-meta><dc:title>Original metadata</dc:title></office:document-meta>",
        "Pictures/image1.png": image,
      });
      const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
      const archive = await openZip(result.blob);
      const content = await archive.file("content.xml")!.async("string");

      assert.equal(result.filename, item.name.replace(/\.(odt|ods|odp)$/i, ".ru.$1"));
      assert.match(content, /\[RU\]/);
      assert.equal(await archive.file("mimetype")!.async("string"), item.mime);
      assert.equal(await archive.file("styles.xml")!.async("string"), "<office:document-styles><style:style style:name=\"Title\"/></office:document-styles>");
      assert.equal(await archive.file("meta.xml")!.async("string"), "<office:document-meta><dc:title>Original metadata</dc:title></office:document-meta>");
      assert.deepEqual(new Uint8Array(await archive.file("Pictures/image1.png")!.async("uint8array")), image);
    }
  });

  it("translates a standalone FB2 file without converting it to TXT or ZIP", async () => {
    const file = new File(
      ["<?xml version=\"1.0\"?><FictionBook><description><title-info><book-title>Standalone story</book-title></title-info></description><body><section><p>Chapter text.</p></section></body></FictionBook>"],
      "standalone.fb2",
      { type: "application/xml" },
    );
    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const output = await result.blob.text();

    assert.equal(result.filename, "standalone.ru.fb2");
    assert.equal(result.blob.type, "application/x-fictionbook+xml;charset=utf-8");
    assert.match(output, /\[RU\] Standalone story/);
    assert.match(output, /\[RU\] Chapter text\./);
    assert.match(output, /<FictionBook>/);
  });

  it("processes a larger EPUB with many chapters and preserves a large cover byte-for-byte", async () => {
    const cover = Uint8Array.from({ length: 1024 * 1024 }, (_, index) => (index * 31) % 256);
    const entries: Record<string, string | Uint8Array> = {
      mimetype: "application/epub+zip",
      "META-INF/container.xml": "<container/>",
      "OEBPS/content.opf": "<package><metadata><dc:title>Long test book</dc:title></metadata></package>",
      "OEBPS/images/cover.jpg": cover,
    };
    for (let chapter = 1; chapter <= 24; chapter += 1) {
      entries[`OEBPS/chapter${chapter}.xhtml`] =
        `<html><body><h1>Chapter ${chapter}</h1><p>${"A paragraph with enough words for a realistic archive translation test. ".repeat(8)}</p></body></html>`;
    }
    const file = await zippedFile("large-test.epub", entries);
    const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
    const archive = await openZip(result.blob);

    assert.equal(result.filename, "large-test.ru.epub");
    assert.equal(result.fragments, 26);
    for (const chapter of [1, 12, 24]) {
      const xml = await archive.file(`OEBPS/chapter${chapter}.xhtml`)!.async("string");
      assert.match(xml, new RegExp(`\\[RU\\] Chapter ${chapter}`));
    }
    assert.deepEqual(new Uint8Array(await archive.file("OEBPS/images/cover.jpg")!.async("uint8array")), cover);
    assert.equal(await archive.file("mimetype")!.async("string"), "application/epub+zip");
    assert.equal(Object.keys(archive.files).filter((name) => name.endsWith(".xhtml")).length, 24);
  });

  it("translates macro-enabled Office files while preserving VBA project bytes and package assets", async () => {
    const vba = new Uint8Array([0, 86, 66, 65, 0, 255, 13, 10]);
    const cases = [
      {
        name: "macro.docm",
        mime: "application/vnd.ms-word.document.macroEnabled.12",
        entries: {
          "[Content_Types].xml": "<Types/>",
          "word/document.xml": "<w:document><w:body><w:p><w:r><w:t>Macro Word text</w:t></w:r></w:p></w:body></w:document>",
          "word/vbaProject.bin": vba,
          "word/styles.xml": '<w:styles><w:style w:styleId="Normal"/></w:styles>',
        },
        textPath: "word/document.xml",
        expected: "Macro Word text",
      },
      {
        name: "macro.xlsm",
        mime: "application/vnd.ms-excel.sheet.macroEnabled.12",
        entries: {
          "[Content_Types].xml": "<Types/>",
          "xl/workbook.xml": "<workbook/>",
          "xl/sharedStrings.xml": "<sst><si><t>Macro spreadsheet text</t></si></sst>",
          "xl/worksheets/sheet1.xml": "<worksheet><sheetData/></worksheet>",
          "xl/vbaProject.bin": vba,
        },
        textPath: "xl/sharedStrings.xml",
        expected: "Macro spreadsheet text",
      },
      {
        name: "macro.pptm",
        mime: "application/vnd.ms-powerpoint.presentation.macroEnabled.12",
        entries: {
          "[Content_Types].xml": "<Types/>",
          "ppt/presentation.xml": "<p:presentation/>",
          "ppt/slides/slide1.xml": "<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Macro slide text</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>",
          "ppt/vbaProject.bin": vba,
        },
        textPath: "ppt/slides/slide1.xml",
        expected: "Macro slide text",
      },
    ] as const;

    for (const item of cases) {
      const file = await zippedFile(item.name, item.entries);
      const result = await translateDocument(file, "en", "ru", 4000, translate, () => {}, signal());
      const archive = await openZip(result.blob);
      const translatedXml = await archive.file(item.textPath)!.async("string");
      assert.equal(result.filename, item.name.replace(/\.(docm|xlsm|pptm)$/i, ".ru.$1"));
      assert.equal(result.blob.type.toLowerCase(), item.mime.toLowerCase());
      assert.match(translatedXml, /\[RU\]/);
      assert.deepEqual(new Uint8Array(await archive.file(item.name.startsWith("macro.xlsm") ? "xl/vbaProject.bin" : item.name.startsWith("macro.docm") ? "word/vbaProject.bin" : "ppt/vbaProject.bin")!.async("uint8array")), vba);
    }
  });

});
