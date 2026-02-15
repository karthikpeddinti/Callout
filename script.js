// PDF.js configuration
if (typeof pdfjsLib !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// DOM Elements
const uploadArea = document.getElementById('upload-area');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
const fileName = document.getElementById('file-name');
const fileSize = document.getElementById('file-size');
const viewResumeBtn = document.getElementById('view-resume');
const clearFileBtn = document.getElementById('clear-file');
const viewerContainer = document.getElementById('viewer-container');
const resumeViewer = document.getElementById('resume-viewer');
const closeViewerBtn = document.getElementById('close-viewer');
const downloadHtmlBtn = document.getElementById('download-html');
const printResumeBtn = document.getElementById('print-resume');

let currentFile = null;
let currentHtmlContent = '';

// Upload area click handler
uploadArea.addEventListener('click', () => {
    fileInput.click();
});

// File input change handler
fileInput.addEventListener('change', handleFileSelect);

// Drag and drop handlers
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('drag-over');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

// Handle file selection
function handleFileSelect(e) {
    const files = e.target.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
}

// Handle file
function handleFile(file) {
    const validTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'text/plain',
        'text/html'
    ];

    if (!validTypes.includes(file.type) && !file.name.match(/\.(pdf|docx|doc|txt|html)$/i)) {
        alert('Please upload a valid resume file (PDF, DOCX, TXT, or HTML)');
        return;
    }

    currentFile = file;

    // Show file info
    fileName.textContent = file.name;
    fileSize.textContent = formatFileSize(file.size);
    fileInfo.style.display = 'flex';
    viewResumeBtn.style.display = 'block';

    // Hide upload area
    uploadArea.style.display = 'none';
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Clear file
clearFileBtn.addEventListener('click', () => {
    currentFile = null;
    currentHtmlContent = '';
    fileInput.value = '';
    fileInfo.style.display = 'none';
    viewResumeBtn.style.display = 'none';
    uploadArea.style.display = 'block';
    viewerContainer.style.display = 'none';
});

// View resume
viewResumeBtn.addEventListener('click', async () => {
    if (!currentFile) return;

    resumeViewer.innerHTML = '<div class="empty-state">Loading resume...</div>';
    viewerContainer.style.display = 'block';

    try {
        if (currentFile.type === 'application/pdf') {
            await renderPDF(currentFile);
        } else if (currentFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                   currentFile.type === 'application/msword') {
            await renderDOCX(currentFile);
        } else if (currentFile.type === 'text/plain') {
            await renderText(currentFile);
        } else if (currentFile.type === 'text/html') {
            await renderHTML(currentFile);
        }
    } catch (error) {
        console.error('Error rendering resume:', error);
        resumeViewer.innerHTML = `<div class="empty-state">Error loading resume: ${error.message}</div>`;
    }
});

// Render PDF
async function renderPDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    resumeViewer.innerHTML = '';
    let htmlContent = '<div class="resume-content">';

    // Render each page
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const scale = 1.5;
        const viewport = page.getViewport({ scale });

        // Create canvas
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        canvas.className = 'pdf-page';

        // Render page
        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;

        resumeViewer.appendChild(canvas);

        // Extract text for HTML download
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        htmlContent += `<p>${pageText}</p>`;
    }

    htmlContent += '</div>';
    currentHtmlContent = htmlContent;
}

// Render DOCX
async function renderDOCX(file) {
    if (typeof mammoth === 'undefined') {
        resumeViewer.innerHTML = '<div class="empty-state">DOCX viewer library not loaded. Please refresh the page.</div>';
        return;
    }

    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });

    const htmlContent = `<div class="resume-content">${result.value}</div>`;
    resumeViewer.innerHTML = htmlContent;
    currentHtmlContent = htmlContent;

    if (result.messages.length > 0) {
        console.warn('DOCX conversion warnings:', result.messages);
    }
}

// Render Text
async function renderText(file) {
    const text = await file.text();
    const lines = text.split('\n');

    let htmlContent = '<div class="resume-content">';

    lines.forEach(line => {
        const trimmedLine = line.trim();
        if (trimmedLine) {
            // Try to detect headings (all caps or ending with colon)
            if (trimmedLine === trimmedLine.toUpperCase() && trimmedLine.length < 50) {
                htmlContent += `<h2>${escapeHtml(trimmedLine)}</h2>`;
            } else if (trimmedLine.endsWith(':') && trimmedLine.length < 50) {
                htmlContent += `<h3>${escapeHtml(trimmedLine)}</h3>`;
            } else if (trimmedLine.startsWith('•') || trimmedLine.startsWith('-') || trimmedLine.startsWith('*')) {
                htmlContent += `<li>${escapeHtml(trimmedLine.substring(1).trim())}</li>`;
            } else {
                htmlContent += `<p>${escapeHtml(trimmedLine)}</p>`;
            }
        }
    });

    htmlContent += '</div>';
    resumeViewer.innerHTML = htmlContent;
    currentHtmlContent = htmlContent;
}

// Render HTML
async function renderHTML(file) {
    const text = await file.text();
    const htmlContent = `<div class="resume-content">${text}</div>`;
    resumeViewer.innerHTML = htmlContent;
    currentHtmlContent = htmlContent;
}

// Escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Close viewer
closeViewerBtn.addEventListener('click', () => {
    viewerContainer.style.display = 'none';
});

// Download as HTML
downloadHtmlBtn.addEventListener('click', () => {
    if (!currentHtmlContent && !currentFile) return;

    let htmlToDownload = currentHtmlContent;

    // If it's a PDF (canvas-based), get the visible text instead
    if (currentFile.type === 'application/pdf') {
        const canvases = resumeViewer.querySelectorAll('canvas');
        if (canvases.length > 0) {
            htmlToDownload = currentHtmlContent || '<div class="resume-content"><p>PDF content</p></div>';
        }
    } else if (!currentHtmlContent) {
        htmlToDownload = resumeViewer.innerHTML;
    }

    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${currentFile.name} - Resume</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            max-width: 900px;
            margin: 40px auto;
            padding: 40px;
            background: white;
            line-height: 1.6;
            color: #333;
        }
        h1 { font-size: 2rem; border-bottom: 3px solid #667eea; padding-bottom: 10px; margin-top: 20px; }
        h2 { font-size: 1.5rem; color: #667eea; margin-top: 20px; }
        h3 { font-size: 1.2rem; margin-top: 15px; }
        p { margin-bottom: 10px; }
        ul, ol { margin-left: 25px; margin-bottom: 15px; }
        li { margin-bottom: 5px; }
        a { color: #667eea; text-decoration: none; }
        a:hover { text-decoration: underline; }
    </style>
</head>
<body>
    ${htmlToDownload}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFile.name.replace(/\.[^/.]+$/, '') + '.html';
    a.click();
    URL.revokeObjectURL(url);
});

// Print resume
printResumeBtn.addEventListener('click', () => {
    window.print();
});
