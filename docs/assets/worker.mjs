import { renderCitation } from './format.mjs';
const styles = new Map();
let dictionaries;
self.onmessage = ({data}) => {
  try {
    if (data.xml) styles.set(data.input.style.id,data.xml);
    if (data.locales) dictionaries=data.locales;
    const result=renderCitation({...data.input,xml:styles.get(data.input.style.id),locales:dictionaries});
    self.postMessage({result});
  } catch {self.postMessage({result:{message:'formatError'}});}
};
