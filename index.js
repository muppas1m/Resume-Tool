// import { exportDox } from './fileExport.js';
import { handleFileUpload } from './fileUploadAndProcessor.js';
import { ResizablePanels } from './ResizablePanels.js';
import { deleteAppData, loadSavedData, saveAppData } from './stateManagement.js';
import { deHighlightHTML, restoreCursorPosition, saveCursorPosition } from './utils.js';

const jdElement = document.getElementById('jobDescription');
const jdWithHighLights = document.getElementById('jdHighlighted');
const customKeyWordsElement = document.getElementById('customKeywords');
const resumeWithHighLights = document.getElementById('resumeHighlighted');
const statusDiv = document.getElementById('uploadStatus');
const fileUploadElement = document.getElementById('resumeUpload');
const fileUploadTrigger = document.getElementById('uploadTrigger');

let currentJDAnalysisTab = 0;
let resizableInstance;

// In-memory storage for the application
const appData = {
    jobDescription: '', // JD Rich text
    resumeText: '', // resume document's HTML text
    jdKeywords: new Set(), // same as custom keywords provided 
    resumeKeywords: new Set(), // resume words which matched the required keywords
    matchedKeywords: new Set(), // matched keywords from JD to resume
    customKeywords: new Set(), // user provided custom keywords or phrases
    jdOnlyKeywords: new Set(), // keywords those unmatched in the resume from the custom keywords list
    fileName: '', // Resume file name
    isResumeModified: false, // Flag to identify if the resume has been edited by the user
    template: null,
};

/**
 * Debounced auto-save to prevent excessive saving during editing
 */
// let autoSaveTimeout;
// function debounceAutoSave() {
//     clearTimeout(autoSaveTimeout);
//     autoSaveTimeout = setTimeout(() => {
//         if (typeof saveCompleteAppState === 'function') {
//             saveCompleteAppState(appData);
//             console.log('💾 Auto-saved after resume edit');
//         }
//     }, 2000); // Save 2 seconds after user stops typing
// }

function handleFileChange(e){
    if(appData.isResumeModified){
        const input = confirm("Resume has been modified!\n\n Are you sure you want to upload new resume (your existing changes will be ignored)?");
        if(!input){
            e.preventDefault();
            return;
        }
    }
    fileUploadElement.click(); // manual file dialog trigger
}

// Input listener to update Custom keywords
customKeyWordsElement.addEventListener('input', function (e) {
    const keywords = e.target.value.split(',').map(k => k.trim().toLowerCase()).filter(k => k.length > 0);
    appData.customKeywords = new Set(keywords);
});

// Enhanced context menu functionality
let contextMenu = document.getElementById('contextMenu');

document.addEventListener('contextmenu', function (e) {
    const selectedText = window.getSelection().toString().trim();

    if (selectedText) {
        e.preventDefault();
        appData.selectedText = selectedText.toLowerCase();
        appData.selectedElement = e.target;

        // Check if the selected text is already highlighted
        const isHighlighted = e.target.classList.contains('highlight-match') ||
            e.target.classList.contains('highlight-jd-only') ||
            (e.target.closest('.highlight-match, .highlight-jd-only') !== null);

        showContextMenu(e.pageX, e.pageY, isHighlighted);
    }
});

// To collapse the context menu
document.addEventListener('click', function () {
    contextMenu.style.display = 'none';
});

// Context menu
function showContextMenu(x, y, isHighlighted) {
    contextMenu.innerHTML = ''; // Clear previous content

    const menuItem = document.createElement('div');
    menuItem.className = 'context-menu-item';

    if (appData.customKeywords.has(appData.selectedText)) {
        menuItem.textContent = '➖ Remove from Custom Keywords';
        menuItem.addEventListener('click', removeFromCustomKeywords);
    } else {
        menuItem.textContent = '🎯 Add to Custom Keywords';
        menuItem.addEventListener('click', addToCustomKeywords);
    }

    contextMenu.appendChild(menuItem);

    contextMenu.style.display = 'block';
    contextMenu.style.left = x + 'px';
    contextMenu.style.top = y + 'px';
}

