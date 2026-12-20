import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Attendance } from '../models/Attendance.js';
import { Course } from '../models/Course.js';
import { Enrollment } from '../models/Enrollment.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';
import { ROLES } from '../utils/constants.js';
import { normalizeToUtcDay } from '../utils/date.js';

const sampleStudents = [
  {
    rollNumber: '654101',
    registrationNumber: '1502234101',
    fullName: 'Tanvir Ahmed',
    email: 'student@bteb-sms.edu.bd',
    phone: '01711-234501',
    department: 'CST',
    semester: 6,
    shift: '1st',
    session: '2022-23',
    status: 'active',
  },
  {
    rollNumber: '654102',
    registrationNumber: '1502234102',
    fullName: 'Nusrat Jahan',
    email: 'nusrat.jahan@bteb-sms.edu.bd',
    phone: '01711-234502',
    department: 'CST',
    semester: 6,
    shift: '1st',
    session: '2022-23',
    status: 'active',
  },
  {
    rollNumber: '654103',
    registrationNumber: '1502234103',
    fullName: 'Mehedi Hasan',
    email: 'mehedi.hasan@bteb-sms.edu.bd',
    phone: '01811-234503',
    department: 'CST',
    semester: 6,
    shift: '2nd',
    session: '2022-23',
    status: 'active',
  },
  {
    rollNumber: '654201',
    registrationNumber: '1502234201',
    fullName: 'Farhana Akter',
    email: 'farhana.akter@bteb-sms.edu.bd',
    phone: '01911-234504',
    department: 'ET',
    semester: 5,
    shift: '1st',
    session: '2022-23',
    status: 'active',
  },
  {
    rollNumber: '654301',
    registrationNumber: '1502234301',
    fullName: 'Rakibul Islam',
    email: 'rakibul.islam@bteb-sms.edu.bd',
    phone: '01611-234505',
    department: 'CT',
    semester: 7,
    shift: '1st',
    session: '2021-22',
    status: 'active',
  },
  {
    rollNumber: '654401',
    registrationNumber: '1502234401',
    fullName: 'Sadia Afrin',
    email: 'sadia.afrin@bteb-sms.edu.bd',
    phone: '01511-234506',
    department: 'ENT',
    semester: 8,
    shift: '2nd',
    session: '2020-21',
    status: 'graduated',
  },
];

const sampleCourses = [
  {
    code: 'CST-6661',
    title: 'Web Development Project (MERN)',
    credits: 3,
    department: 'CST',
    semester: 6,
    instructorName: 'Engr. Mahmudul Karim',
    capacity: 40,
    description: 'Full-stack JavaScript application design with MongoDB, Express, React, and Node.js.',
  },
  {
    code: 'CST-6662',
    title: 'Database Management System',
    credits: 4,
    department: 'CST',
    semester: 6,
    instructorName: 'Farida Yasmin',
    capacity: 40,
    description: 'Relational and document database modeling, indexing, aggregation, and query optimization.',
  },
  {
    code: 'CST-6663',
    title: 'Computer Networking',
    credits: 3,
    department: 'CST',
    semester: 6,
    instructorName: 'Engr. Rafiq Uddin',
    capacity: 35,
    description: 'TCP/IP, routing protocols, subnetting, VLAN configuration, and network security basics.',
  },
  {
    code: 'ET-6551',
    title: 'Electrical Machines II',
    credits: 3,
    department: 'ET',
    semester: 5,
    instructorName: 'Engr. Shakil Hossain',
    capacity: 30,
    description: 'AC induction motors, synchronous generators, testing procedures, and efficiency analysis.',
  },
  {
    code: 'CT-6741',
    title: 'Structural Design & Analysis',
    credits: 4,
    department: 'CT',
    semester: 7,
    instructorName: 'Engr. Kamrul Hasan',
    capacity: 30,
    description: 'Reinforced concrete beam, column, and slab design based on BNBC guidelines.',
  },
];

function pastUtcDays(daysAgo) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return normalizeToUtcDay(d);
}

