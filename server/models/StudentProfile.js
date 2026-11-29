import mongoose from 'mongoose';

export const SKILL_CATEGORIES = [
  'Programming Languages',
  'Frontend Development',
  'Backend Development',
  'Databases',
  'AI / ML',
  'Tools and Platforms',
  'Other',
];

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

export const PROJECT_STATUSES = ['Completed', 'In Progress', 'Planned'];

export const SUBJECT_TYPES = ['Theory', 'Practical', 'Elective', 'Project'];

export const PLACEMENT_ELIGIBILITY_STATUSES = [
  'Eligible',
  'Placed',
  'Higher Studies',
  'Not Eligible',
  'Opted Out',
];

const subjectSchema = new mongoose.Schema(
  {
    subjectName: { type: String, required: true, trim: true, maxlength: 150 },
    subjectCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    subjectType: { type: String, enum: SUBJECT_TYPES, default: 'Theory' },
    credits: { type: Number, min: 0, max: 20, default: 3 },
    facultyName: { type: String, trim: true, default: '' },
    internalMarks: { type: Number, min: 0, max: 100, default: null },
    externalMarks: { type: Number, min: 0, max: 100, default: null },
    totalMarks: { type: Number, min: 0, max: 200, default: null },
    grade: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const semesterRecordSchema = new mongoose.Schema(
  {
    semesterNumber: { type: Number, required: true, min: 1, max: 12 },
    semesterLabel: { type: String, trim: true, default: '' },
    academicYear: { type: String, trim: true, default: '' },
    sgpa: { type: Number, min: 0, max: 10, default: null },
    resultStatus: {
      type: String,
      enum: ['Published', 'Pending', 'Incomplete', 'In Progress'],
      default: 'In Progress',
    },
    published: { type: Boolean, default: false },
    subjects: { type: [subjectSchema], default: [] },
  },
  { _id: true }
);

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: SKILL_CATEGORIES, default: 'Other' },
    proficiency: { type: String, enum: SKILL_PROFICIENCIES, default: '' },
    yearsOfExperience: { type: Number, min: 0, max: 30, default: null },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    shortDescription: { type: String, trim: true, maxlength: 260, default: '' },
    detailedDescription: { type: String, trim: true, maxlength: 2500, default: '' },
    category: { type: String, enum: PROJECT_CATEGORIES, default: 'Web Development' },
    technologies: { type: [String], default: [] },
    startDate: { type: Date, default: null },
    completionDate: { type: Date, default: null },
    githubUrl: { type: String, trim: true, default: '' },
    liveUrl: { type: String, trim: true, default: '' },
    thumbnailUrl: { type: String, trim: true, default: '' },
    projectType: { type: String, enum: ['Individual', 'Team'], default: 'Individual' },
    teamMembers: { type: [String], default: [] },
    contribution: { type: String, trim: true, maxlength: 600, default: '' },
    status: { type: String, enum: PROJECT_STATUSES, default: 'Completed' },
  },
  { _id: true, timestamps: true }
);

