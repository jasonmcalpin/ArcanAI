import policy from './structured-output-policy.json' with {type:'json'};
import type {JsonRecord} from 'arcanai';
/** Messages' documented native subset. Never strip constraints or substitute prompting. */
export function validateMessagesSchema(schema:JsonRecord):void {
 const reject=()=>{throw Object.assign(new TypeError('Messages does not enforce this structured-output constraint'),{code:'OUTPUT_SCHEMA_UNSUPPORTED'});};
 const visit=(s:JsonRecord)=>{
  if(policy.unsupportedConstraints.some(k=>Object.hasOwn(s,k))||typeof s.minItems==='number'&&s.minItems>policy.maximumMinItems||s.anyOf&&(s.type!==undefined||s.properties!==undefined))reject();
  for(const child of Object.values((s.properties??{})as JsonRecord))visit(child as JsonRecord);
  if(s.items)visit(s.items as JsonRecord);
  for(const child of(s.anyOf??[])as JsonRecord[])visit(child);
 };visit(schema);
}
