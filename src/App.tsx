import { useCallback, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import LabelPreview, { BASE_PX_PER_IN } from './components/LabelPreview';
import ObjectInspector from './components/ObjectInspector';
import { modelToXml, parseDymoXml } from './dymoParser';
import { REVOKE_DELAY_MS, blobToDataUrl, dataUrlToBlob, downloadBlob } from './download';
import { SAMPLE_XML } from './sampleXml';
import type { LabelModel, LabelObjectModel } from './types';

type ZoomMode = 'manual' | 'fit' | 'actual';

type PageInfo = { slug: string; label: string; h1: string; intro: string; steps: string[]; faqs: [string, string][] };
const PAGES: PageInfo[] = [
  { slug: '', label: 'DYMO Label Viewer', h1: 'DYMO Label XML Viewer — view & edit DYMO .label files online, free',
    intro: 'View, edit and export DYMO .label files in your browser. No DYMO Connect install, no account, no upload.',
    steps: ['Upload or paste your .label XML, or load the built-in sample.', 'Click Parse XML to render the label.', 'Edit text or barcode values, drag objects to move them.', 'Export PNG, PDF at true size, or download the edited XML.'],
    faqs: [["Can I open a DYMO .label file without DYMO software?", "Yes. Upload the .label or .dymo file, or paste its XML, and it is parsed and previewed in your browser. No DYMO Connect install and no account needed."], ["What is a .label file?", "A .label file is an XML label design saved by DYMO software. It describes the label size and the text, barcodes and positions on the label."], ["What is the difference between .label and .dymo files?", "Older DYMO Label Software saves .label files; DYMO Connect saves .dymo files. Both hold the same kind of XML label design, and this viewer opens both."], ["Which DYMO printers are these files for?", "LabelWriter 4xx and 5-series, LabelWriter Duo and Twin Turbo, LabelWriter Wireless, and LabelManager label makers."], ["Are the barcodes real and scannable?", "Yes. Barcodes are generated from the actual data in your file: Code 128, Code 39, EAN, UPC, ITF, Codabar, MSI and pharmacode."], ["Is my label data uploaded to a server?", "No. Everything runs locally in your browser, so names, dates or accession barcodes on labels are never uploaded."], ["Can I print the label from here?", "Export a PDF at the label exact physical size and print it as a test, or download the edited XML and open it in DYMO Connect for final printing."]] },
  { slug: 'dymo-to-pdf', label: 'DYMO to PDF', h1: 'Convert DYMO .label to PDF online — no upload, no watermark',
    intro: 'Upload or paste a DYMO .label file, preview it at accurate proportions, then export a PDF at the label exact physical size. Everything runs in your browser, so label data is never uploaded and the PDF has no watermark.',
    steps: ['Click Upload .label / .xml, paste the XML, or load the built-in sample.', 'Click Parse XML and check the preview, barcodes and label size.', 'Edit text or barcode values if needed.', 'Click Export PDF to download a PDF at true label size.'],
    faqs: [["How do I convert a DYMO label to PDF?", "Upload or paste the .label or .dymo file, click Parse XML, check the preview, then click Export PDF. The PDF downloads at true label size."], ["Can I open a DYMO label file without DYMO software and save it as PDF?", "Yes. This page opens the file in your browser and exports a PDF anyone can view or print, with no DYMO software installed."], ["Is the DYMO to PDF conversion really free?", "Yes. No account, no watermark and no page limit. The conversion runs locally in your browser."], ["What size is the exported PDF?", "The PDF page matches the label physical size in inches from the file geometry or stock table, ready for a print test at 100 percent scale."], ["Are my label files uploaded to convert them?", "No. Parsing, barcode generation and PDF export all happen in your browser. Nothing is sent to a server."], ["Can I edit the label before converting to PDF?", "Yes. Click any object to change text or barcode values and drag it, then export. Upload converters usually cannot edit first."], ["Which DYMO files can I convert to PDF?", "DYMO Connect .dymo and DesktopLabel files, and legacy DYMO Label Software .label files (DieCutLabel and ContinuousLabel)."]] },
  { slug: 'dymo-to-png', label: 'DYMO to PNG', h1: 'Convert DYMO .label to PNG image online, free',
    intro: 'Turn a DYMO .label file into a clean PNG image for documents, tickets, emails or records. Preview first, edit if needed, export in one click. No upload and no watermark.',
    steps: ['Upload your .label or .xml file, paste the XML, or load the sample.', 'Click Parse XML and verify text, barcode and layout.', 'Adjust zoom or edit objects if needed.', 'Click Export PNG to download the label image.'],
    faqs: [["How do I convert a DYMO label to a PNG image?", "Upload or paste the .label or .dymo file, click Parse XML, then click Export PNG to download the label as an image."], ["Can I use the PNG in documents or email?", "Yes. It is a standard PNG image you can attach, embed in a document, or send for approval."], ["Are barcodes in the PNG scannable?", "Yes. Barcodes are generated from the real data in your file, not drawn as decoration."], ["Is there a watermark on the PNG?", "No watermark, no account and no upload. The image is created locally in your browser."], ["Can I edit the label before exporting the PNG?", "Yes. Change text or barcode values, drag objects, then export the corrected label."], ["What label sizes are supported?", "The size comes from the file geometry or the DYMO stock table, so the PNG keeps the label true proportions."]] },
  { slug: 'open-label-file', label: 'Open .label File', h1: 'Open a .label file without DYMO software',
    intro: 'Someone sent you a .label file and you do not have DYMO Connect installed? Open it here. The label is parsed and redrawn in your browser at accurate proportions, with real barcodes, no install and no account.',
    steps: ['Click Upload .label / .xml and choose the file, or paste its XML.', 'Click Parse XML to render the label preview.', 'Inspect text, barcodes, size and warnings.', 'Export PNG or PDF, or download the XML.'],
    faqs: [["How do I open a .label file?", "Upload the file here or paste its XML, then click Parse XML. The label is redrawn in your browser at accurate proportions."], ["Do I need DYMO Connect to view a .label file?", "No. DYMO Connect .dymo files and legacy .label files parse directly in your browser, with no install."], ["What program opens .label files?", "DYMO Connect and the older DYMO Label Software open them on desktop. This free viewer opens them online without installing either."], ["What if the file has elements the viewer cannot draw?", "They are listed in the warnings panel and shown as placeholders at their real position instead of failing or being silently dropped."], ["Is it safe to open a label with personal data here?", "Yes. The file never leaves your browser. Close the tab and the data is gone."], ["Are legacy DYMO Label Software files supported?", "Yes. DieCutLabel and ContinuousLabel files from DYMO Label Software v7 and v8 are supported, with twips geometry converted to inches."]] },
  { slug: 'dymo-label-editor', label: 'DYMO Label Editor', h1: 'Edit DYMO label XML online — export PNG, PDF or XML',
    intro: 'Edit a DYMO label without DYMO Connect. Change text and barcode values, drag objects, fine-tune position and size in inches, then export PNG, a true-size PDF, or the edited XML.',
    steps: ['Upload or paste your .label XML, or load the sample.', 'Click Parse XML, then click any object to select it.', 'Edit text or barcode value, drag to move, adjust size in inches.', 'Export PNG or PDF, or copy and download the edited XML.'],
    faqs: [["How do I edit a DYMO label without DYMO Connect?", "Upload or paste the .label or .dymo XML, click Parse XML, then click any object to edit it in your browser."], ["Can I change the barcode value?", "Yes. Select the barcode, edit its data, and the barcode regenerates instantly from the new value."], ["Can I download the edited label file?", "Yes. Copy or download the edited XML. Legacy files export converted to DYMO Connect DesktopLabel XML."], ["Can I move and resize objects precisely?", "Yes. Drag objects, or set position and size numerically in inches in the inspector."], ["Does editing upload my file?", "No. All editing happens locally in your browser; nothing is sent to a server."], ["Can I export the edited label as PDF or PNG?", "Yes. Export a PNG image or a PDF at the label true physical size after editing."]] },
];
function currentPage(): PageInfo {
  const path = window.location.pathname;
  return PAGES.find((p) => p.slug && path.includes('/' + p.slug)) ?? PAGES[0];
}
function PageFooter({ page }: { page: PageInfo }) {
  const base = import.meta.env.BASE_URL;
  const [linkCopied, setLinkCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: document.title, url }); return; } catch { /* fall through */ } }
    try { await navigator.clipboard.writeText(url); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); } catch { /* ignore */ }
  };
  return (
    <nav className="page-links" aria-label="More DYMO tools">
      <h2>More free DYMO tools</h2>
      <ul>
        {PAGES.filter((p) => p.slug !== page.slug).map((p) => (
          <li key={p.slug || 'home'}><a href={base + (p.slug ? p.slug + '/' : '')}>{p.label}</a></li>
        ))}
      </ul>
      <div className="page-actions">
        <a className="action-btn" href={base + 'sample.label'} download="sample.label">Download sample .label file</a>
        <button type="button" onClick={share}>{linkCopied ? 'Link copied' : 'Share this tool'}</button>
      </div>
    </nav>
  );
}


