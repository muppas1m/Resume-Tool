// For adjusting the widths of resume and jd sections (for user editing)
export class ResizablePanels {
    constructor(options = {}) {
        // Configuration settings
        this.settings = {
            minJDWidth: options.minJDWidth || 20, // Minimum JD panel width percentage
            maxJDWidth: options.maxJDWidth || 50, // Maximum JD panel width percentage
            minResumeWidth: options.minResumeWidth || 50, // Minimum Resume panel width percentage
            autoMinimizeThreshold: options.autoMinimizeThreshold || 25, // Auto-minimize threshold
            ...options
        };

        this.container = document.getElementById('comparisonContainer');
        this.jdPanel = document.getElementById('jdPanel');
        this.resumePanel = document.getElementById('resumePanel');
        this.divider = document.getElementById('panelDivider');
        this.widthIndicator = document.getElementById('widthIndicator');
        this.collapseBtn = document.getElementById('collapseJDBtn');

        this.isDragging = false;
        this.startX = 0;
        this.startJDWidth = 0;
        this.containerWidth = 0;

        this.init();
    }

    init() {
        this.divider.addEventListener('mousedown', this.startDrag.bind(this));
        document.addEventListener('mousemove', this.drag.bind(this));
        document.addEventListener('mouseup', this.stopDrag.bind(this));

        // Touch events for mobile
        this.divider.addEventListener('touchstart', this.startDrag.bind(this));
        document.addEventListener('touchmove', this.drag.bind(this));
        document.addEventListener('touchend', this.stopDrag.bind(this));

        // Prevent text selection during drag
        this.divider.addEventListener('selectstart', (e) => e.preventDefault());

        // Window resize handler
        window.addEventListener('resize', this.handleResize.bind(this));
    }

    startDrag(e) {
        this.isDragging = true;
        this.startX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
        this.containerWidth = this.container.offsetWidth - 8; // Subtract divider width
        this.startJDWidth = this.jdPanel.offsetWidth;

        this.divider.classList.add('dragging');
        this.container.classList.add('no-transition');
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        e.preventDefault();
    }

    drag(e) {
        if (!this.isDragging) return;

        const currentX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
        const deltaX = currentX - this.startX;
        const newJDWidth = this.startJDWidth + deltaX;

        // Calculate percentages
        let jdPercent = (newJDWidth / this.containerWidth) * 100;

        // Apply constraints with settings
        jdPercent = Math.max(this.settings.minJDWidth, Math.min(this.settings.maxJDWidth, jdPercent));
        const resumePercent = 100 - jdPercent;

        // Ensure resume panel doesn't go below minimum
        if (resumePercent >= this.settings.minResumeWidth) {
            this.jdPanel.style.width = jdPercent + '%';
            this.updateWidthIndicator(jdPercent, resumePercent);
        }

        e.preventDefault();
    }

    stopDrag() {
        if (!this.isDragging) return;

        this.isDragging = false;
        this.divider.classList.remove('dragging');
        this.container.classList.remove('no-transition');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';

        // Check if JD panel should be minimized
        const jdWidth = this.jdPanel.offsetWidth;
        const jdPercent = (jdWidth / this.containerWidth) * 100;

        if (jdPercent <= this.settings.autoMinimizeThreshold) {
            this.minimizeJDPanel();
        }
    }

    minimizeJDPanel() {
        this.jdPanel.classList.add('minimized');
        this.container.classList.add('jd-minimized');
        this.jdPanel.style.width = this.settings.minJDWidth + '%';
        this.collapseBtn.textContent = '▶ Expand';
        this.collapseBtn.classList.add('collapsed');
    }

    expandJDPanel() {
        this.jdPanel.classList.remove('minimized');
        this.container.classList.remove('jd-minimized');
        this.jdPanel.style.width = '50%';
        this.collapseBtn.textContent = '◀ Minimize';
        this.collapseBtn.classList.remove('collapsed');
    }

    toggleJDPanel() {
        if (this.jdPanel.classList.contains('minimized')) {
            this.expandJDPanel();
        } else {
            this.minimizeJDPanel();
        }
    }

    updateWidthIndicator(jdPercent, resumePercent) {
        this.widthIndicator.textContent = `JD: ${Math.round(jdPercent)}% | Resume: ${Math.round(resumePercent)}%`;
    }

    resetPanels() {
        this.jdPanel.style.width = '50%';
        this.expandJDPanel();
    }

    handleResize() {
        // Recalculate on window resize
        if (window.innerWidth <= 768) {
            // Mobile: stack panels vertically
            this.jdPanel.style.width = '100%';
        } else if (!this.jdPanel.classList.contains('minimized')) {
            // Desktop: maintain proportions
            const currentJDPercent = (this.jdPanel.offsetWidth / (this.container.offsetWidth - 8)) * 100;
            if (currentJDPercent <= this.settings.autoMinimizeThreshold) {
                this.minimizeJDPanel();
            }
        }
    }

    // Method to update settings dynamically
    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };

        // Apply new minimum width if currently minimized
        if (this.jdPanel.classList.contains('minimized')) {
            this.jdPanel.style.width = this.settings.minJDWidth + '%';
        }

        // Update CSS custom properties for dynamic styling
        document.documentElement.style.setProperty('--min-jd-width', this.settings.minJDWidth + '%');
    }

    // Method to get current settings
    getSettings() {
        return { ...this.settings };
    }
}