declare module "pdfmake" {
  interface PdfDocument {
    getBuffer(): Promise<Buffer>;
    getStream(): Promise<NodeJS.ReadableStream>;
  }

  interface PdfMaker {
    setFonts(fonts: Record<string, Record<string, string>>): void;
    createPdf(docDefinition: Record<string, unknown>): PdfDocument;
  }

  const pdfMake: PdfMaker;
  export default pdfMake;
}
