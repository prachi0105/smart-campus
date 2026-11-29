export const SKILL_CATEGORIES = [
  'Programming Languages',
  'Frontend Development',
  'Backend Development',
  'Databases',
  'AI / ML',
  'Tools and Platforms',
  'Other',
];

export const SKILL_SUGGESTIONS = {
  'Programming Languages': ['Java', 'Python', 'C', 'C++', 'JavaScript', 'TypeScript'],
  'Frontend Development': ['React', 'HTML', 'CSS', 'Tailwind CSS', 'Bootstrap', 'Next.js'],
  'Backend Development': ['Node.js', 'Express.js', 'Spring Boot', 'REST APIs', 'FastAPI'],
  Databases: ['MongoDB', 'MySQL', 'PostgreSQL', 'Redis'],
  'AI / ML': ['Machine Learning', 'Deep Learning', 'Generative AI', 'RAG', 'LangChain', 'LangGraph'],
  'Tools and Platforms': ['Git', 'GitHub', 'Postman', 'Docker', 'VS Code'],
};

export const SKILL_PROFICIENCIES = ['', 'Beginner', 'Intermediate', 'Advanced'];

export const PROJECT_CATEGORIES = [
  'Web Development',
  'App Development',
  'AI / ML',
  'Data Science',
  'IoT',
  'Cybersecurity',
  'Other',
];

export const PREFERRED_ROLE_OPTIONS = [
  'Software Engineer',
  'Java Developer',
  'MERN Stack Developer',
  'Backend Developer',
  'Frontend Developer',
  'Full Stack Developer',
  'AI/ML Engineer',
  'Data Analyst',
  'Cloud Engineer',
];

export const SEMESTER_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export const PROFESSIONAL_LINK_FIELDS = [
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username', icon: 'work' },
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/username', icon: 'code' },
  { key: 'leetcode', label: 'LeetCode', placeholder: 'https://leetcode.com/u/username', icon: 'terminal' },
  { key: 'geeksforgeeks', label: 'GeeksforGeeks', placeholder: 'https://www.geeksforgeeks.org/user/username', icon: 'school' },
  { key: 'codechef', label: 'CodeChef', placeholder: 'https://www.codechef.com/users/username', icon: 'emoji_events' },
  { key: 'hackerrank', label: 'HackerRank', placeholder: 'https://www.hackerrank.com/profile/username', icon: 'military_tech' },
  { key: 'portfolio', label: 'Portfolio Website', placeholder: 'https://yourportfolio.dev', icon: 'web' },
  { key: 'website', label: 'Personal Website', placeholder: 'https://yourwebsite.com', icon: 'language' },
  { key: 'kaggle', label: 'Kaggle', placeholder: 'https://www.kaggle.com/username', icon: 'analytics' },
];

export function isValidUrl(value) {
  if (!value || !String(value).trim()) return true;
  try {
    const url = new URL(String(value).trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Dynamically calculates profile completion percentage and checklist items
 * using basic personal, guardian, and academic profile fields only.
 */
export function calculateProfileCompletion(profile, userOverride = null) {
  const user = userOverride || profile?.user || {};
  const personal = profile?.personal || {};
  const academic = profile?.academic || {};
  const guardian = profile?.guardian || {};

  const checklist = [
    {
      key: 'photo',
      label: 'Profile Photograph',
      completed: Boolean(user.avatarUrl),
    },
    {
      key: 'contact',
      label: 'Phone & Personal Email',
      completed: Boolean(user.phone && (personal.personalEmail || user.email)),
    },
    {
      key: 'dob',
      label: 'Date of Birth',
      completed: Boolean(personal.dateOfBirth),
    },
    {
      key: 'address',
      label: 'Current Address, City & PIN',
      completed: Boolean(personal.currentAddress && personal.city && personal.pinCode),
    },
    {
      key: 'guardian',
      label: 'Guardian / Parents Details',
      completed: Boolean(
        (guardian.fatherName || personal.fatherName) &&
          (guardian.guardianPhone || guardian.emergencyContactNumber || personal.emergencyContact?.phone)
      ),
    },
    {
      key: 'academic',
      label: 'Academic Enrollment & Branch',
      completed: Boolean(
        personal.enrollmentNumber &&
          academic.branch &&
          academic.degree &&
          academic.currentSemester &&
          academic.batch
      ),
    },
  ];

  const completedCount = checklist.filter((item) => item.completed).length;
  const percentage = Math.round((completedCount / checklist.length) * 100);

  return {
    percentage,
    completedCount,
    totalCount: checklist.length,
    checklist,
    incomplete: checklist.filter((item) => !item.completed),
  };
}