async function seed() {
  await connectDB();
  console.log('Seeding Student Management System database...');

  // 1. Default Superadmin account
  const superadminPasswordHash = await bcrypt.hash(env.SEED_SUPERADMIN_PASSWORD, 10);
  const superadmin = await User.findOneAndUpdate(
    { email: env.SEED_SUPERADMIN_EMAIL.toLowerCase() },
    {
      $setOnInsert: {
        name: env.SEED_SUPERADMIN_NAME,
        email: env.SEED_SUPERADMIN_EMAIL.toLowerCase(),
        passwordHash: superadminPasswordHash,
        role: ROLES.SUPERADMIN,
        status: 'approved',
        isApproved: true,
        isActive: true,
        createdBy: null,
      },
    },
    { upsert: true, new: true }
  );
  console.log(`Superadmin ready: ${superadmin.email}`);

  // 2. Sample students
  const studentDocs = [];
  for (const data of sampleStudents) {
    const doc = await Student.findOneAndUpdate(
      { rollNumber: data.rollNumber },
      { $setOnInsert: data },
      { upsert: true, new: true }
    );
    studentDocs.push(doc);
  }
  console.log(`Students ready: ${studentDocs.length}`);

  let demoAdmin = null;
  let demoStudentUser = null;

  // 3. Optional demo admin & student accounts
  if (env.SEED_CREATE_DEMO_USERS) {
    const adminPasswordHash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 10);
    demoAdmin = await User.findOneAndUpdate(
      { email: env.SEED_ADMIN_EMAIL.toLowerCase() },
      {
        $setOnInsert: {
          name: env.SEED_ADMIN_NAME,
          email: env.SEED_ADMIN_EMAIL.toLowerCase(),
          passwordHash: adminPasswordHash,
          role: ROLES.ADMIN,
          status: 'approved',
          isApproved: true,
          createdBy: superadmin._id,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
    console.log(`Demo admin ready: ${demoAdmin.email}`);

    const studentPasswordHash = await bcrypt.hash(env.SEED_STUDENT_PASSWORD, 10);
    demoStudentUser = await User.findOneAndUpdate(
      { email: env.SEED_STUDENT_EMAIL.toLowerCase() },
      {
        $setOnInsert: {
          name: studentDocs[0].fullName,
          email: env.SEED_STUDENT_EMAIL.toLowerCase(),
          passwordHash: studentPasswordHash,
          role: ROLES.STUDENT,
          status: 'approved',
          isApproved: true,
          studentProfile: studentDocs[0]._id,
          createdBy: demoAdmin._id,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    // Ensure bidirectional link on Student document
    if (!studentDocs[0].user) {
      studentDocs[0].user = demoStudentUser._id;
      await studentDocs[0].save();
    }
    console.log(`Demo student ready: ${demoStudentUser.email}`);
  }

  // 4. Sample courses
  const courseDocs = [];
  for (const data of sampleCourses) {
    const doc = await Course.findOneAndUpdate(
      { code: data.code },
      { $setOnInsert: data },
      { upsert: true, new: true }
    );
    courseDocs.push(doc);
  }
  console.log(`Courses ready: ${courseDocs.length}`);

  // 5. Enrollments
  const cstStudents = studentDocs.filter((s) => s.department === 'CST');
  const cstCourses = courseDocs.filter((c) => c.department === 'CST');
  const enrollmentPairs = [];

  for (const student of cstStudents) {
    for (const course of cstCourses) {
      enrollmentPairs.push({ student: student._id, course: course._id, status: 'enrolled' });
    }
  }

  const etStudent = studentDocs.find((s) => s.department === 'ET');
  const etCourse = courseDocs.find((c) => c.department === 'ET');
  if (etStudent && etCourse) {
    enrollmentPairs.push({ student: etStudent._id, course: etCourse._id, status: 'enrolled' });
  }

  const ctStudent = studentDocs.find((s) => s.department === 'CT');
  const ctCourse = courseDocs.find((c) => c.department === 'CT');
  if (ctStudent && ctCourse) {
    enrollmentPairs.push({ student: ctStudent._id, course: ctCourse._id, status: 'enrolled' });
  }

  for (const pair of enrollmentPairs) {
    await Enrollment.findOneAndUpdate(
      { student: pair.student, course: pair.course },
      { $setOnInsert: pair },
      { upsert: true }
    );
  }
  console.log(`Enrollments ready: ${enrollmentPairs.length}`);

  // 6. Attendance history (last 3 class days for CST-6661 and CST-6662)
  const sampleStatuses = ['present', 'present', 'late', 'present', 'absent', 'present'];
  const marker = demoAdmin || superadmin;
  let attCount = 0;

  for (const course of cstCourses.slice(0, 2)) {
    for (let dayOffset = 1; dayOffset <= 3; dayOffset += 1) {
      const date = pastUtcDays(dayOffset);
      for (let i = 0; i < cstStudents.length; i += 1) {
        const status = sampleStatuses[(i + dayOffset) % sampleStatuses.length];
        await Attendance.findOneAndUpdate(
          { course: course._id, student: cstStudents[i]._id, date },
          {
            $setOnInsert: {
              course: course._id,
              student: cstStudents[i]._id,
              date,
              status,
              markedBy: marker._id,
            },
          },
          { upsert: true }
        );
        attCount += 1;
      }
    }
  }
  console.log(`Attendance records ready: ${attCount}`);

  console.log('\nSeed completed successfully.');
  console.log('------------------------------------------------------');
  console.log(`Superadmin login : ${env.SEED_SUPERADMIN_EMAIL} / ${env.SEED_SUPERADMIN_PASSWORD}`);
  if (env.SEED_CREATE_DEMO_USERS) {
    console.log(`Admin login      : ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
    console.log(`Student login    : ${env.SEED_STUDENT_EMAIL} / ${env.SEED_STUDENT_PASSWORD}`);
  }
  console.log('------------------------------------------------------');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
