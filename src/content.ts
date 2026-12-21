export const sections = [
  { id: 'home', label: 'Home', coordinates: '00.000 / 00.000' },
  { id: 'orbit', label: 'Orbit', coordinates: '' },
  { id: 'asteroids', label: 'Asteroid Belt', coordinates: '' },
  { id: 'nebula', label: 'Nebula', coordinates: '' },
  { id: 'about', label: 'About', coordinates: '12.418 / 08.106' },
  { id: 'skills', label: 'Skills', coordinates: '24.092 / 16.016' },
  { id: 'projects', label: 'Projects', coordinates: '36.574 / 31.812' },
  { id: 'achievements', label: 'Achievements', coordinates: '48.006 / 44.287' },
  { id: 'experience', label: 'Experience', coordinates: '62.732 / 58.320' },
  { id: 'milky-way', label: 'Milky Way', coordinates: '' },
  { id: 'contact', label: 'Contact', coordinates: '91.402 / 77.618' },
] as const;

export type SectionId = typeof sections[number]['id'];
export const projectWaypoints = [.597, .641, .685, .729, .773];

export const interests = [
  'Artificial Intelligence & Machine Learning',
  'Cybersecurity',
  'Software Development',
  'Computer Networks',
  'Wireless Communication & SDR',
  'Mobile Application Development',
];

export const skills = [
  { name: 'Java', description: 'Object-oriented programming and application development.', color: '#f8a473', asset: 'ember', size: 39, x: 24, y: 29 },
  { name: 'Python', description: 'Scripting, data analysis and building machine learning workflows.', color: '#8bdcfd', asset: 'cobalt', size: 46, x: 70, y: 25 },
  { name: 'Kotlin', description: 'Building native Android apps with concise, type-safe code.', color: '#ba9dff', asset: 'violet', size: 36, x: 82, y: 57 },
  { name: 'Machine Learning', description: 'Working with data, training models and evaluating how they generalize.', color: '#9ba5ff', asset: 'violet', size: 68, x: 48, y: 48 },
  { name: 'Deep Learning', description: 'Exploring neural networks and transformer models for complex data.', color: '#e59dfb', asset: 'rose', size: 41, x: 58, y: 70 },
  { name: 'Computer Networks', description: 'Exploring protocols, traffic behavior and how systems communicate.', color: '#7af6ee', asset: 'jade', size: 38, x: 21, y: 66 },
  { name: 'Cybersecurity', description: 'Defensive monitoring, intrusion detection and automated response.', color: '#f5a7ce', asset: 'rose', size: 36, x: 77, y: 78 },
  { name: 'Android Development', description: 'Developing native Android experiences and integrating machine learning workflows.', color: '#99e9c8', asset: 'jade', size: 44, x: 31, y: 49 },
  { name: 'Git & GitHub', description: 'Version control and collaborative software development.', color: '#ffb7a2', asset: 'ember', size: 29, x: 49, y: 19 },
  { name: 'FastAPI', description: 'Building Python APIs with typed requests and responses.', color: '#8ddad7', asset: 'cobalt', size: 30, x: 38, y: 80 },
];

export type PlanetAsset = 'violet' | 'ember' | 'cobalt' | 'rose' | 'jade';

export interface Project {
  id: string;
  title: string;
  category: string;
  description: string;
  detail: string;
  architecture: string[];
  technologies: string[];
  asset: PlanetAsset;
  color: string;
  github: string;
  url: string;
}

