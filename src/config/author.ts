/** Author, contact and citation details for the About page. Same details as the author's simulator apps. */
export const AUTHOR = {
  name: 'Aditya Singh, MD',
  photo: './aditya-singh.jpg',
  bio: [
    'I am an internal medicine resident with an interest in pulmonary and critical care medicine and in medical education. I build free interactive web apps and write about health and medical education.',
    'I made CodeRunner so that the clinician running an in-hospital adult cardiac arrest can keep time and document the code with one hand, with no account, no network and no patient information.',
  ],
  links: [
    ['LinkedIn', 'https://www.linkedin.com/in/drsinghaditya03/'],
    ['Linktree (all my links)', 'https://linktr.ee/aditya.md'],
    ['Google Scholar', 'https://scholar.google.com/citations?hl=en&user=-EqF9yEAAAAJ'],
    ['Articles on KevinMD', 'https://kevinmd.com/post-author/aditya-singh'],
    ['Writing on Medium', 'https://medium.com/@draditya.aiims'],
  ],
  apps: [
    ["Dr. Singh's Vent Sim (mechanical ventilator simulator)", 'https://dradityaaiims-cloud.github.io/vent-sim/'],
    ["Dr. Singh's Bronch Sim (bronchoscopy and robotic bronchoscopy)", 'https://dradityaaiims-cloud.github.io/bronchoscopy-sim/'],
    ["Dr. Singh's RHC Sim (right heart catheterization simulator)", 'https://dradityaaiims-cloud.github.io/rhc-sim/'],
    ["Dr. Singh's Art Line Sim (arterial line and transducer simulator)", 'https://dradityaaiims-cloud.github.io/artline-sim/'],
    ["Dr. Singh's EP Sim (electrophysiology study and pacemaker simulator)", 'https://dradityaaiims-cloud.github.io/ep-sim/'],
  ],
  // The email is split so it is not plain text in the page source (reduces scraping).
  emailUser: 'draditya.aiims',
  emailDomain: 'gmail.com',
} as const

export const CITE = {
  year: 2026,
  version: '0.1.0',
  title: 'CodeRunner: a free offline cardiac arrest timer and documentation aid',
  url: 'https://dradityaaiims-cloud.github.io/coderunner/',
} as const

export const mailto = (subject: string) => `mailto:${AUTHOR.emailUser}@${AUTHOR.emailDomain}?subject=${encodeURIComponent(subject)}`

export const citations = () => ({
  apa: `Singh, A. (${CITE.year}). ${CITE.title} (Version ${CITE.version}) [Computer software]. ${CITE.url}`,
  bib: `@software{singh_coderunner_${CITE.year},\n  author  = {Singh, Aditya},\n  title   = {${CITE.title}},\n  year    = {${CITE.year}},\n  version = {${CITE.version}},\n  url     = {${CITE.url}}\n}`,
})
