# Applicant Toolkit

A comprehensive job application toolkit built with Mastra, featuring AI-powered agents to streamline your job search process.

## Features

### 🤖 AI Agents

1. **Cover Letter Agent** - Generate personalized cover letters
2. **Resume Tailor Agent** - Customize resumes for specific job postings
3. **Email Finder Agent** - Find employee contact information
4. **Job Finder Agent** - Search for jobs within target organizations
5. **Weather Agent** - Weather forecasting and activity planning

### 🛠️ Capabilities

- **Document Processing**: Handle PDF, DOC, DOCX files
- **Web Scraping**: Extract job information from company websites
- **PDF Generation**: Create professional formatted resumes
- **Smart Matching**: AI-powered job and skill matching
- **Contact Discovery**: Find employee emails for networking

## Quick Start

### Prerequisites

- Node.js >= 20.9.0
- Google AI API key

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd Applicant-Toolkit
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```
Edit `.env` and add your Google AI API key.

4. Start the development server:
```bash
npm run dev
```

## Usage Examples

### Cover Letter Generation
```
"I need a cover letter for this job: https://company.com/jobs/developer

Here's my resume: [paste resume text]"
```

### Resume Tailoring
```
"Please tailor my resume for this position: https://company.com/jobs/manager

My resume file: C:/path/to/resume.pdf"
```

### Employee Contact Finding
```
"Find employee contacts at Microsoft for networking opportunities"
```

### Job Search
```
"Find information security jobs at Google:
- Information Security Engineer
- Security Analyst
- Cybersecurity Specialist"
```

## Project Structure

```
src/mastra/
├── agents/          # AI agents
├── tools/           # Tool implementations
├── workflows/       # Workflow definitions
└── index.ts         # Main configuration
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License