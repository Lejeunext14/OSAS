import { StudentStatus } from '@prisma/client';

export interface DemoAdmin {
  loginId: string;
  email: string;
  firstName: string;
  lastName: string;
  department: string;
  bio: string;
}

export interface DemoStudent {
  loginId: string;
  email: string;
  schoolId: string;
  firstName: string;
  lastName: string;
  course: string;
  department: string;
  yearLevel: string;
  section: string;
  campus: string;
  status: StudentStatus;
  bio: string;
  /** Seeds a fully cleared checklist (yearbook claims still start PENDING). */
  allCleared: boolean;
}

export const DEMO_ADMIN_PASSWORD = 'password789';
export const DEMO_STUDENT_PASSWORD = 'password123';

export const DEMO_ADMINS: DemoAdmin[] = [
  {
    loginId: 'ADM555SUPV',
    email: 'sas.supervisor@omsc.edu.ph',
    firstName: 'SAS',
    lastName: 'Supervisor',
    department: 'OIT Student Life',
    bio: 'Student Affairs and Services Administrator',
  },
  {
    loginId: 'ADM101SAS',
    email: 'maria.reyes@omsc.edu.ph',
    firstName: 'Maria',
    lastName: 'Reyes',
    department: 'Student Affairs and Services',
    bio: 'SAS Clearance Coordinator',
  },
  {
    loginId: 'ADM102SAS',
    email: 'jose.villanueva@omsc.edu.ph',
    firstName: 'Jose',
    lastName: 'Villanueva',
    department: 'Office of the Registrar',
    bio: 'Records and Verification Officer',
  },
];

export const DEMO_STUDENTS: DemoStudent[] = [
  {
    loginId: '903111222',
    email: '903111222@omsc.edu.ph',
    schoolId: '903111222',
    firstName: 'Alex',
    lastName: 'Burdell',
    course: 'BSIT',
    department: 'College of Computer Studies',
    yearLevel: '3rd Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Dedicated BSIT student focused on technical community contribution.',
    allCleared: true,
  },
  {
    loginId: '903111333',
    email: '903111333@omsc.edu.ph',
    schoolId: '903111333',
    firstName: 'Mika',
    lastName: 'Santos',
    course: 'BSBA-OM',
    department: 'College of Business Administration',
    yearLevel: '2nd Year',
    section: 'B',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Business administration major with interest in operations and logistics.',
    allCleared: false,
  },
  {
    loginId: '903111444',
    email: '903111444@omsc.edu.ph',
    schoolId: '903111444',
    firstName: 'Noel',
    lastName: 'Garcia',
    course: 'BEEd',
    department: 'College of Education',
    yearLevel: '4th Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Aspiring educator dedicated to primary school excellence.',
    allCleared: false,
  },
  {
    loginId: '903111555',
    email: '903111555@omsc.edu.ph',
    schoolId: '903111555',
    firstName: 'Sarah',
    lastName: 'Connor',
    course: 'BSIT',
    department: 'College of Computer Studies',
    yearLevel: '1st Year',
    section: 'C',
    campus: 'Mamburao',
    status: StudentStatus.DROPPED,
    bio: 'Protecting the future of OMSU.',
    allCleared: false,
  },
  {
    loginId: '903111666',
    email: '903111666@omsc.edu.ph',
    schoolId: '903111666',
    firstName: 'Rica',
    lastName: 'Diaz',
    course: 'BSOA',
    department: 'College of Business and Accountancy',
    yearLevel: '2nd Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Office administration student focused on organizational efficiency.',
    allCleared: false,
  },
  {
    loginId: '903111777',
    email: '903111777@omsc.edu.ph',
    schoolId: '903111777',
    firstName: 'Danica',
    lastName: 'Reyes',
    course: 'BSBA-FM',
    department: 'College of Business Administration',
    yearLevel: '3rd Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Financial management student handling the JFMS treasury.',
    allCleared: false,
  },
  {
    loginId: '903111888',
    email: '903111888@omsc.edu.ph',
    schoolId: '903111888',
    firstName: 'Paolo',
    lastName: 'Mendoza',
    course: 'BSIT',
    department: 'College of Computer Studies',
    yearLevel: '3rd Year',
    section: 'B',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'BSIT student and PADC volunteer developer.',
    allCleared: false,
  },
  {
    loginId: '903111999',
    email: '903111999@omsc.edu.ph',
    schoolId: '903111999',
    firstName: 'Jasmine',
    lastName: 'Torres',
    course: 'BEEd',
    department: 'College of Education',
    yearLevel: '4th Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.GRADUATED,
    bio: 'Graduated BEEd student completing yearbook claims.',
    allCleared: false,
  },
  {
    loginId: '903112111',
    email: '903112111@omsc.edu.ph',
    schoolId: '903112111',
    firstName: 'Kevin',
    lastName: 'Ramos',
    course: 'BSOA',
    department: 'College of Business and Accountancy',
    yearLevel: '2nd Year',
    section: 'B',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Office administration sophomore interested in records management.',
    allCleared: false,
  },
  {
    loginId: '903112222',
    email: '903112222@omsc.edu.ph',
    schoolId: '903112222',
    firstName: 'Liza',
    lastName: 'Fernandez',
    course: 'BSBA-OM',
    department: 'College of Business Administration',
    yearLevel: '1st Year',
    section: 'C',
    campus: 'Mamburao',
    status: StudentStatus.ON_LEAVE,
    bio: 'On leave this term; clearance records retained.',
    allCleared: false,
  },
  {
    loginId: '903112333',
    email: '903112333@omsc.edu.ph',
    schoolId: '903112333',
    firstName: 'Marco',
    lastName: 'Aquino',
    course: 'BSIT',
    department: 'College of Computer Studies',
    yearLevel: '4th Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.GRADUATED,
    bio: 'Graduated BSIT student cleared for graduation.',
    allCleared: true,
  },
  {
    loginId: '903112444',
    email: '903112444@omsc.edu.ph',
    schoolId: '903112444',
    firstName: 'Angelica',
    lastName: 'Bautista',
    course: 'BEEd',
    department: 'College of Education',
    yearLevel: '1st Year',
    section: 'B',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'First-year education student exploring student organization work.',
    allCleared: false,
  },
  {
    loginId: '903112555',
    email: '903112555@omsc.edu.ph',
    schoolId: '903112555',
    firstName: 'Rico',
    lastName: 'Navarro',
    course: 'BSOA',
    department: 'College of Business and Accountancy',
    yearLevel: '3rd Year',
    section: 'A',
    campus: 'Mamburao',
    status: StudentStatus.ACTIVE,
    bio: 'Third-year BSOA student and OAS officer.',
    allCleared: false,
  },
];
