import { deHighlightHTML } from "./utils";

/**
 * Export edited resume content
 */
// export function exportEditedResume(target) {
//     if (target.innerHTML.trim()) {
//         const cleanHTML = deHighlightHTML(target.innerHTML);
        
//         // Convert HTML to plain text for export
//         const tempDiv = document.createElement('div');
//         tempDiv.innerHTML = cleanHTML;
//         const plainText = tempDiv.textContent || tempDiv.innerText || '';
        
//         // Create and download file
//         const blob = new Blob([plainText], { type: 'text/plain' });
//         const url = URL.createObjectURL(blob);
//         const link = document.createElement('a');
//         link.href = url;
//         link.download = 'edited-resume.txt';
//         link.click();
//         URL.revokeObjectURL(url);
        
//         // console.log('📥 Edited resume exported');
//     } else {
//         alert('No edited resume content to export');
//     }
// }

/**
 * Export as HTML (bonus option)
 */
// export function exportAsHTML(target) {
//     const cleanHTML = deHighlightHTML(target.innerHTML);
//     const fullHTML = `
//     <!DOCTYPE html>
//     <html>
//     <head>
//         <meta charset="utf-8">
//         <title>Resume</title>
//         <style>
//             body { font-family: Calibri, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
//             .section-header { font-size: 18px; font-weight: bold; color: #2c3e50; text-transform: uppercase; margin-top: 20px; margin-bottom: 10px; border-bottom: 2px solid #667eea; padding-bottom: 5px; }
//             .resume-title { font-size: 16px; font-weight: bold; color: #2c3e50; margin-top: 15px; margin-bottom: 5px; }
//             .date-range { font-style: italic; color: #6c757d; margin-bottom: 5px; }
//             .bullet-point { margin-left: 20px; margin-bottom: 5px; }
//             .bullet-point:before { content: "• "; color: #667eea; font-weight: bold; }
//         </style>
//     </head>
//     <body>
//         ${cleanHTML}
//     </body>
//     </html>`;
    
//     const blob = new Blob([fullHTML], { type: 'text/html' });
//     const url = URL.createObjectURL(blob);
//     const link = document.createElement('a');
//     link.href = url;
//     link.download = 'resume.html';
//     link.click();
//     URL.revokeObjectURL(url);
// }

export function exportDox(template, editedResumeHTML){
    if(!template) return;

    const dehighlighted = deHighlightHTML(editedResumeHTML.innerHTML); // To remove keyword match highlights 

    const temp = document.createElement('div');

    temp.innerHTML = dehighlighted;

    const editedData = extractEditedSections(temp);
    template.render(editedData);

    const output = template.getZip().generate({
        type: "blob",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });

    downloadBlob(output, "testing")
}

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function extractEditedSections(container) {
  const data = {};
  container.querySelectorAll('.editable-section').forEach(section => {
    const key = section.dataset.key;
    data[key] = section.innerHTML;
  });
  return data;
}