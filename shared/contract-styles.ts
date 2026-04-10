/**
 * Wspólne style CSS dla contract-content
 * Używane w CKEditor, podglądzie wydruku i generowaniu PDF
 * aby zagwarantować identyczny WYSIWYG
 */
export const SHARED_CONTRACT_CSS = `
  .contract-content {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 11pt;
    line-height: 1.6;
    color: #000;
    max-width: 100%;
    margin: 0;
    padding: 0;
  }

  .contract-content h1,
  .contract-content h2,
  .contract-content h3,
  .contract-content h4,
  .contract-content h5,
  .contract-content h6 {
    margin-top: 1.5em;
    margin-bottom: 0.5em;
    font-weight: 600;
    line-height: 1.3;
  }

  .contract-content p {
    margin-bottom: 1em;
    margin-top: 0;
  }

  .contract-content table {
    width: 100% !important;
    max-width: 100% !important;
    border-collapse: collapse;
    margin: 1em 0 !important;
  }

  .contract-content table td,
  .contract-content table th {
    border: 1px solid #ddd;
    padding: 8px;
    word-wrap: break-word;
    overflow-wrap: break-word;
    white-space: pre-line;
    vertical-align: top;
  }

  /* Signature table cells - remove padding and margins for clean layout */
  .contract-content table td p {
    margin: 0;
    padding: 0;
  }

  .contract-content table td > p:first-child {
    margin-top: 0;
  }

  .contract-content table td > p:last-child {
    margin-bottom: 0;
  }

  /* Signature table - centered layout with specific width, no borders */
  .contract-content table[data-signature-table],
  .contract-content table[data-signature-table="true"],
  table[data-signature-table],
  table[data-signature-table="true"] {
    width: 90% !important;
    max-width: 90% !important;
    margin: 24px auto !important;
    margin-left: auto !important;
    margin-right: auto !important;
    display: table !important;
    border: none !important;
  }

  /* Remove borders from signature table cells */
  .contract-content table[data-signature-table] td,
  .contract-content table[data-signature-table] th,
  .contract-content table[data-signature-table="true"] td,
  .contract-content table[data-signature-table="true"] th,
  table[data-signature-table] td,
  table[data-signature-table] th,
  table[data-signature-table="true"] td,
  table[data-signature-table="true"] th {
    border: none !important;
  }

  /* Remove borders from tables containing signature blocks (using :has selector) */
  table:has([data-signature-block]),
  .contract-content table:has([data-signature-block]) {
    border: none !important;
    border-collapse: collapse !important;
  }

  td:has([data-signature-block]),
  th:has([data-signature-block]),
  .contract-content td:has([data-signature-block]),
  .contract-content th:has([data-signature-block]) {
    border: none !important;
    border-color: transparent !important;
    border-right: none !important;
    border-left: none !important;
    border-top: none !important;
    border-bottom: none !important;
  }

  /* Reset figure wrapper margins for signature tables */
  .contract-content figure.table {
    margin-left: auto !important;
    margin-right: auto !important;
    display: block !important;
  }

  .contract-content ul,
  .contract-content ol {
    padding-left: 1.5em;
    margin: 1em 0;
  }

  .contract-content strong {
    font-weight: 600;
  }

  .contract-content em {
    font-style: italic;
  }

  /* CKEditor wraps images in figure.image elements */
  .contract-content figure.image {
    display: block;
    margin: 1em 0;
    page-break-inside: avoid;
  }

  .contract-content figure.image img {
    max-width: 100%;
    height: auto;
    display: block;
  }

  /* CKEditor alignment classes */
  .contract-content figure.image.image-style-align-left,
  .contract-content figure.image.image-style-side {
    float: left;
    margin-right: 1em;
  }

  .contract-content figure.image.image-style-align-right {
    float: right;
    margin-left: 1em;
  }

  .contract-content figure.image.image-style-align-center,
  .contract-content figure.image.image-style-block {
    margin-left: auto;
    margin-right: auto;
  }

  /* Fallback for standalone img tags (non-CKEditor) */
  .contract-content img:not(figure.image img) {
    max-width: 100%;
    height: auto;
    display: block;
    page-break-inside: avoid;
  }

  .contract-content hr {
    border: none;
    border-top: 1px solid #ddd;
    margin: 1.5em 0;
    page-break-after: avoid;
  }

  .contract-content .ql-align-center,
  .contract-content .ck-alignment-center {
    text-align: center;
  }

  .contract-content .ql-align-right,
  .contract-content .ck-alignment-right {
    text-align: right;
  }

  .contract-content .ql-align-justify,
  .contract-content .ck-alignment-justify {
    text-align: justify;
  }
`;

export const PDF_PAGE_CSS = `
  @page {
    margin: 1.5cm;
    size: A4;
  }
  * {
    box-sizing: border-box;
  }
  body {
    margin: 0;
    padding: 0;
    background: white;
  }
`;
