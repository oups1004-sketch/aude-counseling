export function phoneDigits(value:string){
  return value.replace(/\D/g,"").slice(0,11);
}
export function formatPhone(value:string){
  const digits=phoneDigits(value);
  return [digits.slice(0,3),digits.slice(3,7),digits.slice(7)].filter(Boolean).join("-");
}
export function formatPhoneInput(input:HTMLInputElement){
  const raw=input.value;
  const count=phoneDigits(raw.slice(0,input.selectionStart??raw.length)).length;
  input.value=formatPhone(raw);
  const caret=count+Number(count>3)+Number(count>7);
  input.setSelectionRange(caret,caret);
}