// method to extract keywords(provided) from a text
function extractKeywords(text, useCustomAsTarget = false) {
    // Remove HTML tags for keyword extraction but preserve structure
    const textForKeywords = text.replace(/<[^>]*>/g, ' ');

    // If we want to use custom keywords as target (for JD analysis)
    if (useCustomAsTarget && appData.customKeywords.size > 0) {
        // console.log(`📋 Using ${appData.customKeywords.size} custom keywords as targets`);
        const statusElement = document.getElementById('extractionStatus');
        if (statusElement) {
            statusElement.innerHTML = `🎯 Custom Keywords (${appData.customKeywords.size})`;
            statusElement.style.color = '#28a745';
        }
        return new Set(appData.customKeywords);
    }

    // For actual text analysis (extract what's really in the document)
    const extractedKeywords = new Set();

    // If custom keywords exist, find which ones actually appear in this text
    if (appData.customKeywords.size > 0) {
        for (const keyword of appData.customKeywords) {
            if (textForKeywords.toLowerCase().includes(keyword.toLowerCase())) {
                extractedKeywords.add(keyword);
            }
        }
        // console.log(`📊 Found ${extractedKeywords.size} custom keywords in text`);
        return extractedKeywords;
    }
}

// Method to highlight the words or sequences in a text
function highlightText(text, keywords, className) {
    // console.log(keywords);
    // let highlightedText = text;

    // // Sort keywords by length (longest first) to avoid partial replacements
    // const sortedKeywords = Array.from(keywords).sort((a, b) => b.length - a.length);

    // sortedKeywords.forEach(keyword => {
    //     const regex = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    //     highlightedText = highlightedText.replace(regex, `<span class="${className}">$&</span>`);
    // });

    // return highlightedText;

    return highlightTextRevised(text, keywords, className);
}

