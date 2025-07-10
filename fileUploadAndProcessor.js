// import PizZip from 'pizzip';
// import Docxtemplater from 'docxtemplater';

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.11.338/pdf.worker.min.js';

// resume file upload handler 
export async function handleFileUpload(event, appData, statusDisplay) {
    const file = event.target.files[0];
    if (!file) return;

    try {
        let extractedContent = '';

        if (file.type === 'application/pdf') {
            extractedContent = await extractTextFromPDF(file);
            appData.resumeText = extractedContent; // This is HTML for PDFs now
            appData.isResumeHTML = true;
        } else if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            extractedContent = await extractTextFromDocx(file);
            // extractedContent = injectSectionMarkers(extractedContent);
            appData.resumeText = extractedContent; // This is HTML for DOCX
            // console.log(extractedContent);
            appData.isResumeHTML = true;
        } else {
            throw new Error('Unsupported file format. Please use PDF or DOCX.');
        }
        appData.fileName = file.name;
        statusDisplay.innerHTML = `<div class="success">✅ "${appData.fileName}" is ready to analyze!</div>`;

    } catch (error) {
        statusDisplay.innerHTML = `<div class="error">❌ Error: ${error.message}</div>`;
    }
}

const mammothOptions = {
    styleMap: [
            "p[style-name='Heading 1'] => h2.section-header",
            "p[style-name='Heading 2'] => h3.sub-header",
            "p[style-name='Heading 3'] => h4.sub-header",
            "b => strong",
            "i => em"
        ],
    includeDefaultStyleMap: true,
    convertImage: mammoth.images.imgElement(function(image) {
        return image.read("base64").then(function(imageBuffer) {
            return {
                src: "data:" + image.contentType + ";base64," + imageBuffer
            };
        });
    })
};

// Text extractor from docx file
export async function extractTextFromDocx(file) {
    const arrayBuffer = await file.arrayBuffer();

    // Use mammoth to convert to HTML instead of raw text to preserve formatting
    const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer }, mammothOptions);

    return result.value; // This is HTML, not plain text
}

// Text extractor from pdf files
export async function extractTextFromPDF(file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
    let htmlContent = '';

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();

        // Sort text items by Y position (top to bottom) then X position (left to right)
        const sortedItems = textContent.items.sort((a, b) => {
            const yDiff = Math.abs(a.transform[5] - b.transform[5]);
            if (yDiff > 5) return b.transform[5] - a.transform[5]; // Y position (top to bottom)
            return a.transform[4] - b.transform[4]; // X position (left to right)
        });

        let currentY = null;
        let lineText = '';

        for (const item of sortedItems) {
            const y = Math.round(item.transform[5]);
            const text = item.str;

            if (currentY === null) {
                currentY = y;
            }

            // If Y position changed significantly, we're on a new line
            if (Math.abs(currentY - y) > 2) {
                if (lineText.trim()) {
                    htmlContent += formatPDFLine(lineText.trim()) + '\n';
                }
                lineText = text;
                currentY = y;
            } else {
                // Same line, add space if needed
                if (lineText && !lineText.endsWith(' ') && !text.startsWith(' ')) {
                    lineText += ' ';
                }
                lineText += text;
            }
        }

        // Add the last line
        if (lineText.trim()) {
            htmlContent += formatPDFLine(lineText.trim()) + '\n';
        }

        if (i < pdf.numPages) {
            htmlContent += '\n--- Page ' + (i + 1) + ' ---\n\n';
        }
    }

    return htmlContent.trim();
}

function formatPDFLine(line) {
    // Detect different types of content and format accordingly
    if (isSectionHeader(line)) {
        return `<div class="section-header">${line}</div>`;
    } else if (isBulletPoint(line)) {
        return `<div class="bullet-point">${line.replace(/^[\s\-\*\•·]+/, '').trim()}</div>`;
    } else if (line.length < 100 && /^\s*[A-Z][A-Za-z\s,&]+\s*$/.test(line)) {
        // Likely a title or company name
        return `<div class="resume-title">${line}</div>`;
    } else if (/^\s*\d{4}\s*[-–]\s*(\d{4}|Present|Current)/i.test(line)) {
        // Date range
        return `<div class="date-range">${line}</div>`;
    } else {
        return `<p>${line}</p>`;
    }
}

// Method to check if the line is a section header
function isSectionHeader(line) {
    return (
        line.length < 50 && // Short lines
        (
            line === line.toUpperCase() || // All caps
            /^(EXPERIENCE|EDUCATION|SKILLS|PROJECTS|SUMMARY|OBJECTIVE|CERTIFICATIONS|ACHIEVEMENTS|AWARDS|PUBLICATIONS|LANGUAGES|INTERESTS|CONTACT|PROFILE)/i.test(line) ||
            /^\w+\s*(EXPERIENCE|EDUCATION|SKILLS|BACKGROUND|SUMMARY)$/i.test(line)
        )
    );
}

// method to check if line starts with bullet point indicators
function isBulletPoint(line) {
    return /^[\s\-\*\•·]+/.test(line) ||
        /^[\s]*[•·\-\*]\s+/.test(line) ||
        /^[\s]*\d+[\.\)]\s+/.test(line); // Numbered lists
}

