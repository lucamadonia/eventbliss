import { describe,it,expect } from 'vitest';
import { invitationQuestionId,invitationRound } from './invitation-round';
import type { CustomQuestion } from './survey-config';

const question:CustomQuestion={id:invitationQuestionId,type:'radio',label:'Reise?',required:false,options:['Meer','Berge']};
const answer=(value:string,attendance='yes')=>({attendance,meta:{custom_answers:{[invitationQuestionId]:value,private:'PRIVATE'}}});
describe('invitation quiz',()=>{
  const answers=[answer('Meer'),answer('Berge'),answer('Meer'),answer('Berge','no'),answer('PRIVATE')];
  it('only includes explicitly selected answers and no guest details',()=>{
    expect(invitationRound([question],answers)).toEqual({title:'Reise?',options:['Meer','Berge'],counts:[2,1]});
  });
  it('requires three valid answers and an optional game question',()=>{
    expect(invitationRound([question],answers.slice(1))).toBeNull();
    expect(invitationRound([{...question,required:true}],answers)).toBeNull();
    expect(invitationRound([{...question,type:'text'}],answers)).toBeNull();
    expect(invitationRound([{...question,id:'notes'}],answers)).toBeNull();
  });
});
