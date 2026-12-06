# **Complete Transcription – OMSCSync Client Consultation Questionnaire**

**Institution:** Occidental Mindoro State University
**Program:** Bachelor of Science in Information Technology
**Project Title:** OMSCSync: A Web-Based Data Integration and Rule-Based Validation Support System with Analytics Dashboard for the Student Affairs and Services Office
**Document:** Client Consultation Questionnaire
**Purpose:** This questionnaire aims to gather information, feedback, and recommendations from the Student Affairs and Services (SAS) Office regarding its current record management processes, data integration needs, validation procedures, monitoring, and reporting. The responses will serve as a basis for validating and improving OMSCSync to better align with the actual needs and operations of the SAS Office.
*Transcription note: The answers below preserve the respondent's original meaning and terminology. Minor punctuation and capitalization adjustments have been made for readability. Where handwriting is uncertain, I have indicated this rather than inventing words.*

## **PART I. CURRENT RECORD MANAGEMENT PROCESS**

**1. How does the SAS Office currently manage and organize student-related records?**

By Google Sheets monitoring using a color-coded master tracking spreadsheet organized by student profile, org membership, violations, cross-office holds requirements, and semester clearance statuses.

**2. What types of student records are regularly maintained by your office?**

Student profile directory records, club and org officials, student violations, inter-office requirements, multi-semester clearance records.

**3. What tools, platforms, or files do you currently use to store and manage these records (e.g., Excel, Google Sheets, or physical documents)?**

Excel, Google Sheets, and physical documents.

**4. What difficulties or challenges do you encounter when managing, searching, updating, or organizing student-related records?**

Scrolling across many horizontal columns, manually checking cross-office holds before signing clearances, and keeping entries updated without accidentally overwriting or missing cells.

## **PART II. DATA INTEGRATION AND MANAGEMENT**

**5. What types of files or data sources are commonly used by the SAS Office in managing student-related information?**

Google Sheets, Excel lists from other SAS units, org officer lists, physical slips or forms.

**6. Do the files or data sources used by your office follow a consistent format, or do their formats differ? Please explain.**

Their formats differ. Lists coming from different offices or student organizations have different column arrangements, header styles, and scan labels that must be matched manually to our master sheet.

*Note: The phrase "scan labels" is somewhat unclear in the handwriting.*

**7. What information or data fields should be included when consolidating student records from different sources?**

Student full name, student ID number, course/year and section, current and academic year, org affiliation, violation history, office units hold/accountability status, and clearance status.

**8. What problems do you commonly encounter when combining or consolidating records from different files or sources?**

Duplicate student entries across semesters, mismatched student ID or name formats, inconsistent semester labels, header types, manually aligning rows when merging external lists into the master tracker.

## **PART III. DATA VALIDATION AND MONITORING**

**9. What information do you usually check or verify when reviewing student-related records?**

Accuracy of student ID number and name, current enrollment/program and section, whether the student has unresolved violations, pending holds from Clinic, Admission, Guidance, admission slips, NSRP or graduation continuation, and past/current clearance statuses.

**10. What common errors, inconsistencies, duplicate entries, or missing information do you encounter in student records?**

Duplicate student names, missing student ID number or section details, incomplete validation dates, inconsistent formatting in semester records or status entries, and un-updated clearance columns across previous and current semesters.

**11. Are there specific rules, conditions, or procedures that must be followed when checking or verifying student records? Please describe.**

Yes. Before a student is cleared for a semester, we must verify that there are no unresolved student violations and no pending holds or requirements under Clinic, Admission, Marketing, Guidance, and admission slips.

**12. What should the system do when it detects missing, duplicate, inconsistent, or incomplete information?**

It should automatically flag or highlight the record, identify which specific field (e.g., missing student ID, duplicate entry, unresolved violation, or pending office hold) caused the issue, and alert us before approving clearance.

**13. Should records flagged by the system require manual verification or correction by authorized personnel? Please explain.**

Yes. Automated rules can flag holds, missing fields, or duplicates immediately, but authorized SAS personnel must verify and confirm them against physical documents or updates from other SAS units before clearing a student.

## **PART IV. ANALYTICS DASHBOARD AND REPORTING**

**14. What information or statistics would you like to see on the system's analytics dashboard?**

- Total monitored students per semester.
- Counts of cleared vs. uncleared/pending students.
- Total violations.
- Counts of pending holds per office units.
- Active club/org officers.

**15. What types of reports do you usually prepare or need when monitoring student-related records?**

- Semester clearance summary reports.
- Lists of students with pending violations or cross-office holds.
- Master directory by course and section.
- List of clubs/org officers and members.

