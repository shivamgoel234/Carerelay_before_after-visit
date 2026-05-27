# Deep Research: Dr. Michał Nedoszytko and PostVisit.ai

## 1. Profile: The Doctor Behind the Innovation
**Dr. Michał Nedoszytko, MD, PhD** is a practicing interventional cardiologist based in Brussels, Belgium. He is the third-place winner of the **Anthropic "Built with Opus 4.6" Hackathon** (Feb 2026), selected from over 13,000 applicants.

### Key Background:
- **Medical Expertise:** Interventional and general cardiologist; PhD in cardiovascular genetics.
- **The "Non-Coder" Advantage:** He built the project in just **7 days** without being a traditional software engineer, leveraging **"Vibe Coding"** (using natural language to guide AI in writing code).
- **The Vision:** Bridging the "post-visit gap" where patients often forget 40-80% of what their doctor told them immediately after leaving the clinic.

---

## 2. Project Analysis: PostVisit.ai
PostVisit.ai is an **AI Agentic Care Platform** designed to act as a companion for patients after they leave a medical appointment.

### Core Problem Solved:
| Problem | PostVisit.ai Solution |
| :--- | :--- |
| **Information Retention** | Patients forget most medical advice. The app provides a permanent, searchable record of the visit. |
| **Medical Jargon** | Terms like "PVCs" or "Propranolol" are confusing. The app features "Tap-to-Explain" interactive definitions. |
| **Disconnected Data** | Vitals (Apple Watch) and Labs are often in separate silos. The app integrates them for a holistic view. |
| **Lack of Evidence** | Generic AI can hallucinate. This AI is grounded in an Evidence-Based Medicine (EBM) library (PubMed). |
| **Physician Burden** | Doctors are overwhelmed. The "Reverse AI Scribe" automates SOAP note generation from ambient recordings. |

---

## 3. How It Works (The Technical Architecture)
The project was built using **Claude Code** and **Claude 4.6 Opus**, focusing on high-context processing.

### Feature Breakdown:
1. **Reverse AI Scribe:** Ambient recording during the visit creates structured SOAP notes (Subjective, Objective, Assessment, Plan).
2. **Health Companion:** A chatbot that "thinks" using the patient's entire history (1M token context window).
3. **Evidence-Based Grounding:** Connects to PubMed to verify advice against the latest clinical guidelines.
4. **Wearable Integration:** Real-time monitoring of vitals (Heart Rate, BP, Weight) via REST endpoints.
5. **Doctor Dashboard:** Alert system that flags significant changes in patient vitals for physician review.

---

## 4. How You Can Build the Same (Implementation Guide)
To replicate this project, you don't need to be a pro coder, but you need a "Product Mindset."

### Step-by-Step Build Strategy:
1. **Identify the Gap:** Choose a specific vertical (e.g., Cardiology, Pediatrics) where follow-up is critical.
2. **The "Vibe Coding" Stack:**
   - **LLM:** Anthropic Claude 4.6/4.7 (for medical reasoning and high context).
   - **Coding Tool:** Claude Code or Cursor (to generate the React/Next.js frontend and Node.js backend).
   - **Backend-as-a-Service:** Supabase or Firebase (for Auth, Database, and File Storage).
3. **Core Workflow Implementation:**
   - **Step A:** Use an Audio API (like Whisper or Deepgram) to transcribe doctor-patient conversations.
   - **Step B:** Create a "System Prompt" for Claude that instructs it to generate SOAP notes from the transcript.
   - **Step C:** Build a RAG (Retrieval-Augmented Generation) system using **LangChain** or **LlamaIndex** to ground the AI in medical PDFs/Guidelines.
   - **Step D:** Integrate wearable data using **Terra API** or **Vital API** to pull health metrics.

### Recommended Tools for Hackathon Speed:
| Layer | Tool | Use Case |
| :--- | :--- | :--- |
| **Frontend** | Vercel v0 / Bolt.new | Prompt-to-UI for the patient dashboard. |
| **Logic/Agents** | n8n / Dify | Orchestrate the "AI Agent" that checks labs against guidelines. |
| **Grounding** | SerpApi / PubMed API | Ensure the AI can search for the latest medical evidence. |
| **Database** | Supabase | Store patient records and visit transcripts securely. |

---

## 5. Resources & Sources
- **Project Website:** [postvisit.ai](https://postvisit.ai)
- **GitHub Repository:** [github.com/mnedoszytko/postvisit](https://github.com/mnedoszytko/postvisit) (Source: Cerebral Valley Hackathon Gallery)
- **Demo Video:** [YouTube - PostVisit.ai Hackathon Demo](https://www.youtube.com/watch?v=V29UCOii2jE)
- **Developer Profile:** [Dr. Michał Nedoszytko - LinkedIn](https://www.linkedin.com/in/mnedoszytko/)
- **Technical Inspiration:** Search for **"Claude Code"** and **"Vibe Coding"** to understand the methodology he used to build this without deep programming knowledge.
