export type Priority = 'P0' | 'P1' | 'P2' | 'P3';
export type Category = 'medication' | 'lab_test' | 'appointment' | 'monitoring' | 'lifestyle_diet' | 'lifestyle_exercise' | 'warning_sign' | 'referral' | 'documentation' | 'education';
export type TaskStatus = 'pending' | 'completed' | 'overdue' | 'blocked';

export interface Task {
  id: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: TaskStatus;
  dueDate: string;
  dueWindow?: string;
  recurring?: boolean;
  recurringFrequency?: 'daily' | 'weekly' | 'monthly';
  whyItMatters: string;
  howTo: string[];
  doctorNote?: string;
  sourceQuote?: string;
  sourceTimestamp?: string;
  completedAt?: string;
  blockedReason?: string;
  confidence?: number;
  aiExtracted?: boolean;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  dob: string;
  conditions: string[];
  medications: string[];
  risk: 'low' | 'medium' | 'high';
  lastVisit: string;
  lastActivity: string;
  assignedSince: string;
  avatar: string;
}

export interface Visit {
  id: string;
  date: string;
  doctor: string;
  specialty: string;
  duration: string;
  summary: string;
  diagnoses: { term: string; explanation: string; isNew: boolean }[];
  medications: { name: string; dose: string; frequency: string; isNew: boolean; note: string }[];
  tests: { name: string; dueWindow: string; explanation: string }[];
  tasks: Task[];
}