**16. What categories or filters would be useful when viewing or analyzing records (e.g., academic year, organization, or record status)?**

- Academic year and semester.
- Course/year and section.
- Clearance status.
- Violation level.
- Office hold category (Clinic, Admission, Guidance, Marketing).
- Club/organization affiliation.

**17. What information would help your office monitor incomplete, problematic, or unverified records more efficiently?**

A quick summary view showing which specific office holds or violation is blocking a student's clearance, filters for incomplete student profiles, and an exportable list of students with pending requirements.

## **PART V. SYSTEM ACCESS AND USER MANAGEMENT**

**18. Who should be allowed to access the OMSCSync system, and what should their responsibilities be?**

SAS Coordinator, SAS staffers, and optionally authorized focal persons from linked offices (Clinic, Admission, Guidance, Marketing) to update or submit their respective hold statuses.

**19. Should different users have different access permissions depending on their roles and responsibilities? Please explain.**

Yes. Role-based permission prevents unauthorized edits to sensitive records like student violations and clearances (for example, limiting record addition or final clearance override to SAS staff while restricting clearance to assigned settings).

*Note: The final portion of this handwritten answer is difficult to read. The transcription above captures the legible wording without assuming the exact intended permission rules.*

**20. Is recording user activities, such as importing, updating, or deleting records, important for your office? Why?**

Yes, because multiple staff and cross-office inputs affect student clearances and violation records. An audit log ensures accountability and makes it easy to track who updated or changed a record.

## **PART VI. SYSTEM PRESENTATION AND FEEDBACK**

**21. Do the presented functionalities of OMSCSync align with the record management processes and needs of the SAS Office? Please explain.**

Yes. Integrating multiple office lists, validating violations and cross-office holds automatically, and tracking semester clearances directly address the manual work involved in maintaining our wide multi-column monitoring sheets.

**22. Are the data integration and record management functionalities appropriate and useful for your office?**

Yes, especially for consolidating updates from Clinic, Admission, Guidance, Marketing, and org rosters into one unified student record without manual copy-pasting across wide columns.

**23. Is the information presented in the analytics dashboard useful for monitoring and managing student-related records? What additional information would you suggest?**

Yes. Adding a breakdown of clearance bottlenecks would make follow-ups faster (showing which SAS units' holds or violation types account for the most uncleared students).

**24. Are the system's features and navigation understandable and easy to use? Please explain.**

Yes. Grouping a student profile, violations, office holds, and semester clearances into clear tabs or views is much easier to navigate than scrolling horizontally across dozens of spreadsheet columns.

**25. What functionalities or features do you think should be improved, modified, or added to OMSCSync?**

- Automated clearance eligibility indicators (automatic flagging a student as "Not cleared" if any violations or Clinic/Guidance/Admission/Marketing hold is active).
- Standardized semester/field templates to prevent typos and make Google Sheets import/export easier.

**26. What other recommendations or suggestions would you like to share to improve OMSCSync and better align it with the needs of the SAS Office?**

Ensure smooth migration of our historical semester clearance data and include fast search by student ID so staff can check a student's clearance status immediately during peak clearance periods.

**Closing Statement (Printed on the Questionnaire):**

Thank you for your time, assistance, and valuable feedback. Your responses and recommendations will help us improve OMSCSync and ensure that its functionalities are aligned with the record management needs and processes of the Student Affairs and Services Office.

## **Fact-Check and Transcription Notes**

I compared the transcription against all three uploaded photographs.

26 questions transcribed

| Page   | Content | Status |
| ------ | ------- | ------ |
| Page 1 | Questions 1–8 | Transcribed |
| Page 2 | Questions 9–20 | Transcribed |
| Page 3 | Questions 21–26 | Transcribed |

**Items requiring confirmation from the original respondent:**

1. **Q6:** The handwritten phrase appears to say "scan labels." Its exact wording is uncertain.
2. **Q7:** The phrase concerning current and academic year is not perfectly clear.
3. **Q9:** The terms "NSRP" and "graduation continuation" are difficult to distinguish confidently.
4. **Q19:** The last part of the answer is difficult to read, particularly the specific clearance permission restriction.

**Accuracy statement:** I have not independently verified the respondent's statements or interpreted them as confirmed system requirements. This is a transcription of the supplied questionnaire, not an independent validation of the information.

**Take-Home:** The respondent's feedback consistently emphasizes centralized student records, automated validation, cross-office hold monitoring, semester clearance tracking, and faster reporting as the primary needs OMSCSync should address.
