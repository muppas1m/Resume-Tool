# Resume Tailoring Tool

Checks a resume against a job description. Paste the job description, upload your resume as a PDF or DOCX, and add the keywords or phrases you care about, or let the tool pick them from the job description. It highlights every match in the resume and shows a match rate.

**Live demo:** https://resume-tool-gold.vercel.app

## How it works

Everything runs in the browser. PDF.js reads PDFs, Mammoth turns DOCX files into HTML, and the job description, resume and keywords are kept in local storage, so the page picks up where you left off. Nothing is sent to a server.

## Built with

Plain JavaScript, HTML and CSS, bundled with Parcel.

## Run it locally

```bash
npm install
npm run dev
```
