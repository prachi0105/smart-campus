import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import {
  Department,
  User,
  Asset,
  Assignment,
  MaintenanceTicket,
  Notice,
  DisplayScreen,
  Notification,
  SystemSettings,
  AssetHistory,
  StudentProfile,
  PlacementOpportunity,
  PlacementApplication,
} from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

export async function seedDatabase({ force = false } = {}) {
  await connectDB(process.env.MONGO_URI);

  const userCount = await User.countDocuments();
  if (userCount > 0 && !force) {
    console.log(`Database already contains ${userCount} users. Skipping seed.`);
    return;
  }

  if (force) {
    console.log('Clearing existing collections...');
    await Promise.all([
      Department.deleteMany({}),
      User.deleteMany({}),
      Asset.deleteMany({}),
      Assignment.deleteMany({}),
      MaintenanceTicket.deleteMany({}),
      Notice.deleteMany({}),
      DisplayScreen.deleteMany({}),
      Notification.deleteMany({}),
      SystemSettings.deleteMany({}),
      AssetHistory.deleteMany({}),
      StudentProfile.deleteMany({}),
      PlacementOpportunity.deleteMany({}),
      PlacementApplication.deleteMany({}),
    ]);
  }

  console.log('Seeding initial campus data...');
  const salt = await bcrypt.genSalt(10);
  const defaultPasswordHash = await bcrypt.hash('Admin@1234', salt);

  // 1. Departments
  const deptDocs = await Department.create([
    {
      code: 'CSE',
      name: 'Computer Science & Engineering',
      icon: 'computer',
      building: 'Block A',
      floor: '2nd Floor',
      description: 'AI, Systems, and Software Engineering labs.',
    },
    {
      code: 'IT',
      name: 'Information Technology',
      icon: 'dns',
      building: 'Block B',
      floor: '1st Floor',
      description: 'Cloud infrastructure and enterprise web systems.',
    },
    {
      code: 'ECE',
      name: 'Electronics & Communication',
      icon: 'memory',
      building: 'Block C',
      floor: '3rd Floor',
      description: 'Embedded systems, VLSI design, and instrumentation.',
    },
    {
      code: 'ME',
      name: 'Mechanical Engineering',
      icon: 'precision_manufacturing',
      building: 'Block D',
      floor: 'Ground Floor',
      description: 'Robotics, CAD/CAM, and thermal engineering.',
    },
    {
      code: 'ADMIN',
      name: 'Administrative Office',
      icon: 'domain',
      building: 'Admin Block',
      floor: 'Ground Floor',
      description: 'Central campus management and student affairs.',
    },
  ]);

  const [cseDept, itDept, eceDept, meDept, adminDept] = deptDocs;

  // 2. Users
  const userDocs = await User.create([
    {
      userCode: 'USR-1001',
      name: 'Super Admin',
      email: 'admin@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Super Admin',
      department: adminDept._id,
      phone: '+91 98450 11223',
      status: 'Active',
    },
    {
      userCode: 'USR-1042',
      name: 'Dr. Ananya Kulkarni',
      email: 'ananya.kulkarni@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Department Admin',
      department: cseDept._id,
      phone: '+91 98450 22334',
      status: 'Active',
    },
    {
      userCode: 'USR-1039',
      name: 'Prof. Vikram Nair',
      email: 'vikram.nair@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Department Admin',
      department: itDept._id,
      phone: '+91 98450 33445',
      status: 'Active',
    },
    {
      userCode: 'USR-1036',
      name: 'Dr. Neha Reddy',
      email: 'neha.reddy@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Faculty',
      department: eceDept._id,
      phone: '+91 98450 44556',
      status: 'Active',
    },
    {
      userCode: 'USR-1038',
      name: 'Prof. Sanjay Patil',
      email: 'sanjay.patil@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Faculty',
      department: meDept._id,
      phone: '+91 98450 55667',
      status: 'Active',
    },
    {
      userCode: 'USR-1040',
      name: 'Priya Sharma',
      email: 'priya.sharma23@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Student',
      department: cseDept._id,
      phone: '+91 98450 66778',
      status: 'Active',
    },
    {
      userCode: 'USR-1034',
      name: 'Sneha Gupta',
      email: 'sneha.gupta24@smartcampus.edu',
      passwordHash: defaultPasswordHash,
      role: 'Student',
      department: eceDept._id,
      phone: '+91 98450 77889',
      status: 'Active',
    },
  ]);

  const [superAdmin, ananya, vikram, neha, sanjay, priya, sneha] = userDocs;

  // Set HODs
  await Department.findByIdAndUpdate(cseDept._id, { hod: ananya._id });
  await Department.findByIdAndUpdate(itDept._id, { hod: vikram._id });
  await Department.findByIdAndUpdate(eceDept._id, { hod: neha._id });
  await Department.findByIdAndUpdate(meDept._id, { hod: sanjay._id });

  // 3. Assets
  const assetDocs = await Asset.create([
    {
      assetCode: 'AST-2041',
      name: 'Dell Latitude Laptop',
      category: 'Laptops',
      brand: 'Dell',
      model: 'Latitude 5440',
      serialNumber: 'SN-DL54-9012',
      department: cseDept._id,
      location: { building: 'Block A', floor: '3rd Floor', room: 'Lab 302' },
      status: 'Available',
      condition: 'New',
      purchaseDate: new Date('2025-08-14'),
      purchaseCost: 72500,
      warrantyExpiry: new Date('2028-08-14'),
      qrCodeData: 'AST-2041',
      description: '14-inch FHD workstation laptop with Intel Core i7, 16GB RAM.',
      createdBy: superAdmin._id,
    },
    {
      assetCode: 'AST-2040',
      name: 'HP LaserJet Printer',
      category: 'Printers',
      brand: 'HP',
      model: 'LaserJet Pro M404dn',
      serialNumber: 'SN-HPLJ-4418',
      department: adminDept._id,
      location: { building: 'Admin Block', floor: 'Ground Floor', room: 'Office 101' },
      status: 'Assigned',
      condition: 'Good',
      purchaseDate: new Date('2024-11-03'),
      purchaseCost: 28900,
      warrantyExpiry: new Date('2026-11-03'),
      qrCodeData: 'AST-2040',
      description: 'Duplex monochrome network laser printer.',
      createdBy: superAdmin._id,
    },
    {
      assetCode: 'AST-2039',
      name: 'Epson Projector',
      category: 'Projectors',
      brand: 'Epson',
      model: 'EB-X51',
      serialNumber: 'SN-EPX5-3309',
      department: eceDept._id,
      location: { building: 'Block C', floor: '2nd Floor', room: 'Seminar Hall 2' },
      status: 'Under Maintenance',
      condition: 'Fair',
      purchaseDate: new Date('2024-06-21'),
      purchaseCost: 44000,
      warrantyExpiry: new Date('2026-06-21'),
      qrCodeData: 'AST-2039',
      description: '3800-lumen XGA classroom projector.',
      createdBy: superAdmin._id,
    },
    {
      assetCode: 'AST-2038',
      name: 'Desktop Computer',
      category: 'Desktops',
      brand: 'HP',
      model: 'ProDesk 400 G9',
      serialNumber: 'SN-HPPD-7741',
      department: itDept._id,
      location: { building: 'Block B', floor: '1st Floor', room: 'Cloud Lab 104' },
      status: 'Assigned',
      condition: 'New',
      purchaseDate: new Date('2025-01-19'),
      purchaseCost: 58000,
      warrantyExpiry: new Date('2028-01-19'),
      qrCodeData: 'AST-2038',
      description: 'Tower workstation with dual-display support.',
      createdBy: superAdmin._id,
    },
    {
      assetCode: 'AST-2037',
      name: 'Network Switch',
      category: 'Networking',
      brand: 'Cisco',
      model: 'Catalyst 2960X',
      serialNumber: 'SN-CS29-1180',
      department: itDept._id,
      location: { building: 'Block B', floor: '1st Floor', room: 'Server Room B' },
      status: 'Available',
      condition: 'Good',
      purchaseDate: new Date('2024-03-10'),
      purchaseCost: 85000,
      warrantyExpiry: new Date('2027-03-10'),
      qrCodeData: 'AST-2037',
      description: '24-port Gigabit PoE+ managed switch.',
      createdBy: superAdmin._id,
    },
  ]);

  const [laptop, printer, projector, desktop, switchAsset] = assetDocs;

  // 4. Assignments
  await Assignment.create([
    {
      assignmentCode: 'ASN-501',
      asset: printer._id,
      assignedToUser: superAdmin._id,
      department: adminDept._id,
      assignType: 'Department',
      issuedBy: superAdmin._id,
      issueDate: new Date('2026-09-05'),
      expectedReturnDate: new Date('2027-03-31'),
      status: 'Active',
      purpose: 'Examination Cell Printing',
      notes: 'Installed in Admin Block 101.',
    },
    {
      assignmentCode: 'ASN-502',
      asset: desktop._id,
      assignedToUser: priya._id,
      department: itDept._id,
      assignType: 'Student',
      issuedBy: vikram._id,
      issueDate: new Date('2026-11-15'),
      expectedReturnDate: new Date('2026-12-15'),
      status: 'Active',
      purpose: 'Final Year Capstone Project',
      notes: 'Cloud Lab 104 workstation.',
    },
  ]);

  // 5. Maintenance Tickets
  await MaintenanceTicket.create([
    {
      ticketCode: 'MNT-412',
      asset: projector._id,
      department: eceDept._id,
      reportedBy: neha._id,
      issue: 'Lamp flickering during lectures',
      type: 'Corrective',
      priority: 'High',
      status: 'In Progress',
      reportedDate: new Date('2026-11-22'),
      scheduledDate: new Date('2026-11-26'),
      estimatedCost: 4500,
      notes: 'Replacement lamp ordered.',
    },
    {
      ticketCode: 'MNT-409',
      asset: switchAsset._id,
      department: itDept._id,
      reportedBy: vikram._id,
      issue: 'Port 14–16 PoE drop',
      type: 'Corrective',
      priority: 'Medium',
      status: 'Completed',
      reportedDate: new Date('2026-11-18'),
      completionDate: new Date('2026-11-19'),
      repairCost: 1200,
      notes: 'Firmware patched and PoE ports verified.',
    },
  ]);

  // 6. Notices
  const noticeDocs = await Notice.create([
    {
      noticeCode: 'NTC-101',
      title: 'End-Semester Examination Timetable — Dec 2026',
      description: 'Final theory and practical exam schedules are now live across all campus display boards.',
      category: 'Examination',
      audience: 'Students',
      department: null, // All Campus
      createdBy: superAdmin._id,
      publishDate: new Date('2026-11-20'),
      expiryDate: new Date('2026-12-25'),
      status: 'Published',
      priority: 'Urgent',
      pinned: true,
    },
    {
      noticeCode: 'NTC-102',
      title: 'TCS & Infosys Campus Placement Drive Registration',
      description: 'Eligible final-year CSE and IT students must complete portal registration before 5:00 PM.',
      category: 'Placement',
      audience: 'Students',
      department: cseDept._id,
      createdBy: ananya._id,
      publishDate: new Date('2026-11-21'),
      expiryDate: new Date('2026-12-05'),
      status: 'Published',
      priority: 'Important',
      pinned: true,
    },
    {
      noticeCode: 'NTC-103',
      title: 'Annual TechFest 2026 Project Expo Call',
      description: 'Student teams can submit hardware and software prototypes for the annual showcase.',
      category: 'Events',
      audience: 'All',
      department: null,
      createdBy: vikram._id,
      publishDate: new Date('2026-11-25'),
      expiryDate: new Date('2026-12-18'),
      status: 'Published',
      priority: 'Normal',
      pinned: false,
    },
  ]);

  // 7. Display Screens
  await DisplayScreen.create([
    {
      screenCode: 'SCR-001',
      name: 'Main Lobby Display',
      building: 'Main Academic Block',
      location: 'Ground Floor Lobby',
      department: adminDept._id,
      type: 'LED Wall',
      orientation: 'Landscape',
      resolution: '3840x2160 (4K)',
      status: 'Online',
      playlist: [
        { noticeId: noticeDocs[0]._id, durationSeconds: 15, order: 1 },
        { noticeId: noticeDocs[2]._id, durationSeconds: 12, order: 2 },
      ],
    },
    {
      screenCode: 'SCR-002',
      name: 'CS Dept Corridor Board',
      building: 'Block A',
      location: '2nd Floor Wing A',
      department: cseDept._id,
      type: 'Smart TV',
      orientation: 'Landscape',
      resolution: '1920x1080 (FHD)',
      status: 'Online',
      playlist: [
        { noticeId: noticeDocs[1]._id, durationSeconds: 15, order: 1 },
        { noticeId: noticeDocs[0]._id, durationSeconds: 12, order: 2 },
      ],
    },
  ]);

  // 8. Notifications
  await Notification.create([
    {
      title: 'Critical Maintenance Escalated: Epson Projector',
      message: 'Epson EB-X51 Projector (AST-2039) reported lamp power failure ahead of lectures.',
      category: 'Maintenance Updates',
      priority: 'High',
      recipientDepartment: eceDept._id,
      isRead: false,
      relatedRoute: '/maintenance',
    },
    {
      title: 'New Asset Registered: Dell Latitude Laptop',
      message: 'Asset AST-2041 added to CSE AI & ML Lab inventory.',
      category: 'Asset Alerts',
      priority: 'Low',
      recipientUser: superAdmin._id,
      isRead: true,
      relatedRoute: '/assets',
    },
  ]);

  // 9. System Settings
  await SystemSettings.findOneAndUpdate(
    { key: 'global' },
    {
      key: 'global',
      institutionName: 'Smart Campus Institute of Technology',
      timezone: 'IST',
      address: 'Sector 14, Knowledge Park, Bengaluru, Karnataka 560064',
      contactEmail: 'admin@smartcampus.edu',
      contactPhone: '+91 80 2845 9100',
      requireCoordinatorApproval: true,
      assetPrefix: 'AST-',
      updatedBy: superAdmin._id,
    },
    { upsert: true }
  );

  // 10. Student SIS Profiles
  await StudentProfile.create([
    {
      user: priya._id,
      personal: {
        enrollmentNumber: 'ENR2023CSE040',
        universityRegNumber: 'REG-23-1040',
        gender: 'Female',
        personalEmail: 'priya.sharma.dev@gmail.com',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560064',
        bloodGroup: 'O+',
        emergencyContact: { name: 'Rajesh Sharma', phone: '+91 98450 00112', relation: 'Father' },
      },
      academic: {
        institutionName: 'Smart Campus Institute of Technology',
        instituteName: 'School of Computing & Engineering',
        facultyName: 'Faculty of Engineering & Technology',
        department: cseDept._id,
        branch: 'Computer Science & Engineering',
        degree: 'B.Tech',
        course: 'B.Tech CSE',
        admissionYear: 2023,
        graduationYear: 2027,
        academicYear: '2026–2027',
        currentSemester: 'VII',
        section: 'A',
        rollNumber: '23CSE040',
        batch: '2023–2027',
        currentCgpa: 8.65,
        previousSgpa: 8.82,
        backlogCount: 0,
        backlogStatus: 'None',
        academicStatus: 'Active',
      },
      semesters: [
        {
          semesterNumber: 6,
          semesterLabel: 'Semester VI',
          academicYear: '2025–2026',
          sgpa: 8.82,
          resultStatus: 'Published',
          published: true,
          subjects: [
            { subjectName: 'Compiler Design', subjectCode: 'CS-601', subjectType: 'Theory', credits: 4, facultyName: 'Dr. Ananya Kulkarni', internalMarks: 36, externalMarks: 52, totalMarks: 88, grade: 'A+' },
            { subjectName: 'Computer Networks', subjectCode: 'CS-602', subjectType: 'Theory', credits: 4, facultyName: 'Prof. Vikram Nair', internalMarks: 35, externalMarks: 49, totalMarks: 84, grade: 'A' },
          ],
        },
        {
          semesterNumber: 7,
          semesterLabel: 'Semester VII – Current Semester',
          academicYear: '2026–2027',
          sgpa: null,
          resultStatus: 'In Progress',
          published: false,
          subjects: [
            { subjectName: 'Software Architecture', subjectCode: 'CS-701', subjectType: 'Theory', credits: 4, facultyName: 'Dr. Ananya Kulkarni' },
            { subjectName: 'Big Data Analytics', subjectCode: 'CS-702', subjectType: 'Theory', credits: 4, facultyName: 'Prof. Vikram Nair' },
            { subjectName: 'Machine Learning', subjectCode: 'CS-703', subjectType: 'Theory', credits: 4, facultyName: 'Dr. Ananya Kulkarni' },
            { subjectName: 'Major Project Phase I', subjectCode: 'CS-704', subjectType: 'Project', credits: 6, facultyName: 'Dr. Ananya Kulkarni' },
            { subjectName: 'Cloud Computing Lab', subjectCode: 'CS-705', subjectType: 'Practical', credits: 2, facultyName: 'Prof. Vikram Nair' },
          ],
        },
      ],
      professionalLinks: {
        linkedin: 'https://linkedin.com/in/priya-sharma-cse',
        github: 'https://github.com/priyasharma-dev',
        leetcode: 'https://leetcode.com/u/priya_cse',
      },
      skills: [
        { name: 'JavaScript', category: 'Programming Languages', proficiency: 'Advanced', yearsOfExperience: 2 },
        { name: 'Python', category: 'Programming Languages', proficiency: 'Intermediate', yearsOfExperience: 2 },
        { name: 'React', category: 'Frontend Development', proficiency: 'Advanced', yearsOfExperience: 2 },
        { name: 'Node.js', category: 'Backend Development', proficiency: 'Intermediate', yearsOfExperience: 1.5 },
        { name: 'MongoDB', category: 'Databases', proficiency: 'Intermediate', yearsOfExperience: 1.5 },
        { name: 'Machine Learning', category: 'AI / ML', proficiency: 'Intermediate' },
        { name: 'Git', category: 'Tools and Platforms', proficiency: 'Advanced' },
      ],
      projects: [
        {
          title: 'Smart Campus Asset Tracker',
          shortDescription: 'QR-enabled equipment lifecycle & maintenance management portal.',
          detailedDescription: 'Built a full-stack campus inventory system with QR scanning, RBAC, and real-time analytics.',
          category: 'Web Development',
          technologies: ['React', 'Node.js', 'Express.js', 'MongoDB', 'Tailwind CSS'],
          githubUrl: 'https://github.com/priyasharma-dev/campus-asset-tracker',
          projectType: 'Team',
          teamMembers: ['Priya Sharma', 'Rohan Verma'],
          contribution: 'Lead Frontend & API Integration',
          status: 'Completed',
        },
      ],
      experiences: [
        {
          organization: 'CloudScale Labs',
          jobTitle: 'Full Stack Intern',
          employmentType: 'Internship',
          startDate: new Date('2026-05-15'),
          endDate: new Date('2026-07-30'),
          currentlyWorking: false,
          description: 'Built REST APIs and React dashboards for internal telemetry monitoring.',
          technologies: ['React', 'Node.js', 'PostgreSQL'],
        },
      ],
      certifications: [
        {
          title: 'NPTEL Cloud Computing',
          issuingOrganization: 'NPTEL / IIT Kharagpur',
          issueDate: new Date('2026-04-10'),
          credentialId: 'NPTEL26CS1042',
        },
      ],
      achievements: [
        {
          title: 'Smart India Hackathon Finalist',
          category: 'Hackathon',
          description: 'Selected among top 5 teams nationwide for Campus Sustainability Track.',
          issuingOrganization: 'Ministry of Education',
          achievementDate: new Date('2025-12-12'),
        },
      ],
      placement: {
        careerObjective: 'Seeking Software Engineer / Full Stack Developer roles building scalable web and AI systems.',
        preferredRoles: ['Software Engineer', 'Full Stack Developer', 'MERN Stack Developer'],
        preferredDomains: ['Cloud & SaaS', 'AI Systems'],
        preferredLocations: ['Bengaluru', 'Hyderabad', 'Pune'],
        internshipPreference: true,
        fullTimePreference: true,
        highestQualification: 'B.Tech CSE (Pursuing)',
        eligibilityStatus: 'Eligible',
      },
    },
    {
      user: sneha._id,
      personal: {
        enrollmentNumber: 'ENR2024ECE034',
        universityRegNumber: 'REG-24-1034',
        gender: 'Female',
        city: 'Bengaluru',
        state: 'Karnataka',
      },
      academic: {
        institutionName: 'Smart Campus Institute of Technology',
        instituteName: 'School of Electronics & Embedded Systems',
        facultyName: 'Faculty of Engineering & Technology',
        department: eceDept._id,
        branch: 'Electronics & Communication Engineering',
        degree: 'B.Tech',
        course: 'B.Tech ECE',
        admissionYear: 2024,
        graduationYear: 2028,
        academicYear: '2026–2027',
        currentSemester: 'V',
        section: 'A',
        rollNumber: '24ECE034',
        batch: '2024–2028',
        currentCgpa: 8.35,
        previousSgpa: 8.45,
        backlogCount: 0,
        backlogStatus: 'None',
        academicStatus: 'Active',
      },
      semesters: [
        {
          semesterNumber: 5,
          semesterLabel: 'Semester V – Current Semester',
          academicYear: '2026–2027',
          sgpa: null,
          resultStatus: 'In Progress',
          published: false,
          subjects: [
            { subjectName: 'Digital Signal Processing', subjectCode: 'EC-501', subjectType: 'Theory', credits: 4, facultyName: 'Dr. Neha Reddy' },
            { subjectName: 'VLSI Design', subjectCode: 'EC-502', subjectType: 'Theory', credits: 4, facultyName: 'Dr. Neha Reddy' },
            { subjectName: 'Embedded IoT Lab', subjectCode: 'EC-503', subjectType: 'Practical', credits: 2, facultyName: 'Dr. Neha Reddy' },
          ],
        },
      ],
      professionalLinks: {
        linkedin: 'https://linkedin.com/in/sneha-gupta-ece',
        github: 'https://github.com/snehagupta-iot',
      },
      skills: [
        { name: 'C', category: 'Programming Languages', proficiency: 'Advanced' },
        { name: 'Python', category: 'Programming Languages', proficiency: 'Intermediate' },
        { name: 'VS Code', category: 'Tools and Platforms', proficiency: 'Advanced' },
      ],
      projects: [
        {
          title: 'Smart Lab Energy Monitor',
          shortDescription: 'ESP32-based real-time power telemetry for ECE instrumentation labs.',
          category: 'IoT',
          technologies: ['C', 'ESP32', 'MQTT', 'Python'],
          projectType: 'Individual',
          status: 'Completed',
        },
      ],
      placement: {
        careerObjective: 'Embedded systems & IoT firmware engineering opportunities.',
        preferredRoles: ['Embedded Engineer', 'IoT Developer', 'Software Engineer'],
        preferredLocations: ['Bengaluru', 'Chennai'],
        internshipPreference: true,
        fullTimePreference: true,
        highestQualification: 'B.Tech ECE (Pursuing)',
        eligibilityStatus: 'Eligible',
      },
    },
  ]);

  // 11. Placement Opportunities
  await PlacementOpportunity.create([
    {
      opportunityCode: 'PLC-TCS26',
      companyName: 'TCS Digital',
      jobRole: 'Software Engineer',
      description: 'Full-time Software Engineering role across Cloud, Java, and Full-Stack product teams.',
      opportunityType: 'Full-time',
      location: 'Bengaluru / Hyderabad',
      workMode: 'Hybrid',
      eligibleDepartments: [cseDept._id, itDept._id],
      eligibleBranches: ['Computer Science', 'Information Technology'],
      eligibleSemesters: ['VII', 'VIII'],
      minimumCGPA: 7.5,
      maxBacklogs: 0,
      requiredSkills: ['Java', 'Python', 'React', 'SQL'],
      salary: '7.5 LPA',
      selectionProcess: 'Online Aptitude + Coding Test → Technical Interview → HR',
      registrationType: 'Internal',
      dynamicFormFields: [
        { key: 'preferredCity', label: 'Preferred Work City', type: 'text', required: true },
        { key: 'githubProfile', label: 'GitHub Profile URL', type: 'url', required: false },
      ],
      requiredDocuments: ['Updated Resume PDF'],
      deadline: new Date('2026-12-20'),
      assignedHods: [ananya._id, vikram._id],
      assignedFaculty: [ananya._id, vikram._id],
      createdBy: superAdmin._id,
      status: 'Published',
    },
    {
      opportunityCode: 'PLC-INF26',
      companyName: 'Infosys Springboard',
      jobRole: 'Embedded & IoT Intern',
      description: '6-month paid internship with PPO opportunity for ECE and CSE pre-final/final students.',
      opportunityType: 'Internship + PPO',
      location: 'Bengaluru',
      workMode: 'On-site',
      eligibleDepartments: [eceDept._id, cseDept._id],
      minimumCGPA: 7.0,
      maxBacklogs: 0,
      requiredSkills: ['C', 'Python', 'IoT'],
      stipend: '₹25,000 / month',
      registrationType: 'External',
      externalRegistrationUrl: 'https://careers.infosys.com/',
      deadline: new Date('2026-12-28'),
      assignedHods: [neha._id, ananya._id],
      assignedFaculty: [neha._id],
      createdBy: superAdmin._id,
      status: 'Published',
    },
  ]);

  console.log('Seeding completed successfully!');
  console.log('Default credentials: admin@smartcampus.edu / Admin@1234');
}

if (process.argv[1] && process.argv[1].endsWith('seedDatabase.js')) {
  seedDatabase({ force: true })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
