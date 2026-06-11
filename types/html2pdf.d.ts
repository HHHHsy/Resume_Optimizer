declare module "html2pdf.js" {
  interface Html2PdfOptions {
    margin?: readonly [number, number, number, number] | [number, number, number, number];
    filename?: string;
    image?: {
      type?: "jpeg" | "png" | "webp";
      quality?: number;
    };
    html2canvas?: {
      scale?: number;
      useCORS?: boolean;
      letterRendering?: boolean;
      [key: string]: unknown;
    };
    jsPDF?: {
      unit?: string;
      format?: string;
      orientation?: "portrait" | "landscape";
      [key: string]: unknown;
    };
    pagebreak?: {
      mode?: ReadonlyArray<"avoid-all" | "css" | "legacy" | string>;
    };
  }

  interface Html2PdfInstance {
    set: (options: Html2PdfOptions) => Html2PdfInstance;
    from: (element: HTMLElement) => Html2PdfInstance;
    save: () => Promise<void>;
    outputPdf: (type: string) => unknown;
  }

  function html2pdf(): Html2PdfInstance;

  export default html2pdf;
}