const experienceSchema = new mongoose.Schema(
  {
    organization: { type: String, required: true, trim: true, maxlength: 150 },
    jobTitle: { type: String, required: true, trim: true, maxlength: 120 },
    employmentType: {
      type: String,
      enum: ['Internship', 'Full-time', 'Part-time', 'Research'],
      default: 'Internship',
    },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    currentlyWorking: { type: Boolean, default: false },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    technologies: { type: [String], default: [] },
    certificateUrl: { type: String, trim: true, default: '' },
    companyWebsite: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const certificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    issuingOrganization: { type: String, required: true, trim: true, maxlength: 140 },
    issueDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    credentialId: { type: String, trim: true, maxlength: 120, default: '' },
    verificationUrl: { type: String, trim: true, default: '' },
    attachmentUrl: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const achievementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    category: {
      type: String,
      enum: ['Hackathon', 'Coding Competition', 'Technical Event', 'Research Publication', 'Scholarship', 'Other'],
      default: 'Other',
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    issuingOrganization: { type: String, trim: true, maxlength: 140, default: '' },
    achievementDate: { type: Date, default: null },
    supportingUrl: { type: String, trim: true, default: '' },
  },
  { _id: true, timestamps: true }
);

const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    personal: {
      enrollmentNumber: { type: String, trim: true, uppercase: true, default: '' },
      universityRegNumber: { type: String, trim: true, uppercase: true, default: '' },
      dateOfBirth: { type: Date, default: null },
      gender: { type: String, trim: true, default: '' },
      personalEmail: { type: String, trim: true, lowercase: true, default: '' },
      alternateMobile: { type: String, trim: true, default: '' },
      currentAddress: { type: String, trim: true, default: '' },
      permanentAddress: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pinCode: { type: String, trim: true, default: '' },
      bloodGroup: { type: String, trim: true, default: '' },
      fatherName: { type: String, trim: true, default: '' },
      motherName: { type: String, trim: true, default: '' },
      emergencyContact: {
        name: { type: String, trim: true, default: '' },
        phone: { type: String, trim: true, default: '' },
        relation: { type: String, trim: true, default: '' },
      },
    },
    guardian: {
      fatherName: { type: String, trim: true, default: '' },
      motherName: { type: String, trim: true, default: '' },
      guardianName: { type: String, trim: true, default: '' },
      guardianPhone: { type: String, trim: true, default: '' },
      emergencyContactNumber: { type: String, trim: true, default: '' },
      relationship: { type: String, trim: true, default: '' },
    },
    academic: {
      institutionName: { type: String, trim: true, default: 'Smart Campus Institute of Technology' },
      instituteName: { type: String, trim: true, default: '' },
      facultyName: { type: String, trim: true, default: 'Faculty of Engineering & Technology' },
      department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
      branch: { type: String, trim: true, default: '' },
      degree: { type: String, trim: true, default: 'B.Tech' },
      course: { type: String, trim: true, default: '' },
      admissionYear: { type: Number, default: null },
      graduationYear: { type: Number, default: null },
      academicYear: { type: String, trim: true, default: '' },
      academicSession: { type: String, trim: true, default: '' },
      currentSemester: { type: String, trim: true, default: 'I' },
      currentYearOfStudy: { type: String, trim: true, default: '' },
      section: { type: String, trim: true, uppercase: true, default: 'A' },
      division: { type: String, trim: true, default: '' },
      classTeacher: { type: String, trim: true, default: '' },
      rollNumber: { type: String, trim: true, uppercase: true, default: '' },
      batch: { type: String, trim: true, default: '' },
      currentCgpa: { type: Number, min: 0, max: 10, default: null },
      previousSgpa: { type: Number, min: 0, max: 10, default: null },
      backlogCount: { type: Number, min: 0, default: 0 },
      backlogStatus: { type: String, trim: true, default: 'None' },
      academicStatus: {
        type: String,
        enum: ['Active', 'On Leave', 'Graduated', 'Detained'],
        default: 'Active',
      },
    },
    semesters: { type: [semesterRecordSchema], default: [] },
    professionalLinks: {
      linkedin: { type: String, trim: true, default: '' },
      github: { type: String, trim: true, default: '' },
      leetcode: { type: String, trim: true, default: '' },
      geeksforgeeks: { type: String, trim: true, default: '' },
      codechef: { type: String, trim: true, default: '' },
      hackerrank: { type: String, trim: true, default: '' },
      portfolio: { type: String, trim: true, default: '' },
      website: { type: String, trim: true, default: '' },
      kaggle: { type: String, trim: true, default: '' },
      otherLinks: {
        type: [{ label: { type: String, trim: true }, url: { type: String, trim: true } }],
        default: [],
      },
    },
    skills: { type: [skillSchema], default: [] },
    projects: { type: [projectSchema], default: [] },
    experiences: { type: [experienceSchema], default: [] },
    certifications: { type: [certificationSchema], default: [] },
    achievements: { type: [achievementSchema], default: [] },
    placement: {
      resumeUrl: { type: String, trim: true, default: '' },
      resumeFileName: { type: String, trim: true, default: '' },
      resumeVersion: { type: String, trim: true, default: 'v1.0' },
      resumeUpdatedAt: { type: Date, default: null },
      careerObjective: { type: String, trim: true, maxlength: 1000, default: '' },
      preferredRoles: { type: [String], default: [] },
      preferredDomains: { type: [String], default: [] },
      preferredLocations: { type: [String], default: [] },
      internshipPreference: { type: Boolean, default: true },
      fullTimePreference: { type: Boolean, default: true },
      highestQualification: { type: String, trim: true, default: '' },
      eligibilityStatus: {
        type: String,
        enum: PLACEMENT_ELIGIBILITY_STATUSES,
        default: 'Eligible',
      },
    },
    preferences: {
      notifications: {
        academicAnnouncements: { type: Boolean, default: true },
        hodAnnouncements: { type: Boolean, default: true },
        facultyNotifications: { type: Boolean, default: true },
        placementAnnouncements: { type: Boolean, default: true },
        examinationReminders: { type: Boolean, default: true },
        attendanceNotifications: { type: Boolean, default: true },
        eventNotifications: { type: Boolean, default: true },
        urgentAlerts: { type: Boolean, default: true },
      },
      appearance: {
        theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
        density: { type: String, enum: ['comfortable', 'compact'], default: 'comfortable' },
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

studentProfileSchema.index({ 'academic.department': 1, 'academic.currentSemester': 1 });
studentProfileSchema.index({ 'academic.batch': 1, 'academic.currentCgpa': -1 });
studentProfileSchema.index({ 'personal.enrollmentNumber': 1 });
studentProfileSchema.index({ 'placement.eligibilityStatus': 1 });

export const StudentProfile =
  mongoose.models.StudentProfile || mongoose.model('StudentProfile', studentProfileSchema);
export default StudentProfile;
