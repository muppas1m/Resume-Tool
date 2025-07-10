
// Method for remove highlights from an HTML (mainly used to save the html states in local storage)
// Can save without this too but to make sure the content will get fresh highlights after loading / opening the page

export function deHighlightHTML(htmlContent) {
    // Create a temporary div to parse and manipulate the HTML
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;
    
    // Find all highlight spans and replace them with their text content
    const highlightSpans = tempDiv.querySelectorAll('.highlight-match, .highlight-jd-only');
    
    highlightSpans.forEach(span => {
        // Replace the span with its text content
        const textNode = document.createTextNode(span.textContent);
        span.parentNode.replaceChild(textNode, span);
    });
    
    return tempDiv.innerHTML;
}

/**
 * Utility functions to save and restore cursor position in contenteditable elements
 */

/**
 * Save the current cursor position in a contenteditable element
 * @param {HTMLElement} element - The contenteditable element
 * @returns {Object} - Position data that can be used to restore cursor
 */
export function saveCursorPosition(element) {
    const selection = window.getSelection();
    if (selection.rangeCount === 0) return null;
    
    const range = selection.getRangeAt(0);
    const preCaretRange = range.cloneRange();
    preCaretRange.selectNodeContents(element);
    preCaretRange.setEnd(range.endContainer, range.endOffset);
    
    return {
        start: preCaretRange.toString().length,
        end: preCaretRange.toString().length + range.toString().length,
        text: preCaretRange.toString()
    };
}

/**
 * Restore cursor position in a contenteditable element
 * @param {HTMLElement} element - The contenteditable element
 * @param {Object} position - Position data from saveCursorPosition
 */
export function restoreCursorPosition(element, position) {
    if (!position) return;
    
    const selection = window.getSelection();
    const range = document.createRange();
    
    try {
        // Find the text node and offset that corresponds to our saved position
        const walker = document.createTreeWalker(
            element,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );
        
        let currentPos = 0;
        let textNode;
        let targetOffset = position.start;
        
        while (textNode = walker.nextNode()) {
            const textLength = textNode.textContent.length;
            
            if (currentPos + textLength >= targetOffset) {
                // Found the target text node
                const offset = targetOffset - currentPos;
                range.setStart(textNode, Math.min(offset, textLength));
                range.setEnd(textNode, Math.min(offset, textLength));
                break;
            }
            
            currentPos += textLength;
        }
        
        // If we couldn't find the exact position, place cursor at the end
        if (!textNode) {
            range.selectNodeContents(element);
            range.collapse(false);
        }
        
        selection.removeAllRanges();
        selection.addRange(range);
        
    } catch (error) {
        console.warn('Could not restore cursor position:', error);
        // Fallback: place cursor at the end
        const range = document.createRange();
        range.selectNodeContents(element);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
    }
}