// export async function getTemplate(file){
//     if(!file) return;
//     const arrayBuffer = await file.arrayBuffer();
    
//     // Load original DOCX as template
//     const zip = new PizZip(arrayBuffer);
//     const doc = new Docxtemplater(zip, {
//         paragraphLoop: true,
//         linebreaks: true,
//     });
//     return doc;
// }

// function injectSectionMarkers(rawHTML) {
//   const sectionTitles = {
//     professional_summary: 'PROFESSIONAL SUMMARY',
//     technical_skills: 'TECHNICAL SKILLS',
//     work_experience: 'WORK EXPERIENCE',
//     // education: 'EDUCATION',
//     awards: 'AWARDS'
//   };

//   const parser = new DOMParser();
//   const doc = parser.parseFromString(rawHTML, 'text/html');
//   const body = doc.body;

//   const result = [];
//   let currentSection = null;
//   let currentElements = [];
//   let isInEditableSection = false;

//   const isSectionTitle = (el) => {
//     if (el.tagName === 'P') {
//       const strong = el.querySelector('strong');
//       if (strong) {
//         const text = strong.textContent.trim().toUpperCase();
//         return Object.entries(sectionTitles).find(([key, title]) => title === text);
//       }
//     }
//     return null;
//   };

//   for (const el of Array.from(body.children)) {
//     const sectionInfo = isSectionTitle(el);
//     if (sectionInfo) {
//       // Save previous section if needed
//       if (isInEditableSection && currentSection && currentElements.length) {
//         result.push({
//           key: currentSection,
//           nodes: [...currentElements] // clone the collected nodes
//         });
//       }

//       // Start new section
//       currentSection = sectionInfo[0];
//       isInEditableSection = true;
//       currentElements = []; // Clear collected nodes
//     } else if (isInEditableSection) {
//       // Collect only content below the section title
//       currentElements.push(el);
//     }
//   }

//   // Push the final section content
//   if (isInEditableSection && currentSection && currentElements.length) {
//     result.push({
//       key: currentSection,
//       nodes: [...currentElements]
//     });
//   }

//   // Construct new HTML with markers only for editable parts (excluding section title)
//   const container = document.createElement('div');
//   const sourceChildren = Array.from(body.children);
//   let insertedSections = new Set();

//   for (let i = 0; i < sourceChildren.length; i++) {
//     const originalEl = sourceChildren[i];
//     const sectionInfo = isSectionTitle(originalEl);
    
//     if (sectionInfo) {
//       // Add the section title as-is (not wrapped)
//       container.appendChild(originalEl.cloneNode(true));

//       const key = sectionInfo[0];
//       const editable = result.find(sec => sec.key === key);

//       if (editable && !insertedSections.has(key)) {
//         const wrapper = document.createElement('div');
//         wrapper.className = 'editable-section';
//         wrapper.setAttribute('data-key', key);
//         editable.nodes.forEach(node => wrapper.appendChild(node.cloneNode(true)));
//         container.appendChild(wrapper);
//         insertedSections.add(key);
//         i += editable.nodes.length; // Skip already handled nodes
//       }
//     }
//   }

//   return container.innerHTML;
// }


// function injectSectionMarkers(rawHTML) {
//   const sectionTitles = {
//     professional_summary: 'PROFESSIONAL SUMMARY',
//     technical_skills: 'TECHNICAL SKILLS',
//     work_experience: 'WORK EXPERIENCE',
//     education: 'EDUCATION',
//     awards: 'AWARDS'
//   };

//   const parser = new DOMParser();
//   const doc = parser.parseFromString(rawHTML, 'text/html');
//   const body = doc.body;

//   const result = [];
//   let currentSection = null;
//   let currentElements = [];

//   const isSectionTitle = (el) => {
//     if (el.tagName === 'P') {
//       const strong = el.querySelector('strong');
//       if (strong) {
//         const text = strong.textContent.trim().toUpperCase();
//         return Object.entries(sectionTitles).find(([key, title]) => title === text);
//       }
//     }
//     return null;
//   };

//   for (const el of Array.from(body.children)) {
//     const sectionInfo = isSectionTitle(el);
//     if (sectionInfo) {
//       if (currentSection) {
//         result.push({ key: currentSection, nodes: currentElements });
//       }
//       currentSection = sectionInfo[0]; // key like 'work_experience'
//       currentElements = [el];
//     } else if (currentSection) {
//       currentElements.push(el);
//     }
//   }

//   // Push the last section
//   if (currentSection && currentElements.length) {
//     result.push({ key: currentSection, nodes: currentElements });
//   }

//   // Build final HTML
//   const container = document.createElement('div');
//   for (const section of result) {
//     const wrapper = document.createElement('div');
//     wrapper.className = 'editable-section';
//     wrapper.setAttribute('data-key', section.key);
//     section.nodes.forEach(node => wrapper.appendChild(node.cloneNode(true)));
//     container.appendChild(wrapper);
//   }

//   return container.innerHTML;
// }