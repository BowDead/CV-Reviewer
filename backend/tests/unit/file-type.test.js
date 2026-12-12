import { describe, expect, test } from "vitest";
import { detectCvKind } from "../../src/utils/file-type.js";

const PDF = Buffer.from("%PDF-1.7 treść pliku");
const DOCX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
const TEXT = Buffer.from("zwykły tekst");

describe("file type detection", () => {
  // Accepted files
  test("should return pdf for a valid cv.pdf", () => {
    // Given
    const fileName = "cv.pdf";
    const buffer = PDF;
    const expected = "pdf";

    // When
    const result = detectCvKind(fileName, buffer);

    // Then
    expect(result).toBe(expected);
  });

  test("should return pdf for a valid CV.PDF", () => {
    // Given
    const fileName = "CV.PDF";
    const buffer = PDF;
    const expected = "pdf";

    // When
    const result = detectCvKind(fileName, buffer);

    // Then
    expect(result).toBe(expected);
  });

  test("should return docx for a valid cv.docx", () => {
    // Given
    const fileName = "cv.docx";
    const buffer = DOCX;
    const expected = "docx";

    // When
    const result = detectCvKind(fileName, buffer);

    // Then
    expect(result).toBe(expected);
  });

  // Rejected files
  test("should throw FILE_NOT_PDF for text named .pdf", () => {
    // Given
    const fileName = "cv.pdf";
    const buffer = TEXT;
    const code = "FILE_NOT_PDF";
    const status = 400;

    // When
    const act = () => detectCvKind(fileName, buffer);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });

  test("should throw FILE_NOT_DOCX for text named .docx", () => {
    // Given
    const fileName = "cv.docx";
    const buffer = TEXT;
    const code = "FILE_NOT_DOCX";
    const status = 400;

    // When
    const act = () => detectCvKind(fileName, buffer);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });

  test("should throw FILE_NOT_DOCX for PDF named .docx", () => {
    // Given
    const fileName = "cv.docx";
    const buffer = PDF;
    const code = "FILE_NOT_DOCX";
    const status = 400;

    // When
    const act = () => detectCvKind(fileName, buffer);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });

  test("should throw FILE_UNSUPPORTED for other extension", () => {
    // Given
    const fileName = "cv.txt";
    const buffer = TEXT;
    const code = "FILE_UNSUPPORTED";
    const status = 415;

    // When
    const act = () => detectCvKind(fileName, buffer);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });

  test("should throw FILE_UNSUPPORTED without extension", () => {
    // Given
    const fileName = "cv";
    const buffer = PDF;
    const code = "FILE_UNSUPPORTED";
    const status = 415;

    // When
    const act = () => detectCvKind(fileName, buffer);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });
});