export default function App() {
  const page = currentPage();
  const [xml, setXml] = useState<string>(SAMPLE_XML);
  const [model, setModel] = useState<LabelModel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [unsupported, setUnsupported] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.6); // 160% default so a Small label is readable
  const [zoomMode, setZoomMode] = useState<ZoomMode>('manual');
  const [status, setStatus] = useState<string>('Sample loaded. Click “Parse XML” to render it.');
  const [copied, setCopied] = useState(false);
  // Where the editor content actually came from. This label must stay
  // truthful: it must NOT keep saying "sample (built-in)" after the user
  // pastes or opens a file. Updated by every handler that changes `xml`.
  const [sourceLabel, setSourceLabel] = useState<string>('sample (built-in)');

  const fileRef = useRef<HTMLInputElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const parse = useCallback((source: string) => {
    const result = parseDymoXml(source);
    setError(result.error);
    setWarnings(result.warnings);
    setUnsupported(result.unsupported);
    if (result.model) {
      setModel(result.model);
      setSelectedId(result.model.objects[0]?.id ?? null);
      setStatus(
        `Parsed “${result.model.name}” — ${result.model.objects.length} object(s), ` +
          `${result.model.widthIn} × ${result.model.heightIn} in, ${result.model.orientation}, ` +
          `${result.model.format === 'legacy' ? 'legacy DYMO Label Software format' : 'DYMO Connect format'}.`,
      );
    } else {
      setModel(null);
      setSelectedId(null);
      setStatus('Parse failed — see the error above.');
    }
  }, []);

  const handleParse = () => parse(xml);

  const handleSample = () => {
    setXml(SAMPLE_XML);
    setSourceLabel('sample (built-in)');
    parse(SAMPLE_XML);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setXml(text);
        setSourceLabel('pasted from clipboard');
        setStatus('Pasted from clipboard. Click “Parse XML”.');
      } else {
        setStatus('Clipboard was empty (or clipboard access was denied by the browser).');
      }
    } catch {
      setStatus('Clipboard read was blocked by the browser — paste manually with Ctrl+V in the editor.');
    }
  };

  const handleClear = () => {
    setXml('');
    setSourceLabel('empty editor');
    setModel(null);
    setError(null);
    setWarnings([]);
    setUnsupported([]);
    setSelectedId(null);
    setStatus('Editor cleared.');
  };

  const handleUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setXml(text);
      setSourceLabel(`file: ${file.name}`);
      parse(text);
    };
    reader.onerror = () => setError('Could not read that file.');
    reader.readAsText(file);
  };

  const selectedObject = useMemo(
    () => model?.objects.find((o) => o.id === selectedId) ?? null,
    [model, selectedId],
  );

  const updateObject = useCallback((updated: LabelObjectModel) => {
    setModel((prev) =>
      prev ? { ...prev, objects: prev.objects.map((o) => (o.id === updated.id ? updated : o)) } : prev,
    );
  }, []);

  const moveObject = useCallback((id: string, x: number, y: number) => {
    setModel((prev) =>
      prev
        ? {
            ...prev,
            objects: prev.objects.map((o) =>
              o.id === id ? ({ ...o, layout: { ...o.layout, x, y } } as LabelObjectModel) : o,
            ),
          }
        : prev,
    );
  }, []);

  // --- Zoom handling -------------------------------------------------------
  const pxPerIn = useMemo(() => {
    if (zoomMode === 'actual') return BASE_PX_PER_IN; // 1:1 pixel-accurate: 96 px = 1 inch (CSS)
    if (zoomMode === 'fit' && model && canvasRef.current) {
      const availW = canvasRef.current.clientWidth - 48;
      const availH = 520;
      const fit = Math.min(availW / model.widthIn, availH / model.heightIn);
      return Math.max(24, fit);
    }
    return BASE_PX_PER_IN * zoom;
  }, [zoom, zoomMode, model]);

  const fitToScreen = () => {
    setZoomMode('fit');
    // Force recompute on next frame once mode is applied
    requestAnimationFrame(() => setZoomMode('fit'));
  };

  // --- Export --------------------------------------------------------------
  // All three downloads (XML / PNG / PDF) go through downloadBlob in
  // src/download.ts. The previous implementations each rolled their
  // own anchor handling and silently failed in real browsers:
  // downloadXml revoked its blob URL synchronously after click(), and
  // PDF relied on jsPDF .save(). Every handler below instead reports
  // success or failure in the visible status/error lines — an export
  // click NEVER does nothing quietly.

  /**
   * Fallback label capture used when html-to-image fails (it is
   * fragile around font/CSS embedding): serialize the label node into
   * a self-contained SVG <foreignObject>, draw it to a canvas, and
   * take the canvas PNG. Layout-critical styles in LabelPreview are
   * inline, so the clone carries them. Throws if any step is
   * unsupported, so the caller can report a visible error.
   */
  const fallbackCapturePngBlob = async (node: HTMLElement): Promise<Blob> => {
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    if (!width || !height) throw new Error('Label preview has no size to capture.');
    const clone = node.cloneNode(true) as HTMLElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    const html = new XMLSerializer().serializeToString(clone);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
    const svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load the fallback label image.'));
        img.src = svgUrl;
      });
      const scale = 3;
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D is not available in this browser.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Canvas produced no PNG image.');
      return blob;
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(svgUrl), REVOKE_DELAY_MS);
    }
  };

  /** Capture the rendered label as a PNG blob (+ data URL for jsPDF). */
  const captureLabelPng = async (): Promise<{ blob: Blob; dataUrl: string }> => {
    const node = labelRef.current;
    if (!node) throw new Error('Label preview is not rendered yet.');
    try {
      const dataUrl = await toPng(node, { pixelRatio: 3, backgroundColor: '#ffffff' });
      return { blob: dataUrlToBlob(dataUrl), dataUrl };
    } catch {
      const blob = await fallbackCapturePngBlob(node);
      return { blob, dataUrl: await blobToDataUrl(blob) };
    }
  };

  const requireModel = (what: string): boolean => {
    if (model) return true;
    setStatus(`Parse a label first — ${what} works once a label is rendered. Click “Parse XML” (the sample is preloaded).`);
    return false;
  };

  const exportPng = async () => {
    if (!requireModel('PNG export')) return;
    if (!labelRef.current) {
      setError('PNG export failed: the label preview is not rendered. Nothing was downloaded.');
      return;
    }
    try {
      const { blob } = await captureLabelPng();
      const used = downloadBlob(blob, `${model!.name || 'label'}.png`);
      setStatus(`PNG exported at 3× resolution — check your downloads for “${used}”.`);
    } catch (e) {
      setError(`PNG export failed: ${e instanceof Error ? e.message : String(e)} Nothing was downloaded.`);
    }
  };

  const exportPdf = async () => {
    if (!requireModel('PDF export')) return;
    if (!labelRef.current) {
      setError('PDF export failed: the label preview is not rendered. Nothing was downloaded.');
      return;
    }
    try {
      const { dataUrl } = await captureLabelPng();
      const orientation = model!.widthIn >= model!.heightIn ? 'landscape' : 'portrait';
      const pdf = new jsPDF({ orientation, unit: 'in', format: [model!.widthIn, model!.heightIn] });
      pdf.addImage(dataUrl, 'PNG', 0, 0, model!.widthIn, model!.heightIn);
      // Blob + the shared download helper instead of delegating to
      // jsPDF's built-in save, whose internal download mechanism
      // silently no-ops in some sandboxed/iframe contexts.
      const used = downloadBlob(pdf.output('blob'), `${model!.name || 'label'}.pdf`);
      setStatus(
        `PDF exported at the label's true size (${model!.widthIn} × ${model!.heightIn} in, ${orientation}) — check your downloads for “${used}”.`,
      );
    } catch (e) {
      setError(`PDF export failed: ${e instanceof Error ? e.message : String(e)} Nothing was downloaded.`);
    }
  };

  // --- XML out -------------------------------------------------------------
  const regeneratedXml = useMemo(() => (model ? modelToXml(model) : ''), [model]);

  const copyXml = async () => {
    const out = model ? regeneratedXml : xml;
    try {
      await navigator.clipboard.writeText(out);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setStatus('Clipboard write was blocked — select the editor text and copy manually.');
    }
  };

  const downloadXml = () => {
    const out = model ? regeneratedXml : xml;
    if (!out.trim()) {
      setStatus('Nothing to download yet — paste or load label XML first.');
      return;
    }
    try {
      // Shared helper: appended anchor + DEFERRED revoke. The old
      // inline version revoked the blob URL synchronously after
      // click(), which is why downloads silently never happened.
      const used = downloadBlob(
        new Blob([out], { type: 'text/xml;charset=utf-8' }),
        `${model?.name || 'label'}.label`,
      );
      setStatus(`XML downloaded — check your downloads for “${used}”.`);
    } catch (e) {
      setError(`XML download failed: ${e instanceof Error ? e.message : String(e)} Nothing was downloaded.`);
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">DYMO <span>Label XML Viewer</span></div>
        <span className="privacy-note">🔒 All XML processing happens in your browser. Nothing — including patient or label data — is uploaded to a server.</span>
        <span className="compat-note">Supports DYMO Connect DesktopLabel XML and legacy DYMO Label Software (DieCutLabel) XML, with explicit warnings for unsupported elements. Not a claim of full DYMO compatibility.</span>
      </header>

      <div className="layout">
        {/* ---------------- Left: XML editor ---------------- */}
        <section className="editor-pane" aria-label="XML editor">
          <div className="toolbar">
            <button className="primary" onClick={handleParse}>▶ Parse XML</button>
            <button onClick={handleSample}>Load Sample</button>
            <button onClick={handlePaste}>Paste</button>
            <button onClick={handleClear}>Clear</button>
            <button onClick={() => fileRef.current?.click()}>Upload .label / .dymo / .xml</button>
            <input
              ref={fileRef}
              type="file"
              accept=".label,.dymo,.xml,text/xml"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUpload(f);
                e.target.value = '';
              }}
            />
          </div>

          <div className="source-line">
            Source: {sourceLabel} · {xml.length.toLocaleString()} chars
            {model
              ? ` · Format: ${model.format === 'legacy' ? 'legacy DYMO Label Software (DieCutLabel)' : 'DYMO Connect (DesktopLabel)'}`
              : ''}
          </div>

          <textarea
            className="xml-editor"
            value={xml}
            onChange={(e) => {
              setXml(e.target.value);
              setSourceLabel('edited in editor');
            }}
            placeholder="Paste DYMO DesktopLabel or legacy DieCutLabel XML here…"
            spellCheck={false}
            aria-label="DYMO XML source"
          />

          <div className="toolbar">
            <button onClick={copyXml} disabled={!xml && !model}>{copied ? '✓ Copied' : 'Copy XML'}</button>
            <button onClick={downloadXml}>Download XML</button>
            <span className="spacer" />
            <span className="status-line">{model ? 'Copy / Download use the edited model.' : ''}</span>
          </div>

          {model?.format === 'legacy' && (
            <div className="status-line">
              Legacy file — Copy / Download exports it <strong>converted to DYMO Connect DesktopLabel XML</strong>;
              objects this viewer does not render are omitted from the export (they remain in the source above).
            </div>
          )}

          <div className="status-line" role="status">{status}</div>

          {error && <div className="error-banner" role="alert">⚠ {error}</div>}

          {(warnings.length > 0 || unsupported.length > 0) && (
            <div className="warnings-panel">
              <strong>Warnings ({warnings.length})</strong>
              {warnings.length > 0 && (
                <ul>{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
              )}
              {unsupported.length > 0 && (
                <details>
                  <summary>Unsupported elements ({unsupported.length})</summary>
                  <ul>{unsupported.map((u) => <li key={u}>&lt;{u}&gt;</li>)}</ul>
                </details>
              )}
            </div>
          )}
        </section>

        {/* ---------------- Right: preview ---------------- */}
        <section className="preview-pane" aria-label="Label preview">
          <div className="preview-toolbar">
            <button onClick={() => { setZoomMode('manual'); setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2))); }}>−</button>
            <span className="zoom-label">{zoomMode === 'actual' ? '1:1' : zoomMode === 'fit' ? 'Fit' : `${Math.round(zoom * 100)}%`}</span>
            <button onClick={() => { setZoomMode('manual'); setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2))); }}>+</button>
            <button onClick={fitToScreen}>Fit to screen</button>
            <button onClick={() => setZoomMode('actual')}>1:1 Pixel-accurate</button>
            <span className="spacer" style={{ flex: 1 }} />
            <button onClick={exportPng}>Export PNG</button>
            <button onClick={exportPdf}>Export PDF</button>
          </div>

          <div className="canvas" ref={canvasRef}>
            {model ? (
              <LabelPreview
                model={model}
                pxPerIn={pxPerIn}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMove={moveObject}
                labelRef={labelRef}
              />
            ) : (
              <div className="empty-preview">
                <p><strong>No label rendered yet.</strong></p>
                <p>Paste DYMO XML on the left (or use the preloaded sample) and click <strong>Parse XML</strong>. ZPL for Zebra printers (starting with <code>^XA</code>) is a different format and will be reported as an error here.</p>
              </div>
            )}
          </div>

          {model && (
            <div className="label-meta">
              <strong>{model.name}</strong> · {model.orientation} · {model.widthIn}″ × {model.heightIn}″ ·
              Format: {model.format === 'legacy' ? 'Legacy DYMO Label Software' : 'DYMO Connect DesktopLabel'} ·
              Scale: {Math.round(pxPerIn)} px/in (base {BASE_PX_PER_IN} px/in) · {model.objects.length} object(s)
              <br />
              Setup: size from {model.sizeSource === 'geometry' ? 'geometry in the file' : model.sizeSource === 'stock' ? 'stock table' : model.sizeSource} ·
              Objects: {(['text', 'barcode', 'shape', 'image', 'unsupported'] as const)
                .map((k) => `${model.objects.filter((o) => o.kind === k).length} ${k}`)
                .filter((s) => !s.startsWith('0 '))
                .join(', ') || 'none'}
            </div>
          )}

          <ObjectInspector object={selectedObject} onChange={updateObject} />
        </section>
      </div>

      {/* ---------- About / SEO content (below the tool) ---------- */}
      <section className="seo-content" aria-label="About this tool">
        <h1>{page.h1}</h1>
        <p>{page.intro}</p>
        <h2>How it works</h2>
        <ol>{page.steps.map((st) => <li key={st}>{st}</li>)}</ol>
        <div className="faq-grid">
          {page.faqs.map(([q, a]) => (<div key={q}><h3>{q}</h3><p>{a}</p></div>))}
        </div>
        <h2>DYMO Label Viewer Online</h2>
        <p>
          The <strong>DYMO Label XML Viewer</strong> is a free browser tool for anyone who works with
          DYMO LabelWriter labels and needs to see what a label file actually contains — without
          installing DYMO Connect or DYMO Label software. If you have ever tried to open a DYMO
          label in a Zebra/ZPL viewer such as Labelary and hit an error, this is the DYMO equivalent:
          it understands <strong>DYMO DesktopLabel XML</strong> natively.
        </p>

        <h2>What is a .label file?</h2>
        <p>
          A <code>.label</code> file is the XML format saved by DYMO Connect / DYMO Label software.
          Inside the XML, a <code>DesktopLabel</code> document describes the label size and
          orientation, and each element on the label — text blocks, barcodes, and their positions
          in inches — as objects such as <code>TextObject</code> and <code>BarcodeObject</code> with
          an <code>ObjectLayout</code> (position and size), formatted text
          (<code>FormattedText</code>, <code>LineTextSpan</code>, <code>TextSpan</code>) and font
          details (<code>FontInfo</code>: font name, size, bold, italic, underline), including
          rotation (0°, 90°, 180°, 270°). This viewer parses all of that and redraws the label at
          accurate proportions.
        </p>

        <h2>Open and view .label files without DYMO software</h2>
        <ol>
          <li>Click <strong>Upload .label / .dymo / .xml</strong>, paste your XML, or load the built-in sample.</li>
          <li>Click <strong>Parse XML</strong> — the label is redrawn on the right, white on a grey canvas.</li>
          <li>Click any object to edit its text or barcode value, drag it to move it, or fine-tune its position and size in inches.</li>
          <li>Zoom, fit to screen, or switch to the 1:1 pixel-accurate view to check the layout.</li>
          <li>Export a <strong>PNG</strong> or a <strong>PDF at the label&apos;s true physical size</strong> for a print test, or copy / download the edited XML.</li>
        </ol>

        <h2>Real barcodes, not pictures</h2>
        <p>
          Barcodes are generated with JsBarcode from the actual data in your file — DYMO{' '}
          <code>Code128Auto</code> becomes a genuine <strong>Code 128</strong> barcode and{' '}
          <code>Code39</code> a genuine <strong>Code 39</strong> barcode (EAN, UPC, ITF, Codabar,
          MSI and pharmacode are also mapped explicitly). A format a browser barcode library cannot
          encode is reported with a clear warning instead of being silently substituted, so what
          you scan-test is what the data really says.
        </p>

        <h2>Private by design</h2>
        <p>
          Everything runs <strong>locally in your browser</strong>. Your label files — including any
          patient names, dates of birth or accession barcodes on specimen labels — are never
          uploaded to a server. Close the tab and the data is gone.
        </p>

        <h2>Which DYMO files are supported?</h2>
        <p>
          Both DYMO file families: <strong>DYMO Connect</strong> files (a{' '}
          <code>DesktopLabel</code> document) and older <strong>DYMO Label Software</strong>{' '}
          v7/v8 files (<code>DieCutLabel</code> and <code>ContinuousLabel</code>) — the label
          designs used by LabelWriter 4xx and 5-series printers, LabelWriter Duo and Twin
          Turbo, LabelWriter Wireless, and LabelManager label makers. If a file contains an
          element this viewer cannot draw, it is listed in the warnings panel and shown as a
          placeholder at its real position instead of failing.
        </p>

        <h2>Frequently asked questions</h2>
        <div className="faq-grid">
          <div>
            <h3>Can I open a DYMO .label file without DYMO software?</h3>
            <p>Yes. Upload or paste the file&apos;s XML here and it is parsed and previewed in your browser — no DYMO Connect installation and no account needed.</p>
          </div>
          <div>
            <h3>Why does Labelary reject my DYMO file?</h3>
            <p>Labelary renders Zebra ZPL (files starting with <code>^XA</code>). DYMO labels are a completely different XML format, which is what this viewer is built for.</p>
          </div>
          <div>
            <h3>Which DYMO elements are supported?</h3>
            <p>DYMO Connect: <code>DesktopLabel</code>, <code>DYMOLabel</code>, <code>DynamicLayoutManager</code>, <code>TextObject</code>, <code>BarcodeObject</code>, <code>FormattedText</code>, <code>LineTextSpan</code>, <code>TextSpan</code>, <code>FontInfo</code>, <code>ObjectLayout</code>, <code>DYMOPoint</code> and <code>Size</code>. Legacy DYMO Label Software files are supported too: <code>DieCutLabel</code> / <code>ContinuousLabel</code> with <code>ObjectInfo</code>, <code>Bounds</code> and <code>StyledText</code> (geometry in twips is converted to inches). Anything else in a file is listed in the warnings panel rather than silently dropped, and unrenderable object kinds appear as placeholders.</p>
          </div>
          <div>
            <h3>Can I print from here?</h3>
            <p>Export a PDF at the label&apos;s exact size (in inches) and print that as a test, or download the edited XML and open it in DYMO Connect for final printing on your LabelWriter.</p>
          </div>
        </div>

        <h2>Why not use an upload converter?</h2>
        <p>
          Most online label converters upload your file to their server and stamp a watermark on
          free results. This tool is different in ways that matter for real labels:
        </p>
        <ul>
          <li><strong>No upload:</strong> parsing, editing and export run in your browser, so label data stays on your device.</li>
          <li><strong>No watermark, no account:</strong> PNG and PDF exports are clean and free.</li>
          <li><strong>Edit before you export:</strong> fix text or a barcode value first instead of converting a wrong label.</li>
          <li><strong>True physical size:</strong> the PDF page matches the label size in inches for a real print test.</li>
          <li><strong>Both DYMO generations:</strong> DYMO Connect <code>.dymo</code> and legacy <code>.label</code> files open in the same tool.</li>
          <li><strong>Honest warnings:</strong> elements the viewer cannot draw are listed, not silently dropped.</li>
        </ul>
        <h2>About this tool</h2>
        <p>
          Built and maintained by Abdul Rehman as a free, independent utility for people who receive
          DYMO label files but do not have DYMO software installed. Background on the printer family
          is on <a href="https://en.wikipedia.org/wiki/DYMO" rel="nofollow noopener" target="_blank">Wikipedia: DYMO</a>.
        </p>
        <img src={import.meta.env.BASE_URL + 'og-image.png'} width={1200} height={630} loading="lazy"
          alt="DYMO Label XML Viewer previewing a DYMO .label file with a real barcode in the browser"
          title="DYMO Label XML Viewer — view .label files online" style={{ maxWidth: '100%', height: 'auto', borderRadius: 8 }} />
        <PageFooter page={page} />
        <p className="disclaimer">
          This is an independent, unofficial tool. It is not affiliated with, endorsed by, or
          sponsored by DYMO or Newell Brands. DYMO, LabelWriter and DYMO Connect are trademarks of
          their respective owners. Rendering prioritises common DesktopLabel objects; it is not a
          claim of full DYMO compatibility.
        </p>
      </section>
    </div>
  );
}