export interface Escalation {
  id: string;
  patientId: string;
  patientName: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: string;
  message: string;
  time: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export const CATEGORY_CONFIG: Record<Category, { color: string; bg: string; label: string; emoji: string }> = {
  medication: { color: '#8B5CF6', bg: '#F5F3FF', label: 'Medication', emoji: '💊' },
  lab_test: { color: '#0891B2', bg: '#ECFEFF', label: 'Lab Test', emoji: '🧪' },
  appointment: { color: '#059669', bg: '#ECFDF5', label: 'Appointment', emoji: '📅' },
  monitoring: { color: '#2563EB', bg: '#EFF6FF', label: 'Monitoring', emoji: '📊' },
  lifestyle_diet: { color: '#65A30D', bg: '#F7FEE7', label: 'Diet', emoji: '🥗' },
  lifestyle_exercise: { color: '#0D9488', bg: '#F0FDFA', label: 'Exercise', emoji: '🏃' },
  warning_sign: { color: '#DC2626', bg: '#FEF2F2', label: 'Warning Sign', emoji: '⚠️' },
  referral: { color: '#7C3AED', bg: '#F5F3FF', label: 'Referral', emoji: '🔗' },
  documentation: { color: '#6B7280', bg: '#F9FAFB', label: 'Documentation', emoji: '📄' },
  education: { color: '#D97706', bg: '#FFFBEB', label: 'Education', emoji: '📚' },
};

export const PRIORITY_CONFIG: Record<Priority, { label: string; color: string; bg: string; border: string }> = {
  P0: { label: 'URGENT', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  P1: { label: 'HIGH', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  P2: { label: 'NORMAL', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  P3: { label: 'LOW', color: '#64748B', bg: '#F8FAFC', border: '#E2E8F0' },
};

export const patientTasks: Task[] = [
  {
    id: 't1',
    title: 'Take Metformin 500mg twice daily',
    description: 'Take with breakfast and dinner to reduce stomach upset',
    category: 'medication',
    priority: 'P0',
    status: 'overdue',
    dueDate: 'Today',
    recurring: true,
    recurringFrequency: 'daily',
    whyItMatters: 'Metformin helps your body use insulin more effectively, keeping your blood sugar in a healthy range. Taking it consistently prevents dangerous spikes and long-term complications.',
    howTo: ['Take one 500mg tablet with breakfast', 'Take another 500mg tablet with dinner', 'Never skip doses, even if you feel fine', 'If you experience stomach upset, take with food'],
    doctorNote: "Take with your breakfast to reduce stomach upset. Don't skip — even if your numbers look good.",
    sourceQuote: "I want Carlos to start on Metformin 500 milligrams twice daily, with meals to help with tolerance.",
    sourceTimestamp: '8:24',
    confidence: 0.94,
    aiExtracted: true,
  },
  {
    id: 't2',
    title: 'HbA1c Blood Test',
    description: 'Get your glycated hemoglobin tested at the lab',
    category: 'lab_test',
    priority: 'P1',
    status: 'pending',
    dueDate: 'Within 3 months',
    dueWindow: '3 months',
    whyItMatters: 'HbA1c shows your average blood sugar over the past 3 months. This tells us how well your diabetes is being managed and whether we need to adjust your treatment.',
    howTo: ['Visit any certified laboratory', 'Fast for 8 hours before the test', 'Bring this task card or your prescription', 'Results are usually available within 24 hours'],
    sourceQuote: "Order HbA1c, we want to see where his three-month average stands before we adjust any dosing.",
    sourceTimestamp: '14:32',
    confidence: 0.91,
    aiExtracted: true,
  },
  {
    id: 't3',
    title: 'Ophthalmology Referral Appointment',
    description: 'See an eye specialist for diabetic retinopathy screening',
    category: 'referral',
    priority: 'P1',
    status: 'overdue',
    dueDate: '10 May',
    whyItMatters: 'Diabetes can damage the small blood vessels in your eyes over time. Annual eye checks catch any changes early, when they are easiest to treat.',
    howTo: ['Call the ophthalmology clinic to book', 'Mention you have Type 2 Diabetes', 'Bring your current medication list', 'The appointment usually takes 45-60 minutes'],
    sourceQuote: "Please refer Carlos to ophthalmology for baseline diabetic eye screening, within the next few weeks.",
    sourceTimestamp: '22:15',
    confidence: 0.88,
    aiExtracted: true,
  },
  {
    id: 't4',
    title: 'Check blood pressure daily',
    description: 'Monitor and record your blood pressure every morning',
    category: 'monitoring',
    priority: 'P2',
    status: 'completed',
    dueDate: 'Today',
    recurring: true,
    recurringFrequency: 'daily',
    completedAt: '9:24 AM',
    whyItMatters: 'With both diabetes and hypertension, keeping your blood pressure in check is critical to preventing kidney damage, heart disease, and stroke.',
    howTo: ['Sit quietly for 5 minutes before measuring', 'Use your home blood pressure monitor', 'Record the reading in your health app', 'Alert your doctor if reading is above 140/90'],
    sourceQuote: "Check blood pressure every morning, ideally before medication, and log the readings.",
    sourceTimestamp: '19:47',
    confidence: 0.96,
    aiExtracted: true,
  },
  {
    id: 't5',
    title: 'Lisinopril 10mg — morning dose',
    description: 'Take your blood pressure medication with breakfast',
    category: 'medication',
    priority: 'P2',
    status: 'completed',
    dueDate: 'Today',
    recurring: true,
    recurringFrequency: 'daily',
    completedAt: '8:15 AM',
    whyItMatters: 'Lisinopril lowers blood pressure and also protects your kidneys — especially important with diabetes.',
    howTo: ['Take one tablet in the morning', 'Can be taken with or without food', 'Do not skip doses'],
    confidence: 0.97,
    aiExtracted: true,
  },
  {
    id: 't6',
    title: 'Lipid Panel Blood Test',
    description: 'Cholesterol and triglycerides test at the laboratory',
    category: 'lab_test',
    priority: 'P1',
    status: 'overdue',
    dueDate: '1 May',
    whyItMatters: 'Checking your cholesterol levels helps us assess your risk of heart disease, which is higher with both diabetes and high blood pressure.',
    howTo: ['Fast for 12 hours before the test', 'Only water is allowed during fasting', 'Visit any approved laboratory'],
    sourceQuote: "Also order a full lipid panel — I want to see his cholesterol picture.",
    sourceTimestamp: '15:20',
    confidence: 0.90,
    aiExtracted: true,
  },
  {
    id: 't7',
    title: 'Walk 30 minutes after dinner',
    description: 'Light to moderate paced walk every evening',
    category: 'lifestyle_exercise',
    priority: 'P2',
    status: 'pending',
    dueDate: 'Today',
    recurring: true,
    recurringFrequency: 'daily',
    whyItMatters: 'Physical activity after meals helps your muscles absorb blood sugar directly, reducing post-meal glucose spikes. Even light walking makes a measurable difference.',
    howTo: ['Go for a 30-minute walk after dinner', 'Moderate pace — you should be able to talk', 'Wear comfortable shoes', 'A shorter walk is better than no walk at all'],
    confidence: 0.85,
    aiExtracted: true,
  },
  {
    id: 't8',
    title: 'Reduce refined carbohydrate intake',
    description: 'Limit white rice, white bread, and sugary drinks',
    category: 'lifestyle_diet',
    priority: 'P2',
    status: 'pending',
    dueDate: 'Ongoing',
    recurring: true,
    recurringFrequency: 'daily',
    whyItMatters: 'Refined carbohydrates cause rapid blood sugar spikes. Switching to complex carbs and fiber-rich foods keeps your glucose levels more stable throughout the day.',
    howTo: ['Replace white rice with brown rice or quinoa', 'Choose whole-grain bread', 'Avoid sugary drinks — water or unsweetened tea instead', 'Fill half your plate with vegetables'],
    confidence: 0.82,
    aiExtracted: true,
  },
  {
    id: 't9',
    title: '⚠ Warning: Chest tightness or shortness of breath',
    description: 'If you experience these symptoms, act immediately',
    category: 'warning_sign',
    priority: 'P0',
    status: 'pending',
    dueDate: 'Ongoing',
    whyItMatters: 'With your conditions, chest tightness or difficulty breathing could signal a cardiac or respiratory emergency that needs immediate attention.',
    howTo: ['Stop all activity immediately', 'Sit or lie down in a comfortable position', 'Call emergency services (112/999) if severe', 'Do not drive yourself to hospital'],
    sourceQuote: "If Carlos experiences chest tightness, shortness of breath, or palpitations — that should be treated as urgent.",
    sourceTimestamp: '28:45',
    confidence: 0.99,
    aiExtracted: true,
  },
];

export const currentPatient = {
  name: 'Carlos',
  fullName: 'Carlos Mendes',
  age: 58,
  dob: '1966-03-12',
  conditions: ['Type 2 Diabetes', 'Hypertension'],
  medications: ['Metformin 500mg', 'Lisinopril 10mg'],
  doctor: 'Dr. Priya Sharma',
  doctorSpecialty: 'Internal Medicine',
};

export const currentVisit: Visit = {
  id: 'v1',
  date: '10 May 2026',
  doctor: 'Dr. Priya Sharma',
  specialty: 'Internal Medicine',
  duration: '32 minutes',
  summary: 'Carlos presented for initial assessment of recently diagnosed Type 2 Diabetes Mellitus alongside existing hypertension. Dr. Sharma initiated Metformin therapy and reinforced lifestyle modification strategies. Several investigations were ordered to establish baseline metabolic and cardiovascular status. A referral to ophthalmology for diabetic screening was also placed.',
  diagnoses: [
    {
      term: 'Type 2 Diabetes Mellitus',
      explanation: 'A condition where your body either doesn\'t make enough insulin or doesn\'t use insulin well. This causes blood sugar to build up in your bloodstream instead of being used for energy.',
      isNew: true,
    },
    {
      term: 'Hypertension',
      explanation: 'High blood pressure — when the force of blood pushing against your artery walls is consistently too high. Often called the "silent killer" because it rarely causes symptoms.',
      isNew: false,
    },
  ],
  medications: [
    { name: 'Metformin', dose: '500mg', frequency: 'Twice daily with meals', isNew: true, note: 'Start with one tablet, increase to two after 1 week if tolerated' },
    { name: 'Lisinopril', dose: '10mg', frequency: 'Once daily in the morning', isNew: false, note: 'Continued from previous prescription' },
  ],
  tests: [
    { name: 'HbA1c', dueWindow: 'Within 3 months', explanation: 'Measures your average blood sugar over the past 3 months' },
    { name: 'Lipid Panel', dueWindow: 'Within 1 month', explanation: 'Checks cholesterol and triglycerides to assess heart risk' },
    { name: 'Kidney Function (eGFR, Creatinine)', dueWindow: 'Within 2 months', explanation: 'Monitors how well your kidneys are working, important with diabetes' },
    { name: 'Urine Microalbumin', dueWindow: 'Within 2 months', explanation: 'Detects early kidney damage from diabetes' },
  ],
  tasks: patientTasks,
};

export const doctorPatients: Patient[] = [
  {
    id: 'p1',
    name: 'Carlos Mendes',
    age: 58,
    dob: '1966-03-12',
    conditions: ['Type 2 Diabetes', 'Hypertension'],
    medications: ['Metformin 500mg', 'Lisinopril 10mg'],
    risk: 'high',
    lastVisit: '10 May 2026',
    lastActivity: '2 hours ago',
    assignedSince: '2 May 2026',
    avatar: 'CM',
  },
  {
    id: 'p2',
    name: 'Aisha Patel',
    age: 45,
    dob: '1979-07-22',
    conditions: ['Asthma', 'Depression'],
    medications: ['Salbutamol inhaler', 'Sertraline 50mg'],
    risk: 'medium',
    lastVisit: '5 May 2026',
    lastActivity: '1 day ago',
    assignedSince: '15 Jan 2026',
    avatar: 'AP',
  },
  {
    id: 'p3',
    name: 'Robert Chen',
    age: 67,
    dob: '1958-11-04',
    conditions: ['CAD', 'Hypertension', 'Type 2 Diabetes'],
    medications: ['Aspirin 75mg', 'Atorvastatin 40mg', 'Metoprolol 25mg'],
    risk: 'high',
    lastVisit: '8 May 2026',
    lastActivity: '4 days ago',
    assignedSince: '1 Feb 2026',
    avatar: 'RC',
  },
  {
    id: 'p4',
    name: 'Maria Santos',
    age: 52,
    dob: '1972-04-18',
    conditions: ['Hypertension', 'Chronic Pain'],
    medications: ['Amlodipine 5mg', 'Paracetamol PRN'],
    risk: 'low',
    lastVisit: '1 May 2026',
    lastActivity: '3 hours ago',
    assignedSince: '10 Mar 2026',
    avatar: 'MS',
  },
  {
    id: 'p5',
    name: 'James Wilson',
    age: 71,
    dob: '1953-09-30',
    conditions: ['Heart Failure', 'Atrial Fibrillation', 'CKD'],
    medications: ['Furosemide 40mg', 'Warfarin 3mg', 'Bisoprolol 5mg'],
    risk: 'high',
    lastVisit: '9 May 2026',
    lastActivity: '6 days ago',
    assignedSince: '12 Dec 2025',
    avatar: 'JW',
  },
];

export const escalations: Escalation[] = [
  {
    id: 'e1',
    patientId: 'p1',
    patientName: 'Carlos Mendes',
    severity: 'critical',
    type: 'URGENT_SYMPTOM_REPORTED',
    message: 'Patient Carlos asked about chest tightness lasting 2 days. Conversation flagged as potential cardiac symptom requiring urgent assessment.',
    time: '35 minutes ago',
    acknowledged: false,
  },
  {
    id: 'e2',
    patientId: 'p3',
    patientName: 'Robert Chen',
    severity: 'high',
    type: 'TASK_OVERDUE_P1',
    message: 'Patient has 3 critical tasks overdue by more than 7 days. No app activity recorded in 4 days. May need outreach.',
    time: '2 hours ago',
    acknowledged: false,
  },
  {
    id: 'e3',
    patientId: 'p2',
    patientName: 'Aisha Patel',
    severity: 'medium',
    type: 'MEDICATION_CONCERN',
    message: 'Patient reported side effects from Sertraline — mentioned feeling more anxious than usual. Requested clarification via chat.',
    time: '4 hours ago',
    acknowledged: false,
  },
  {
    id: 'e4',
    patientId: 'p5',
    patientName: 'James Wilson',
    severity: 'critical',
    type: 'SAFETY_TRIPWIRE',
    message: 'Patient reported sudden shortness of breath and ankle swelling. AI safety tripwire triggered. Emergency services information displayed to patient.',
    time: '1 day ago',
    acknowledged: true,
    acknowledgedBy: 'Dr. Priya Sharma',
    acknowledgedAt: '1 day ago',
  },
];

export const pendingPlanDrafts = [
  {
    id: 'draft1',
    patient: doctorPatients[0],
    visitDate: '10 May 2026, 2:34 PM',
    duration: '32 minutes recorded',
    taskCount: 9,
    visitType: 'New Diagnosis',
    confidence: 0.87,
    transcriptQuality: 'High quality transcript',
    p0Count: 2,
    p1Count: 3,
    receivedAgo: '2 hours ago',
    tasks: patientTasks,
  },
  {
    id: 'draft2',
    patient: doctorPatients[2],
    visitDate: '9 May 2026, 10:15 AM',
    duration: '28 minutes recorded',
    taskCount: 11,
    visitType: 'Follow-up',
    confidence: 0.92,
    transcriptQuality: 'Clear audio',
    p0Count: 1,
    p1Count: 2,
    receivedAgo: '1 day ago',
    tasks: patientTasks.slice(0, 6),
  },
];

export const templatePacks = [
  {
    id: 'tp1',
    name: 'Type 2 Diabetes — Initial Diagnosis',
    specialty: 'Endocrinology',
    taskCount: 10,
    tasks: [
      { title: 'Take Metformin as prescribed', category: 'medication' as Category, priority: 'P0' as Priority, dueWindow: 'Daily' },
      { title: 'HbA1c Blood Test', category: 'lab_test' as Category, priority: 'P1' as Priority, dueWindow: '3 months' },
      { title: 'Fasting Blood Glucose Test', category: 'lab_test' as Category, priority: 'P1' as Priority, dueWindow: '1 month' },
      { title: 'Ophthalmology Referral', category: 'referral' as Category, priority: 'P1' as Priority, dueWindow: '6 weeks' },
      { title: 'Podiatry / Foot Examination', category: 'appointment' as Category, priority: 'P2' as Priority, dueWindow: '3 months' },
      { title: 'Daily blood glucose monitoring', category: 'monitoring' as Category, priority: 'P2' as Priority, dueWindow: 'Daily' },
      { title: 'Reduce refined carbohydrate intake', category: 'lifestyle_diet' as Category, priority: 'P2' as Priority, dueWindow: 'Ongoing' },
      { title: 'Walk 30 minutes daily', category: 'lifestyle_exercise' as Category, priority: 'P2' as Priority, dueWindow: 'Daily' },
      { title: 'Diabetic education programme', category: 'education' as Category, priority: 'P3' as Priority, dueWindow: '2 months' },
      { title: '⚠ Warning: Hypoglycaemia signs', category: 'warning_sign' as Category, priority: 'P0' as Priority, dueWindow: 'Ongoing' },
    ],
  },
  {
    id: 'tp2',
    name: 'Hypertension — Initial Diagnosis',
    specialty: 'Cardiology',
    taskCount: 9,
    tasks: [
      { title: 'Take Lisinopril as prescribed', category: 'medication' as Category, priority: 'P0' as Priority, dueWindow: 'Daily' },
      { title: 'Daily blood pressure monitoring', category: 'monitoring' as Category, priority: 'P1' as Priority, dueWindow: 'Daily' },
      { title: 'Renal Function Tests', category: 'lab_test' as Category, priority: 'P1' as Priority, dueWindow: '6 weeks' },
      { title: 'ECG Recording', category: 'lab_test' as Category, priority: 'P2' as Priority, dueWindow: '1 month' },
      { title: 'Reduce sodium intake', category: 'lifestyle_diet' as Category, priority: 'P2' as Priority, dueWindow: 'Ongoing' },
      { title: '⚠ Warning: BP > 180/120', category: 'warning_sign' as Category, priority: 'P0' as Priority, dueWindow: 'Ongoing' },
    ],
  },
  {
    id: 'tp3',
    name: 'Post-Stent / CAD',
    specialty: 'Cardiology',
    taskCount: 9,
    tasks: [],
  },
];
