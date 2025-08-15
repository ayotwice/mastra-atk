import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';

export const parseDocumentTool = createTool({
  id: 'parse-document',
  description: 'Parse PDF or DOC files to extract text content',
  inputSchema: z.object({
    filePath: z.string().describe('Path to the PDF or DOC file'),
    fileType: z.string().transform(val => val.toLowerCase()).pipe(z.enum(['pdf', 'doc', 'docx'])).describe('Type of document'),
  }),
  outputSchema: z.object({
    text: z.string(),
    fileName: z.string(),
  }),
  execute: async ({ context }) => {
    return await parseDocument(context.filePath, context.fileType);
  },
});

export const generatePdfTool = createTool({
  id: 'generate-pdf',
  description: 'Generate PDF from tailored resume content',
  inputSchema: z.object({
    resumeContent: z.string().describe('The tailored resume content'),
    fileName: z.string().describe('Output file name'),
  }),
  outputSchema: z.object({
    pdfPath: z.string(),
    success: z.boolean(),
  }),
  execute: async ({ context }) => {
    return await generateResumePdf(context.resumeContent, context.fileName);
  },
});

async function parseDocument(filePath: string, fileType: string) {
  try {
    // Handle relative paths and common locations
    let fullPath = filePath;
    if (!path.isAbsolute(filePath)) {
      const possiblePaths = [
        path.resolve(filePath),
        path.resolve(process.cwd(), filePath),
        path.resolve(process.cwd(), 'uploads', filePath),
        path.resolve(process.cwd(), 'documents', filePath)
      ];
      
      fullPath = possiblePaths.find(p => fs.existsSync(p)) || filePath;
    }
    
    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found: ${filePath}. Please provide the full path to your resume file.`);
    }

    const fileName = path.basename(fullPath);
    let text = '';

    switch (fileType.toLowerCase()) {
      case 'pdf':
        const pdfParse = (await import('pdf-parse')).default;
        const pdfBuffer = fs.readFileSync(fullPath);
        const pdfData = await pdfParse(pdfBuffer);
        text = pdfData.text;
        break;

      case 'doc':
      case 'docx':
        const mammoth = await import('mammoth');
        const docBuffer = fs.readFileSync(fullPath);
        const docResult = await mammoth.extractRawText({ buffer: docBuffer });
        text = docResult.value;
        break;

      default:
        throw new Error(`Unsupported file type: ${fileType}`);
    }

    return {
      text: text.trim(),
      fileName,
    };
  } catch (error) {
    throw new Error(`Failed to parse document: ${error}`);
  }
}

async function generateResumePdf(resumeContent: string, fileName: string): Promise<{ pdfPath: string; success: boolean }> {
  try {
    const outputDir = path.join(process.cwd(), 'output');
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const pdfPath = path.join(outputDir, `${fileName}.pdf`);
    
    // Create HTML template for the resume
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body {
            font-family: 'Arial', sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
        }
        .header {
            text-align: center;
            border-bottom: 2px solid #333;
            padding-bottom: 10px;
            margin-bottom: 20px;
        }
        .name {
            font-size: 24px;
            font-weight: bold;
            margin-bottom: 5px;
        }
        .contact {
            font-size: 14px;
            color: #666;
        }
        .section {
            margin-bottom: 20px;
        }
        .section-title {
            font-size: 18px;
            font-weight: bold;
            color: #333;
            border-bottom: 1px solid #ccc;
            padding-bottom: 5px;
            margin-bottom: 10px;
        }
        .experience-item {
            margin-bottom: 15px;
        }
        .job-title {
            font-weight: bold;
            font-size: 16px;
        }
        .company {
            font-style: italic;
            color: #666;
        }
        .date {
            float: right;
            color: #666;
            font-size: 14px;
        }
        .description {
            margin-top: 5px;
        }
        ul {
            margin: 5px 0;
            padding-left: 20px;
        }
        li {
            margin-bottom: 3px;
        }
    </style>
</head>
<body>
    ${formatResumeForHtml(resumeContent)}
</body>
</html>`;

    // Generate PDF using Puppeteer
    const puppeteer = await import('puppeteer');
    const browser = await puppeteer.default.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(htmlContent);
    
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '20mm',
        bottom: '20mm',
        left: '20mm'
      }
    });

    await browser.close();

    return {
      pdfPath,
      success: true,
    };
  } catch (error) {
    console.error('PDF generation error:', error);
    return {
      pdfPath: '',
      success: false,
    };
  }
}

function formatResumeForHtml(resumeContent: string): string {
  const lines = resumeContent.split('\n');
  let html = '';
  let currentSection = '';
  let inHeader = true;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Check if this is a section header
    const upperLine = line.toUpperCase();
    if (upperLine.includes('PROFESSIONAL SUMMARY') || 
        upperLine.includes('TECHNICAL SKILLS') || 
        upperLine.includes('PROFESSIONAL EXPERIENCE') || 
        upperLine.includes('EDUCATION') ||
        upperLine.includes('EXPERIENCE') ||
        upperLine.includes('SKILLS')) {
      
      if (currentSection) html += '</div>';
      html += `<div class="section"><div class="section-title">${line}</div>`;
      currentSection = upperLine;
      inHeader = false;
      continue;
    }

    // Handle header section (name, contact info)
    if (inHeader) {
      if (i === 0) {
        html += `<div class="header"><div class="name">${line}</div>`;
      } else if (line.includes('@') || line.includes('(') || line.includes('+')) {
        html += `<div class="contact">${line}</div>`;
      } else {
        html += `<div class="contact">${line}</div>`;
      }
      if (i === lines.findIndex(l => l.toUpperCase().includes('PROFESSIONAL') || l.toUpperCase().includes('SUMMARY')) - 1) {
        html += '</div>';
        inHeader = false;
      }
      continue;
    }

    // Format content based on section
    if (line.startsWith('•') || line.startsWith('-')) {
      html += `<li>${line.substring(1).trim()}</li>`;
    } else if (currentSection.includes('EXPERIENCE') && line.match(/^\w+.*\d{4}/)) {
      // Job title with dates
      const parts = line.split(/(\d{4})/);
      if (parts.length >= 2) {
        html += `<div class="experience-item"><div class="job-title">${parts[0].trim()} <span class="date">${parts.slice(1).join('').trim()}</span></div>`;
      } else {
        html += `<div class="experience-item"><div class="job-title">${line}</div>`;
      }
    } else if (currentSection.includes('EXPERIENCE') && i > 0 && !lines[i-1].startsWith('•')) {
      // Company name
      html += `<div class="company">${line}</div>`;
    } else {
      html += `<p>${line}</p>`;
    }
  }

  if (currentSection) html += '</div>';
  
  return html;
}