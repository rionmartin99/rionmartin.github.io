/* KCNHS School Portal — Core Config, Report Definitions & Smart Excel Parsers */

window.KCNHS_CONFIG = {
  APP_VERSION: '3.0.0',
  API_URL: 'https://script.google.com/macros/s/AKfycbx1UbA87P8pOVAaRTMico8OcGhmlDneDmM29kaOzjhRJFAwCl6vDzsGoVnv45EGO6D6/exec',
  PUSH_WORKER_URL: '', // Set once kcnhs-portal-push worker is deployed, or override via Settings.pushWorkerUrl
  ADMIN_CONSOLE_URL: '' // Set once Cloudflare Pages URL for school-portal-admin is live
};

window.KCNHS_OPTIONS = {
  education: [
    'High School Graduate',
    'Vocational/Technical',
    'College Level',
    'Associate Degree',
    "Bachelor's Degree",
    "Master's Degree",
    'Doctorate Degree'
  ],
  gradeLevels: ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
  designations: ['Class Adviser', 'Floating Teacher', 'Staff'],
  postTags: ['Announcement', 'Event', 'Reminder', 'Appreciation', 'Urgent'],
  schoolYears: ['2024-2025', '2025-2026', '2026-2027', '2027-2028']
};

window.BUILT_IN_REPORT_TYPES = [
  {
    id: 'learner_profile',
    label: 'Learner Profile',
    metricLabel: 'Total learners',
    unit: 'learners',
    headers: ['LRN', 'Last Name', 'First Name', 'Middle Name', 'Suffix', 'Gender', 'Birthdate', 'Age', 'Ethnicity', 'Religion', 'Address', 'Contact No', 'Parent/Guardian', 'Guardian Contact', '4Ps', 'Weight (kg)', 'Height (m)', 'BMI', 'Nutritional Status', 'IP'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'academic_performance',
    label: 'Academic Performance',
    metricLabel: 'Records submitted',
    unit: 'records',
    headers: ['LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Subject', 'Q1', 'Q2', 'Q3', 'Q4', 'Final Rating', 'MPS', 'Remarks', 'Promotion Status'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'attendance_records',
    label: 'Attendance Records',
    metricLabel: 'Records submitted',
    unit: 'records',
    headers: ['LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Month', 'Total School Days', 'Days Present', 'Days Absent', 'Times Tardy', 'Attendance Rate (%)'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'philiri_results',
    label: 'PHIL-IRI Results',
    metricLabel: 'Learners assessed',
    unit: 'learners',
    headers: ['LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Pre-Test Oral', 'Pre-Test Silent', 'Pre-Test Level', 'Post-Test Oral', 'Post-Test Silent', 'Post-Test Level', 'Comprehension Score'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'classroom_resources',
    label: 'Classroom & Resources',
    metricLabel: 'Rooms inventoried',
    unit: 'rooms',
    headers: ['Room No', 'Room Type', 'Capacity', 'Current Enrollment', 'Student-Classroom Ratio', 'Armchairs Available', 'Student-Armchair Ratio', 'Textbooks Available', 'Textbook-Student Ratio', 'Learning Materials Status'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'benefits_assistance',
    label: 'Benefits & Assistance',
    metricLabel: 'Beneficiaries',
    unit: 'learners',
    headers: ['LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Program Type', 'Program Name', 'Amount', 'Date Received', 'Status', 'Remarks'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'cocurricular_activities',
    label: 'Co-Curricular Activities',
    metricLabel: 'Participants',
    unit: 'learners',
    headers: ['LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Activity Type', 'Activity Name', 'Level of Participation', 'Award/Recognition', 'Date'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'learner_progress',
    label: 'Learner Progress & Engagement',
    metricLabel: 'Records created',
    unit: 'records',
    headers: ['LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Quarter', 'Progress Status', 'Report Card Issued', 'PTC Date', 'PTC Notes', 'Parent Feedback'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'drrm_incident',
    label: 'School DRRM & Incident Monitoring',
    metricLabel: 'Incidents recorded',
    unit: 'incidents',
    headers: ['Incident Date', 'Incident Type', 'Location', 'Description', 'Students Involved', 'Severity', 'Action Taken', 'Status', 'Reported By', 'Remarks'],
    category: 'DRRM',
    builtIn: true
  },
  {
    id: 'program_implementation',
    label: 'Program Implementation (PIR)',
    metricLabel: 'Programs tracked',
    unit: 'programs',
    headers: ['Program Name', 'Objectives', 'Key Activities', 'Target', 'Accomplishment', 'Percentage', 'Timeline', 'Budget', 'Expenditure', 'Status', 'Remarks'],
    category: 'Reports',
    builtIn: true
  },
  {
    id: 'instructional_supervision',
    label: 'Instructional Supervision & TA',
    metricLabel: 'Observations done',
    unit: 'observations',
    headers: ['Teacher Name', 'Observer', 'Grade Level', 'Subject', 'Date', 'Time', 'Focus Area', 'Learning Objectives', 'Strategies', 'Findings', 'Learner Engagement', 'Classroom Management', 'TA Provided', 'Recommendations', 'Action Plan', 'Timeline', 'Observer Signature', 'Teacher Signature'],
    category: 'Reports',
    builtIn: true
  }
];

window.KCNHS_REPORTS = {
  sampleRowFor(typeDef) {
    const map = {
      learner_profile: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Middle Name': 'Santos', 'Suffix': '', 'Gender': 'Male', 'Birthdate': '2010-05-15', 'Age': 16, 'Ethnicity': 'Filipino', 'Religion': 'Roman Catholic', 'Address': 'Kidapawan City', 'Contact No': '09171234567', 'Parent/Guardian': 'Maria Dela Cruz', 'Guardian Contact': '09179876543', '4Ps': 'Yes', 'Weight (kg)': 55, 'Height (m)': 1.62, 'BMI': 20.96, 'Nutritional Status': 'Normal', 'IP': 'No' },
      academic_performance: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Grade Level': '10', 'Section': 'Diamond', 'Subject': 'Mathematics', 'Q1': 88, 'Q2': 90, 'Q3': 86, 'Q4': 92, 'Final Rating': 89, 'MPS': 88.75, 'Remarks': 'Passed', 'Promotion Status': 'Promoted' },
      attendance_records: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Grade Level': '10', 'Section': 'Diamond', 'Month': 'January', 'Total School Days': 22, 'Days Present': 20, 'Days Absent': 2, 'Times Tardy': 1, 'Attendance Rate (%)': 90.91 },
      philiri_results: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Grade Level': '7', 'Section': 'Ruby', 'Pre-Test Oral': 45, 'Pre-Test Silent': 50, 'Pre-Test Level': 'Frustration', 'Post-Test Oral': 78, 'Post-Test Silent': 82, 'Post-Test Level': 'Instructional', 'Comprehension Score': 75 },
      classroom_resources: { 'Room No': '101', 'Room Type': 'Regular Classroom', 'Capacity': 50, 'Current Enrollment': 45, 'Student-Classroom Ratio': '45:1', 'Armchairs Available': 48, 'Student-Armchair Ratio': '0.94:1', 'Textbooks Available': 40, 'Textbook-Student Ratio': '0.89:1', 'Learning Materials Status': 'Adequate' },
      benefits_assistance: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Grade Level': '10', 'Section': 'Diamond', 'Program Type': '4Ps/CCT', 'Program Name': 'Pantawid Pamilyang Pilipino Program', 'Amount': 3000, 'Date Received': '2026-01-15', 'Status': 'Active', 'Remarks': 'Regular beneficiary' },
      cocurricular_activities: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Grade Level': '10', 'Section': 'Diamond', 'Activity Type': 'Sports', 'Activity Name': 'Intramurals', 'Level of Participation': 'School', 'Award/Recognition': 'Champion', 'Date': '2026-01-20' },
      learner_progress: { 'LRN': '100100100100', 'Last Name': 'Dela Cruz', 'First Name': 'Juan', 'Grade Level': '10', 'Section': 'Diamond', 'Quarter': 'Q1', 'Progress Status': 'On Track', 'Report Card Issued': 'Yes', 'PTC Date': '2026-02-01', 'PTC Notes': 'Consistent attendance', 'Parent Feedback': 'Positive' },
      drrm_incident: { 'Incident Date': '2026-01-10', 'Incident Type': 'Minor Injury', 'Location': 'School Grounds', 'Description': 'Student slipped on wet corridor', 'Students Involved': 1, 'Severity': 'Low', 'Action Taken': 'First aid given', 'Status': 'Resolved', 'Reported By': 'Juan Dela Cruz', 'Remarks': 'Warning cone placed' },
      program_implementation: { 'Program Name': 'Gulayan sa Paaralan', 'Objectives': 'Nutrition awareness', 'Key Activities': 'Planting and harvest', 'Target': 200, 'Accomplishment': 180, 'Percentage': 90, 'Timeline': 'Aug 2026 - Mar 2027', 'Budget': 15000, 'Expenditure': 12500, 'Status': 'On Track', 'Remarks': 'Phase 2 ongoing' },
      instructional_supervision: { 'Teacher Name': 'Maria Santos', 'Observer': 'Principal Ana Reyes', 'Grade Level': '10', 'Subject': 'Science', 'Date': '2026-01-15', 'Time': '8:00 AM', 'Focus Area': 'Active Learning', 'Learning Objectives': 'Explain photosynthesis', 'Strategies': 'Lab activity', 'Findings': 'Strong engagement', 'Learner Engagement': 'High', 'Classroom Management': 'Well-organized', 'TA Provided': 'Differentiation coaching', 'Recommendations': 'Add exit tickets', 'Action Plan': 'Weekly check-in', 'Timeline': 'Feb 2026', 'Observer Signature': '(signed)', 'Teacher Signature': '(signed)' }
    };
    const preset = map[typeDef.id] || {};
    const headers = Array.isArray(typeDef.headers) && typeDef.headers.length ? typeDef.headers : ['Column 1', 'Column 2'];
    return headers.map((h) => (preset[h] !== undefined ? preset[h] : `Sample ${h}`));
  },

  parseWorkbook(workbook, typeId) {
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    if (!rows || rows.length <= 1) return { value: 0, duplicatesFiltered: 0, stats: {} };

    const headers = rows[0].map((h) => String(h || '').toLowerCase().trim());
    const findCol = (name) => headers.findIndex((h) => h.includes(name.toLowerCase()));
    const getVal = (r, i) => (i !== -1 && r[i] !== undefined && r[i] !== null ? String(r[i]).trim() : '');
    const getNum = (r, i) => (i !== -1 ? parseFloat(r[i]) : NaN);
    const isYes = (v) => ['yes', 'y', 'true', '1'].includes(v.toLowerCase());

    const rawRows = rows.slice(1).filter((r) => Array.isArray(r) && r.some((c) => c !== null && c !== undefined && String(c).trim() !== ''));
    const seen = new Set();
    const dataRows = [];
    rawRows.forEach((r) => {
      const sig = JSON.stringify(r.map((c) => String(c || '').trim().toLowerCase()));
      if (!seen.has(sig)) {
        seen.add(sig);
        dataRows.push(r);
      }
    });

    let stats = {};
    if (typeId === 'learner_profile') {
      stats = { gender: { male: 0, female: 0 }, fourPs: { yes: 0, no: 0 }, ips: { yes: 0, no: 0 }, bmi: { underweight: 0, normal: 0, overweight: 0, obese: 0 } };
      const iG = findCol('gender'), i4 = findCol('4ps'), iIP = headers.findIndex((h) => h === 'ip' || h.includes('indigenous')), iW = findCol('weight'), iH = findCol('height');
      dataRows.forEach((r) => {
        const g = getVal(r, iG).toLowerCase();
        if (g === 'male' || g === 'm') stats.gender.male++; else if (g === 'female' || g === 'f') stats.gender.female++;
        if (i4 !== -1) isYes(getVal(r, i4)) ? stats.fourPs.yes++ : stats.fourPs.no++;
        if (iIP !== -1) isYes(getVal(r, iIP)) ? stats.ips.yes++ : stats.ips.no++;
        const w = getNum(r, iW), h = getNum(r, iH);
        if (!isNaN(w) && !isNaN(h) && h > 0) {
          const bmi = w / (h * h);
          if (bmi < 18.5) stats.bmi.underweight++;
          else if (bmi < 25) stats.bmi.normal++;
          else if (bmi < 30) stats.bmi.overweight++;
          else stats.bmi.obese++;
        }
      });
    } else if (typeId === 'academic_performance') {
      stats = { overallAvg: { total: 0, count: 0 }, mpsAvg: { total: 0, count: 0 }, passFail: { passed: 0, failed: 0 } };
      const iFR = findCol('final rating'), iMPS = findCol('mps'), iRem = findCol('remarks');
      dataRows.forEach((r) => {
        const fr = getNum(r, iFR), mps = getNum(r, iMPS), rem = getVal(r, iRem).toLowerCase();
        if (!isNaN(fr)) { stats.overallAvg.total += fr; stats.overallAvg.count++; }
        if (!isNaN(mps)) { stats.mpsAvg.total += mps; stats.mpsAvg.count++; }
        if (rem.includes('pass')) stats.passFail.passed++; else if (rem.includes('fail')) stats.passFail.failed++;
      });
    } else if (typeId === 'attendance_records') {
      stats = { totalPresent: 0, totalAbsent: 0, totalTardy: 0, avgAttendance: { total: 0, count: 0 } };
      const iP = findCol('days present'), iA = findCol('days absent'), iT = findCol('times tardy'), iR = findCol('attendance rate');
      dataRows.forEach((r) => {
        const p = getNum(r, iP), a = getNum(r, iA), t = getNum(r, iT), rt = getNum(r, iR);
        if (!isNaN(p)) stats.totalPresent += p;
        if (!isNaN(a)) stats.totalAbsent += a;
        if (!isNaN(t)) stats.totalTardy += t;
        if (!isNaN(rt)) { stats.avgAttendance.total += rt; stats.avgAttendance.count++; }
      });
    } else if (typeId === 'philiri_results') {
      stats = { preLevel: { frustration: 0, instructional: 0, independent: 0 }, postLevel: { frustration: 0, instructional: 0, independent: 0 } };
      const iPre = findCol('pre-test level'), iPost = findCol('post-test level');
      dataRows.forEach((r) => {
        const a = getVal(r, iPre).toLowerCase(), b = getVal(r, iPost).toLowerCase();
        if (a.includes('frust')) stats.preLevel.frustration++; else if (a.includes('instruct')) stats.preLevel.instructional++; else if (a.includes('indep')) stats.preLevel.independent++;
        if (b.includes('frust')) stats.postLevel.frustration++; else if (b.includes('instruct')) stats.postLevel.instructional++; else if (b.includes('indep')) stats.postLevel.independent++;
      });
    } else if (typeId === 'drrm_incident') {
      stats = { severityCounts: {}, statusCounts: {}, totalStudentsInvolved: 0 };
      const iSev = findCol('severity'), iSt = findCol('status'), iSI = findCol('students involved');
      dataRows.forEach((r) => {
        const sev = getVal(r, iSev) || 'Unspecified', st = getVal(r, iSt) || 'Open', si = getNum(r, iSI);
        stats.severityCounts[sev] = (stats.severityCounts[sev] || 0) + 1;
        stats.statusCounts[st] = (stats.statusCounts[st] || 0) + 1;
        if (!isNaN(si)) stats.totalStudentsInvolved += si;
      });
    } else if (typeId === 'program_implementation') {
      stats = { totalBudget: 0, totalExpenditure: 0, avgPercentage: { total: 0, count: 0 } };
      const iP = findCol('percentage'), iB = findCol('budget'), iE = findCol('expenditure');
      dataRows.forEach((r) => {
        const p = getNum(r, iP), b = getNum(r, iB), e = getNum(r, iE);
        if (!isNaN(p)) { stats.avgPercentage.total += p; stats.avgPercentage.count++; }
        if (!isNaN(b)) stats.totalBudget += b;
        if (!isNaN(e)) stats.totalExpenditure += e;
      });
    } else {
      stats = { rowCount: dataRows.length };
    }

    const totalCol = headers.indexOf('total');
    let value = dataRows.length;
    if (totalCol !== -1) {
      let sum = 0;
      dataRows.forEach((r) => {
        const n = parseFloat(r[totalCol]);
        if (!isNaN(n)) sum += n;
      });
      if (sum > 0) value = sum;
    }

    return { value, duplicatesFiltered: rawRows.length - dataRows.length, stats };
  }
};