function highlightTextRevised(text, keywords, className) {
    // let highlightedText = text;
    let matches = [];

    // Sort keywords by length (longest first) to prioritize longer matches
    // Also, create a flexible regex for each keyword
    const sortedKeywords = Array.from(keywords).sort((a, b) => b.length - a.length);

    sortedKeywords.forEach(keyword => {
        // Escape special regex characters in the keyword
        const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        // Create a regex that accounts for potential variations in apostrophes
        // and is more flexible with word boundaries.
        // \b will still be used, but we might consider a more complex pattern
        // if exact word boundaries are consistently problematic for internal chars.
        // For 'bachelor's', we'll try to match both ' and ’
        const flexibleKeyword = escapedKeyword.replace(/'/g, '[’\']');

        // We use lookarounds to ensure we don't match within already highlighted spans.
        // This is tricky and often leads to complex regex. A better approach for overlaps
        // is to find all matches first and then apply highlighting.
        // For simplicity with the provided issues, we'll focus on the second point (special chars)
        // and the general strategy for overlaps by sorting and then processing.

        // The 'gi' flag is important for global, case-insensitive matching.
        // We'll keep \b for now, but acknowledge its limitations with internal non-word characters.
        const regex = new RegExp(`\\b${flexibleKeyword}\\b`, 'gi');

        let match;
        // Find all matches for the current keyword
        while ((match = regex.exec(text)) !== null) {
            const start = match.index;
            const end = match.index + match[0].length;
            const matchedText = match[0];

            // Check for overlaps with already identified highlights.
            // We want to prioritize the longest match.
            // If a new match completely contains an existing smaller match, remove the smaller one.
            // If an existing highlight completely contains a new match, ignore the new match.
            // If they partially overlap, this requires more complex logic (e.g., merging or choosing one).
            // For this specific problem (longer sequences taking precedence), we'll ensure
            // that if "sql commands" is found, it will override "sql".

            let isOverlapped = false;
            for (let i = matches.length - 1; i >= 0; i--) {
                const existingMatch = matches[i];
                // New match is completely contained within an existing one, ignore new.
                if (start >= existingMatch.start && end <= existingMatch.end) {
                    isOverlapped = true;
                    break;
                }
                // Existing match is completely contained within the new one, remove existing.
                if (existingMatch.start >= start && existingMatch.end <= end) {
                    matches.splice(i, 1); // Remove the smaller, contained match
                }
            }

            if (!isOverlapped) {
                matches.push({ start, end, matchedText });
            }
        }
    });

    // Sort all collected matches by their start index
    matches.sort((a, b) => a.start - b.start);

    // Build the highlighted string
    let result = [];
    let lastIndex = 0;

    matches.forEach(match => {
        // Add the text before the current match
        result.push(text.substring(lastIndex, match.start));
        // Add the highlighted text
        result.push(`<span class="${className}">`);
        result.push(text.substring(match.start, match.end)); // Use substring from original text
        result.push(`</span>`);
        lastIndex = match.end;
    });

    // Add any remaining text after the last match
    result.push(text.substring(lastIndex));

    return result.join('');
}

function scrollToAnalysisSection() {
    document.getElementById('comparisonContainer').scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('comparisonContainer').focus();
}

function scrollToUploadSection(){
    document.getElementById('uploadSection').scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('uploadSection').focus();
}

function manualAnalyzeResume(){
    analyzeResume();
    setTimeout(scrollToAnalysisSection, 100)
}

// Method to check the score of the resume against the custom keywords (or phrases)
function analyzeResume() {
    // Get current job description
    appData.jobDescription = jdElement.innerText || jdElement.textContent;

    if (!appData.jobDescription.trim()) {
        alert('Please enter a job description');
        return;
    }

    // Handle resume content - check if it's been edited
    
    // If resume has been edited (has content), use the edited version

    // this is getting executed from the second time onwards
    // if (resumeWithHighLights.innerHTML.trim()) {
    //     const cleanHTML = deHighlightHTML(resumeWithHighLights.innerHTML);
    //     appData.resumeText = cleanHTML;
    //     appData.isResumeHTML = true;
    //     // console.log('📝 Using edited resume content for analysis');
    // }
    
    // Check if we have resume content
    if (!appData.resumeText.trim()) {
        alert('Please upload a resume or edit the resume content');
        return;
    }

    // Check custom keywords
    if (appData.customKeywords.size === 0) {
        const proceed = confirm(
            '⚠️ No custom keywords provided!\n\n' +
            '• Add specific keywords/phrases in the "Custom Keywords" field above for precise control\n\n' +
            'Continue anyway?'
        );
        
        if (!proceed) {
            document.getElementById('customKeywords').scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('customKeywords').focus();
            return;
        }
    }

    try {
        // Extract keywords using existing logic
        appData.jdKeywords = extractKeywords(appData.jobDescription, true);
        appData.resumeKeywords = extractKeywords(appData.resumeText, false);

        if (appData.jdKeywords.size === 0) {
            alert('⚠️ No keywords could be extracted from the job description. Please try adding custom keywords or check your job description content.');
            return;
        }

        // Find matches and differences
        appData.matchedKeywords = new Set([...appData.jdKeywords].filter(x => appData.resumeKeywords.has(x)));
        appData.jdOnlyKeywords = new Set([...appData.jdKeywords].filter(x => !appData.resumeKeywords.has(x)));

        // console.log(`📊 Analysis Results:`);
        // console.log(`   Target Keywords (JD): ${appData.jdKeywords.size}`);
        // console.log(`   Found in Resume: ${appData.resumeKeywords.size}`);
        // console.log(`   Matched: ${appData.matchedKeywords.size}`);
        // console.log(`   Missing: ${appData.jdOnlyKeywords.size}`);

        // Highlight job description
        let jdHighlighted;
        if(currentJDAnalysisTab){
            // Highlight keywords section
            const temp = document.createElement('div');
            const keywordsSection = document.createElement('ul');
            keywordsSection.classList.add('custom_keywordsList');
            for(let word of appData.customKeywords){
                let e = document.createElement('li');
                e.innerText = word;
                keywordsSection.appendChild(e);
            }
            temp.appendChild(keywordsSection);
            jdHighlighted = highlightText(temp.innerHTML, appData.matchedKeywords, 'highlight-match');
            jdHighlighted = highlightText(jdHighlighted, appData.jdOnlyKeywords, 'highlight-jd-only');

        } else{
            const jdHTML = jdElement.innerHTML;
            jdHighlighted = highlightText(jdHTML, appData.matchedKeywords, 'highlight-match');
            jdHighlighted = highlightText(jdHighlighted, appData.jdOnlyKeywords, 'highlight-jd-only');
        }


        // Highlight resume content
        let resumeDisplayContent = highlightText(appData.resumeText, appData.matchedKeywords, 'highlight-match');

        // Display results
        jdWithHighLights.innerHTML = jdHighlighted;
        resumeWithHighLights.innerHTML = resumeDisplayContent;
        resumeWithHighLights.classList.add('resume-format');

        // **CRITICAL: Restore cursor position after updating innerHTML**
        setTimeout(() => {
            restoreCursorPosition(resumeWithHighLights, savedCursorPosition);
            savedCursorPosition = null; // Clear after use
        }, 0);

        document.getElementById('comparisonContainer').style.display = 'flex';
        displayMatchRate();

        // Clear edit feedback since analysis is complete
        // clearEditFeedback();

    } catch (error) {
        console.error('Analysis error:', error);
        alert('Error during analysis. Please try again.');
    } finally {
        turnOffAnalyzeLoading();
    }
}

let autoAnalyzeTimeout;
let savedCursorPosition = null;

// Analyzer with debounce
function autoAnalyze(){
    clearTimeout(autoAnalyzeTimeout);
    autoAnalyzeTimeout = setTimeout(() => {
        savedCursorPosition = saveCursorPosition(resumeWithHighLights);
        analyzeResume();
    }, 1000) // after 1s, user stops editing
}

// Listener for resume edits
function handleEditResume(e){
    try{
        const plainHTML = deHighlightHTML(e.target.innerHTML);
        appData.resumeText = plainHTML;
        appData.isResumeModified = true;

        // Mark that resume is now HTML format (since user is editing formatted content)
        appData.isResumeHTML = true;

        // turn on loader feedback that content is being analyzed
        turnOnAnalyzeLoading();

        autoAnalyze();

        // Optional: Auto-save after editing (with debouncing)
        // deBounceAutoSave();
    }  catch (error) {
        // console.error('❌ Error handling resume edit:', error);
        
        // Fallback
        appData.resumeText = appData.resumeText || '';
    }
}

/**
 * Visual feedback for analyze loader
 */
function turnOnAnalyzeLoading() {
    const analyzeBtn = document.querySelector('.btn-primary');
    const matchDisplay = document.querySelector('.match-rate-display');
    const loader = document.getElementById('miniLoader');

    analyzeBtn.textContent = '🔄 Analyzing...';
    analyzeBtn.disabled = true;
    analyzeBtn.style.background = 'linear-gradient(135deg, #f39c12 0%, #e67e22 100%)';
    loader.classList.remove('hidden');
    matchDisplay.classList.add('analyzing');
}

function turnOffAnalyzeLoading(){
    const analyzeBtn = document.querySelector('.btn-primary');
    const matchDisplay = document.querySelector('.match-rate-display');
    const loader = document.getElementById('miniLoader');

    loader.classList.add('hidden');
    matchDisplay.classList.remove('analyzing');
    analyzeBtn.textContent = '🔍 Analyze Resume';
    analyzeBtn.disabled = false;
    analyzeBtn.style.background = '';
}

// Method to update the score
function displayMatchRate() {
    const matchRate = appData.jdKeywords.size > 0 ?
        Math.round((appData.matchedKeywords.size / appData.jdKeywords.size) * 100) : 0;

    // document.getElementById('matchRateNumber').textContent = matchRate + '%';
    document.getElementById('miniMatchRateNumber').textContent = matchRate + '%';
}

// Handler to add a selection to custom keywords
function addToCustomKeywords() {
    if (appData.selectedText && !appData.customKeywords.has(appData.selectedText)) {
        appData.customKeywords.add(appData.selectedText);
        updateCustomKeywordsDisplay();
        // Re-analyze if analysis was already performed
        if (appData.jdKeywords.size > 0) {
            analyzeResume();
        }
    }
}
// To remove a selection from custom keywords
function removeFromCustomKeywords() {
    if (appData.selectedText && appData.customKeywords.has(appData.selectedText)) {
        appData.customKeywords.delete(appData.selectedText);
        updateCustomKeywordsDisplay();
        // Re-analyze if analysis was already performed
        if (appData.jdKeywords.size > 0) {
            analyzeResume();
        }
    }
}

function updateCustomKeywordsDisplay() {
    customKeyWordsElement.value = Array.from(appData.customKeywords).join(', ');
}

// Method to clear the current comparison container and its elements
function clearHighlights() {
    jdWithHighLights.innerHTML = '';
    resumeWithHighLights.innerHTML = '';
    resumeWithHighLights.classList.remove('resume-format');
    document.getElementById('comparisonContainer').style.display = 'none';
}

function toggleJdAanalysis(e){
    e.stopPropagation();
    currentJDAnalysisTab ^= 1;
    analyzeResume();
}

function initializeKeyBoardShortcuts(){
    /**
     * Enhanced keyboard shortcuts for resume editing
     */
    document.addEventListener('keydown', function(e) {
        // Ctrl/Cmd + Enter to re-analyze
        // console.log(e.ctrlKey, e.key);
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            manualAnalyzeResume();
        }

        if((e.ctrlKey || e.metaKey) && e.key === 'Shift'){
            if(jdWithHighLights.innerHTML && resumeWithHighLights.innerHTML){
                toggleJDPanel();
            }
            e.preventDefault();
        }

        if((e.ctrlKey || e.metaKey) && e.key === 'o'){
            handleFileChange(e);
            e.preventDefault();
        }

        if((e.ctrlKey || e.metaKey) && e.key === 'ArrowUp'){
            scrollToUploadSection();
            e.preventDefault();
        }

        if((e.ctrlKey || e.metaKey) && e.key === 'ArrowDown'){
            scrollToAnalysisSection();
            e.preventDefault();
        }

        if((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === '0')){
            if(jdWithHighLights.innerHTML && resumeWithHighLights.innerHTML){
                toggleJdAanalysis(e);
                e.preventDefault();
            }
        }
    });
}

