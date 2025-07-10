import { deHighlightHTML } from "./utils";

const APP_DATA_KEY = "mySavedData";

// To save app data when accidental closes/reloads

// deps: appData, jdElement, 
export function saveAppData(appData, resumeWithHighLights, jdElement) {
    // complete the analysis just before terminating the tool, 
    // this helps to set the matched words or unmatched words of the app state
    // analyzeResume();

    const appDataToSave = {
        jobDescription: appData.jobDescription, // // JD Rich text
        resumeText: deHighlightHTML(resumeWithHighLights.innerHTML) || appData.resumeText, // resume document's HTML text
        jdKeywords: Array.from(appData.jdKeywords),
        resumeKeywords: Array.from(appData.resumeKeywords),
        matchedKeywords: Array.from(appData.matchedKeywords),
        jdOnlyKeywords: Array.from(appData.jdOnlyKeywords),
        customKeywords: Array.from(appData.customKeywords),
        jdHTML: jdElement.innerHTML || '',
        fileName: appData.fileName || '',
        isResumeModified: appData.isResumeModified || false,
    };
    localStorage.setItem(APP_DATA_KEY, JSON.stringify(appDataToSave));
}

export function getSavedData() {
    try {
        const raw = localStorage.getItem(APP_DATA_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        console.error("Error loading data:", e);
        return null;
    }
}

// To load saved app data when accidental closes/reloads
// deps: appData, jdElement, statusDiv, updateCustomKeywordsDisplay
export function loadSavedData(appData, jdElement) {
    const savedData = getSavedData();
    if(!savedData) return;

    appData.jobDescription = savedData.jobDescription || '';
    appData.resumeText = savedData.resumeText || '';
    appData.jdKeywords = new Set(savedData.jdKeywords);
    appData.resumeKeywords = new Set(savedData.resumeKeywords);
    appData.matchedKeywords = new Set(savedData.matchedKeywords);
    appData.jdOnlyKeywords = new Set(savedData.jdOnlyKeywords);
    appData.customKeywords = new Set(savedData.customKeywords);
    appData.fileName = savedData.fileName || '';
    appData.isResumeModified = savedData.isResumeModified || false,

    jdElement.innerHTML = savedData.jdHTML || '';
}

// method to clear app state
export function deleteAppData(){
    // const userConfirmed = confirm("Are you sure you want to delete the app data?\n\n will delete the following:\n1.Job Description\n2.Custom keywords or phrases\n3.Resume file and changes made till now.");

    // if(userConfirmed){
    //     // clearHighlights();
    // }
}