# Certificate & transcript templates

Used by `CertificateDocumentsService` (`src/modules/candidates/certificate-documents/`) to generate
the candidate PDFs. nest-cli copies this folder to `dist/assets/certificates`.

| File | Page | Source |
|---|---|---|
| `certificate-digital.pdf` | 2560 × 1808 pt | `Certificate_Digital.pdf` |
| `certificate-print.pdf` | A4 landscape | `Certificate_Print.pdf` |
| `transcript-digital.pdf` | 1808 × 2560 pt | `Transcript_Digital_Editable.pdf` |
| `transcript-print.pdf` | 1808 × 2560 pt | `Transcript_Print_Editable.pdf` |

No blank originals exist, so these were made from filled-in examples with PyMuPDF:

- Redacted the name, the "issued upon completion of … course by" line, the certificate number and
  date (certificates), and a hidden stale number (`TTC‐1132‐0657`) left under the visible one.
- Digital certificate: painted the off-colour cover patches the editor left behind with the page
  colour `rgb(1, 0.941, 0.847)`, keeping the name underline.
- Transcripts: removed the form fields and the values printed beneath them, and the "(TEFL)" that
  ends the heading "Certificate in Teaching English to Speakers of Other Languages": the service
  draws "(TEFL)" or "(TESOL)" there. The original's "(" was half hidden under an editor's cover
  patch (it looked thin), so its visible sliver was painted out too. The 12 modules and their "A" results are part of the
  template and are the same for both programmes.

## ISCC certificates (basketball and football courses)

| File | Page |
|---|---|
| `iscc-certificate-digital.pdf` | A4 landscape, cream background |
| `iscc-certificate-print.pdf` | A4 landscape, white background |

No PDF of the ISCC design was available, so these were rebuilt with PyMuPDF from screenshots of
it. They are close copies, not the designer's files:

- Frame, corner bars, "ISCC" heading, subtitle and its side rules, "This certificate is to
  clarify that", the name underline and the first grey line ("has successfully completed the
  courses required for the") were placed from measurements of the screenshots. Static text uses
  Open Sans (Regular, SemiBold) and Poppins Italic, embedded in the templates.
- The laurel is the wreath from `certificate-digital.pdf` (its vector paths, without the globe),
  with "ISCC" in the middle.
- The signatures and their "Notary Public" / "Council Director" labels are redrawn from
  `certificate-print.pdf` with the fonts embedded there.

The service draws the name, "BASKETBALL COACH Certificate." / "FOOTBALL COACH Certificate.",
the certificate number and the issue date. ISCC courses have no transcript.

Text positions are in `CERTIFICATE_LAYOUT` / `TRANSCRIPT_LAYOUT` / `ISCC_LAYOUT` in the service. If a designer
supplies new blanks, keep the page sizes or re-measure those positions.

## Fonts (SIL Open Font License, see `fonts/OFL-*.txt`)

- `EBGaramond-Italic.ttf`: the name on certificates. Made from Google Fonts' variable
  `EBGaramond-Italic[wght].ttf`:
  `fonttools varLib.instancer … wght=400 --static`, then
  `pyftsubset … --unicodes="U+0020-007E,U+00A0-024F,U+1E00-1EFF,U+2010-2027" --layout-features=kern`.
  It's embedded whole: pdf-lib's own subsetter drops glyphs from it.
- `Lato-Bold.ttf`: the course line on the digital certificate.
- `OpenSans-Regular.ttf`, `Poppins-Italic.ttf`: the ISCC name, number and date, and the sport
  line. Static instances / Latin subsets of the Google Fonts files
  (`pyftsubset … --unicodes="U+0020-007E,U+00A0-017F,…" --drop-tables+=GSUB,GPOS,GDEF`). The
  layout tables are dropped because pdf-lib applied the "fi" ligature while measuring without it,
  which left a gap in "Certificate". Embedded whole, like Garamond.
- `Lato-Regular.ttf`: fallback for characters the other fonts lack (e.g. "Ł", "Ş").
- Helvetica / Helvetica-Bold are PDF standard fonts, not files.