// functions to minimize/maximize JD highlight section
function toggleJDPanel() {
    resizableInstance.toggleJDPanel();
}

function expandJDPanel(){
    resizableInstance.expandJDPanel();
}

function minimizeJDPanel(){
    resizableInstance.minimizeJDPanel();
}

window.addEventListener('beforeunload', () => saveAppData(appData, resumeWithHighLights, jdElement));

document.addEventListener('DOMContentLoaded', () => {
    loadSavedData(appData, jdElement);

    if(appData.fileName){
        statusDiv.innerHTML = `<div class="success">✅ "${appData.fileName}" is ready to analyze!</div>`;
    }
    
    updateCustomKeywordsDisplay();
});

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Initialize with custom settings
    resizableInstance = new ResizablePanels({
        minJDWidth: 20,        // Minimum JD panel width (20%)
        maxJDWidth: 50,        // Maximum JD panel width (50%)
        minResumeWidth: 50,    // Minimum Resume panel width (50%)
        autoMinimizeThreshold: 25  // Auto-minimize when dragged below 25%
    });

    // Change minimum width anytime
    // resizableInstance.updateSettings({ minJDWidth: 25 });

    const analyzeResumeBtn = document.getElementById('analyzeResumeBtn');
    if(analyzeResumeBtn) analyzeResumeBtn.addEventListener('click', manualAnalyzeResume);

    const clearHighlightsBtn = document.getElementById('clearHighlightsBtn');
    if(clearHighlightsBtn) clearHighlightsBtn.addEventListener('click', clearHighlights);

    // const exportResumeBtn = document.getElementById('exportResumeBtn');
    // if(exportResumeBtn) exportResumeBtn.addEventListener('click', () => exportDox(appData.template, resumeWithHighLights));

    const deleteAppDataBtn = document.getElementById('deleteAppDataBtn');
    if(deleteAppDataBtn) deleteAppDataBtn.addEventListener('click', deleteAppData);

    const collapseJDBtn = document.getElementById('collapseJDBtn');
    if(collapseJDBtn) collapseJDBtn.addEventListener('click', toggleJDPanel);

    fileUploadTrigger.addEventListener('click', handleFileChange);

    // listen for file changes/ uploads
    if(fileUploadElement) fileUploadElement.addEventListener('change', (e) => handleFileUpload(e, appData, statusDiv).then(() => {
        appData.isResumeModified = false;
        clearHighlights();
    }));

    // Job description input change listener
    jdElement.addEventListener('input', function (e) {
        appData.jobDescription = e.target.innerText || e.target.textContent;
    });

    // use the highlights section of the JD to perform changes with in
    // Not recommended to maintain single source of truth

    // jdWithHighLights.addEventListener('input', function (e) {
    //     appData.jobDescription = e.target.innerText || e.target.textContent;
    // })

    resumeWithHighLights.addEventListener('input', handleEditResume);

    const jdAnalysis = document.getElementById('jdAnalysis');
    if(jdAnalysis) jdAnalysis.addEventListener('click', toggleJdAanalysis);

    initializeKeyBoardShortcuts();
});