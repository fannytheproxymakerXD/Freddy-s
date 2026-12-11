export interface GoogleProductEntry {
  id: string;
  name: string;
  category: string;
  url: string;
  accent: string;
}

export const GOOGLE_PRODUCTS: GoogleProductEntry[] = [
  {
    id: 'google-search',
    name: 'Google Search',
    category: 'Search',
    url: 'https://www.google.com/search?q=Google&igu=1',
    accent: '#4285F4',
  },
  {
    id: 'google-translate',
    name: 'Google Translate',
    category: 'Tools',
    url: 'https://translate.google.com/',
    accent: '#4285F4',
  },
  {
    id: 'google-maps',
    name: 'Google Maps',
    category: 'Navigation',
    url: 'https://www.google.com/maps',
    accent: '#EA4335',
  },
  {
    id: 'google-scholar',
    name: 'Google Scholar',
    category: 'Research',
    url: 'https://scholar.google.com/',
    accent: '#4285F4',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    category: 'Media',
    url: 'https://www.youtube.com/',
    accent: '#FF0000',
  },
  {
    id: 'google-news',
    name: 'Google News',
    category: 'News',
    url: 'https://news.google.com/',
    accent: '#4285F4',
  },
  {
    id: 'google-books',
    name: 'Google Books',
    category: 'Reading',
    url: 'https://books.google.com/',
    accent: '#0F9D58',
  },
  {
    id: 'google-trends',
    name: 'Google Trends',
    category: 'Insights',
    url: 'https://trends.google.com/',
    accent: '#F4B400',
  },
  {
    id: 'google-classroom',
    name: 'Google Classroom',
    category: 'Education',
    url: 'https://classroom.google.com/',
    accent: '#0F9D58',
  },
  {
    id: 'google-docs',
    name: 'Google Docs',
    category: 'Workspace',
    url: 'https://docs.google.com/document/u/0/',
    accent: '#4285F4',
  },
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    category: 'Workspace',
    url: 'https://docs.google.com/spreadsheets/u/0/',
    accent: '#0F9D58',
  },
  {
    id: 'google-slides',
    name: 'Google Slides',
    category: 'Workspace',
    url: 'https://docs.google.com/presentation/u/0/',
    accent: '#F4B400',
  },
  {
    id: 'google-drive',
    name: 'Google Drive',
    category: 'Storage',
    url: 'https://drive.google.com/',
    accent: '#34A853',
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    category: 'Workspace',
    url: 'https://calendar.google.com/',
    accent: '#4285F4',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    category: 'Mail',
    url: 'https://mail.google.com/',
    accent: '#EA4335',
  },
];
