import {newMailDraft} from './mail-drafts.ts';
export const feedbackCategories=['Bug','Feature request','I am confused','Something else'] as const;
export type FeedbackCategory=typeof feedbackCategories[number];
export function feedbackDraft(version:string,category:FeedbackCategory,summary:string,details:string){
 const draft=newMailDraft();
 draft.to='jon.ellwood@berkeleycountysc.gov';
 draft.subject=`[TAUT ${category}] ${summary.trim()}`;
 draft.text=`Category: ${category}\nApp version: ${version}\n\n${details.trim()}\n\nDevice / operating system (optional): \nSteps to reproduce (if applicable): \nExpected behavior (if applicable): `;
 return draft;
}
