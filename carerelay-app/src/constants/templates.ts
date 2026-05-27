import { Category, Priority } from '../types';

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