export const projects: Project[] = [
  {
    id: 'vitalai',
    title: 'VitalAI',
    category: 'AI / HEALTHTECH',
    description: 'An AI-powered health screening application using PPG signals, machine learning and Android development.',
    detail: 'VitalAI brings photoplethysmography (PPG) signal analysis and machine learning into an Android health screening application. The project earned second prize at the Davangere HealthTech Hackathon.',
    architecture: ['PPG signal', 'Machine learning analysis', 'Android screening interface'],
    technologies: ['PPG Signals', 'Machine Learning', 'Android'],
    asset: 'violet',
    color: '#a99aff',
    github: '',
    url: '',
  },
  {
    id: 'sentinel-x',
    title: 'SENTINEL-X',
    category: 'CYBERSECURITY',
    description: 'An intelligent cybersecurity orchestration framework for monitoring attacks and automating threat response.',
    detail: 'SENTINEL-X brings Suricata alerts, n8n workflows and firewall automation together for defensive monitoring and coordinated incident response.',
    architecture: ['Suricata alerts', 'n8n orchestration', 'Firewall response'],
    technologies: ['Suricata', 'n8n', 'Firewall Automation'],
    asset: 'ember',
    color: '#ff9a91',
    github: '',
    url: '',
  },
  {
    id: 'context-aware-pii',
    title: 'Context-Aware PII Detection',
    category: 'NLP / PRIVACY',
    description: 'An NLP-based system that identifies personally identifiable information with contextual understanding and transformer models.',
    detail: 'This project uses context to identify personally identifiable information (PII) in text. Transformer models help interpret surrounding language when a name or other identifier has multiple possible meanings.',
    architecture: ['Input text', 'Contextual transformer model', 'PII identification'],
    technologies: ['NLP', 'Transformers', 'PII Detection'],
    asset: 'jade',
    color: '#82e8d8',
    github: '',
    url: '',
  },
  {
    id: 'software-defined-radio',
    title: 'Software Defined Radio Exploration',
    category: 'WIRELESS / SDR',
    description: 'Wireless signal analysis and spectrum exploration using USRP B210, UHD and FFT.',
    detail: 'This exploration uses the USRP B210 and the UHD driver to work with radio samples. FFT-based signal processing makes it possible to examine how signal energy is distributed across frequencies.',
    architecture: ['USRP B210', 'UHD radio samples', 'FFT spectrum analysis'],
    technologies: ['USRP B210', 'UHD', 'FFT', 'Signal Processing'],
    asset: 'cobalt',
    color: '#8ac7ff',
    github: '',
    url: '',
  },
  {
    id: 'esp32-landslide',
    title: 'ESP32 Landslide Monitoring',
    category: 'IOT / ENVIRONMENT',
    description: 'An IoT environmental monitoring system that brings sensor data from an ESP32 into Firebase.',
    detail: 'This monitoring system integrates environmental sensors with an ESP32. Firebase provides a place to collect and view the connected sensor data.',
    architecture: ['Environmental sensors', 'ESP32', 'Firebase'],
    technologies: ['ESP32', 'Sensors', 'Firebase'],
    asset: 'rose',
    color: '#e1a0ef',
    github: '',
    url: '',
  },
];

export const achievements = [
  { title: 'WiDS Datathon 2025', distinction: 'Global Rank 68', icon: 'trophy' },
  { title: 'Wildfire Prediction Challenge', distinction: 'Rank 55', icon: 'flame' },
  { title: 'Samsung PRISM', distinction: 'Virtual Research Internship', icon: 'orbit' },
  { title: 'VitalAI', distinction: '2nd Prize · Davangere HealthTech Hackathon', icon: 'award' },
] as const;

export const missions = [
  {
    organization: 'Samsung PRISM',
    role: 'Virtual Research Intern',
    duration: 'October 2025 – February 2026',
    start: '2025-10',
    description: 'A virtual research internship through the Samsung PRISM program.',
    responsibilities: 'Virtual research',
  },
  {
    organization: 'BETSOL',
    role: 'Incoming Intern',
    duration: 'Starting January 2027',
    start: '2027-01',
    description: 'Internship scheduled to begin in January 2027.',
    responsibilities: 'Responsibilities to be announced',
  },
];

export const contact = {
  email: 'akashk1492005@gmail.com',
  linkedin: 'https://www.linkedin.com/in/akash-karalingannavar-4554352ab/',
  github: 'https://github.com/Akashk132',
};
